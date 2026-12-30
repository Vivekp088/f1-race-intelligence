"""Publish post-2026 GP reports alongside the standings, from the same F1DB release."""
from collections import defaultdict
from datetime import date
import json
from xml.etree import ElementTree


def write(path, value):
    path.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf-8")


def publish_reports(root, tables, snapshot):
    # Leave the curated replay archive (and all old round URLs) in place.
    layouts = {p.stem: p for p in (root.parent.parent / "assets/tracks").glob("*.svg")}
    seasons = [2026]
    drivers = {r["id"]: r for r in tables["drivers"]}
    teams = {r["id"]: r for r in tables["constructors"]}
    groups = defaultdict(list)
    for key in ("results", "races", "fastest", "pits"):
        for row in tables.get(key, []):
            if int(row["year"]) > 2026:
                groups[int(row["year"]), int(row["round"]), key].append(row)

    for year in range(2027, snapshot["current_season"] + 1):
        season = snapshot["seasons"][str(year)]
        directory = root / str(year)
        directory.mkdir(exist_ok=True)
        index = []
        previous = {"drivers": {}, "constructors": {}}
        for rnd in range(1, season["drivers"]["round"] + 1):
            gp, = groups[year, rnd, "races"]
            results = sorted(groups[year, rnd, "results"], key=lambda r: int(r["positionDisplayOrder"]))
            # Fail the build on inconsistent classifications, leaving the last deployment intact.
            if (date.fromisoformat(gp["date"]).year != year
                    or [r["positionNumber"] for r in results[:3]] != ["1", "2", "3"]
                    or len({r["driverId"] for r in results}) != len(results)
                    or not results[0]["time"] or int(results[0]["laps"]) <= 0
                    or any(r["raceId"] != gp["id"] for r in results)):
                raise ValueError(f"Invalid GP classification for {year} round {rnd}")
            name = gp["grandPrixId"].replace("-", " ").title().replace("Sao Paulo", "São Paulo")
            report = dict(year=year, round=rnd, name=name, date=gp["date"], release=snapshot["source_release"],
                          venue=gp["circuitId"].replace("-", " ").title(), km=gp["courseLength"],
                          laps=int(results[0]["laps"]), drivers=[], events=[], weather=[], moves={})
            layout = layouts.get(gp.get("circuitLayoutId"))
            if layout:
                report["track"] = ElementTree.parse(layout).find("{http://www.w3.org/2000/svg}path").get("d")
            for kind, key, lookup in (("drivers", "dc", drivers), ("constructors", "cc", teams)):
                entry = season[kind]["history"][rnd - 1]
                if entry["round"] != rnd:
                    raise ValueError(f"Missing {kind} standings for {year} round {rnd}")
                now = {r["id"]: [str(r["position"] or "—"), r["points"]] for r in entry["rows"]}
                report[key] = [[lookup[i]["name"], *previous[kind].get(i, ["—", 0]), *rank]
                               for i, rank in now.items()]
                previous[kind] = now

            fast = {r["driverId"]: r for r in groups[year, rnd, "fastest"]}
            pits = defaultdict(list)
            for stop in groups[year, rnd, "pits"]:
                # F1DB includes driving through the lane. Never rank this as stationary time.
                lane = int(stop["timeMillis"]) / 1000 if stop["timeMillis"] else None
                pits[stop["driverId"]].append([int(stop["lap"]), None, lane, None, None])
            for r in results:
                i = r["driverId"]
                person = drivers[i]
                best = fast.get(i, {})
                gap = int(r["gapMillis"]) if r["gapMillis"] else None
                report["drivers"].append(dict(
                    name=person["name"], code=person["abbreviation"] or person["name"][:3].upper(),
                    num=int(r["driverNumber"]), team=teams[r["constructorId"]]["name"],
                    pos=r["positionText"], grid=r["gridPositionNumber"] or r["gridPositionText"] or "—",
                    qual=r["qualificationPositionText"] or "—", points=float(r["points"] or 0),
                    time=r["time"], gap=r["gap"], ms=0 if r["positionNumber"] == "1" else gap,
                    laps=int(r["laps"] or 0), reason=r["reasonRetired"], pen=float(r["timePenalty"] or 0),
                    fastest=int(best["timeMillis"]) if best.get("timeMillis") else None,
                    raceLap=best.get("lap"), fl=None, stops=pits[i], runs=[], times=[]))
            write(directory / f"{rnd}.json", report)
            index.append([rnd, name])
        write(directory / "rounds.json", index)
        seasons.append(year)
    write(root / "seasons.json", seasons)
