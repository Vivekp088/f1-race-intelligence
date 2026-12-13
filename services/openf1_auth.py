"""OpenF1's documented password grant. Secrets stay in the active session."""
from dataclasses import dataclass, field
import time
import requests
import streamlit as st
from streamlit.runtime.scriptrunner import get_script_run_ctx


class AuthenticationError(ValueError):
    pass


@dataclass(frozen=True)
class SessionAccess:
    token: str = field(repr=False)
    expires_at: float | None = None


def normalize_token(value):
    token=value.strip()
    if token.lower().startswith('bearer '):
        token=token[7:].strip()
    if not token or len(token)>16384 or any(c.isspace() for c in token):
        raise AuthenticationError('Enter a valid access token without spaces.')
    return token


def exchange_credentials(username,password):
    if not username.strip() or not password:
        raise AuthenticationError('Enter the OpenF1 API username and password from your signup email.')
    try:
        response=requests.post('https://api.openf1.org/token',data={'username':username.strip(),'password':password},timeout=(5,20),allow_redirects=False)
        if response.status_code in (400,401,403):
            raise AuthenticationError('OpenF1 rejected the credentials. Use the API username from your OpenF1 signup email and check that your subscription is active.')
        if response.status_code==429:
            raise AuthenticationError('Too many sign-in attempts. Wait before trying again.')
        if response.status_code!=200:
            raise AuthenticationError(f'OpenF1 sign-in is unavailable (HTTP {response.status_code}). Try again later.')
        payload=response.json()
        if not isinstance(payload,dict):
            raise ValueError()
        token=normalize_token(payload.get('access_token',''))
        seconds=int(payload.get('expires_in',3600))
        if not 0<seconds<=86400:
            raise ValueError()
        return token,time.time()+seconds
    except AuthenticationError:
        raise
    except requests.RequestException:
        raise AuthenticationError('Could not reach OpenF1 securely. Check your connection and try again.') from None
    except (ValueError,TypeError,AttributeError):
        raise AuthenticationError('OpenF1 returned an invalid sign-in response. Try again later.') from None


def get_session_access():
    if get_script_run_ctx(suppress_warning=True) is None:
        return None
    access = st.session_state.get('_openf1_access')
    if access and access.expires_at is not None and time.time() >= access.expires_at:
        disconnect()
        st.session_state['_openf1_expired'] = True
        return None
    return access


def get_access_token():
    access = get_session_access()
    return access.token if access else ''


def _clear_connection_data():
    for key in list(st.session_state):
        if key == 'open_sessions' or (isinstance(key, str) and key.startswith(('command_bundle_', 'timing_'))):
            del st.session_state[key]


def save_session(token, expires_at=None):
    access = SessionAccess(normalize_token(token), expires_at)
    _clear_connection_data()
    st.session_state['_openf1_access'] = access
    st.session_state['_openf1_expired'] = False


def disconnect():
    for key in (
        '_openf1_access', '_openf1_login_error',
        'openf1_username_input', 'openf1_password_input', 'openf1_token_input',
    ):
        st.session_state.pop(key, None)
    st.session_state['_openf1_expired'] = False
    _clear_connection_data()
