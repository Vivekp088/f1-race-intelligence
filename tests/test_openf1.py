import pytest
from f1core.openf1 import OpenF1Client, OpenF1Error


class FakeResponse:
    status_code = 200

    def raise_for_status(self):
        return None

    def json(self):
        return [{"session_key": 9000}]


def test_fetch_historical_without_credentials(monkeypatch):
    client = OpenF1Client()
    seen = {}

    def fake_get(url, **kwargs):
        seen["url"] = url
        seen["headers"] = kwargs["headers"]
        return FakeResponse()

    monkeypatch.setattr(client.http, "get", fake_get)
    assert client.get("sessions", year=2025)[0]["session_key"] == 9000
    assert seen["url"].endswith("/sessions")
    assert "Authorization" not in seen["headers"]


def test_reject_unknown_endpoint():
    client = OpenF1Client()
    with pytest.raises(ValueError):
        client.get("https://malicious.example")


def test_live_mode_needs_separate_credentials():
    client = OpenF1Client(username="", password="")
    client.username = ""
    client.password = ""
    with pytest.raises(OpenF1Error, match="separate OpenF1"):
        client.get("sessions", live=True, session_key="latest")
