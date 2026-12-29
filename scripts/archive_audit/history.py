"""Verify the cleaned history and individual event exports without importing site code."""

import csv
import gzip
import json
from collections import Counter
from itertools import groupby, zip_longest

from . import expect, read_json, rows, unique
from .mirrors import check_tables


def partition(raw):
    """For one race, keep one identical copy or hold every variant of a disputed key."""
    grouped = {}
    for driver, lap, position, clock, ms in raw:
        grouped.setdefault((driver, lap), []).append((position, clock, ms))
    clean, conflicts = {}, {}
    for key, versions in grouped.items():
        if len(set(versions)) > 1:
            conflicts[key] = versions
        else:
            clean[key] = versions[0]
    return clean, conflicts


def validate_ids(db):
    for name, in db.execute("SELECT name FROM sqlite_master WHERE type='table'"):
        columns = {row[1] for row in db.execute(f'PRAGMA table_info("{name}")')}
        for key, parent in [("raceId", "races"), ("driverId", "drivers"), ("constructorId", "constructors"),
                            ("statusId", "status"), ("circuitId", "circuits")]:
            if key not in columns:
                continue
            missing = db.execute(f'SELECT COUNT(*) FROM "{name}" WHERE {key} NOT IN (SELECT {key} FROM {parent})')
            expect(missing.fetchone()[0], 0, f"{name}.{key} orphan")
            nulls = db.execute(f'SELECT COUNT(*) FROM "{name}" WHERE {key} IS NULL').fetchone()[0]
            expect(nulls, 2 if (name, key) == ("sprint_results", "statusId") else 0, f"{name}.{key} null")
    repeats = db.execute("SELECT COUNT(*) FROM (SELECT raceId,driverId FROM results GROUP BY 1,2 HAVING COUNT(*)>1)")
    expect(repeats.fetchone()[0], 85, "historic multiple entries")
    expect(db.execute("SELECT COUNT(*) FROM results").fetchone()[0], 27744, "result IDs")


def compare_lap_file(path, records):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream)
        expect(next(reader), ["raceId", "driverId", "lap", "position", "time", "milliseconds"], path.name)
        for number, (line, record) in enumerate(zip_longest(reader, records), 2):
            if record is None or line != list(map(str, record)):
                raise ValueError(f"{path.name}: row {number} differs from SQLite")


def exports(root, db):
    """Cross-check each table in every race file against the read-only database."""
    folder = root / "by-race"
    index = unique(read_json(folder / "index.json")["races"], lambda x: x["raceId"], "race")
    coverage = unique(rows(root / "coverage.csv"), lambda r: int(r["raceId"]), "coverage")
    expect(len(index), 1172, "events")
    expect(coverage.keys() == index.keys(), True, "coverage IDs")
    # Other tables are small. Read once rather than scanning every table 1,172 times.
    tables = ("results", "qualifying", "sprint_results", "pit_stops", "driver_standings",
              "constructor_standings", "event_index")
    counts, source = Counter(), {}
    canonical = None
    for race, year, rnd, date, circuit, name in db.execute("SELECT raceId,year,round,date,circuitId,name FROM races"):
        rec = index[race]
        relative = f"{year}/{rnd:02d}.json.gz"
        expect(rec["file"], relative, f"race {race} path")
        file = folder / relative
        expect(file.stat().st_size, rec["bytes"], relative)
        with gzip.open(file) as stream:
            bundle = json.load(stream)
        header = bundle["race"]
        expect([header[k] for k in ("raceId", "year", "round", "date", "circuitId", "name")],
               [race, year, rnd, date, circuit, name], relative)
        expect(all(rec[k] == v for k, v in header.items()), True, f"index {relative}")
        columns = bundle["columns"]
        if canonical is None:
            canonical = columns
            expect(set(columns), {*tables, "clean_laps"}, "event tables")
            expect(columns["clean_laps"], ["driverId", "lap", "position", "milliseconds"], "lap schema")
            for table in tables:
                fields = columns[table]
                known = {r[1] for r in db.execute(f"PRAGMA table_info({table})")}
                expect(set(fields) <= known, True, table)
                sql = f"SELECT raceId,{','.join(fields)} FROM {table} ORDER BY raceId"
                source[table] = {k: Counter(v[1:] for v in rs) for k, rs in groupby(db.execute(sql), lambda r: r[0])}
        expect(columns, canonical, relative)
        expect(set(bundle["data"]), set(columns), relative)
        for table in tables:
            encoded = Counter(tuple(v) for v in bundle["data"][table])
            expect(encoded == source[table].pop(race, Counter()), True, f"{relative} {table}")
        laps = bundle["data"]["clean_laps"]
        observed = Counter(map(tuple, laps))
        query = "SELECT driverId,lap,position,milliseconds FROM clean_laps WHERE raceId=?"
        expect(observed == Counter(db.execute(query, (race,))), True, relative + " clean laps")
        expect((len(laps), rec["laps"]), (int(coverage[race]["clean_laps"]),) * 2, relative + " coverage")
        counts["events"] += 1
        counts["timed_events"] += bool(laps)
        counts["retained"] += len(laps)
    expect(any(source.values()), False, "unexported records")
    expect(dict(counts), {"events": 1172, "timed_events": 815, "retained": 890370}, "event totals")
    return counts


def history(root, db):
    validate_ids(db)
    counts = check_tables(root / "raw", db)
    expect(len(counts), 17, "RaceData input tables")
    for table, filename in [("clean_laps", "clean_laps"),
                            ("lap_conflicts", "lap_conflicts")]:
        compare_lap_file(root / (filename + ".csv"), db.execute(f"SELECT * FROM {table}"))
    totals = Counter()
    for race, in db.execute("SELECT raceId FROM races"):
        params = (race,)
        cols = "driverId,lap,position,time,milliseconds"
        raw = list(db.execute(f"SELECT {cols} FROM lap_times WHERE raceId=?", params))
        kept, held = partition(raw)
        view = Counter(db.execute(f"SELECT {cols} FROM clean_laps WHERE raceId=?", params))
        conflicts = Counter(db.execute(f"SELECT {cols} FROM lap_conflicts WHERE raceId=?", params))
        expect(view == Counter(k + v for k, v in kept.items()), True, f"clean keys {race}")
        expect(conflicts == Counter(k + v for k, vs in held.items() for v in vs), True, f"held variants {race}")
        expect(all(ms > 0 and lap > 0 for _, lap, _, _, ms in raw), True, f"timing units {race}")
        totals.update(raw=len(raw), exact_repeats=len(raw) - len(kept) - conflicts.total(),
                      disputed_keys=len(held), held_rows=conflicts.total())
    expect(dict(totals), dict(raw=892621, exact_repeats=1707, disputed_keys=272, held_rows=544), "lap partition")
    totals.update(exports(root, db))
    totals.update(results=27744, repeated_result_keys=85, null_sprint_status=2)
    return dict(totals, raw_table_rows=counts)
