"""Regenerate the checked-in iCalendar from reviewed data/calendar_2027.json."""
from pathlib import Path
from services.season_calendar import calendar_ics, season_calendar

OUTPUT = Path(__file__).resolve().parents[1] / "data" / "f1-2027-weekends.ics"


def main() -> int:
    verified = season_calendar()
    content = calendar_ics()
    OUTPUT.write_bytes(content)
    print(
        f"Updated {OUTPUT.name} for {verified['season']} "
        f"({len(verified['races'])} Grands Prix)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
