"""Experimental account-authorized F1 timing stream. No anonymous fallback."""
from copy import deepcopy
from collections import deque
import math
from datetime import datetime,timezone
import base64
import json
import logging
import threading
import time
import zlib
import requests
import pandas as pd
from services.f1tv_transport import F1TimingConnection,TimingConnectionError
import ssl
import urllib.error
from signalrcore.messages.completion_message import CompletionMessage

TOPICS=['Heartbeat','DriverList','TimingData','TimingAppData','TimingStats','TrackStatus','WeatherData','RaceControlMessages','SessionInfo','SessionStatus','LapCount','Position.z','CarData.z','TeamRadio']
MAX_DECOMPRESSED=8*1024*1024


def sign_in(email,password):
    if not email.strip() or not password:
        raise ValueError('Enter your F1 account email and password.')
    # Direct login returns a token without the global TokenManager or disk storage.
    from fastf1.internals.f1account.login import login
    try:
        token=login(email.strip(),password)
        if not token.is_valid():
            raise ValueError()
        return token
    except Exception:
        raise ValueError('F1 sign-in could not be completed. Check your account/subscription in the official F1 app. Additional verification or a provider restriction may prevent this experimental connection.') from None


def merge_patch(current,update):
    """F1 arrays can be patched by an object keyed by array index."""
    if isinstance(current,list) and isinstance(update,dict):
        output=deepcopy(current)
        for index,value in update.items():
            if not str(index).isdigit() or int(index)>10000:
                continue
            index=int(index)
            while len(output)<=index:
                output.append({})
            output[index]=merge_patch(output[index],value)
        return output
    if isinstance(update,dict):
        output=deepcopy(current) if isinstance(current,dict) else {}
        for key,value in update.items():
            if key in ('_kf','_deleted'):
                continue
            output[key]=merge_patch(output.get(key),value)
        return output
    return deepcopy(update)


def decode_payload(topic,payload):
    if topic.endswith('.z'):
        if isinstance(payload,dict):
            return payload
        if not isinstance(payload,str):
            raise ValueError('Invalid compressed timing payload')
        raw=base64.b64decode(payload,validate=True)
        decoder=zlib.decompressobj(-zlib.MAX_WBITS)
        decoded=decoder.decompress(raw,MAX_DECOMPRESSED+1)
        if len(decoded)>MAX_DECOMPRESSED or decoder.unconsumed_tail or not decoder.eof:
            raise ValueError('Timing payload exceeds limit or is incomplete')
        return json.loads(decoded)
    return json.loads(payload) if isinstance(payload,str) else payload


