"""Verify FIA/F1 2027 Grand Prix starts and permitted circuit artwork offline."""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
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
    assert "formula1.com" in SCHEDULE["start_time_source"]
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
