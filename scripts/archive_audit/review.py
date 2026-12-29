"""Additional checks against the frozen pack. Print aggregates and leave the baseline unchanged."""

import argparse
import json
from collections import Counter
from datetime import date
from pathlib import Path

from . import expect, open_db, pack_root, read_json, rows, unique, verify_pack, verify_site
from .supplements import calendar
from .timing import reconcile


def opening_totals(db, exceptions):
    """An internal arithmetic check only. Lap sums are not independent finishing evidence."""
    counts = Counter()
    deltas = Counter()
    for row in exceptions:
        if row["reason"] != "opening":
            continue
        driver = (row["race_id"], row["driver_id"])
        laps, finish, status = db.execute(
            "SELECT laps,milliseconds,statusId FROM results WHERE raceId=? AND driverId=?", driver
        ).fetchone()
        if finish is None:
            counts["absent_finish"] += 1
            continue
        if status != 1:
            counts["non_finisher_status"] += 1
            continue
        length, first, last, total = db.execute(
            """SELECT count(milliseconds),min(lap),max(lap),sum(milliseconds)
               FROM clean_laps WHERE raceId=? AND driverId=?""",
            driver,
        ).fetchone()
        expect((length, first, last), (laps, 1, laps), "complete timing for finish comparison")
        if finish == total:
            counts["exact"] += 1
        else:
            deltas[finish - total] += 1
            counts["different"] += 1
        if finish == total - row["archive_ms"] + row["site_ms"]:
            counts["exact_with_site_opening"] += 1
    expect(
        dict(counts),
        {"exact": 1087, "different": 74, "absent_finish": 637, "non_finisher_status": 3},
        "opening totals, including zero exact substitutions",
    )
    expect(dict(deltas), {5000: 39, 10000: 27, 15000: 3, 20000: 3, 30000: 2}, "finish minus timed sum")
    return {
        **counts,
        "exact_with_site_opening": counts["exact_with_site_opening"],
        "residual_ms": {str(k): n for k, n in deltas.items()},
    }


def check_exceptions(db, exceptions, patches):
    """Account for missing keys without moving a duration from one key to another."""
    by_key = unique(exceptions, lambda x: (x["race_id"], x["car"], x["lap"]), "exception")
    additions = {(r["session"], r["car"], r["lap"]) for r in patches if not r["existing"] and r["matches_archive"]}
    counts = Counter()
    for item in exceptions:
        race, car, lap = item["race_id"], item["car"], item["lap"]
        kind = item["reason"]
        if kind == "pack_only":
            if item["identity_missing"]:
                expect(car, None, "unlinked car")
                counts["unlinked"] += 1
            elif (item["session"], car, lap) in additions:
                counts["supplement"] += 1
            else:
                prior = by_key.get((race, car, lap - 1))
                expect((race, lap) in {(1112, 51), (1190, 22)}, True, "adjacent key event")
                expect(
                    prior is not None
                    and prior["reason"] == "later"
                    and prior["driver_id"] == item["driver_id"]
                    and prior["site_ms"] == item["archive_ms"],
                    True,
                    "previous site duration",
                )
                counts["same_duration_one_lap_earlier"] += 1
        elif kind == "site_only":
            if item["site_ms"] is not None:
                expect((race in (1188, 1190, 1191), car), (True, 51), "numeric site-only cohort")
                counts["site_only_numeric"] += 1
                continue
            (last,) = db.execute(
                """SELECT max(l.lap) FROM clean_laps l JOIN results r USING(raceId,driverId)
                   WHERE l.raceId=? AND r.number=?""",
                (race, str(car)),
            ).fetchone()
            # Some cars record no lap at all. Their first site row is also blank.
            expect(lap, (last or 0) + 1, "blank at end of timing")
            counts["site_only_blank"] += 1
        elif kind == "shared_null":
            if lap == 1:
                counts["blank_opening"] += 1
            else:
                prior = by_key[race, car, lap - 1]
                expect(prior["reason"], "later", "shared blank follows difference")
                if prior["site_ms"] == prior["archive_ms"] + item["archive_ms"]:
                    counts["previous_site_equals_two_laps"] += 1
                else:
                    counts["other_restart_blank"] += 1
    expect(
        dict(counts),
        dict(
            unlinked=182,
            supplement=446,
            same_duration_one_lap_earlier=15,
            site_only_numeric=182,
            site_only_blank=307,
            blank_opening=49,
            previous_site_equals_two_laps=1,
            other_restart_blank=1,
        ),
        "exception cohorts",
    )
    return dict(counts)


def review_rounds(db, differences):
    """Require a single name and date candidate, never use the disputed round to select a race."""
    names = {"Mexican": "Mexico City", "Brazilian": "São Paulo"}
    counts = Counter()
    seen = set()
    for row in differences:
        supplied = row["calendar_name"].removesuffix(" Grand Prix")
        day = date.fromisoformat(row["day"])
        matches = []
        for race, name, when, number in db.execute(
            "SELECT raceId,name,date,round FROM races WHERE year=?", (row["season"],)
        ):
            delta = (day - date.fromisoformat(when)).days
            event = name.removesuffix(" Grand Prix")
            if abs(delta) <= 1 and (event == supplied or event == names.get(supplied)):
                matches.append((race, number, event, delta))
        expect(len(matches), 1, "unique event and date")
        race, number, event, delta = matches[0]
        expect((race, number), (row["candidate_race"], row["candidate_round"]), "calendar candidate")
        expect(race not in seen, True, "calendar reused a race")
        seen.add(race)
        counts["exact_date" if delta == 0 else "date_offset"] += 1
        counts["same_name" if event == supplied else "name_alias"] += 1
        if delta:
            expect((race, delta), (1142, 1), "Las Vegas date offset")
    expect(dict(counts), dict(exact_date=32, date_offset=1, same_name=29, name_alias=4), "round diagnostics")
    return dict(counts)


def framing(root):
    """Verify framing against the actual circuit line independently of the SVG metadata point."""
    features = read_json(root / "05-Geometry/maps/f1-circuits.geojson")["features"]
    lines = unique(features, lambda f: f["properties"]["id"], "line")
    checked = []
    for row in rows(root / "07-Links/map-centers.csv"):
        if row["circuitRef"] not in ("vegas", "jeddah"):
            continue
        lon, lat = zip(*lines[row["geo_id"]]["geometry"]["coordinates"])
        for axis, coords in [("lat", lat), ("lon", lon)]:
            middle = (min(coords) + max(coords)) / 2
            expect(abs(middle - float(row["line_box_mid_" + axis])) <= 0.00000051, True, "bounding box")
        checked.append(row["circuitRef"])
    expect(sorted(checked), ["jeddah", "vegas"], "reviewed line extents")
    return len(checked)


def review(root):
    verify_pack(root)
    verify_site()
    with open_db(root / "01-RaceData/Race-History.sqlite") as db:
        _, _, _, exceptions, patches = reconcile(root, db)
        _, differences = calendar(root / "06-Calendar", db)
        return {
            "opening": opening_totals(db, exceptions),
            "missing": check_exceptions(db, exceptions, patches),
            "calendar": review_rounds(db, differences),
            "map_bounds_checked": framing(root),
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path)
    args = parser.parse_args()
    with pack_root(args.pack) as root:
        print(json.dumps(review(root), indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
