"""OpenF1's documented password grant. Secrets stay in the active session."""
import os
import time
import requests
import streamlit as st
from streamlit.runtime.scriptrunner import get_script_run_ctx


class AuthenticationError(ValueError):
    pass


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
        response=requests.post('https://api.openf1.org/token',data={'username':username.strip(),'password':password},timeout=(5,20))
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


def get_access_token():
    if get_script_run_ctx(suppress_warning=True) is not None:
        state=st.session_state
        token=state.get('_openf1_token','')
        expiry=state.get('_openf1_expires_at')
        if token and expiry is not None and time.time()>=expiry:
            state.pop('_openf1_token',None)
            state['_openf1_expired']=True
            token=''
        if token:
            return token
        if state.get('_openf1_disable_env'):
            return ''
    return os.getenv('OPENF1_ACCESS_TOKEN','').strip()


def save_session(token,expires_at=None):
    st.session_state['_openf1_token']=normalize_token(token)
    st.session_state['_openf1_expires_at']=expires_at
    st.session_state['_openf1_disable_env']=True
    st.session_state['_openf1_expired']=False
    # Drop per-session data loaded under a different connection.
    for key in list(st.session_state):
        if key.startswith(('command_bundle_','timing_')):
            del st.session_state[key]


def disconnect():
    for key in ['_openf1_token','_openf1_expires_at']:
        st.session_state.pop(key,None)
    st.session_state['_openf1_disable_env']=True
    st.session_state['_openf1_expired']=False
    st.session_state.pop('_openf1_login_error',None)
    for key in list(st.session_state):
        if key.startswith(('command_bundle_','timing_')):
            del st.session_state[key]
