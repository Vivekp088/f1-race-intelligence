"""Build a licensed, read-only standings snapshot for the static GitHub Pages site.

One snapshot contains the most recently published driver and constructor
championship tables for each season, 2016 through the current UTC year.

Jolpica-F1 terms: https://github.com/jolpica/jolpica-f1/blob/main/TERMS.md
Data license: CC BY-NC-SA 4.0 (non-commercial use, attribution, share-alike).
Requests use a custom identifying User-Agent from the CI runner; visitors do
not make direct upstream API calls or receive tokens.

Usage:
    python scripts/fetch_standings.py --output dist/pages/data/standings.json
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import json
from pathlib import Path
import re
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

START_YEAR = 2016
BASE = "https://api.jolpi.ca/ergast/f1"
SOURCE = "https://github.com/jolpica/jolpica-f1"
LICENSE = "https://creativecommons.org/licenses/by-nc-sa/4.0/"
AGENT = "F1RaceIntelligence/0.4 (https://github.com/Vivekp088/f1-race-intelligence; noncommercial)"
IDENTIFIER = re.compile(r"^[a-z0-9][a-z0-9_]{0,60}$")


def text(value: object, maximum: int = 100) -> str:
    return str(value or "").strip()[:maximum]


def identifier(value: object) -> str:
    item = text(value, 61)
    if not IDENTIFIER.fullmatch(item):
        raise ValueError("Invalid provider driver/constructor identifier")
    return item


def natural(value: object, maximum: int = 2500) -> int:
    try:
        number = int(str(value))
    except (ValueError, TypeError) as exc:
        raise ValueError("Invalid provider position or wins") from exc
    if not 0 <= number <= maximum:
        raise ValueError("Provider integer is outside expected limits")
    return number


def points(value: object) -> float:
    try:
        result = Decimal(str(value))
    except InvalidOperation as exc:
        raise ValueError("Invalid provider points value") from exc
    if not result.is_finite() or not 0 <= result <= 5000:
        raise ValueError("Provider points are outside expected limits")
    return float(result)


def convert(payload: dict, year: int, kind: str) -> dict:
    """Normalize the latest *published* championship snapshot without inventing scores."""
    if kind not in {"drivers", "constructors"}:
        raise ValueError("Unknown standings kind")
    table = payload.get("MRData", {}).get("StandingsTable", {})
    if str(table.get("season")) != str(year):
        raise ValueError("Provider returned the wrong season")
    lists = table.get("StandingsLists", [])
    if not isinstance(lists, list) or len(lists) > 1:
        raise ValueError("Invalid championship listing structure")
    if not lists:
        return {"round": None, "rows": []}
    result = lists[0]
    round_number = natural(result.get("round"), 100)
    if round_number < 1:
        raise ValueError("Invalid published round")
    field = "DriverStandings" if kind == "drivers" else "ConstructorStandings"
    standings = result.get(field)
    if not isinstance(standings, list) or len(standings) > 100:
        raise ValueError("Invalid standings records")
    rows: list[dict] = []
    identities: set[str] = set()
    positions: set[int] = set()
    for item in standings:
        # Jolpica sometimes has a result with no official numerical position.
        # Preserve the entrant, but do not assign an invented championship rank.
        raw_position = item.get("position")
        pos = natural(raw_position, 150) if raw_position is not None else None
        if pos is not None:
            if pos < 1 or pos in positions:
                raise ValueError("Duplicate or invalid championship position")
            positions.add(pos)
        label = text(item.get("positionText"), 8)
        if pos is None and not re.fullmatch(r"[A-Za-z0-9-]{1,5}", label):
            label = "—"
        entry: dict = {
            "position": pos,
            "position_label": str(pos) if pos is not None else label,
            "points": points(item.get("points")),
            "wins": natural(item.get("wins"), 100) if item.get("wins") is not None else None,
        }
        if kind == "drivers":
            driver = item.get("Driver", {})
            driver_id = identifier(driver.get("driverId"))
            entry.update(
                id=driver_id,
                name=" ".join(filter(None, [
                    text(driver.get("givenName"), 70),
                    text(driver.get("familyName"), 70),
                ])),
                code=text(driver.get("code"), 5).upper(),
                teams=[
                    {"id": identifier(team.get("constructorId")), "name": text(team.get("name"), 100)}
                    for team in item.get("Constructors", [])
                ][:5],
            )
        else:
            team = item.get("Constructor", {})
            entry.update(id=identifier(team.get("constructorId")), name=text(team.get("name"), 100))
        if not entry.get("name") or entry["id"] in identities:
            raise ValueError("Invalid or repeated championship entrant")
        identities.add(entry["id"])
        rows.append(entry)
    if rows and not positions:
        raise ValueError("Provider returned no classified championship ranks")
    rows.sort(key=lambda row: (row["position"] is None, row["position"] if row["position"] is not None else 999))
    return {"round": round_number, "rows": rows}


def fetch_json(url: str, *, sleep=time.sleep) -> dict:
    """Retry short-lived provider failures; do not retry invalid JSON or wrong seasons."""
    for attempt in range(3):
        request = Request(url, headers={"User-Agent": AGENT, "Accept": "application/json"})
        try:
            with urlopen(request, timeout=18) as response:
                if response.status != 200:
                    raise ValueError("Unexpected standings HTTP response")
                data = json.load(response)
                if not isinstance(data, dict):
                    raise ValueError("Provider returned invalid standings JSON")
                return data
        except HTTPError as exc:
            if exc.code not in {429, 500, 502, 503, 504} or attempt == 2:
                raise
            hint = exc.headers.get("Retry-After") if exc.headers else None
            try:
                wait = min(12.0, max(1.0, float(hint))) if hint is not None else 2.0 * (attempt + 1)
            except ValueError:
                wait = 2.0 * (attempt + 1)
            sleep(wait)
        except (TimeoutError, URLError):
            if attempt == 2:
                raise
            sleep(2.0 * (attempt + 1))
    raise RuntimeError("Unreachable retry state")


def generate(*, start: int = START_YEAR, current: int | None = None,
             request=fetch_json, sleep=time.sleep) -> dict:
    current = current or datetime.now(timezone.utc).year
    if start != START_YEAR or current < start or current > datetime.now(timezone.utc).year + 1:
        raise ValueError("Invalid standings season window")
    results = {}
    for year in range(start, current + 1):
        season_data = {}
        for kind in ("drivers", "constructors"):
            slug = "driverstandings" if kind == "drivers" else "constructorstandings"
            url = f"{BASE}/{year}/{slug}.json?limit=100"
            value = convert(request(url), year, kind)
            if year < current and not value["rows"]:
                raise ValueError(f"Missing completed standings for {year} {kind}")
            season_data[kind] = value
            # Throttle proactively: fewer than four unauthenticated requests/s.
            sleep(0.4)
        results[str(year)] = season_data
    return {
        "schema_version": 1,
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "start_season": start,
        "current_season": current,
        "data_source": SOURCE,
        "data_license": LICENSE,
        "usage": "Non-commercial CC BY-NC-SA 4.0; driver and constructor standings after the last ingested round, not live timing.",
        "seasons": results,
    }


def write(snapshot: dict, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        json.dumps(snapshot, ensure_ascii=True, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    data = generate()
    write(data, args.output)
    print(f"Published sourced standings for {len(data['seasons'])} seasons, "
          f"2016–{data['current_season']}.")


if __name__ == "__main__":
    main()
