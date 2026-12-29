"""Optional Race Studio extension. No research database or network in the build."""

from __future__ import annotations

import csv
import gzip
import hashlib
import io
import json
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

if __package__:
    from . import race_context
    from .history_inputs import digest, expect, site_data, unique, verify_site
else:
    import race_context
    from history_inputs import digest, expect, site_data, unique, verify_site

ROOT = Path(__file__).resolve().parents[1]
VERSION = "v2026.23.0"
RELEASE = f"https://github.com/f1db/f1db/releases/download/{VERSION}/f1db-csv.zip"
PIN = "4507ecb6ccdaba59a65432bcf2645bee9473a5d7ee04e70295c420a57a353780"
FOLDER = "history-v1-4507ecb6"
BUDGET = 20_480
SCHEMAS = {
    "season": {"v", "year", "events", "lookup"},
    "names": {"v", "year", "drivers", "teams"},
    "event": {
        "v",
        "year",
        "round",
        "date",
        "name",
        "place",
        "layout",
        "km",
        "turns",
        "laps",
        "session",
        "rows",
        "timing",
    },
}
# Printed lap labels are ambiguous around these interruptions. Never shift a time
# into an adjacent lap or use the sum of two laps in a single-lap comparison.
HOLD = {
    9157: (50, {2, 10, 18, 24, 40, 77, 81}),
    9496: (2, {22}),
    11353: (3, {41}),
    11428: (21, {5, 6, 16, 27, 30, 43, 44, 87}),
}


def table(z, name):
    with z.open(f"f1db-{name}.csv") as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", newline=""))


def load_source(path):
    expect(digest(path), PIN, "reviewed F1DB release")
    with ZipFile(path) as z:
        races = unique(table(z, "races"), lambda r: (int(r["year"]), int(r["round"])), "F1DB event")
        results = defaultdict(list)
        for r in table(z, "races-race-results"):
            key = int(r["year"]), int(r["round"])
            expect(races[key]["id"], r["raceId"], "F1DB result link")
            results[key].append(r)
        expect(
            (len(races), set(races) == set(results), sum(map(len, results.values()))),
            (1172, True, 27797),
            "F1DB event coverage",
        )
        indexes = {
            t: unique(table(z, t), lambda r: r["id"], t)
            for t in ["drivers", "constructors", "grands-prix", "circuits", "circuits-layouts"]
        }
    return races, results, indexes


def encode(kind, obj):
    """Only these projections may leave the exporter. No raw row dictionaries."""
    optional = race_context.OPTIONAL.get(kind)
    allowed = SCHEMAS[kind]
    if optional and optional in obj:
        race_context.validate(kind, obj)
        allowed = allowed | {optional}
    expect(set(obj), allowed, "permitted " + kind + " fields")
    expect(obj["v"], 1, "format")
    if kind == "event":
        for row in obj["rows"]:
            if len(row) != 9 or any(type(x) not in (str, int, bool, type(None)) for x in row):
                raise ValueError("Unexpected result field")
        for number, values in obj["timing"].items():
            if not number.isdigit() or not all(x is None or type(x) is int and x > 0 for x in values):
                raise ValueError("Invalid time series")
    elif kind == "names":
        if any(type(v) is not str for key in ("drivers", "teams") for v in obj[key].values()):
            raise ValueError("Unexpected name field")
    elif any(len(r) != 3 or [type(x) for x in r] != [int, str, str] for r in obj["events"]):
        raise ValueError("Unexpected index field")
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()


def times(session, records, supplements, cars):
    """Derive durations from the existing website only. Position traces never enter this export."""
    if not session:
        return {}
    sid = str(session)
    by_key = {(int(n), lap): ms for n, lap, ms, *_ in records[sid][0]}
    for n, lap, _, elapsed, *_ in supplements.get(sid, []):
        by_key[n, lap] = round(elapsed * 1000)
    bad_lap, affected = HOLD.get(session, (0, set()))
    output = {}
    for (n, lap), ms in sorted(by_key.items()):
        if n not in cars or lap < 2 or ms is None:
            continue
        if n in affected and lap in (bad_lap, bad_lap + 1):
            continue
        values = output.setdefault(str(n), [])
        values.extend([None] * (lap - len(values)))
        values[lap - 1] = ms
    return output


