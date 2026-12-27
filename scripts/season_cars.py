"""Build a compact record of the most successful constructor by wins each year.

Run with the F1DB v2026.23.0 CSV tarball. Results identify constructors.
A chassis from the corresponding entry list illustrates multi-model seasons.
"""
import csv
import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
from collections import Counter, defaultdict

SOURCE = "https://github.com/f1db/f1db/releases/tag/v2026.23.0"
DIGEST = "4e676fbff7e7055b3ad5fd15d8d44696dbd637b13fa95d6dbce2aa18817decf0"
FILE = Path(__file__).parents[1] / "data" / "season-cars.json"
REPRESENTATIVES = {
    1952: "500", 1953: "500", 1959: "t51", 1960: "t53", 1962: "p57",
    1963: "25", 1964: "158", 1965: "33", 1966: "bt19", 1967: "bt24",
    1968: "49b", 1969: "ms80", 1970: "72c", 1971: "003", 1973: "72e",
    1974: "m23", 1975: "312t", 1976: "312t2", 1978: "79", 1979: "312t4",
    1980: "fw07b", 1983: "126c3", 2002: "f2002", 2003: "f2003-ga",
}


def podium_counts(results):
    counts = defaultdict(Counter)
    seen = set()
    for r in results:
        if r["positionNumber"] not in ("1", "2", "3"):
            continue
        finish = r["raceId"], int(r["positionNumber"])
        if finish not in seen:  # A shared winning drive still counts as one car.
            counts[r["constructorId"]][finish[1]] += 1
            seen.add(finish)
    return {team: tuple(c[i] for i in (1, 2, 3)) for team, c in counts.items()}


def generate(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected the published v2026.23.0 CSV archive")
    with tarfile.open(path) as tar:
        def rows(table):
            f = tar.extractfile("package/data/f1db-" + table + ".csv")
            return csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))

        names = {r["id"]: r["fullName"] for r in rows("chassis")}
        teams = {r["id"]: r["name"] for r in rows("constructors")}
        chassis = defaultdict(set)
        for r in rows("seasons-entrants-chassis"):
            chassis[int(r["year"]), r["constructorId"]].add(r["chassisId"])
        years = defaultdict(list)
        for r in rows("races-race-results"):
            years[int(r["year"])].append(r)
        schedule = Counter(int(r["year"]) for r in rows("races"))
        winners = {r["id"]: r["name"] for r in rows("drivers")}
    out = []
    for year in range(1950, 2027):
        scores = podium_counts(years[year])
        leaders = sorted(scores, key=scores.get, reverse=True)
        team = leaders[0]
        wins, seconds, thirds = scores[team]
        if scores[team] == scores[leaders[1]] or sum(n[0] for n in scores.values()) != schedule[year]:
            raise ValueError(f"Unresolved season {year}")
        options = chassis[year, team]
        if year == 1956:  # Entrant data misses the Lancia-derived car. Source in the guide.
            name = "Lancia-Ferrari D50"
        elif len(options) == 1:
            name = names[next(iter(options))]
        else:
            key = team + "-" + REPRESENTATIVES[year]
            if key not in options:
                raise ValueError(f"Chassis mismatch {year}")
            name = names[key]
        victories = defaultdict(list)
        for r in years[year]:
            if r["positionNumber"] == "1" and r["constructorId"] == team:
                victories[int(r["round"])].append(winners[r["driverId"]])
        out.append(dict(year=year, car=name, team=teams[team], wins=wins,
                        races=schedule[year], seconds=seconds, thirds=thirds,
                        tied=[teams[t] for t in leaders[1:] if scores[t][0] == wins],
                        multiple=len(options)>1, rounds=dict(sorted(victories.items()))))
    return out


if __name__ == "__main__":
    FILE.write_text(json.dumps(generate(Path(sys.argv[1])), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
