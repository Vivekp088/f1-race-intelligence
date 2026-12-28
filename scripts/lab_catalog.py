"""Offline, attributed F1DB teaching extracts. No runtime package downloads."""

import csv
from collections import defaultdict
import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile

from .season_cars import DIGEST, SOURCE

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def read_csv(archive, filename):
    handle = archive.extractfile("package/data/f1db-" + filename + ".csv")
    with io.TextIOWrapper(handle, encoding="utf-8-sig") as text:
        yield from csv.DictReader(text)


def engines(archive):
    names = {r["id"]: r["name"] for r in read_csv(archive, "constructors")}
    cars = {r["id"]: r["fullName"] for r in read_csv(archive, "chassis")}
    motors = {r["id"]: r for r in read_csv(archive, "engines")}
    joins = ["year", "entrantId", "constructorId", "engineManufacturerId"]
    options = defaultdict(set)
    for r in read_csv(archive, "seasons-entrants-engines"):
        options[tuple(r[k] for k in joins)].add(r["engineId"])
    by_car = defaultdict(set)
    for r in read_csv(archive, "seasons-entrants-chassis"):
        key = int(r["year"]), names[r["constructorId"]], cars[r["chassisId"]]
        by_car[key].update(options[tuple(r[k] for k in joins)])
    result = {}
    for row in json.loads((DATA / "season-cars.json").read_bytes()):
        y = row["year"]
        ids = by_car[y, row["team"], row["car"]]
        result[y] = [[motors[i][c] or None for c in ["fullName", "capacity", "configuration", "aspiration"]]
                     for i in sorted(ids)]
    return result


def weekends(archive):
    """Add only the columns needed for scoring, matching and pre-event features."""
    drivers = {r["id"]: r for r in read_csv(archive, "drivers")}
    teams = {r["id"]: r["name"] for r in read_csv(archive, "constructors")}
    text = (ROOT / "site/assets/catalogue.js").read_text(encoding="utf-8")
    races, _ = json.JSONDecoder().raw_decode(text.split("window.raceCatalogue=")[1])
    lookup = {(r["year"], r["round"]): r for r in races}
    meta, events = {}, {}
    for r in read_csv(archive, "races"):
        year, rnd = int(r["year"]), int(r["round"])
        if not 2023 <= year <= 2026:
            continue
        course = lookup[year, rnd]
        if course["date"] != r["date"]:
            raise ValueError("Race identity mismatch")
        events[r["id"]] = dict(year=year, round=rnd, date=r["date"], session=course["id"],
                               venue=course["city"], results=[], sprint=[], totals={})
    qualifying = {}
    for kind in ("qualifying-results", "driver-standings", "sprint-race-results", "race-results"):
        for r in read_csv(archive, "races-" + kind):
            event = events.get(r["raceId"])
            if not event:
                continue
            driver = drivers[r["driverId"]]
            code = driver["abbreviation"]
            meta[code] = driver["name"]
            pos = int(r["positionNumber"]) if r["positionNumber"] else None
            if kind == "qualifying-results":
                qualifying[r["raceId"], code] = (pos, [int(r[k]) if r[k] else None
                                                       for k in ("q1Millis", "q2Millis", "q3Millis")])
                continue
            points = float(r["points"] or 0)
            if kind == "driver-standings":
                event["totals"][code] = points
            elif kind == "sprint-race-results":
                event["sprint"].append([code, pos or r["positionText"], points])
            else:
                team = teams[r["constructorId"]]
                qual, segments = qualifying.get((r["raceId"], code), (None, [None] * 3))
                grid = int(r["gridPositionNumber"]) if r["gridPositionNumber"] else None
                event["results"].append([code, team, pos or r["positionText"], points,
                                         int(r["fastestLap"] == "true"), grid, qual, *segments])
    return dict(drivers=meta, events=list(events.values()))


def conditions(directory):
    """Import from an authorized local TracingInsights-Archive/2025 checkout."""
    from datetime import datetime, timezone
    from .bahrain_tires import REVISION
    events = []
    for name, rnd, pairs in (("Australian", 1, ["NOR PIA", "VER LAW", "RUS ANT", "LEC HAM"]),
                             ("Bahrain", 4, ["PIA NOR", "VER TSU", "RUS ANT", "LEC HAM"])):
        drivers = {}
        for code in " ".join(pairs).split():
            data = (directory / (name + " Grand Prix/Race") / code / "laptimes.json").read_bytes()
            a = json.loads(data)
            n = len(a["lap"])
            if a["lap"] != list(range(1, n + 1)) or a["drv"] != [code] * n:
                raise ValueError("Mismatched driver or lap identity")
            samples = []
            for i in range(n):
                def value(k, index=i, source=a):
                    v = source[k][index]
                    return None if v == "None" else v
                stamp = datetime.fromisoformat(value("lSD")).replace(tzinfo=timezone.utc)
                start = round(stamp.timestamp() * 1000)
                offset = round((value("wT") - value("lST")) * 1000) if value("wT") is not None else None
                ms = round(value("time") * 1000) if value("time") else None
                weather = [value(k) for k in ("wAT", "wTT", "wWS", "wWD", "wR")]
                flags = []
                if value("pin") is not None or value("pout") is not None:
                    flags.append("pit")
                if value("status") != "1":
                    flags.append("flag")
                if not value("iacc") or value("del") or not ms or not i:
                    flags.append("timing")
                samples.append([i + 1, start, ms, value("compound"), value("life"), value("fresh"),
                                value("pos"), ",".join(flags), offset, *weather])
            drivers[code] = dict(samples=samples, digest=hashlib.sha256(data).hexdigest())
        events.append(dict(round=rnd, name=name, pairs=[p.split() for p in pairs], drivers=drivers))
    out = dict(credit="Adapted from TracingInsights-Archive/2025 · Apache 2.0", revision=REVISION, events=events)
    (DATA / "lab-conditions.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n",
                                             encoding="utf-8")



def save(filename, rows):
    header = dict(credit="Adapted from F1DB contributors · v2026.23.0 · CC BY 4.0", url=SOURCE, digest=DIGEST)
    (DATA / filename).write_text(json.dumps(dict(**header, rows=rows), ensure_ascii=False,
                                          separators=(",", ":")) + "\n", encoding="utf-8")


def main(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected the pinned F1DB v2026.23.0 archive")
    with tarfile.open(source) as archive:
        save("lab-engines.json", engines(archive))
        save("lab-weekends.json", weekends(archive))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
    if len(sys.argv) > 2:
        conditions(Path(sys.argv[2]))