def export(path, destination, layouts=None, *, schedule=None):
    verify_site()
    races, results, meta = load_source(path)
    context = race_context.Context(path, layouts, meta) if layouts else None
    if context and schedule is not None:
        schedule.extend(context.schedule)
    catalog, records, supplements = site_data()
    sessions = unique(catalog.values(), lambda r: (r["year"], r["round"]), "saved session")
    expect((len(sessions), set(sessions) <= set(races)), (93, True), "modern routes")
    destination.mkdir(parents=True, exist_ok=False)
    sizes = {}
    checksums = {}
    index = {}

    def write(name, kind, content):
        raw = encode(kind, content)
        target = destination / name
        target.parent.mkdir(exist_ok=True)
        with target.open("wb") as out, gzip.GzipFile(filename="", fileobj=out, mode="wb", mtime=0) as compressed:
            compressed.write(raw)
        sizes[name] = target.stat().st_size
        checksums[name] = hashlib.sha256(raw).hexdigest()
        return checksums[name]

    costs = {}
    for year in range(1950, 2027):
        events = []
        names = {"v": 1, "year": year, "drivers": {}, "teams": {}}
        for y, rnd in sorted(k for k in races if k[0] == year):
            expect(rnd, len(events) + 1, "continuous championship rounds")
            event = races[y, rnd]
            rows = []
            numbers = set()
            modern = sessions.get((y, rnd))
            for r in results[y, rnd]:
                driver, team, car = r["driverId"], r["constructorId"], r["driverNumber"]
                numbers.add(int(car))
                names["drivers"][driver] = meta["drivers"][driver]["name"]
                names["teams"][team] = meta["constructors"][team]["name"]
                place = r["positionText"]
                result = (r["gap"] or r["time"]) if place.isdigit() else r["reasonRetired"]
                rows.append(
                    [
                        place,
                        car,
                        driver,
                        team,
                        int(r["laps"]) if r["laps"] else None,
                        result,
                        r["gridPositionText"],
                        r["points"],
                        r["sharedCar"] == "true",
                    ]
                )
            if modern:
                expect(
                    (modern["date"], {c[1] for c in modern["drivers"]}, len(rows)),
                    (event["date"], numbers, len(numbers)),
                    f"session match {y} R{rnd}",
                )
            layout = meta["circuits-layouts"][event["circuitLayoutId"]]
            expect(layout["circuitId"], event["circuitId"], "layout parent")
            gp = meta["grands-prix"][event["grandPrixId"]]
            session = modern["id"] if modern else None
            obj = dict(
                v=1,
                year=y,
                round=rnd,
                date=event["date"],
                name=gp["fullName"],
                place=meta["circuits"][event["circuitId"]]["placeName"],
                layout=layout["id"],
                km=event["courseLength"],
                turns=int(event["turns"]),
                laps=int(event["laps"]),
                session=session,
                rows=rows,
                timing=times(session, records, supplements, numbers),
            )
            if context:
                obj["context"] = context.for_event(event, session)
            events.append([rnd, gp["name"], write(f"{y}/{rnd}.gz", "event", obj)])
        if context:
            names["garage"] = context.garage[year]
        lookup = write(f"{year}/names.gz", "names", names)
        index[year] = write(f"{year}.gz", "season", dict(v=1, year=year, events=events, lookup=lookup))
        for rnd, *_ in events:
            costs[f"{year}/{rnd}"] = sizes[f"{year}.gz"] + sizes[f"{year}/names.gz"] + sizes[f"{year}/{rnd}.gz"]
    peak = max(costs, key=costs.get)
    if costs[peak] > BUDGET:
        raise ValueError(f"Selection {peak} exceeds compressed data budget")
    manifest = dict(
        schema=1,
        source=RELEASE,
        sha256=PIN,
        credit="F1DB contributors, CC BY 4.0",
        license="https://creativecommons.org/licenses/by/4.0/",
        changes="Selected, joined and compressed results. Separate saved site timing where available.",
        fields={k: sorted(v) for k, v in SCHEMAS.items()},
        row=["position", "number", "driver", "constructor", "laps", "result", "grid", "points", "shared"],
        timing="Existing website lap durations in milliseconds indexed by car and lap, with omissions.",
        events=len(costs),
        results=sum(map(len, results.values())),
        sessions=len(sessions),
        maxSelection=peak,
        maxBytes=costs[peak],
        bytes=sum(sizes.values()),
        files=checksums,
    )
    if context:
        manifest["context"] = race_context.CREDIT
        for kind, key in race_context.OPTIONAL.items():
            manifest["fields"][kind] = sorted(SCHEMAS[kind] | {key})
    (destination / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"History · {len(costs)} selections · peak {costs[peak]} bytes ({peak})")
    return index


def install(out, path, layouts=None):
    schedule = []
    index = export(path, out / "data" / FOLDER, layouts, schedule=schedule)
    source = ROOT / "scripts/history_view"
    doc = (source / "history.html").read_text(encoding="utf-8")
    files = ["history.js", "history.css", "history-model.js"]
    if schedule:
        files.append("race-context.js")
        before = '<script defer src="assets/history.js">'
        doc = doc.replace(before, '<script defer src="assets/race-context.js"></script>\n    ' + before)
        doc = doc.replace("<!--race-context-->", (source / "race-context.html").read_text(encoding="utf-8"))
    for name in files:
        data = (
            (source / name)
            .read_text(encoding="utf-8")
            .replace('JSON.parse("@@INDEX@@")', json.dumps(index, separators=(",", ":")))
        )
        data = data.replace("@@FOLDER@@", FOLDER)
        data = data.replace('JSON.parse("@@SCHEDULE@@")', json.dumps(schedule, separators=(",", ":")))
        (out / "assets" / name).write_text(data, encoding="utf-8")
        doc = doc.replace(f'assets/{name}"', f'assets/{name}?v={hashlib.sha256(data.encode()).hexdigest()[:12]}"')
    (out / "history.html").write_text(doc.replace("@@FOLDER@@", FOLDER), encoding="utf-8")
