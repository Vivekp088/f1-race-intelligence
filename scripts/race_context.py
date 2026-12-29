"""Private race context. Project only allowlisted fields from independent, pinned inputs."""

from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile
from zoneinfo import ZoneInfo

if __package__:
    from .history_inputs import digest, expect
else:
    from history_inputs import digest, expect

ROOT = Path(__file__).resolve().parents[1]
REVISION = "c1bcd6fcb1b6fdb662136daa6bc19f3a2f870f65"
LAYOUT_PIN = "9222091509ce64effad4df92589fcbebaf8f3529d2ad7561885872d673780855"
GEOMETRY = re.compile(r"[Mm][MmLlHhVvCcSsQqTtAaZz0-9eE., +\-\s]{3,45000}")
CONTEXT = {"direction", "outline", "point", "reading", "estimate"}
OPTIONAL = {"names": "garage", "event": "context"}
CREDIT = {
    "outlines": f"© 2024–2026 ROY Jules · https://github.com/f1db/f1-circuits-svg/tree/{REVISION} · CC BY 4.0 · extracted paths, recoloured",
    "garage": "F1DB · season entries grouped by driver, role, constructor, entrant and engine supplier · CC BY 4.0",
    "schedule": "2027 Formula1.com weekend pages, checked 2026-12-29 · UTC conversion, each source linked",
    "reading": "Saved session weather via OpenF1 · air °C, track °C, rain indicator, Unix seconds",
    "estimate": "Open-Meteo · https://open-meteo.com/ · CC BY 4.0 · UTC day, grid latitude and longitude, low and high °C, precipitation mm",
    "license": "https://creativecommons.org/licenses/by/4.0/",
    "layoutSha256": LAYOUT_PIN,
    "fields": sorted(CONTEXT),
    "layoutChecks": ["https://www.formula1.com/en/racing/" + s for s in ("2024/china", "2025/china", "2026/bahrain")],
    "weatherPoints": "F1DB, except Jeddah and Las Vegas from the existing venue list · https://f1-circuits.com/f1-track-stats",
    "garageFields": [
        "constructor",
        "entrant",
        "engine supplier",
        "chassis options",
        "engine options",
        "drivers with test flag",
    ],
}


def vector(value, length):
    return isinstance(value, list) and len(value) == length and all(type(n) in (int, float) for n in value)


def validate(kind, obj):
    if kind == "names":
        for team, entrant, supplier, cars, motors, drivers in obj["garage"]:
            if not (
                all(type(x) is str for x in (team, entrant, supplier))
                and type(cars) is list
                and type(motors) is list
                and all(type(x) is str for x in cars + motors)
                and type(drivers) is list
                and all(type(n) is str and type(t) is bool for n, t in drivers)
            ):
                raise ValueError("Invalid season equipment")
        return
    ctx = obj["context"]
    expect(set(ctx), CONTEXT, "race context fields")
    expect(ctx["direction"] in ("CLOCKWISE", "ANTI_CLOCKWISE"), True, "direction")
    if ctx["outline"] is not None and not GEOMETRY.fullmatch(ctx["outline"]):
        raise ValueError("Invalid circuit path")
    point, reading, estimate = (ctx[x] for x in ("point", "reading", "estimate"))
    if point is not None and not (vector(point, 2) and abs(point[0]) <= 90 and abs(point[1]) <= 180):
        raise ValueError("Invalid circuit coordinates")
    if reading is not None and not (vector(reading, 4) and reading[2] in (0, 1) and type(reading[3]) is int):
        raise ValueError("Invalid recorded weather")
    if estimate is not None and not (
        point
        and vector(estimate, 5)
        and -90 <= estimate[2] <= estimate[3] <= 65
        and estimate[4] >= 0
        and max(abs(point[i] - estimate[i]) for i in range(2)) < 0.4
    ):
        raise ValueError("Invalid weather estimate")


def equipment(csv_path, meta):
    if __package__:
        from .history_export import table
    else:
        from history_export import table

    def key(r):
        return (int(r["year"]), r["entrantId"], r["constructorId"], r["engineManufacturerId"])

    with ZipFile(csv_path) as z:

        def options(name, field):
            models = {row["id"]: row["fullName"] for row in table(z, name)}
            result = defaultdict(list)
            for row in table(z, "seasons-entrants-" + name):
                result[key(row)].append(models[row[field]])
            return result

        entrants = {r["id"]: r["name"] for r in table(z, "entrants")}
        suppliers = {r["id"]: r["name"] for r in table(z, "engine-manufacturers")}
        chassis = options("chassis", "chassisId")
        engines = options("engines", "engineId")
        entries = defaultdict(list)
        for r in table(z, "seasons-entrants-drivers"):
            expect(r["testDriver"] in ("true", "false"), True, "role")
            entries[key(r)].append([meta["drivers"][r["driverId"]]["name"], r["testDriver"] == "true"])
        result = defaultdict(list)
        for k, drivers in entries.items():
            result[k[0]].append(
                [meta["constructors"][k[2]]["name"], entrants[k[1]], suppliers[k[3]], chassis[k], engines[k], drivers]
            )
        return result


