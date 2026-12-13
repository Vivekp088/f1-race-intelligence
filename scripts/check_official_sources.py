"""Advisory checks for changes in published F1 calendar and FIA pages.

This checker DOES NOT change race dates or copy regulation PDFs. A provider
can block automation or change markup; those cases are reported as uncertain
rather than silently reinterpreting the official calendar.
"""
from __future__ import annotations

from datetime import date
from html.parser import HTMLParser
import json
import os
from pathlib import Path

import requests

from services.season_calendar import season_calendar


class VisibleText(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.hidden = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in ("script", "style", "noscript", "svg"):
            self.hidden += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "noscript", "svg"):
            self.hidden = max(self.hidden - 1, 0)

    def handle_data(self, data: str) -> None:
        if not self.hidden:
            self.parts.append(data)


def find_missing_races(html: str, names: list[str]) -> list[str]:
    parser = VisibleText()
    parser.feed(html)
    text = " ".join(parser.parts).casefold()
    return [name for name in names if name.casefold() not in text]


def expected_weekend(race: dict) -> str:
    """The human-visible weekend label used by Formula1.com's calendar."""
    start = date.fromisoformat(race["start_date"])
    end = date.fromisoformat(race["end_date"])
    if start.month == end.month:
        return f"{start:%d} - {end:%d %b}"
    return f"{start:%d %b} - {end:%d %b}"


def missing_weekends(html: str, races: list[dict]) -> list[str]:
    parser = VisibleText()
    parser.feed(html)
    normalized = " ".join(" ".join(parser.parts).split()).casefold()
    return [f'{race["name"]} ({expected_weekend(race)})' for race in races
            if expected_weekend(race).casefold() not in normalized]


def check_sources() -> dict:
    source = season_calendar()
    results: list[dict] = []
    needs_review = False
    sources = [
        ("Formula 1 calendar", source["source"]),
        ("FIA regulations", "https://www.fia.com/regulations/category/110"),
    ]
    for name, url in sources:
        try:
            response = requests.get(
                url,
                timeout=22,
                headers={"User-Agent": "F1RaceIntelligence-SourceReview/1.0"},
            )
            response.raise_for_status()
            if name == "Formula 1 calendar":
                missing = find_missing_races(response.text, [r["name"] for r in source["races"]])
                missing_dates = missing_weekends(response.text, source["races"])
                # Avoid alerts if the provider changed the entire page layout,
                # blocked scraping or stopped rendering human-readable dates.
                if len(missing) > 4 or len(missing_dates) > 4:
                    results.append({
                        "source": name, "state": "UNVERIFIED",
                        "detail": "Not enough published race names/dates could be extracted reliably.",
                    })
                elif missing or missing_dates:
                    needs_review = True
                    changes = (["Race names: " + ", ".join(missing)] if missing else [])
                    changes += (["Weekend dates: " + ", ".join(missing_dates)] if missing_dates else [])
                    results.append({"source": name, "state": "REVIEW", "detail": "; ".join(changes)})
                else:
                    results.append({
                        "source": name, "state": "OK",
                        "detail": "All 24 race names and weekend dates matched.",
                    })
            elif "2027" not in response.text:
                results.append({"source": name, "state": "UNVERIFIED", "detail": "2027 rulebook text not found in page response."})
            else:
                results.append({"source": name, "state": "OK", "detail": "FIA 2027 documents page is reachable."})
        except requests.RequestException as error:
            results.append({"source": name, "state": "UNVERIFIED", "detail": f"Cannot retrieve source: {type(error).__name__}."})
    return {"checked_calendar_version": source["verified_on"], "needs_review": needs_review, "results": results}


def main() -> int:
    result = check_sources()
    print(json.dumps(result, indent=2))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        lines = [
            "# 2027 official-source review",
            "",
            f"Calendar last manually checked: {result['checked_calendar_version']}.",
            "",
            "| Publisher | Result | Notes |",
            "| --- | --- | --- |",
        ]
        for record in result["results"]:
            lines.append(f"| {record['source']} | {record['state']} | {record['detail']} |")
        lines.extend(["", "This job does not rewrite verified dates or official rules."])
        Path(summary).open("a", encoding="utf-8").write("\n".join(lines) + "\n")
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        Path(output).open("a", encoding="utf-8").write(
            "needs_review=" + ("true" if result["needs_review"] else "false") + "\n"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
