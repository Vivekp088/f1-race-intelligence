"""Offline checks for sourced 2027 calendar, Sprint hosts and .ics export."""
from datetime import date, timedelta

from services.season_calendar import calendar_ics, calendar_rows, next_race, season_calendar


def test_official_2027_rounds_and_sprints():
    calendar = season_calendar()
    assert calendar["season"] == 2027
    assert len(calendar["races"]) == 24
    assert [r["round"] for r in calendar["races"]] == list(range(1, 25))
    assert sum(r["sprint"] for r in calendar["races"]) == 10
    assert calendar["races"][0]["name"] == "Bahrain"
    assert calendar["races"][0]["end_date"] == "2027-03-14"
    assert calendar["races"][-1]["name"] == "Abu Dhabi"
    assert calendar["races"][-1]["end_date"] == "2027-12-12"
    assert calendar["races"][21]["name"] == "Las Vegas"
    assert calendar["races"][21]["end_date"] == "2027-11-20"


def test_sprint_venues_are_source_verified():
    actual = {r["name"] for r in season_calendar()["races"] if r["sprint"]}
    assert actual == {
        "Bahrain", "Australia", "Japan", "Canada", "Monaco",
        "Great Britain", "Italy", "Brazil", "Qatar", "Abu Dhabi",
    }


def test_next_race_considers_current_weekend():
    assert next_race(date(2027, 3, 13))["name"] == "Bahrain"
    assert next_race(date(2027, 3, 15))["name"] == "Saudi Arabia"
    assert next_race(date(2027, 12, 13)) is None


def test_row_labels():
    rows = calendar_rows()
    assert len(rows) == 24
    assert rows[0]["Grand Prix"] == "Bahrain"
    assert rows[0]["Sprint"] == "Yes"
    assert rows[1]["Sprint"] == "No"


def test_ics_is_24_all_day_events_without_guessed_start_times():
    exported = calendar_ics()
    assert exported.startswith(b"BEGIN:VCALENDAR\r\n")
    assert exported.endswith(b"END:VCALENDAR\r\n")
    assert exported.count(b"BEGIN:VEVENT\r\n") == 24
    assert exported.count(b"DTSTART;VALUE=DATE:") == 24
    assert exported.count(b"DTSTAMP:") == 24
    assert b"DTSTART:2027" not in exported
    assert b"SUMMARY:F1 Bahrain Grand Prix (Sprint weekend)" in exported
    assert b"DTSTART;VALUE=DATE:20270312\r\n" in exported
    assert b"DTEND;VALUE=DATE:20270315\r\n" in exported
    assert all(len(line) <= 75 for line in exported.split(b"\r\n"))


def test_no_repeated_calendar_download_mutation():
    original = calendar_ics()
    assert calendar_ics() == original
    assert season_calendar()["preseason_test"]["end_date"] == "2027-02-27"


def test_checked_in_calendar_is_in_sync():
    from pathlib import Path
    exported = Path(__file__).resolve().parents[1] / "data" / "f1-2027-weekends.ics"
    assert exported.read_bytes() == calendar_ics()
