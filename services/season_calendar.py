"""Verified 2027 season data and simple calendar exports.

Calendar weekends and separately verified Grand Prix start times come from
official F1 sources and are maintained in data/calendar_2027.json.
The portable weekend iCalendar is intentionally all-day; timed Grand Prix starts
are displayed by the public Circuit Explorer using race_start_utc.
"""
from __future__ import annotations

from datetime import date, timedelta
from functools import lru_cache
import json
from pathlib import Path


CALENDAR_FILE = Path(__file__).resolve().parents[1] / "data" / "calendar_2027.json"


@lru_cache(maxsize=1)
def season_calendar() -> dict:
    """Load and check the human-reviewed 2027 calendar."""
    data = json.loads(CALENDAR_FILE.read_text(encoding="utf-8"))
    if data.get("season") != 2027:
        raise ValueError("Unexpected calendar season.")
    events = data.get("races")
    if not isinstance(events, list) or len(events) != 24:
        raise ValueError("Expected 24 official 2027 Grands Prix.")
    if [event.get("round") for event in events] != list(range(1, 25)):
        raise ValueError("Rounds must be 1 through 24, in order.")
    if sum(bool(event.get("sprint")) for event in events) != 10:
        raise ValueError("Expected 10 published Sprint weekends.")
    previous = date(2027, 1, 1)
    for event in events:
        start = date.fromisoformat(event["start_date"])
        end = date.fromisoformat(event["end_date"])
        if start.year != 2027 or end.year != 2027 or end < start or start <= previous:
            raise ValueError("Calendar weekend dates are invalid or out of order.")
        previous = end
    return data


def next_race(on_date: date | None = None) -> dict | None:
    """Return next upcoming or ongoing race; no guessed session start time."""
    today = on_date or date.today()
    return next(
        (race for race in season_calendar()["races"]
         if date.fromisoformat(race["end_date"]) >= today),
        None,
    )


def calendar_rows() -> list[dict]:
    """Friendly table rows for the dashboard and documentation."""
    return [{
        "Round": race["round"],
        "Grand Prix": race["name"],
        "Weekend": f'{date.fromisoformat(race["start_date"]):%d %b} – {date.fromisoformat(race["end_date"]):%d %b %Y}',
        "From": race["start_date"],
        "To": race["end_date"],
        "Sprint": "Yes" if race["sprint"] else "No",
    } for race in season_calendar()["races"]]


def _ical_escape(value: str) -> str:
    return (value.replace("\\", "\\\\")
                 .replace("\n", "\\n")
                 .replace(",", "\\,")
                 .replace(";", "\\;"))


def calendar_ics() -> bytes:
    """Generate a portable all-day .ics: no made-up F1 session times."""
    data = season_calendar()
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//F1 Race Intelligence//Season Calendar 2027//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Formula 1 2027 Weekends",
        "X-WR-CALDESC:Weekend dates only; session times may change.",
    ]
    for race in data["races"]:
        start = date.fromisoformat(race["start_date"])
        end_exclusive = date.fromisoformat(race["end_date"]) + timedelta(days=1)
        lines.extend([
            "BEGIN:VEVENT",
            "DTSTAMP:20261212T000000Z",
            f'UID:2027-f1-round-{race["round"]}@f1-race-intelligence',
            f'DTSTART;VALUE=DATE:{start:%Y%m%d}',
            f'DTEND;VALUE=DATE:{end_exclusive:%Y%m%d}',
            f'SUMMARY:{_ical_escape("F1 " + race["name"] + " Grand Prix" + (" (Sprint weekend)" if race["sprint"] else ""))}',
            f'DESCRIPTION:{_ical_escape("Official weekend dates only; session start times not included. Check " + data["source"])}',
            f'URL:{data["source"]}',
            "END:VEVENT",
        ])
    lines.append("END:VCALENDAR")
    # RFC 5545 line folding: limit UTF-8 lines to 75 octets. The next
    # physical line starts with a single space to indicate continuation.
    physical = []
    for line in lines:
        current = ""
        for char in line:
            if len((current + char).encode("utf-8")) > 75:
                physical.append(current)
                current = " "
            current += char
        physical.append(current)
    return ("\r\n".join(physical) + "\r\n").encode("utf-8")
