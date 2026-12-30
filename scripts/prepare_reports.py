"""Build the 2026 report snapshots from F1DB, the verified timing archive and OpenF1."""
import argparse
import csv
import io
import json
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile

from history_inputs import ROOT, read_json, site_data

def ms(iso):
    return round(datetime.fromisoformat(iso).timestamp()*1000)

def build(csv_file, layouts, cache):
    races, sessions, _ = site_data()
    notices = read_json(ROOT/'site/assets/notices.json')
    result_urls = read_json(ROOT/'scripts/knowledge_data/gp-2026.json')
    out = ROOT/'site/season/reports'
    out.mkdir(exist_ok=True, parents=True)
    archive = ZipFile(csv_file)
    def records(name):
        return list(csv.DictReader(io.TextIOWrapper(archive.open('f1db-'+name+'.csv'),encoding='utf-8-sig')))
    names = {r['id']:r['name'] for r in records('drivers')}
    teams = {r['id']:r['name'] for r in records('constructors')}
    tables = {}
    for key in ['races','race-results','fastest-laps','qualifying-results','driver-standings','constructor-standings']:
        groups = tables[key] = defaultdict(list)
        for row in records(key if key=='races' else 'races-'+key):
            if row['year']=='2026':
                groups[int(row['round'])].append(row)
    index=[]
    for sid, race in races.items():
        if race['year']!=2026:
            continue
        n=race['round']
        gp=tables['races'][n][0]
        assert race['date']==gp['date'] and str(race['meeting']) in result_urls[n-1][0]
        layout=gp['circuitLayoutId']
        with ZipFile(layouts) as z:
            svg=ElementTree.fromstring(z.read(next(x for x in z.namelist() if x.endswith('/minimal/black/'+layout+'.svg'))))
            path=svg.find('{http://www.w3.org/2000/svg}path').get('d')
            assert re.fullmatch(r'[MmLlCcVvHhAaQqSsTtZzEe0-9., +\-]+',path)
        def extra(key):
            src=cache/f'{sid}-{key}.json'
            if not src.exists():
                return []
            rows=read_json(src)
            assert all(str(r['session_key'])==sid for r in rows)
            return rows
        laps,stints=sessions[sid]
        flags=notices[sid][0]
        start=min(x[8] for x in laps if x[8] and x[1]==1)
        end=max(x[8]+x[2] for x in laps if x[8] and x[2] and x[1]<=race['laps'])
        title=gp['grandPrixId'].replace('-',' ').title().replace('Sao Paulo','São Paulo').replace('Barcelona Catalunya','Barcelona-Catalunya')
        index.append([n,title])
        report=dict(round=n,name=title,venue=race['city'],date=gp['date'],track=path,session=int(sid),
                    source=result_urls[n-1][0],laps=race['laps'],km=gp['courseLength'],drivers=[],events=[],radio=[],weather=[])
        for key,kind,lookup in [('dc','driver',names),('cc','constructor',teams)]:
            data=tables[kind+'-standings']
            def ranks(i):
                return {r[kind+'Id']:[r['positionNumber'] or '—',float(r['points'])] for r in data[i]}
            old=ranks(n-1)
            report[key]=[[lookup[k],*old.get(k,['—',0]),*row] for k,row in ranks(n).items()]
        def by_driver(key):
            return {r['driverId']:r for r in tables[key][n]}
        fast=by_driver('fastest-laps')
        quali=by_driver('qualifying-results')
        codes={x[1]:x[0] for x in race['drivers']}
        positions = defaultdict(list)
        for point in extra('position'):
            positions[point['driver_number']].append((ms(point['date']), point['position']))
        def position_at(number, instant):
            return max((x for x in positions[number] if x[0] <= instant), default=(0,None))[1]
        pits = defaultdict(list)
        windows = defaultdict(list)
        for event in extra('pit'):
            number = event['driver_number']
            lane = event.get('lane_duration') or event.get('pit_duration')
            instant = ms(event['date'])
            radius = max(30000, (lane or 0)*1000)
            windows[number].append((instant-radius,instant+radius))
            before,after = (position_at(number, instant+offset) for offset in (-radius,radius))
            pits[number].append([event['lap_number'],event.get('stop_duration'),lane,before,after])
        passes = defaultdict(int)
        for move in extra('overtakes'):
            a,b = move['overtaking_driver_number'],move['overtaken_driver_number']
            when = ms(move['date'])
            if start <= when <= end and not any(x <= when <= y for x,y in windows[a]+windows[b]):
                passes[a] += 1
        report['moves'] = {codes[k]:v for k,v in passes.items() if k in codes}
        for r in tables['race-results'][n]:
            num=int(r['driverNumber'])
            ident=r['driverId']
            f=fast.get(ident,{})
            q=quali.get(ident,{})
            own=sorted([x for x in laps if x[0]==num and x[1]<=race['laps']],key=lambda x:x[1])
            runs=[[x[2],x[3],x[4],x[5]] for x in stints if x[0]==num]
            pit=pits[num]
            times=[[x[1],*x[2:6],x[7],x[8]+x[2]-start if x[8] and x[2] else None] for x in own]
            # F1DB records the race lap. A lapped driver may be on a different
            # personal lap, so match the exact lap duration before assigning tires.
            fastest = int(f['timeMillis']) if f else None
            own_best = next((t[0] for t in times if fastest and t[1] == fastest), None)
            if fastest and not own_best:
                raise ValueError(f"Unmatched best lap for {ident} in round {n}")
            report['drivers'].append(dict(code=codes[num],num=num,name=names[ident],team=teams[r['constructorId']],
                pos=r['positionText'],grid=r['gridPositionNumber'] or r['gridPositionText'] or '—',points=float(r['points'] or 0),
                time=r['time'],gap=r['gap'],ms=int(r['gapMillis']) if r['gapMillis'] else (0 if r['positionNumber']=='1' else None),
                laps=int(r['laps'] or 0),reason=r['reasonRetired'],pen=float(r['timePenalty'] or 0),
                fastest=fastest,fl=own_best,raceLap=f.get('lap'),qual=q.get('positionText') or '—',
                stops=pit,runs=runs,times=times))
        assert report['drivers'][0]['code']==race['drivers'][0][0] and report['drivers'][1]['ms']==race['drivers'][1][4]
        report['events']=[[x[1],x[2],x[3]] for x in flags if x[2] not in ('CLEAR','GREEN') and
            (x[2] or re.search('PENALTY|STEWARDS|INVESTIGAT|SAFETY CAR|INCIDENT|RED FLAG|RESUM',x[3]))]
        for r in extra('team_radio'):
            url=r['recording_url']
            if url and url.startswith('https://livetiming.formula1.com/static/2026/') and url.endswith('.mp3'):
                seconds=ms(r['date'])-start
                lap=next((x[0] for x in report['drivers'][0]['times'] if x[-1] and x[-1]>=seconds),None)
                report['radio'].append([codes.get(r['driver_number'],str(r['driver_number'])), 'Pre-race' if seconds<0 else f'Lap ≈ {lap}' if lap else 'After finish',url])
        report['weather']=[[round((ms(r['date'])-start)/60000),r['air_temperature'],r['track_temperature'],r['rainfall'],r['wind_speed']]
            for r in extra('weather') if start<=ms(r['date'])<=end]
        (out/f'{n}.json').write_text(json.dumps(report,separators=(',',':')))
        print(n,title,len(report['drivers']),sum(len(x['stops']) for x in report['drivers']),len(report['radio']),len(report['weather']))
    assert len(index)==23
    (out/'rounds.json').write_text(json.dumps(sorted(index)))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for arg in ('csv_file','layouts','cache'):
        parser.add_argument(arg,type=Path)
    build(**vars(parser.parse_args()))