def layouts(archive, meta):
    expect(digest(archive), LAYOUT_PIN, "reviewed circuit shapes")
    prefix = "f1-circuits-svg-" + REVISION + "/"
    shapes = {}
    with ZipFile(archive) as z:
        for item in json.loads(z.read(prefix + "circuits.json")):
            circuit = item["id"]
            if circuit == "sochi":
                circuit = "sirius"
                track = meta["circuits"][circuit]
                expect("Sochi Autodrom" in track["previousNames"].split(";"), True, "historic name")
                for field in ("latitude", "longitude"):
                    expect(abs(float(track[field]) - item[field]) < 0.001, True, "Sochi location")
            for version in item["layouts"]:
                name = version["layoutId"]
                svg = ElementTree.fromstring(z.read(prefix + "circuits/minimal/black/" + name + ".svg"))
                expect((svg.get("width"), svg.get("height"), len(svg)), ("500", "500", 1), "layout canvas")
                path = svg.find("{http://www.w3.org/2000/svg}path").attrib["d"]
                label = name.replace("sochi-", "sirius-")
                for span in version["seasons"].split(","):
                    ends = span.split("-")
                    for year in range(int(ends[0]), int(ends[-1]) + 1):
                        shapes[year, circuit, label] = (version.get("otherId"), path)
    return shapes


def point(meta, cid):
    # City-level F1DB points lie 7–13 km away. Use the website's existing venue
    # references after a separate check against the track bounds (<1 km).
    if cid in ("jeddah", "las-vegas"):
        source = (ROOT / "site/assets/circuits.js").read_text(encoding="utf-8")
        data, _ = json.JSONDecoder().raw_decode(source.split("window.venues = ", 1)[1])
        slug = {"jeddah": "jeddah-corniche-circuit", "las-vegas": "las-vegas-strip-circuit"}[cid]
        (row,) = [r for r in data if r[-1] == slug]
        result = [row[1], row[0]]
        expect(result, {"jeddah": [21.63, 39.1], "las-vegas": [36.11, -115.17]}[cid], "reviewed venue")
        return result
    if cid not in meta["circuits"]:
        return None
    return [float(meta["circuits"][cid][k]) for k in ("latitude", "longitude")]


def calendar(facts, meta):
    calendar_data = json.loads((ROOT / "data/calendar_2027.json").read_text(encoding="utf-8"))["races"]
    weekends = []
    shared = 0
    for race in calendar_data:
        n = race["round"]
        slug, starts = facts["calendar"][str(n)]
        expect(
            slug, {17: "turkey", 24: "united-arab-emirates"}.get(n, race["name"].lower().replace(" ", "-")), "source"
        )
        common = {"Practice 1", "Qualifying", "Race"}
        variant = {"Sprint", "Sprint Qualifying"} if race["sprint"] else {"Practice 2", "Practice 3"}
        expect(set(starts), common | variant, "weekend sessions")
        zone = ZoneInfo(race["venue_timezone"])
        for title, utc in starts.items():
            parsed = datetime.fromisoformat(utc.replace("Z", "+00:00")).astimezone(zone)
            expect(
                utc.endswith("Z") and race["start_date"] <= parsed.date().isoformat() <= race["end_date"],
                True,
                "race dates",
            )
            field = title.lower() + "_start_"
            if field + "utc" in race:
                expect(utc, race[field + "utc"], "UTC start")
                expect(parsed.isoformat()[:16], race[field + "local"], "venue clock")
                shared += 1
        cid = meta["circuits-layouts"].get(race["track_id"], {}).get("circuitId")
        weekends.append(
            dict(
                round=n,
                name=race["name"],
                venue=race["venue"],
                zone=race["venue_timezone"],
                slug=slug,
                point=point(meta, cid),
                starts=sorted(starts.items(), key=lambda x: x[1]),
            )
        )
    expect((shared, len(weekends)), (58, 24), "verified calendar")
    return weekends


class Context:
    def __init__(self, path, archive, meta):
        self.meta = meta
        facts_path = ROOT / "scripts/history_view/context-facts.json"
        expect(
            digest(facts_path),
            "995ca324689475576da011c0c7701e10b4989677589918c93a910fec4c404e98",
            "reviewed starts and weather",
        )
        self.facts = json.loads(facts_path.read_text(encoding="utf-8"))
        self.garage = equipment(path, meta)
        self.shapes = layouts(archive, meta)
        self.weather = json.loads((ROOT / "site/assets/notices.json").read_text(encoding="utf-8"))
        self.schedule = calendar(self.facts, meta)

    def for_event(self, event, session):
        key = (int(event["year"]), event["circuitId"], event["circuitLayoutId"])
        # Three omissions in the SVG season ranges. Each event's official map,
        # distance and turns were checked against a single known configuration.
        checked = {
            (2024, 5): ("china", "shanghai", "shanghai-1", "5.451", "16", 2026),
            (2025, 2): ("china", "shanghai", "shanghai-1", "5.451", "16", 2026),
            (2026, 16): ("bahrain", "sepang", "sepang-1", "5.543", "15", 2017),
        }.get((key[0], int(event["round"])))
        if checked and (event["grandPrixId"], *key[1:], event["courseLength"], event["turns"]) == checked[:-1]:
            key = (checked[-1], *key[1:])
        other, outline = self.shapes.get(key, (None, None))
        if other and other != event["grandPrixId"]:
            outline = None
        return dict(
            direction=event["direction"],
            outline=outline,
            point=point(self.meta, key[1]),
            reading=self.weather.get(str(session), [None, None])[1],
            estimate=self.facts["archive"].get(event["date"]),
        )
