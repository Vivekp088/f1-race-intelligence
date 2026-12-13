"""OpenF1 REST client: historical requests and optional authenticated live snapshots.

Authentication and token refresh run server-side only. Nothing in this module
accesses an F1 TV account or attempts to bypass provider access controls.
"""
from __future__ import annotations

import os
import time
from typing import Any

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

API_ROOT = "https://api.openf1.org/v1"
TOKEN_URL = "https://api.openf1.org/token"
ALLOWED_ENDPOINTS = frozenset({
    "meetings", "sessions", "drivers", "laps", "position", "intervals",
    "stints", "pit", "race_control", "weather", "team_radio",
    "session_result", "starting_grid", "overtakes",
})


class OpenF1Error(RuntimeError):
    """A safe error description suitable for displaying in the UI."""


class OpenF1Client:
    def __init__(self, username: str = "", password: str = "") -> None:
        self.username = username or os.environ.get("OPENF1_USERNAME", "")
        self.password = password or os.environ.get("OPENF1_PASSWORD", "")
        self._token = ""
        self._expires_at = 0.0
        self.http = requests.Session()
        retry = Retry(
            total=3, backoff_factor=0.8,
            status_forcelist=[429, 500, 502, 503, 504],
            allowed_methods=["GET"], respect_retry_after_header=True,
        )
        self.http.mount("https://", HTTPAdapter(max_retries=retry))
        self.http.headers.update({
            "User-Agent": "F1RaceIntelligence/1.0 (openf1.org)",
            "Accept": "application/json",
        })

    @property
    def can_authenticate(self) -> bool:
        return bool(self.username and self.password)

    def _access_token(self, force: bool = False) -> str:
        if not self.can_authenticate:
            raise OpenF1Error(
                "OpenF1 live access requires separate OpenF1 credentials "
                "configured in server environment variables or secrets."
            )
        if not force and self._token and time.monotonic() < self._expires_at:
            return self._token
        try:
            response = self.http.post(
                TOKEN_URL,
                data={"username": self.username, "password": self.password},
                timeout=15,
            )
            response.raise_for_status()
            result = response.json()
            token = result.get("access_token")
            if not token:
                raise OpenF1Error("OpenF1 did not issue an access token.")
            self._token = str(token)
            expires = max(int(result.get("expires_in", 3600)) - 120, 60)
            self._expires_at = time.monotonic() + expires
            return self._token
        except requests.RequestException as exc:
            raise OpenF1Error(
                f"OpenF1 login failed (HTTP {getattr(exc.response, 'status_code', 'unavailable')}). "
                "Check your OpenF1 subscription and credentials."
            ) from None
        except (ValueError, TypeError):
            raise OpenF1Error("OpenF1 returned an invalid authentication response.") from None

    def get(self, endpoint: str, *, live: bool = False, **filters: Any) -> list[dict]:
        if endpoint not in ALLOWED_ENDPOINTS:
            raise ValueError(f"Unsupported OpenF1 endpoint: {endpoint}")
        headers: dict[str, str] = {}
        if live:
            headers["Authorization"] = f"Bearer {self._access_token()}"
        parameters = {k: v for k, v in filters.items() if v is not None}
        try:
            response = self.http.get(
                f"{API_ROOT}/{endpoint}",
                params=parameters,
                headers=headers,
                timeout=30,
            )
            if live and response.status_code == 401:
                headers["Authorization"] = f"Bearer {self._access_token(force=True)}"
                response = self.http.get(
                    f"{API_ROOT}/{endpoint}",
                    params=parameters,
                    headers=headers,
                    timeout=30,
                )
            response.raise_for_status()
            body = response.json()
            if not isinstance(body, list):
                raise OpenF1Error("OpenF1 returned an unexpected data structure.")
            return [entry for entry in body if isinstance(entry, dict)]
        except requests.RequestException as exc:
            status = getattr(exc.response, "status_code", None)
            if status in (401, 403):
                raise OpenF1Error("OpenF1 access denied. Check API subscription and credentials.") from None
            if status == 429:
                raise OpenF1Error("OpenF1 rate limit reached. Try again after a short interval.") from None
            raise OpenF1Error(f"OpenF1 request failed ({status or 'network error'}).") from None
        except ValueError:
            raise OpenF1Error("OpenF1 returned invalid JSON.") from None
