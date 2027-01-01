"""Build pit-times.json for the replay archive, separately from the site build.

Download f1db-csv.zip from https://github.com/f1db/f1db/releases/tag/v2026.23.0
and run python scripts/prepare_pit_times.py --csv f1db-csv.zip --cache /tmp/pits --fetch.
Omit --fetch for a fully offline rebuild from the same cache. Use --check to compare.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import math
import time
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

SITE = Path(__file__).resolve().parents[1] / "site"
ASSETS = SITE / "assets"
OUTPUT = ASSETS / "pit-times.json"
PIN = "4507ecb6ccdaba59a65432bcf2645bee9473a5d7ee04e70295c420a57a353780"
# The race name can identify a different country from the actual circuit.
# Keep the OpenF1 keys in lapLayouts + archiveLayouts order, as in ghost.js.
KEYS = (63, 149, 10, 46, 49, 151, 23, 22, 75, 2, 19, 7, 4, 39, 153, 144, 5, 61, 9, 65, 14, 152, 150, 70, 6, 15, 55, 12)
CIRCUITS = (
    "bahrain", "jeddah", "melbourne", "suzuka", "shanghai", "miami", "montreal",
    "monaco", "portimao", "silverstone", "spielberg", "spa-francorchamps",
    "hungaroring", "monza", "madring", "baku", "istanbul", "marina-bay", "austin",
    "mexico-city", "interlagos", "las-vegas", "lusail", "yas-marina", "imola",
    "catalunya", "zandvoort", "sepang",
)
LEGACY = [(2021, 3, 8), (2021, 16, 16)]
SOURCES = {
    "events": ["year", "round", "layoutIndex"],
    "sessions": ["lap", "stationarySeconds", "laneSeconds"],
    "visits": "Laps and total lane times adapted from F1DB v2026.23.0 contributors (CC BY 4.0). "
              "Lane times include any service and can include race suspensions.",
    "f1db": "https://github.com/f1db/f1db/releases/tag/v2026.23.0",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "stationary": "OpenF1 stop_duration from the 2024 US GP through 2025 and via the archived "
                  "2026 race reports. Matched within the same session and driver by lane time. "
                  "Null means unconfirmed, including possible drive-throughs.",
    "openf1": "https://openf1.org/docs/#pit",
}


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def js_data(file, name):
    text = (ASSETS / file).read_text(encoding="utf-8")
    value = text.split("window." + name, 1)[1].split("=", 1)[1]
    return json.JSONDecoder().raw_decode(value.lstrip())[0]


def read_db(path):
    require(hashlib.sha256(path.read_bytes()).hexdigest() == PIN, "Expected F1DB v2026.23.0 CSV")
    lineups = defaultdict(dict)
    lanes = defaultdict(dict)
    with ZipFile(path) as archive:
        def rows(table):
            with archive.open(f"f1db-{table}.csv") as stream:
                yield from csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig"))

        codes = {row["id"]: row["abbreviation"] for row in rows("drivers")}
        events = {(int(row["year"]), int(row["round"])): row for row in rows("races")}
        for row in rows("races-race-results"):
            if int(row["year"]) >= 2021:
                lineups[row["raceId"]][int(row["driverNumber"])] = codes[row["driverId"]]
        for row in rows("races-pit-stops"):
            if int(row["year"]) < 2021:
                continue
            race = row["raceId"]
            code = lineups[race][int(row["driverNumber"])]
            lap, ms = int(row["lap"]), int(row["timeMillis"])
            require(code == codes[row["driverId"]] and lap > 0 and ms > 0, row)
            require((code, lap) not in lanes[race], f"Duplicate F1DB pit visit {row}")
            lanes[race][code, lap] = ms
    return events, lineups, lanes


def observations(race, lineup, cache, fetch):
    year, number, session = race["year"], race["round"], race["id"]
    if year == 2026:
        path = SITE / "season" / "reports" / f"{number}.json"
        report = json.loads(path.read_text(encoding="utf-8"))
        require((report["session"], report["round"], report["date"]) == (session, number, race["date"]), path)
        for driver in report["drivers"]:
            code = lineup[int(driver["num"])]
            require(code == driver["code"], f"Driver mismatch in {path}")
            for lap, stationary, lane, *_ in driver["stops"]:
                yield code, lap, stationary, lane
    elif (2024, 19) <= (year, number) <= (2025, 24):
        path = cache / f"{session}-pit.json"
        if not path.exists() and fetch:
            time.sleep(1.5)  # Serial, below OpenF1's public request limits.
            with urlopen(f"https://api.openf1.org/v1/pit?session_key={int(session)}", timeout=30) as stream:
                raw = stream.read(512_000)
        else:
            raw = path.read_bytes()
        records = json.loads(raw)
        require(records and all(row["session_key"] == session and row["meeting_key"] == race["meeting"]
                                for row in records), f"Wrong or empty OpenF1 feed for {session}")
        for record in records:
            yield (lineup[record["driver_number"]], record["lap_number"],
                   record["stop_duration"], record["lane_duration"])
        if not path.exists():
            cache.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)


def reconcile(session, lanes, feed, audit):
    # A lane passage is not proof of a stop. Some recordings also include
    # pit-lane starts and safety car diversions. Only index F1DB visits.
    boxes = {}
    seen = set()
    for code, lap, stationary, lane in feed:
        require((code, lap) not in seen, f"Duplicate OpenF1 visit {session} {code} L{lap}")
        seen.add((code, lap))
        if stationary is None:
            audit["untimed"] += 1
            continue
        require(lane and math.isfinite(lane) and 0 < stationary < lane, (session, code, lap, stationary, lane))
        ms = round(lane * 1000)
        target = code, lap
        if abs(lanes.get(target, 0) - ms) > 1:
            # Melbourne 2026 has mislabeled laps. Reconcile only if the precise
            # lane duration uniquely identifies a visit by this driver.
            exact = [key for key, value in lanes.items() if key[0] == code and value == ms]
            if len(exact) != 1:
                audit["unmatched"] += 1
                print(f"Unmatched OpenF1: {session} {code} L{lap}, stationary {stationary}, lane {lane}")
                continue
            target = exact[0]
            audit["realigned"] += 1
            print(f"Matched by duration: {session} {code} L{lap} -> L{target[1]} ({lane})")
        require(target not in boxes, f"Ambiguous OpenF1 stop {session} {target}")
        boxes[target] = stationary
    audit["lane"] += len(lanes)
    audit["stationary"] += len(boxes)
    result = defaultdict(list)
    for (code, lap), ms in sorted(lanes.items()):
        result[code].append([lap, boxes.get((code, lap)), ms / 1000])
    return dict(result)


def build(args):
    races = js_data("catalogue.js", "raceCatalogue")
    layouts = js_data("layouts.js", "lapLayouts") + js_data("reference.js", "archiveLayouts")
    require(len(layouts) == len(KEYS) == len(CIRCUITS), "Layout count changed")
    events, lineups, lanes = read_db(args.csv)
    sessions, index = {}, {}
    audit = Counter()
    archive = [race for race in races if 2023 <= race["year"] <= 2026]
    archive.extend({"year": y, "round": n, "key": KEYS[i], "id": f"{y}-{n}"} for y, n, i in LEGACY)
    for race in archive:
        year, number, session = race["year"], race["round"], str(race["id"])
        layout = KEYS.index(race["key"])
        event = events[year, number]
        require(session not in sessions and event["circuitId"] == CIRCUITS[layout], (session, event["circuitId"]))
        lineup = lineups[event["id"]]
        if year != 2021:
            require(event["date"] == race["date"], f"Date mismatch for {session}")
            require(lineup == {d[1]: d[0] for d in race["drivers"]}, f"Lineup mismatch for {session}")
        feed = observations(race, lineup, args.cache, args.fetch)
        sessions[session] = reconcile(session, lanes[event["id"]], feed, audit)
        index[session] = [year, number, layout]

    expected = {key for key in events if 2023 <= key[0] <= 2026} | {(y, n) for y, n, _ in LEGACY}
    require({(y, n) for y, n, i in index.values()} == expected and len(index) == len(expected), "Incomplete archive")
    for i, layout in enumerate(layouts):
        matching = [key for key, (y, n, j) in index.items() if i == j and y == layout["year"]]
        require(len(matching) == 1, f"Ambiguous reference race for layout {i}")
        visits = sessions[matching[0]].get(layout["driver"], ())
        require(any(row[0] == layout["stop"] for row in visits), f"Missing reference visit for layout {i}")
    print(f"{len(index)} events, {len(layouts)} reference visits, {dict(audit)}")
    return {"sources": SOURCES, "events": index, "sessions": sessions}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, required=True, help="Pinned F1DB CSV zip")
    parser.add_argument("--cache", type=Path, required=True, help="External OpenF1 cache directory")
    parser.add_argument("--fetch", action="store_true", help="Fetch missing OpenF1 sessions")
    parser.add_argument("--check", action="store_true", help="Compare without changing pit-times.json")
    args = parser.parse_args()
    content = (json.dumps(build(args), separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")
    if args.check:
        require(OUTPUT.read_bytes() == content, "Stale pit-times.json")
    else:
        OUTPUT.write_bytes(content)


if __name__ == "__main__":
    main()