class F1TVStream:
    def __init__(self,token):
        self._token=token
        self._lock=threading.RLock()
        self._stop=threading.Event()
        self._thread=None
        self._connection=None
        self._topics={}
        self._position_paths={}
        self._received={}
        self._connected=False
        self._status='Ready to connect'
        self._last_message=None
        self._last_view=time.monotonic()
        self._message_count=0
        self._stage='Not started'
        self._diagnostics={}

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        if not self._token or not self._token.is_valid():
            raise ValueError('F1 login expired. Sign in again.')
        self._stop.clear()
        self._thread=threading.Thread(target=self._run,daemon=True,name='f1tv-timing')
        self._thread.start()

    def _access_token(self):
        if not self._token or not self._token.is_valid():
            raise ValueError('F1 login expired')
        return self._token.value

    def _set_stage(self,stage):
        with self._lock:self._stage=stage

    def _opened(self):
        with self._lock:
            connection = self._connection
            if self._stop.is_set() or not connection:
                return
            self._connected=True
            self._stage='Subscribing to timing topics'
            self._status='Connected; waiting for timing data'
        connection.send('Subscribe',[TOPICS],on_invocation=self.ingest)

    def _closed(self):
        with self._lock:
            self._connected=False
            if not self._stop.is_set():
                self._status='Stream closed. Reconnect manually; account access may need verification.'
        self._stop.set()

    def _error(self,*args):
        # Never surface transport exceptions which may contain token-bearing URLs.
        with self._lock:
            self._connected=False
            self._status='Timing stream rejected or interrupted. Check account access and reconnect.'
        self._stop.set()

    def _run(self):
        with self._lock:
            self._status='Connecting to F1 timing…'
        try:
            self._set_stage('Load-balancer preflight')
            headers={'Authorization':'Bearer '+self._access_token()}
            with requests.Session() as http:
                response=http.options('https://livetiming.formula1.com/signalrcore/negotiate',headers=headers,timeout=(5,20),allow_redirects=False)
                # OPTIONS is only an affinity-cookie hint. Some deployments
                # return 405; the real authenticated POST must still run.
                # Authentication failures and other server errors still stop.
                if response.status_code != 405 and not 200 <= response.status_code < 300:
                    raise TimingConnectionError('http_rejected',response.status_code)
                cookie=response.cookies.get('AWSALBCORS') if response.status_code<400 else None
                if cookie:
                    headers['Cookie']='AWSALBCORS='+cookie
            logger=logging.getLogger('SignalRCoreClient')
            logger.disabled = True
            self._set_stage('Building timing client')
            with self._lock:
                if self._stop.is_set() or self._token is None:
                    return
                connection = F1TimingConnection(self._access_token, headers=headers, on_stage=self._set_stage)
                self._connection = connection
            connection.on_open(self._opened)
            connection.on_close(self._closed)
            connection.on_error(self._error)
            connection.on('feed', self.ingest)
            connection.start()
            started=time.monotonic()
            while not self._stop.wait(1):
                if not self._token or not self._token.is_valid():
                    self._status='F1 login expired. Sign in again.'
                    break
                if time.monotonic()-self._last_view>300:
                    self._status='Paused after five minutes without an active dashboard viewer.'
                    break
                if not self._connected and time.monotonic()-started>30:
                    self._status='Connection timed out. Retry during an active F1 session.'
                    break
        except Exception as exc:
            self._record_failure(exc)
        finally:
            with self._lock:
                connection, self._connection = self._connection, None
                self._connected = False
            if connection:
                try:
                    connection.stop()
                except Exception:
                    pass

    def _record_failure(self,exc):
        code='client_error'
        status=None
        if isinstance(exc,TimingConnectionError):
            code,status=exc.code,exc.status
        elif isinstance(exc,(ssl.SSLError,requests.exceptions.SSLError)) or isinstance(getattr(exc,'reason',None),ssl.SSLError):code='tls'
        elif isinstance(exc,(TimeoutError,requests.exceptions.Timeout)):code='timeout'
        elif isinstance(exc,urllib.error.HTTPError):code,status='http_rejected',exc.code
        elif isinstance(exc,requests.RequestException):code='network'
        messages={
            'tls':'TLS certificate verification failed. The connection was stopped; certificate checks remain enabled.',
            'timeout':'F1 timing connection timed out. Retry once during an active session.',
            'network':'Could not reach the F1 timing service. Check your connection.',
            'missing_token':'F1 login is missing or expired. Sign in again.',
            'invalid_json':'F1 returned a non-JSON negotiation response. This may be a service or verification page.',
            'invalid_protocol':'The F1 negotiation response is incompatible with this timing client.',
            'protocol_rejected':'F1 rejected the timing protocol subscription.',
            'unsupported_redirect':'F1 requested an unsupported timing-service redirect. Connection stopped.',
            'unsupported_version':'F1 requires an unsupported SignalR negotiation version.',
            'client_error':'The timing client failed before receiving data. See connection diagnostics for its failure stage.'}
        if code=='http_rejected':
            message=f'F1 timing returned HTTP {status}. '
            message+= 'The feed did not accept this account/token. Check access in the official app; this does not prove which subscription entitlement is missing.' if status in (401,403) else 'The timing service or preflight request was rejected. See the connection stage below.'
        else:message=messages.get(code,messages['client_error'])
        with self._lock:
            self._status=message
            self._diagnostics={'stage':self._stage,'error_code':code,'exception_type':type(exc).__name__,'http_status':status}
            self._stop.set()

    def ingest(self,message):
        if isinstance(message,CompletionMessage):
            if message.error:
                self._error()
                return
            if isinstance(message.result,dict):
                for topic,payload in sorted(message.result.items(),key=lambda item:item[0]!='SessionInfo'):
                    self._apply(topic,payload,'')
        elif isinstance(message,list) and len(message)>=2:
            self._apply(str(message[0]),message[1],message[2] if len(message)>2 else '')

    def _apply(self,topic,payload,timestamp):
        if topic not in TOPICS:
            return
        try:
            payload=decode_payload(topic,payload)
            now=datetime.now(timezone.utc).isoformat()
            with self._lock:
                # A fresh session must not inherit timing, tyres or radio from the prior one.
                if topic=='SessionInfo' and isinstance(payload,dict) and payload.get('Key') and self._topics.get(topic,{}).get('Key') not in (None,payload['Key']):
                    self._topics.clear(); self._received.clear(); self._position_paths.clear()
                if topic=='Position.z' and isinstance(payload,dict):
                    for batch in indexed(payload.get('Position',[])):
                        stamp=pd.to_datetime(batch.get('Timestamp'),utc=True,errors='coerce')
                        if pd.isna(stamp):continue
                        seconds=stamp.timestamp()
                        for driver,point in batch.get('Entries',{}).items():
                            if point.get('Status') not in (None,'OnTrack'):continue
                            try:x,y=float(point['X']),float(point['Y'])
                            except (KeyError,TypeError,ValueError):continue
                            if not math.isfinite(x+y) or (x==0 and y==0):continue
                            path=self._position_paths.setdefault(str(driver),deque(maxlen=900))
                            if not path or (seconds-path[-1][2]>=.5 and (x,y)!=path[-1][:2]):
                                path.append((x,y,seconds))
                if topic.endswith('.z'):
                    self._topics[topic]=payload
                else:
                    self._topics[topic]=merge_patch(self._topics.get(topic),payload)
                self._received[topic]={'received_at':now,'provider_at':str(timestamp or '')}
                if self._connected:
                    self._status='Connected; receiving F1 timing'
                self._last_message=now
                self._message_count+=1
        except (ValueError,TypeError,zlib.error):
            with self._lock:
                self._status='Some timing messages could not be decoded; valid observations are retained.'

    def snapshot(self):
        with self._lock:
            self._last_view=time.monotonic()
            path=max(self._position_paths.values(),key=len,default=[])
            observed=[{'X':p[0],'Y':p[1]} for p in path] if len(path)>=3 else []
            return {'connected':self._connected,'status':self._status,'topics':deepcopy(self._topics),'received':deepcopy(self._received),'last_message':self._last_message,'message_count':self._message_count,'stage':self._stage,'diagnostics':deepcopy(self._diagnostics),'observed_track':observed}

    def stop(self):
        self._stop.set()
        with self._lock:
            self._connected = False
            self._token = None
            self._status = 'Disconnected'
            connection, self._connection = self._connection, None
        if connection:
            try:
                connection.stop()
            except Exception:
                pass


