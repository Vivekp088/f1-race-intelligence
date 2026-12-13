"""Bounded HTTP requests. Never expose authorization headers in UI errors."""
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


def client():
    session = requests.Session()
    retry = Retry(total=2, backoff_factor=1, status_forcelist=[500, 502, 503, 504], allowed_methods=['GET'])
    session.mount('https://', HTTPAdapter(max_retries=retry))
    return session


def get_json(url, params=None, headers=None):
    with client() as session:
        response = session.get(url, params=params, headers=headers, timeout=(5, 30))
        if response.status_code in (401, 403):
            raise ValueError('Access denied. Reconnect using Live data connection in the sidebar and check your OpenF1 subscription.')
        if response.status_code == 429:
            raise ValueError('API rate limit reached. Wait before refreshing; automatic retry is disabled for 429.')
        if not response.ok:
            raise ValueError(f'Data provider returned HTTP {response.status_code}. Try again later.')
        return response.json()
