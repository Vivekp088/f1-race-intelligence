"""Derive comparable race splits. A map's geometry and its example telemetry are independent."""
import json
import re

if __package__:
    from .trackside import weekend
else:
    from trackside import weekend

# Venues outside the OpenF1 archive. Three individual facts from each FIA race sheet.
FIA = "https://www.fia.com/sites/default/files/2021_{}_f1_r0_timing_racebestsectortimes_v01.pdf"
ARCHIVE = {
    75: ("03_por", [("VER", 23186), ("BOT", 30617), ("BOT", 25892)]),
    5: ("16_tur", [("BOT", 33728), ("BOT", 31623), ("BOT", 25081)]),
}


def fastest(race, rows):
    names = {n: code for code, n, *_ in race["drivers"]}
    picks = [None, None, None]
    for row in rows:
        n, lap, duration, *rest = row
        splits = rest[:3]
        if (n not in names or not lap or not duration or len(splits) != 3
                or any(not isinstance(v, int) or v <= 0 for v in splits)
                or abs(sum(splits) - duration) > 3):
            continue
        for k, time in enumerate(splits):
            if picks[k] is None or time < picks[k]["ms"]:
                picks[k] = {"ms": time, "drivers": {}}
            if time == picks[k]["ms"]:
                drivers = picks[k]["drivers"]
                drivers[names[n]] = min(lap, drivers.get(names[n], lap))
    return {"year": race["year"], "id": race["id"], "best": picks}


def records(root):
    assets = root / "assets"
    catalogue = (assets / "catalogue.js").read_text(encoding="utf-8")
    races, _ = json.JSONDecoder().raw_decode(catalogue.split("window.raceCatalogue=")[1])
    latest = {r["key"]: r for r in sorted(races, key=lambda r: r["date"]) if r["year"] <= 2026}
    keys = json.loads(re.search(r"const keys = (\[[0-9,\s]+\]);",
                               (assets / "ghost.js").read_text(encoding="utf-8"))[1].replace(",\n  ]", "]"))
    result = []
    for key in keys:
        race = latest.get(key)
        if race:
            row = fastest(race, weekend(root, race["id"])[0])
        elif key in ARCHIVE:
            source, sectors = ARCHIVE[key]
            row = {"year": 2021, "source": FIA.format(source),
                   "best": [{"ms": ms, "drivers": {code: None}} for code, ms in sectors]}
        else:
            raise ValueError(f"Review missing race source for circuit {key}")
        result.append(dict(row, key=key))
    return result


def install(root):
    data = json.dumps(records(root), separators=(",", ":"))
    # Keep layouts.js a single literal array. Circuit profiling reads it as data.
    guide = root / "assets/guide.js"
    guide.write_text("window.raceSectorBests=" + data + ";\n" + guide.read_text(encoding="utf-8"), encoding="utf-8")
