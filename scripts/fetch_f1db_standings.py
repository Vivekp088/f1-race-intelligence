"""Generate non-commercial-independent F1 championship data from F1DB release CSV.

Source: F1DB https://github.com/f1db/f1db
Data license: CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
The latest released archive is downloaded once per GitHub Actions build.
No standings points are synthesized: the published after-round points and ranks
are preserved. Race reports and the grid use the same completed rounds as the standings.

CLI: python scripts/fetch_f1db_standings.py --output dist/pages/data/standings.json
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import csv
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import tarfile
import zipfile
from urllib.request import Request, urlopen

START_YEAR = 2016
TIMELINE_START = 2021
API = "https://api.github.com/repos/f1db/f1db/releases/latest"
SOURCE = "https://github.com/f1db/f1db"
LICENSE = "https://creativecommons.org/licenses/by/4.0/"
USER_AGENT = "F1RaceIntelligence/0.4 (+https://github.com/Vivekp088/f1-race-intelligence)"
CSV_NAMES = {
    "drivers": "f1db-drivers.csv",
    "constructors": "f1db-constructors.csv",
    "driver": "f1db-races-driver-standings.csv",
    "constructor": "f1db-races-constructor-standings.csv",
    "results": "f1db-races-race-results.csv",
}
REPORT_CSV = {
    "races": "f1db-races.csv",
    "fastest": "f1db-races-fastest-laps.csv",
    "grid": "f1db-races-starting-grid-positions.csv",
    "pits": "f1db-races-pit-stops.csv",
}
MAX_BYTES = 80_000_000


def fetch_bytes(url: str) -> bytes:
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/vnd.github+json" if url == API else "application/octet-stream",
    }
    # GitHub's unauthenticated shared-runner IP quota is unreliable. The
    # workflow's scoped read-only GITHUB_TOKEN is used ONLY for the GitHub
    # release metadata API; never forward it to downloaded asset URLs.
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if url == API and token:
        headers["Authorization"] = "Bearer " + token
    request = Request(url, headers=headers)
    with urlopen(request, timeout=60) as response:
        if response.status != 200:
            raise ValueError(f"Upstream released asset returned HTTP {response.status}")
        content = response.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise ValueError("Source release is unexpectedly large")
    return content


def source_release(fetch=fetch_bytes) -> tuple[str, bytes]:
    listing = json.loads(fetch(API))
    if not isinstance(listing, dict) or not listing.get("tag_name"):
        raise ValueError("F1DB has no published version")
    assets = listing.get("assets", [])
    options = [
        a for a in assets if isinstance(a, dict) and a.get("browser_download_url")
        and (a.get("name", "").endswith("-csv.zip")
             or a.get("name", "").endswith("-csv.tgz")
             or a.get("name", "").endswith("-csv.tar.gz"))
    ]
    if not options:
        raise ValueError("F1DB latest release has no CSV archive")
    chosen = sorted(options, key=lambda a: (
        0 if a["name"].endswith(".tgz") else 1, a["name"]
    ))[0]
    return str(listing["tag_name"]), fetch(chosen["browser_download_url"])


def read_csv_archive(data: bytes, *, reports=False) -> dict[str, list[dict]]:
    """Only extract known CSV files. Reject traversal, duplicates and giant CSVs."""
    if not zipfile.is_zipfile(io.BytesIO(data)) and not data.startswith(b"\x1f\x8b"):
        raise ValueError("Unrecognized F1DB archive format")
    names = CSV_NAMES | REPORT_CSV if reports else CSV_NAMES
    wanted = set(names.values())
    output = {}
    if zipfile.is_zipfile(io.BytesIO(data)):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            for item in archive.infolist():
                base = Path(item.filename).name
                if base not in wanted:
                    continue
                if base in output or item.file_size > 12_000_000:
                    raise ValueError("Unexpected duplicate or oversized data table")
                raw = archive.read(item)
                output[base] = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    else:
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
            for item in archive.getmembers():
                base = Path(item.name).name
                if base not in wanted or not item.isfile():
                    continue
                if base in output or item.size > 12_000_000:
                    raise ValueError("Unexpected duplicate or oversized data table")
                handle = archive.extractfile(item)
                if not handle:
                    raise ValueError("Could not read CSV archive member")
                output[base] = list(csv.DictReader(io.StringIO(
                    handle.read().decode("utf-8-sig")
                )))
    missing = wanted - set(output)
    if missing:
        raise ValueError("F1DB source omitted required tables: " + ", ".join(sorted(missing)))
    return {alias: output[name] for alias, name in names.items()}


def point(value: object) -> float:
    try:
        n = float(str(value))
    except (ValueError, TypeError):
        raise ValueError("Non-numeric published championship points")
    if not 0 <= n <= 10000 or n != n or n in (float("inf"), -float("inf")):
        raise ValueError("Championship points are outside expected limits")
    return round(n, 3)


def integer(value: object, low: int, high: int) -> int | None:
    if value is None or str(value).strip() == "":
        return None
    try:
        n = int(str(value))
    except (TypeError, ValueError):
        return None
    return n if low <= n <= high else None


def concise(value: object, maximum: int = 115) -> str:
    return str(value or "").strip()[:maximum]


def normalize(
    tables: dict[str, list[dict]], *,
    current: int,
    release: str,
    fetched_at: str,
) -> dict:
    """Convert F1DB's released race standings into final + per-round history."""
    if current < START_YEAR or current > datetime.now(timezone.utc).year + 1:
        raise ValueError("Unreasonable championship date range")
    # F1DB's published "name" is the familiar on-screen racing name:
    # Max Verstappen, Kimi Antonelli, Lando Norris. Its "fullName"
    # may include middle/birth names and is not suitable for compact tables.
    drivers = {
        row["id"]: concise(row.get("name") or
            " ".join([row.get("firstName") or "", row.get("lastName") or ""]).strip()
            or row.get("fullName"))
        for row in tables["drivers"] if row.get("id")
    }
    constructors = {
        row["id"]: concise(row.get("name") or row.get("fullName"))
        for row in tables["constructors"] if row.get("id")
    }
    team_for_driver: dict[tuple[int, str], tuple[int, str]] = {}
    wins_d: dict[tuple[int, str], int] = defaultdict(int)
    wins_c: dict[tuple[int, str], int] = defaultdict(int)
    for row in tables["results"]:
        year = integer(row.get("year"), START_YEAR, current)
        rnd = integer(row.get("round"), 1, 35)
        if year is None or rnd is None:
            continue
        driver, team = row.get("driverId"), row.get("constructorId")
        if driver and team and (year, driver) not in team_for_driver or (
            driver and team and rnd > team_for_driver.get((year,driver),(-1,""))[0]
        ):
            team_for_driver[(year,driver)] = (rnd,team)
        if integer(row.get("positionNumber"), 1, 100) == 1:
            if driver:wins_d[(year,driver)] += 1
            if team:wins_c[(year,team)] += 1

    history: dict[tuple[int,str,int],dict[str,dict]] = defaultdict(dict)
    for kind in ("driver", "constructor"):
        for row in tables[kind]:
            year = integer(row.get("year"), START_YEAR, current)
            rnd = integer(row.get("round"), 1, 35)
            if year is None or rnd is None:
                continue
            key = "driverId" if kind == "driver" else "constructorId"
            ident = concise(row.get(key),60)
            if not ident:
                continue
            raw_position = integer(row.get("positionNumber"),1,100)
            name = drivers.get(ident) if kind == "driver" else constructors.get(ident)
            if not name:
                name = ident.replace("_"," ").title()
            p=point(row.get("points"))
            entry = {
                "id":ident, "name":name,
                "position":raw_position,
                "position_label":str(raw_position) if raw_position is not None
                    else concise(row.get("positionText"),8) or "—",
                "points":p,
            }
            if kind=="driver":
                team_record=team_for_driver.get((year,ident))
                teams=(
                    [{"id":team_record[1], "name":constructors.get(
                        team_record[1],team_record[1].replace("_"," ").title())}]
                    if team_record else []
                )
                entry["teams"]=teams
                entry["wins"]=wins_d[(year,ident)]
            else:
                entry["wins"]=wins_c[(year,ident)]
            # Some historical constructor standings have several engine records;
            # their official standings should not be summed or double counted.
            existing=history[(year,kind,rnd)].get(ident)
            if existing is None or p > existing["points"]:
                history[(year,kind,rnd)][ident]=entry

    seasons = {}
    for year in range(START_YEAR,current+1):
        season = {}
        for kind,plural in (("driver","drivers"),("constructor","constructors")):
            rounds=sorted(r for y,k,r in history if y==year and k==kind)
            if not rounds and year<current:
                raise ValueError(f"Missing published F1DB standings in {year}: {kind}")
            final=rounds[-1] if rounds else None
            def rank(records):
                return sorted(records, key=lambda e: (
                    e["position"] is None,
                    e["position"] if e["position"] is not None else 999,
                    -e["points"],e["id"]))
            rows=rank(list(history[(year,kind,final)].values())) if final else []
            trace=[]
            if year>=TIMELINE_START:
                for rnd in rounds:
                    ranks=rank(list(history[(year,kind,rnd)].values()))
                    trace.append({"round":rnd,"rows":[
                        {"id":e["id"],"points":e["points"],"position":e["position"]}
                        for e in ranks
                    ]})
            season[plural]={"round":final,"rows":rows,"history":trace}
        seasons[str(year)]=season

    return {
        "schema_version":1,"start_season":START_YEAR,"current_season":current,
        "fetched_at":fetched_at,"data_source":SOURCE,"data_license":LICENSE,
        "source_release":release,
        "usage":"F1DB copyright contributors, CC BY 4.0. Standings points are recorded after each published round; NOT live race timing.",
        "seasons":seasons,
    }


