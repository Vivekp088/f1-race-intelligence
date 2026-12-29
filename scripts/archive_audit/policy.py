"""Classify logical fields by origin. A licence is not a release decision."""

import csv
import re
from collections import Counter
from xml.etree import ElementTree

from . import DATA, ROOT, assignment, expect, open_db, read_json, rows, unique


PROVENANCE = frozenset("source_id repository commit tree license notice snapshot sha256".split())


def csv_schema(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        names = next(csv.reader(stream))
    expect(len(names), len(set(names)), str(path.name))
    return set(names)


def keys(items):
    return {k for row in items for k in row}


def fields(root):
    """Physical carriers map to a logical table. Keep mixed-origin joins separate."""
    schema = {}
    for path in root.glob("0*/*.csv"):
        schema[path.relative_to(root).as_posix()] = csv_schema(path)
    for path in (root / "01-RaceData/raw").glob("*.csv"):
        schema[path.relative_to(root).as_posix()] = csv_schema(path)
    # Physical exports reuse their source table policy. Cover extra views as well.
    with open_db(root / "01-RaceData/Race-History.sqlite") as db:
        for view in ("pace", "repeated_lap_keys"):
            schema["01-RaceData/" + view] = {v[1] for v in db.execute(f"PRAGMA table_info({view})")}
    index = read_json(root / "01-RaceData/by-race/index.json")
    schema["01-RaceData/by-race"] = keys(index["races"]) | set(index) | {
        "race", "data", "columns", "conflicting_lap_keys_excluded"
    }
    # A pinned YAML key inventory, not a general YAML parser. Local group/driver
    # exports are checked independently. Treat every key in this container as local.
    schema["03-F1DB/entrants"] = {
        match[1] for path in (root / "03-F1DB/entrants").glob("*.yml")
        for line in path.read_text(encoding="utf-8").splitlines()
        if (match := re.match(r"^\s*(?:-\s*)?(\w+):", line))
    }
    circuits = read_json(root / "04-Layouts/circuits.json")
    schema["04-Layouts/circuit"] = keys(circuits)
    schema["04-Layouts/layout"] = keys(q for c in circuits for q in c["layouts"])
    schema["04-Layouts/svg"] = {
        el.tag.split("}")[-1] + "." + attr for path in (root / "04-Layouts/svg").glob("*.svg")
        for el in ElementTree.parse(path).iter() for attr in ["element", *el.attrib]
    }
    geo = root / "05-Geometry"
    for name in ["tracks", "racelines"]:
        schema["05-Geometry/" + name] = set().union(*(csv_schema(p) for p in (geo / name).glob("*.csv")))
    schema["05-Geometry/maps/locations"] = keys(read_json(geo / "maps/f1-locations.json"))
    for path in (geo / "maps").glob("*.geojson"):
        obj = read_json(path)
        features = obj["features"]
        schema["05-Geometry/maps/" + path.name] = (
            set(obj) | {"feature." + k for k in keys(features)}
            | {part + "." + k for part in ["geometry", "properties"] for k in keys(x[part] for x in features)}
        )
    events = [event for path in (root / "06-Calendar").glob("*.json") for event in read_json(path)["races"]]
    schema["06-Calendar/weekend"] = keys(events)
    schema["06-Calendar/start"] = keys(e["sessions"] for e in events)
    schema["site/catalogue"] = keys(assignment(ROOT / "site/assets/catalogue.js", "raceCatalogue"))
    schema["site/laps"] = set("car lap duration_ms s1_ms s2_ms s3_ms speed pit_out start_ms".split())
    schema["site/stints"] = set("car stint first_lap last_lap compound starting_age".split())
    schema["site/openings"] = set("car lap start_ms duration_s s1_s s2_s s3_s pit_out".split())
    schema["site/calendar"] = keys(read_json(ROOT / "data/calendar_2027.json")["races"])
    schema["audit/provenance"] = set(PROVENANCE)
    return schema


def review_policy(schema):
    rules = unique(rows(DATA / "fields.csv"), lambda r: (r["table"], r["field"]), "field review")
    expected = {(table, name) for table, names in schema.items() for name in names}
    difference = sorted(expected ^ rules.keys())
    if difference:
        raise ValueError(f"hold: unreviewed or missing fields {difference[:3]}")
    counts = Counter()
    for (table, name), rule in rules.items():
        scope = rule["decision"]
        expect(scope in {"local", "hold", "public"}, True, f"{table}.{name} scope")
        expect(bool(rule["source"] and rule["reason"]), True, f"{table}.{name} provenance")
        # No new race data may cross the public boundary under this audit.
        if scope == "public":
            expect(table == "audit/provenance" and name in PROVENANCE, True, "public scope")
        if table.startswith(("01-", "02-", "07-", "site/")):
            expect(scope, "local", f"{table}.{name} restricted")
        counts[scope] += 1
    return dict(sorted(counts.items()))
