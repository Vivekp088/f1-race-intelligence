"""Enrich published Grands Prix with historical OpenF1 timing. No live credentials."""
from collections import defaultdict
from datetime import datetime
import json
from pathlib import Path
import sys
import time
from urllib.request import urlopen

if __package__:
    from .report_events import refresh_events
else:
    from report_events import refresh_events

API = "https://api.openf1.org/v1/"
LIMIT = 8_000_000
FIELDS = ("lap_duration", "duration_sector_1", "duration_sector_2", "duration_sector_3")


def fetch(query):
    with urlopen(API + query, timeout=10) as response:
        raw = response.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError("Oversized timing response")
    rows = json.loads(raw)
    if not isinstance(rows, list) or not all(isinstance(x, dict) for x in rows):
        raise ValueError("Invalid timing response")
    return rows


def race_sessions(rows, year):
    # F1DB uses the UTC race date. Some Saturday evening races start on Sunday UTC.
    by_date = defaultdict(list)
    for row in rows:
        if (row["year"] != year or row["session_name"] != "Race" or row["session_type"] != "Race"
                or row.get("is_cancelled")):
            continue
        day = datetime.fromisoformat(row["date_start"]).date()
        by_date[day.isoformat()].append(int(row["session_key"]))
    return {day: keys[0] for day, keys in by_date.items() if len(keys) == 1}


def ms(value):
    return round(value * 1000) if isinstance(value, (float, int)) and 0 < value < 86400 else None


def parse(report, session, kind, rows):
    """Keep only measured laps and stints for this classification, including lapped drivers."""
    drivers = {d["num"]: d for d in report["drivers"]}
    grouped = defaultdict(dict)
    for row in rows:
        if row["session_key"] != session:
            raise ValueError("Mixed timing sessions")
        number = row["driver_number"]
        if number not in drivers or not drivers[number]["laps"]:
            continue
        limit = drivers[number]["laps"]
        if kind == "laps":
            lap = int(row["lap_number"])
            if not 1 <= lap <= limit:
                continue
            start = row.get("date_start")
            stamp = round(datetime.fromisoformat(start).timestamp() * 1000) if start else None
            duration, *sectors = [ms(row.get(field)) for field in FIELDS]
            speeds = [v if isinstance(v, (int, float)) and 0 < v < 500 else None
                      for v in (row.get("i1_speed"), row.get("i2_speed"), row.get("st_speed"))]
            finish = stamp + duration if stamp and duration else None
            item = [lap, duration, *sectors, int(bool(row.get("is_pit_out_lap"))), finish, *speeds]
        else:
            lap, end = int(row["lap_start"]), min(int(row["lap_end"]), limit)
            if not 1 <= lap <= end:
                continue
            compound = row.get("compound") or "UNKNOWN"
            age = row.get("tyre_age_at_start")
            if not isinstance(compound, str) or not (age is None or isinstance(age, int) and age >= 0):
                raise ValueError("Invalid tire data")
            item = [lap, end, compound, age]
        if grouped[number].get(lap, item) != item:
            raise ValueError("Conflicting timing rows")
        grouped[number][lap] = item

    winner = report["drivers"][0]
    last = report["laps"]
    if kind == "laps":
        if not grouped[winner["num"]].get(last, [None, None])[1]:
            raise ValueError("Missing winner's final lap")
        # Check source identity independently of the event date and session key.
        bests = [(d["num"], d["fastest"]) for d in drivers.values() if d["fastest"]]
        if bests and not any(any(t[1] == best for t in grouped[num].values()) for num, best in bests):
            raise ValueError("No matching F1DB fastest laps")
    elif not any(t[1] == last for t in grouped[winner["num"]].values()):
        raise ValueError("Incomplete winner's stints")
    result = {}
    for num, data in grouped.items():
        ordered = [data[k] for k in sorted(data)]
        if kind == "stints" and any(a[1] >= b[0] for a, b in zip(ordered, ordered[1:])):
            raise ValueError("Overlapping stints")
        result[num] = ordered
    return result


def refresh(root, cache, get=fetch, pause=time.sleep):
    """Only request missing feeds. A delayed feed must not take standings offline."""
    cache.mkdir(parents=True, exist_ok=True)
    changed = False
    deadline = time.monotonic() + 130
    errors = (ValueError, TypeError, KeyError, OSError, OverflowError, AttributeError)

    def request(query):
        if time.monotonic() > deadline:
            raise TimeoutError("Refresh budget exhausted")
        pause(2.1)
        return get(query)

    def coverage(data, kind):
        return sum(len(rows) if kind == "laps" else sum(t[1] - t[0] + 1 for t in rows)
                   for rows in data.values())

    for year in json.loads((root / "seasons.json").read_text()):
        if year < 2027:
            continue
        directory = root / str(year)
        sessions = None
        for rnd, _ in reversed(json.loads((directory / "rounds.json").read_text())):
            path = directory / f"{rnd}.json"
            report = json.loads(path.read_text())
            key = cache / f"{year}-{rnd}-{report['date']}.json"
            saved = {}
            if key.exists():
                try:
                    saved = json.loads(key.read_text())
                    if not isinstance(saved, dict) or not isinstance(saved.get("session"), int):
                        saved = {}
                except errors:
                    saved = {}
            if "session" not in saved:
                if sessions is None:
                    try:
                        sessions = race_sessions(request(f"sessions?year={year}&session_name=Race"), year)
                    except errors as exc:
                        print(f"Session list unavailable: {exc}")
                        sessions = {}
                if report["date"] not in sessions:
                    print(f"No unique Grand Prix session for {report['date']}")
                    continue
                saved["session"] = sessions[report["date"]]
            session = saved["session"]
            updated = False
            for kind, field in (("laps", "times"), ("stints", "runs")):
                data = {}
                if kind in saved:
                    try:
                        data = parse(report, session, kind, saved[kind])
                    except errors:
                        del saved[kind]
                        updated = True
                # Revisit gaps, but never replace a richer snapshot with a partial response.
                if coverage(data, kind) < sum(d["laps"] for d in report["drivers"]):
                    try:
                        rows = request(f"{kind}?session_key={session}")
                        fresh = parse(report, session, kind, rows)
                        if coverage(fresh, kind) > coverage(data, kind):
                            saved[kind] = rows
                            updated = True
                            data = fresh
                    except errors as exc:
                        print(f"{year} round {rnd} {kind} unavailable: {exc}")
                if not data:
                    continue
                report["session"] = session
                for driver in report["drivers"]:
                    values = driver[field] = data.get(driver["num"], [])
                    if kind == "laps" and driver["fastest"]:
                        driver["fl"] = next((t[0] for t in values if t[1] == driver["fastest"]), None)
            if refresh_events(report, session, saved, request):
                updated = True
            if updated:
                key.write_text(json.dumps(saved, separators=(",", ":")))
                changed = True
            if "session" in report:
                path.write_text(json.dumps(report, separators=(",", ":"), allow_nan=False) + "\n")
    return changed


if __name__ == "__main__":
    import os
    changed = refresh(Path(sys.argv[1]), Path(sys.argv[2]))
    if os.getenv("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as stream:
            print(f"changed={str(changed).lower()}", file=stream)
