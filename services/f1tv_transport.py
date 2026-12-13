"""Account-authenticated SignalR negotiation with bounded requests and safe errors."""
from urllib.parse import urlparse,parse_qsl,urlencode,urlunparse
import requests
from signalrcore.hub.auth_hub_connection import AuthHubConnection
from signalrcore.hub.negotiation import NegotiateResponse

URL='wss://livetiming.formula1.com/signalrcore'
NEGOTIATE='https://livetiming.formula1.com/signalrcore/negotiate'


class TimingConnectionError(ValueError):
    def __init__(self,code,status=None):
        self.code=code
        self.status=status
        super().__init__(code)


class F1TimingConnection(AuthHubConnection):
    """Keep bearer authentication and the library's WebSocket protocol handling.

    The installed SignalR parser rejects valid legacy/version-0 replies that
    omit negotiateVersion. Normalize only that optional protocol field.
    """
    def __init__(self,token_factory,headers=None,on_stage=None):
        super().__init__(auth_function=token_factory,url=URL,headers=headers or {})
        self._stage_callback=on_stage or (lambda stage:None)

    def _negotiate(self):
        self._stage_callback('Authenticated negotiation')
        if not self.headers.get('Authorization','').startswith('Bearer '):
            raise TimingConnectionError('missing_token')
        try:
            with requests.Session() as http:
                response=http.post(NEGOTIATE,headers={**self.headers,'Content-Type':'application/json'},params={'negotiateVersion':0},timeout=(5,20),allow_redirects=False)
                status=response.status_code
                if status!=200:
                    raise TimingConnectionError('http_rejected',status)
                try:payload=response.json()
                except ValueError:raise TimingConnectionError('invalid_json') from None
                if not isinstance(payload,dict) or payload.get('error'):
                    raise TimingConnectionError('protocol_rejected')
                if payload.get('url') or payload.get('accessToken'):
                    raise TimingConnectionError('unsupported_redirect')
                payload=dict(payload)
                payload.setdefault('negotiateVersion',0)
                if payload['negotiateVersion']!=0:
                    raise TimingConnectionError('unsupported_version')
                try:negotiated=NegotiateResponse.from_dict(payload)
                except (ValueError,TypeError,KeyError):raise TimingConnectionError('invalid_protocol') from None
                cookie=response.cookies.get('AWSALBCORS')
                if cookie:self.headers['Cookie']='AWSALBCORS='+cookie
        except TimingConnectionError:raise
        except requests.exceptions.SSLError:raise TimingConnectionError('tls') from None
        except requests.exceptions.Timeout:raise TimingConnectionError('timeout') from None
        except requests.RequestException:raise TimingConnectionError('network') from None
        parsed=urlparse(URL)
        query=dict(parse_qsl(parsed.query))
        query['id']=negotiated.connection_id
        self.url=urlunparse(parsed._replace(query=urlencode(query)))
        self._stage_callback('WebSocket handshake')
        return negotiated
