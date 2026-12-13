"""Verify FIA/F1 2027 Grand Prix starts and permitted circuit artwork offline."""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo
import json

ROOT = Path(__file__).resolve().parents[1]
SCHEDULE = json.loads((ROOT / "data" / "calendar_2027.json").read_text(encoding="utf-8"))


def test_every_race_has_unique_verified_utc_start():
    races = SCHEDULE["races"]
    assert len(races) == 24
    assert [r["round"] for r in races] == list(range(1, 25))
    assert len({r["race_start_utc"] for r in races}) == 24
    assert SCHEDULE["start_times_announced"] == "2026-12-09"
    source = urlsplit(SCHEDULE["start_time_source"])
    assert source.scheme == "https"
    assert source.hostname == "www.formula1.com"
    assert source.username is None and source.password is None
    assert source.path.startswith("/en/latest/article/")
    for race in races:
        local = datetime.fromisoformat(race["race_start_local"]).replace(
            tzinfo=ZoneInfo(race["venue_timezone"])
        )
        expected = local.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        assert expected == race["race_start_utc"], (race["name"], expected)
        assert race["race_start_local"].startswith(race["end_date"])
        assert race["venue"]


def test_all_24_circuit_assets_are_present_and_reusable():
    ids = [r["track_id"] for r in SCHEDULE["races"]]
    assert len(set(ids)) == 24
    for race in SCHEDULE["races"]:
        path = ROOT / "site" / "assets" / "tracks" / (race["track_id"] + ".svg")
        assert path.is_file(), path
        s = path.read_text(encoding="utf-8")
        assert '<svg' in s and "<path" in s
        assert "CC BY 4.0" in s
        assert "<script" not in s.lower()
    notices = (ROOT / "docs" / "legal" / "THIRD_PARTY_NOTICES.md").read_text(
        encoding="utf-8"
    )
    assert "ROY Jules" in notices
    assert "CC BY 4.0" in notices


def test_daylight_saving_and_day_rollover():
    races = {r["name"]: r for r in SCHEDULE["races"]}
    def clock(name, tz):
        race = races[name]
        return datetime.fromisoformat(race["race_start_utc"].replace("Z", "+00:00")).astimezone(ZoneInfo(tz))
    melbourne = clock("Australia", "Australia/Sydney")
    # Sydney switches to AEST on the 2027 race weekend.
    assert melbourne.strftime("%Y-%m-%d %H:%M %z") == "2027-04-04 15:00 +1000"
    vegas_us = clock("Las Vegas", "America/New_York")
    vegas_india = clock("Las Vegas", "Asia/Kolkata")
    assert vegas_us.strftime("%Y-%m-%d %H:%M %z") == "2027-11-20 23:00 -0500"
    assert vegas_india.strftime("%Y-%m-%d %H:%M %z") == "2027-11-21 09:30 +0530"
    bahrain_us = clock("Bahrain", "America/New_York")
    assert bahrain_us.strftime("%Y-%m-%d %H:%M %z") == "2027-03-14 11:00 -0400"


def test_qualifying_and_sprint_session_times_match_official_local_starts():
    from datetime import timedelta
    races = SCHEDULE["races"]
    assert SCHEDULE["session_times_announced"] == "2026-12-09"
    source = urlsplit(SCHEDULE["session_times_source"])
    assert source.scheme == "https"
    assert source.hostname == "www.formula1.com"
    assert source.username is None and source.password is None
    assert sum(bool(race.get("sprint_start_utc")) for race in races) == 10
    for race in races:
        local_qual = datetime.fromisoformat(race["qualifying_start_local"]).replace(
            tzinfo=ZoneInfo(race["venue_timezone"])
        )
        assert local_qual.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") == race["qualifying_start_utc"]
        # Qualifying is on the day before the local Grand Prix (Fri for Las Vegas).
        assert local_qual.date() == datetime.fromisoformat(race["end_date"]).date() - timedelta(days=1)
        if race["sprint"]:
            local_sprint = datetime.fromisoformat(race["sprint_start_local"]).replace(
                tzinfo=ZoneInfo(race["venue_timezone"])
            )
            assert local_sprint.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") == race["sprint_start_utc"]
            assert local_sprint.date() == local_qual.date()
            assert local_sprint < local_qual
        else:
            assert "sprint_start_utc" not in race
            assert "sprint_start_local" not in race


def test_melbourne_qualifying_and_race_cross_daylight_saving_change():
    races = {race["name"]: race for race in SCHEDULE["races"]}
    australia = races["Australia"]
    qualifying = datetime.fromisoformat(australia["qualifying_start_utc"].replace("Z","+00:00"))
    race_start = datetime.fromisoformat(australia["race_start_utc"].replace("Z","+00:00"))
    assert qualifying.astimezone(ZoneInfo("Australia/Melbourne")).strftime("%H:%M %z") == "16:00 +1100"
    assert race_start.astimezone(ZoneInfo("Australia/Melbourne")).strftime("%H:%M %z") == "15:00 +1000"
    vegas = races["Las Vegas"]
    assert vegas["qualifying_start_local"].startswith("2027-11-19")
    assert vegas["race_start_local"].startswith("2027-11-20")
