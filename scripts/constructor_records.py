"""Make an offline constructor-season projection from the pinned F1DB CSV release."""

from collections import defaultdict, Counter
import csv, hashlib, io, json, sys
from zipfile import ZipFile
from pathlib import Path

PIN = "4507ecb6ccdaba59a65432bcf2645bee9473a5d7ee04e70295c420a57a353780"
DIR = Path(__file__).resolve().parent / "knowledge_data"
COLUMNS = "season team entries starts wins podiums poles titles suppliers standings".split()


def table(z, name):
    with z.open("f1db-" + name + ".csv") as fd:
        yield from csv.DictReader(io.TextIOWrapper(fd, encoding="utf-8-sig"))


def export(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != PIN:
        raise ValueError("Review the release version, IDs and result snapshot before updating")
    with ZipFile(archive) as z:
        teams = {a["id"]: a["name"] for a in table(z, "constructors")}
        motors = {a["id"]: a["name"] for a in table(z, "engine-manufacturers")}
        engine = defaultdict(set)
        points = defaultdict(list)
        titles = set()

        def key(r):
            return (int(r["year"]), r["constructorId"])

        performance = defaultdict(Counter)
        podium = {}
        for r in table(z, "races-race-results"):
            maker = r["engineManufacturerId"]
            engine[key(r)].add(maker)
            if r["year"] != "2026":
                continue
            pos = r["positionNumber"]
            result = performance[maker]
            result["records"] += 1
            if r["positionText"] == "DNF":
                result["dnf"] += 1
            if r["positionText"] == "DNS":
                result["dns"] += 1
            if r["reasonRetired"] == "Engine":
                result["engine"] += 1
            if pos in ("1", "2", "3"):
                result["podiums"] += 1
                if pos == "1":
                    result["wins"] += 1
                podium[int(r["round"]), int(pos)] = (r["driverNumber"], r["constructorId"])
        for r in table(z, "seasons-constructor-standings"):
            if r["championshipWon"] == "true":
                titles.add(key(r))
            points[key(r)].append([motors[r["engineManufacturerId"]], r["points"]])
        records = []
        for r in table(z, "seasons-constructors"):
            year, team = key(r)
            stats = [int(r["total" + k]) for k in ("RaceEntries", "RaceStarts", "RaceWins", "Podiums", "PolePositions")]
            records.append(
                [
                    year,
                    teams[team],
                    *stats,
                    int(key(r) in titles),
                    sorted(motors[k] for k in engine[key(r)]),
                    points[key(r)],
                ]
            )
        records.sort()
        results = []
        for r in table(z, "seasons-engine-manufacturers"):
            if r["year"] != "2026":
                continue
            id_ = r["engineManufacturerId"]
            c = performance[id_]
            if (c["wins"], c["podiums"]) != (int(r["totalRaceWins"]), int(r["totalPodiums"])):
                raise ValueError("Supplier aggregate disagrees with result rows")
            results.append(
                [
                    motors[id_],
                    c["wins"],
                    c["podiums"],
                    c["records"],
                    c["dnf"],
                    c["dns"],
                    c["engine"],
                    int(r["totalSprintRaceWins"]),
                ]
            )
        # Compare every GP podium place with independently transcribed F1 classifications.
        ref = json.loads((DIR / "gp-2026.json").read_text(encoding="utf-8"))
        official = {(i + 1, j + 1): (n, t) for i, (_, pod) in enumerate(ref) for j, (n, t) in enumerate(pod)}
        if len(official) != 69 or podium != official:
            raise ValueError("2026 classifications require review")
        return {
            "version": 1,
            "source": "F1DB v2026.23.0 · adapted · CC BY 4.0",
            "columns": COLUMNS,
            "records": records,
            "manufacturers": sorted(results, key=lambda a: -a[1]),
        }


if __name__ == "__main__":
    result = export(Path(sys.argv[1]))
    (DIR / "constructors.json").write_text(
        json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )
