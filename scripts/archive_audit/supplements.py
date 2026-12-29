"""Independent structural checks for six additional sources. No inferred repairs."""

import math
import re
from collections import Counter
from datetime import date, datetime
from xml.etree import ElementTree

from . import ROOT, expect, open_db, read_json, rows, unique
from .mirrors import check_tables


def tum(root, history):
    folder = root / "02-TUM-Timing"
    links = root / "07-Links"
    races = unique(rows(links / "tum-races.csv"), lambda x: int(x["tum_id"]), "TUM event")
    drivers = unique(rows(links / "tum-drivers.csv"), lambda x: int(x["tum_driver_id"]), "TUM driver")
    expect((len(races), len(drivers)), (121, 45), "TUM dimensions")
    results = set(history.execute("SELECT raceId,driverId FROM results"))
    with open_db(folder / "TUM-2014-2019.sqlite") as db:
        # This upstream version names the absent 'race' table in one FK.
        issues = Counter((t, p) for t, _, p, _ in db.execute("PRAGMA foreign_key_check"))
        expect(issues, {("fcyphases", "race"): 136}, "TUM declared FK exception")
        matched = db.execute("SELECT count(*) FROM fcyphases c JOIN races r ON r.id=c.race_id").fetchone()
        expect(matched, (136,), "TUM verified caution parents")
        for rid, day in db.execute("SELECT id,date FROM races"):
            mapped = int(races[rid]["raceId"])
            expect(history.execute("SELECT date FROM races WHERE raceId=?", (mapped,)).fetchone(), (day,), rid)
        starters = set(db.execute("SELECT race_id,driver_id FROM starterfields"))
        translated = {(int(races[r]["raceId"]), int(drivers[d]["driverId"])) for r, d in starters}
        expect((len(starters), len(translated), len(translated - results)), (2479, 2479, 0), "TUM entrants")
        laps = db.execute("SELECT race_id,driver_id,lapno,laptime FROM laps")
        zero, timed = set(), 0
        for rid, driver, lap, elapsed in laps:
            expect((rid, driver) in starters, True, "TUM entry")
            if lap == 0:
                zero.add((rid, driver))
            else:
                expect(lap > 0 and elapsed > 0, True, "TUM duration")
                timed += 1
        expect((zero == starters, timed), (True, 131527), "TUM lap split")
        counts = check_tables(folder, db)
        expect(len(counts), 7, "TUM input tables")
    return dict(raw_table_rows=counts, starters=len(starters), timed=timed, broken_fk_declarations=1, affected=136, unjoined=0)


def entrants(folder):
    groups = unique(rows(folder / "entry-groups.csv"), lambda r: r["entry_group"], "entry group")
    drivers, original = Counter(), Counter()
    tests = 0
    for row in rows(folder / "drivers-and-cars.csv"):
        group = groups[row["entry_group"]]
        expect({k: row[k] for k in group}, group, "equipment")
        expect(all(row[k] for k in ("chassis_options", "engine_options", "tyre_brands")), True, "options")
        drivers[row["year"], row["driverId"]] += 1
        tests += int(row["test_driver"])
    # The pinned files have one plain driverId per association. Do not coerce
    # rounds to integers or promote a list of options into a race assignment.
    for file in (folder / "entrants").glob("*.yml"):
        for line in file.read_text(encoding="utf-8").splitlines():
            match = re.match(r"^\s*(?:-\s*)?driverId: (\S+)$", line)
            if match:
                original[file.stem, match[1]] += 1
    expect(original == drivers, True, "F1DB annual driver multiplicity")
    expect((len(groups), drivers.total(), tests), (1925, 3887, 193), "F1DB dimensions")
    return dict(groups=len(groups), drivers=drivers.total(), tests=tests)


def layouts(root):
    folder = root / "04-Layouts"
    meta = read_json(folder / "circuits.json")
    variants = {v["layoutId"]: (c["id"], v["seasons"]) for c in meta for v in c["layouts"]}
    index = unique(rows(folder / "layout-index.csv"), lambda r: r["layout_id"], "layout")
    expect((len(meta), len(variants), set(index) == set(variants)), (78, 160, True), "layout index")
    for name, r in index.items():
        expect((r["circuit_id"], r["seasons"]), variants[name], name)
        svg = ElementTree.parse(folder / r["file"]).getroot()
        expect(svg.tag.endswith("svg") and any(el.get("d") for el in svg.iter()), True, name)
    races = unique(rows(root / "07-Links/race-layouts.csv"), lambda r: r["raceId"], "race layout")
    expect(len(races), 1172, "layout links")
    gaps = []
    for race in races.values():
        if not race["layout_id"]:
            gaps.append((race["year"], race["circuitRef"]))
            continue
        venue, seasons = variants[race["layout_id"]]
        expect(venue, race["layout_circuit_id"], "venue")
        ranges = [s.split("-") for s in seasons.split(",")]
        expect(any(int(r[0]) <= int(race["year"]) <= int(r[-1]) for r in ranges), True, "layout year")
    expect(sorted(gaps), [("2024", "shanghai"), ("2025", "shanghai"), ("2026", "sepang")], "held layouts")
    expect([races[n]["layout_id"] for n in ("1045", "1046")], ["bahrain-1", "bahrain-3"], "variants")
    return dict(outlines=len(index), assigned=len(races)-len(gaps), withheld=gaps)