def published_tables(tables, year):
    """Only advance when both championships cover the same completed GP."""
    results = defaultdict(list)
    for row in tables["results"]:
        if integer(row.get("year"), START_YEAR, year) == year:
            rnd = integer(row.get("round"), 1, 35)
            if rnd:
                results[rnd].append(row)

    grid = defaultdict(set)
    for row in tables.get("grid", []):
        if str(row["year"]) == str(year):
            grid[int(row["round"])].add(row["driverId"])
    last = 0
    entrants = {"driver": set(), "constructor": set()}
    for rnd in range(1, 36):
        races = results[rnd]
        if sum(str(row.get("positionNumber")) == "1" for row in races) != 1:
            break
        if year >= 2027 and "grid" in tables:
            # Sprint results and partial classifications must not advance any of the three views.
            classified = {row["driverId"] for row in races}
            podium = {str(row["positionNumber"]) for row in races}
            if (not grid[rnd] or not grid[rnd].issubset(classified)
                    or not {"1", "2", "3"}.issubset(podium)):
                break
        complete = True
        for kind, seen in entrants.items():
            key = kind + "Id"
            # A non-classified starter can be absent from the first standings.
            seen.update(row.get(key) for row in races if integer(row.get("positionNumber"), 1, 100))
            rows = [row for row in tables[kind] if str(row["year"]) == str(year)
                    and str(row["round"]) == str(rnd)]
            if not seen.issubset({row.get(key) for row in rows}) or not any(
                    str(row.get("positionNumber")) == "1" for row in rows):
                complete = False
        if not complete:
            break
        last = rnd
    if not last:
        return tables, year - 1
    # Trim the results too, so a partial next round cannot add wins or change teams.
    ready = dict(tables)
    for name in ("results", "driver", "constructor"):
        ready[name] = [row for row in tables[name] if str(row.get("year")) != str(year)
                       or integer(row.get("round"), 1, last)]
    return ready, year