def seconds(value):
    if isinstance(value,dict):value=value.get('Value')
    if value is None or value=='':return float('nan')
    try:
        parts=str(value).split(':')
        result=sum(float(v)*60**i for i,v in enumerate(reversed(parts)))
        return result if math.isfinite(result) and result>=0 else float('nan')
    except (ValueError,TypeError):return float('nan')


def indexed(value):
    return [value[k] for k in sorted(value,key=lambda k:(0,int(k)) if str(k).isdigit() else (1,str(k))) if not str(k).startswith('_')] if isinstance(value,dict) else value if isinstance(value,list) else []


def timing_board(topics):
    rows=[]
    drivers=topics.get('DriverList',{})
    lines=topics.get('TimingData',{}).get('Lines',{})
    app=topics.get('TimingAppData',{}).get('Lines',{})
    for number,driver in drivers.items():
        if not isinstance(driver,dict) or not str(number).isdigit():continue
        timing=lines.get(str(number),{})
        personal=topics.get('TimingStats',{}).get('Lines',{}).get(str(number),{})
        best_sectors=personal.get('BestSectors',[])
        if isinstance(best_sectors,dict):best_sectors=[best_sectors.get(str(i),{}) for i in range(3)]
        sectors=timing.get('Sectors',[])
        sectors=[sectors.get(str(i),{}) for i in range(3)] if isinstance(sectors,dict) else sectors
        stints=indexed(app.get(str(number),{}).get('Stints',[]))
        stint=stints[-1] if stints else {}
        interval=timing.get('IntervalToPositionAhead')
        interval=interval.get('Value') if isinstance(interval,dict) else interval
        row={'driver_number':int(number),'name_acronym':driver.get('Tla',driver.get('RacingNumber',number)),'full_name':driver.get('FullName',''),'team_name':driver.get('TeamName',''),'team_colour':driver.get('TeamColour'),'position':pd.to_numeric(timing.get('Position'),errors='coerce'),'gap_to_leader':timing.get('GapToLeader'),'interval':interval,'completed_laps':timing.get('NumberOfLaps'),'lap_duration':seconds(timing.get('LastLapTime')),'compound':stint.get('Compound'),'estimated_tyre_laps':pd.to_numeric(stint.get('TotalLaps'),errors='coerce'),'pit_visits':timing.get('NumberOfPitStops'),'in_pit':timing.get('InPit'),'retired':timing.get('Retired')}
        row['best_lap_duration']=seconds(timing.get('BestLapTime'))
        if pd.isna(row['best_lap_duration']):row['best_lap_duration']=seconds(personal.get('PersonalBestLapTime'))
        for i in range(3):row[f'best_sector_{i+1}']=seconds(best_sectors[i]) if len(best_sectors)>i else float('nan')
        for i in range(3):row[f'duration_sector_{i+1}']=seconds(sectors[i]) if len(sectors)>i else float('nan')
        rows.append(row)
    frame=pd.DataFrame(rows)
    return frame.sort_values('position',na_position='last') if not frame.empty else frame


def positions(topics):
    rows=[]
    for batch in indexed(topics.get('Position.z',{}).get('Position',[])):
        for number,point in batch.get('Entries',{}).items():
            if str(number).isdigit():rows.append({'driver_number':int(number),'date':batch.get('Timestamp'),'x':point.get('X'),'y':point.get('Y')})
    return rows


def car_telemetry(topics,driver_number):
    result={}
    for batch in indexed(topics.get('CarData.z',{}).get('Entries',[])):
        car=batch.get('Cars',{}).get(str(driver_number),{})
        channels=car.get('Channels',{})
        if channels:
            result={'provider_at':batch.get('Utc'),'speed':channels.get('2'),'rpm':channels.get('0'),'gear':channels.get('3'),'throttle':channels.get('4'),'brake':channels.get('5'),'drs_code':channels.get('45')}
    return result
