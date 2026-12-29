"""Check every CSV cell against the matching SQLite table and optional F1DB YAML."""

import csv
from decimal import Decimal
from itertools import zip_longest

from . import Mismatch, expect, rows


def matches(raw, stored):
    if stored is None:
        return raw in ("", "\\N")
    if raw == str(stored):
        return True
    # SQLite normalizes numeric spelling, for example 2.0 versus 2.
    return isinstance(stored, (int, float)) and bool(raw) and Decimal(raw) == Decimal(str(stored))


def check_tables(folder, db):
    counts = {}
    for path in sorted(folder.glob("*.csv")):
        # Only called after the entire pack is pinned. Do not accept arbitrary SQL names.
        if not path.stem.isidentifier():
            raise Mismatch(f"invalid table name {path.stem}")
        records = db.execute(f'SELECT * FROM "{path.stem}" ORDER BY rowid')
        with path.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.reader(stream)
            expect(next(reader), [r[0] for r in records.description], path.name)
            counts[path.stem] = 0
            for number, (raw, stored) in enumerate(zip_longest(reader, records), 2):
                if raw is None or stored is None or len(raw) != len(stored):
                    raise Mismatch(f"{path.name} row shape at line {number}")
                for i, (value, cell) in enumerate(zip(raw, stored)):
                    if not matches(value, cell):
                        raise Mismatch(f"{path.name} mismatch at line {number}, column {i + 1}")
                counts[path.stem] += 1
    return counts


def options(group, singular, plural):
    values = [group] if singular in group else group[plural]
    return "|".join(str(r[singular]) for r in values)


def check_yaml(folder):
    """Optional independent re-expansion. Preserve lists, empty rounds and test roles."""
    import yaml

    groups, drivers = [], []
    for file in sorted((folder / "entrants").glob("*.yml")):
        objects = yaml.load(file.read_bytes(), Loader=getattr(yaml, "CSafeLoader", yaml.SafeLoader))
        for i, entry in enumerate(objects, 1):
            for j, team in enumerate(entry.get("constructors", [entry]), 1):
                common = [file.stem, f"{file.stem}_{i}_{j}", entry["entrantId"], entry["countryId"],
                          team["constructorId"], team["engineManufacturerId"],
                          options(team, "chassisId", "chassis"), options(team, "engineId", "engines"),
                          options(team, "tyreManufacturerId", "tyreManufacturers")]
                groups.append(common)
                for member in team.get("drivers", [team]):
                    rounds = member["rounds"]
                    drivers.append(common + [member["driverId"], "" if rounds is None else str(rounds),
                                             str(int(bool(member.get("testDriver"))))])
    for expected, name in [(groups, "entry-groups"), (drivers, "drivers-and-cars")]:
        exported = [list(r.values()) for r in rows(folder / (name + ".csv"))]
        expect(exported == expected, True, f"expanded YAML vs {name}")
    return dict(groups=len(groups), associations=len(drivers))