def update_grid(path, tables, snapshot):
    """Use the same release for the directory and both championship tables."""
    grid = json.loads(path.read_text(encoding="utf-8"))
    drivers = {r["id"]: r for r in tables["drivers"]}
    teams = {r["id"]: r for r in tables["constructors"]}
    for year, season in snapshot["seasons"].items():
        if int(year) < 2026:
            continue
        rnd = season["drivers"]["round"]
        races = [r for r in tables["results"] if str(r["year"]) == year]
        winner = next(r for r in races if int(r["round"]) == rnd and str(r["positionNumber"]) == "1")
        season["winner"] = {"driver": drivers[winner["driverId"]]["name"],
                            "team": teams[winner["constructorId"]]["name"]}
        directory = {"round": rnd, "winner": season["winner"]}
        ranked_drivers = {r["id"] for r in season["drivers"]["rows"]}
        ranked_teams = {r["id"] for r in season["constructors"]["rows"]}
        for group, kind, records in (("drivers", "driver", drivers), ("teams", "constructor", teams)):
            rows = season["drivers" if group == "drivers" else "constructors"]["rows"]
            profiles = []
            for row in rows:
                key = kind + "Id"
                ident = row["id"]
                person = records[ident]
                entries = sorted((r for r in races if r[key] == ident), key=lambda r: int(r["round"]))
                title = any(r.get("championshipWon") == "true" for r in tables[kind]
                            if str(r["year"]) == year and r[key] == ident and int(r["round"]) == rnd)
                profile = dict(id=ident, name=row["name"], rank=row["position_label"],
                               points=row["points"], title=title,
                               rounds=len({r["round"] for r in entries}),
                               wins=[f"Round {r['round']}" for r in entries if str(r["positionNumber"]) == "1"],
                               podiums=sum(bool(integer(r["positionNumber"], 1, 3)) for r in entries),
                               poles=sum(r.get("polePosition") == "true" for r in entries),
                               fastest=sum(r.get("fastestLap") == "true" for r in entries),
                               career=[int(person.get(field) or 0) for field in (
                                   "totalChampionshipWins", "totalRaceWins", "totalPodiums", "totalPolePositions")])
                if group == "drivers":
                    profile.update(country=person.get("nationalityCountryId") or "",
                                   code=person.get("abbreviation") or row["name"][:3].upper(),
                                   number=entries[-1]["driverNumber"] if entries else "",
                                   teams=list(dict.fromkeys(r["constructorId"] for r in entries
                                                            if r["constructorId"] in ranked_teams)))
                else:
                    profile.update(country=person.get("countryId") or "",
                                   drivers=list(dict.fromkeys(r["driverId"] for r in entries
                                                              if r["driverId"] in ranked_drivers)))
                # Retain named victories and portrait codes in the curated archive.
                old = next((p for p in grid.get(year, {}).get(group, []) if p["id"] == ident), None)
                if old and year == "2026":
                    if len(old["wins"]) == row["wins"]:
                        profile["wins"] = old["wins"]
                    if group == "drivers":
                        profile["code"] = old["code"]
                profiles.append(profile)
            directory[group] = profiles
        grid[year] = directory
    path.write_text(json.dumps(grid, separators=(",", ":")) + "\n", encoding="utf-8")


def generate(*, get_release=source_release, current=None, grid_path=None, reports_path=None) -> dict:
    release, archive = get_release()
    tables = read_csv_archive(archive, reports=reports_path is not None)
    now = datetime.now(timezone.utc)
    tables, published = published_tables(tables, current or now.year)
    result = normalize(tables,current=published,release=release,
                     fetched_at=now.isoformat(timespec="seconds").replace("+00:00","Z"))
    if reports_path is not None:
        if __package__:
            from .report_refresh import publish_reports
        else:
            from report_refresh import publish_reports
        publish_reports(reports_path, tables, result)
    if grid_path is not None:
        update_grid(grid_path, tables, result)
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    grid = args.output.parent.parent / "grid" / "seasons.json"
    reports = args.output.parent.parent / "season" / "reports"
    site = args.output.parent.name == "data"
    result = generate(grid_path=grid if site and grid.is_file() else None,
                      reports_path=reports if site and (reports / "rounds.json").is_file() else None)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,separators=(",",":"),ensure_ascii=True)+"\n",encoding="utf-8")
    print(f"Generated F1DB standings 2016–{result['current_season']} "
          f"from {result['source_release']} ({len(result['seasons'])} seasons).")


if __name__=="__main__":
    main()