def geometry(root):
    folder = root / "05-Geometry"
    maps = folder / "maps"
    points = unique(read_json(maps / "f1-locations.json"), lambda r: r["id"], "venue")
    for name, kind in [("f1-locations", "Point"), ("f1-circuits", "LineString")]:
        parts = read_json(maps / (name + ".geojson"))["features"]
        items = unique(parts, lambda f: f["properties"]["id"], kind)
        expect((len(items), items.keys() == points.keys()), (40, True), "map IDs")
        for key, feature in items.items():
            obj = feature["geometry"]
            expect(obj["type"], kind, key)
            coords = obj["coordinates"]
            if kind == "Point":
                expect(coords, [points[key]["lon"], points[key]["lat"]], key)
                coords = [coords]
            else:
                expect(len(coords) >= 4 and coords[0] == coords[-1], True, key)
            expect(all(-180 <= x <= 180 and -90 <= y <= 90 for x, y in coords), True, key)
    flagged = {r["circuitRef"]: int(r["svg_metadata_offset_m"])
               for r in rows(root / "07-Links/map-centers.csv") if int(r["svg_metadata_offset_m"]) > 3000}
    expect(flagged, {"jeddah": 12696, "vegas": 7025}, "map framing")
    tracks = unique(rows(folder / "width-summary.csv"), lambda r: r["track"], "track")
    for name, summary in tracks.items():
        for source, column in (("tracks", "center_points"), ("racelines", "calculated_line_points")):
            data = list(rows(folder / source / (name + ".csv")))
            expect(len(data), int(summary[column]), name)
            expect(all(math.isfinite(float(v)) for r in data for v in r.values()), True, name)
            if source == "tracks":
                widths = [float(r["w_tr_left_m"]) + float(r["w_tr_right_m"]) for r in data]
                expect(min(widths) > 0, True, name)
                expect(round(sum(widths)/len(widths), 2), float(summary["estimated_mean_width_m"]), name)
    linked = sum(bool(t["venue_match_only"]) for t in tracks.values())
    expect((len(tracks), linked), (25, 21), "track links")
    return dict(geo_lines=len(points), offset_m=flagged, tracks=len(tracks), candidates=linked)


def calendar(folder, history):
    site = unique(read_json(ROOT / "data/calendar_2027.json")["races"], lambda r: r["round"], "calendar")
    archive = [(rid, date.fromisoformat(day), n) for rid, day, n in history.execute(
        "SELECT raceId,date,round FROM races WHERE year >= 2018")]
    weeks, times, differences, compared = Counter(), Counter(), [], 0
    for path in sorted(folder.glob("*.json")):
        season = int(path.stem)
        for race in read_json(path)["races"]:
            number = race["round"]
            weeks[season, number] += 1
            for key, stamp in race["sessions"].items():
                expect(datetime.fromisoformat(stamp).utcoffset().total_seconds(), 0, "UTC start")
                times[season, number, race["name"], key, stamp] += 1
            if season == 2027:
                for kind, field in [("gp", "race"), ("qualifying", "qualifying"), ("sprint", "sprint")]:
                    when = race["sessions"].get(kind)
                    expect(when, site[number].get(field + "_start_utc"), f"{number} {field}")
                    compared += int(bool(when))
                continue
            # A unique date candidate is a diagnostic only, never an automatic join.
            day = date.fromisoformat(race["sessions"]["gp"][:10])
            candidates = [(rid, n) for rid, d, n in archive if d.year == season and abs((d-day).days) <= 1]
            expect(len(candidates), 1, f"calendar {day}")
            rid, ref = candidates[0]
            if ref != number:
                differences.append(dict(season=season, calendar_name=race["name"], day=day.isoformat(),
                                        supplied_round=number, candidate_round=ref, candidate_race=rid))
    csv_times = Counter((int(r["season"]), int(r["round"]), r["race"], r["session"], r["published_start"])
                        for r in rows(folder / "sessions.csv"))
    expect(csv_times == times, True, "schedule CSV")
    expect([k for k, n in weeks.items() if n > 1], [(2024, 3)], "duplicate schedule rounds")
    mismatches = Counter(r["season"] for r in differences)
    expect(mismatches, {2018: 2, 2023: 19, 2024: 12}, "calendar round review")
    extra = sum(n for k, n in times.items() if k[0] == 2027) - compared
    expect((weeks.total(), times.total(), compared, extra), (220, 1098, 58, 62), "calendar totals")
    return dict(weekends=weeks.total(), starts=times.total(), round_review=dict(mismatches),
                shared_utc=compared, pending=extra), differences
