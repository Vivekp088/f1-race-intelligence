"""Bounded HTTP requests. Never expose authorization headers in UI errors."""
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


class ProviderRequestError(ValueError):
    def __init__(self, status=None):
        self.status = status
        if status in (401, 403):
            message = 'Access denied. Reconnect using Live data connection in the sidebar and check your OpenF1 subscription.'
        elif status == 429:
            message = 'API rate limit reached. Wait before refreshing.'
        elif isinstance(status, int):
            message = f'Data provider returned HTTP {status}. Try again later.'
        else:
            message = 'The data provider could not be reached. Check your connection and try again.'
        super().__init__(message)


def client():
    session = requests.Session()
    retry = Retry(total=2, backoff_factor=1, status_forcelist=[500, 502, 503, 504], allowed_methods=['GET'])
    session.mount('https://', HTTPAdapter(max_retries=retry))
    return session


def get_json(url, params=None, headers=None):
    try:
        with client() as session:
            response = session.get(url, params=params, headers=headers, timeout=(5, 30), allow_redirects=False)
            if not 200 <= response.status_code < 300:
                raise ProviderRequestError(response.status_code)
            return response.json()
    except requests.RequestException:
        raise ProviderRequestError() from None
