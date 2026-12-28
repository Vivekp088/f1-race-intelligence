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


def save(filename, rows):
    header = dict(credit="Adapted from F1DB contributors · v2026.23.0 · CC BY 4.0", url=SOURCE, digest=DIGEST)
    (DATA / filename).write_text(json.dumps(dict(**header, rows=rows), ensure_ascii=False,
                                          separators=(",", ":")) + "\n", encoding="utf-8")


def main(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected the pinned F1DB v2026.23.0 archive")
    with tarfile.open(source) as archive:
        save("lab-engines.json", engines(archive))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
