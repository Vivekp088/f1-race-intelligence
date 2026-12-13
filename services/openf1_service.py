import time
from hashlib import sha256
import threading
from datetime import datetime, timezone
import streamlit as st
from services.http import get_json
from services.openf1_auth import get_access_token

_LOCK = threading.Lock()
_LAST_REQUEST = 0.0
ENDPOINTS = {'sessions', 'drivers', 'race_control', 'weather', 'team_radio', 'laps', 'position', 'intervals', 'stints', 'pit', 'championship_drivers', 'championship_teams', 'car_data', 'location'}


def fetch(endpoint, params, token=None):
    global _LAST_REQUEST
    if endpoint not in ENDPOINTS:
        raise ValueError(f'Unsupported OpenF1 endpoint: {endpoint!r}')
    token = get_access_token() if token is None else token
    headers = {'Authorization': f'Bearer {token}'} if token else {}
    # Serialize cache misses to remain below the free-tier minute allowance.
    with _LOCK:
        time.sleep(max(0, 2.1 - (time.monotonic() - _LAST_REQUEST)))
        try:
            payload = get_json(f'https://api.openf1.org/v1/{endpoint}', dict(params), headers)
        finally:
            _LAST_REQUEST = time.monotonic()
    if not isinstance(payload, list) or any(not isinstance(x, dict) for x in payload):
        raise ValueError('Unexpected OpenF1 response format')
    return payload


@st.cache_data(ttl=1800, max_entries=128, show_spinner=False)
def _historical(endpoint, params, auth_scope, _token):
    return fetch(endpoint, params, token=_token)


@st.cache_data(ttl=30, max_entries=64, show_spinner=False)
def _polling(endpoint, params, auth_scope, _token):
    return fetch(endpoint, params, token=_token), datetime.now(timezone.utc).isoformat()


def _scope(token):
    return sha256(token.encode()).hexdigest()


def historical(endpoint,params):
    token=get_access_token()
    return _historical(endpoint,params,_scope(token),_token=token)


def polling(endpoint,params):
    token=get_access_token()
    return _polling(endpoint,params,_scope(token),_token=token)


def _clear_historical(*args):
    if not args:
        return _historical.clear()
    token=get_access_token()
    return _historical.clear(*args,_scope(token),_token=token)


historical.clear=_clear_historical
