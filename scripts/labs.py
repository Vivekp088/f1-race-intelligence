"""Build the Labs route from the same verified inputs as Replay and Tires."""

from hashlib import sha256
import json
import re

if __package__:
    from .bahrain_tires import REVISION, SOURCE
    from .trackside import weekend
else:
    from bahrain_tires import REVISION, SOURCE
    from trackside import weekend

OPEN = "https://openf1.org/"
TRACE = "https://github.com/TracingInsights-Archive/2025/blob/" + REVISION + "/LICENSE"


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def source(key, url, files, identity, units, sampling, coverage, transforms, missingness, limits):
    return dict(
        source_id=key,
        source_url=url,
        retrieved_at_utc=None,
        source_version_or_commit=REVISION if key == "bahrain" else "content-addressed",
        input_sha256=files,
        license_or_terms_url=[OPEN, TRACE] if key == "bahrain" else [OPEN],
        redistribution_status="Existing local snapshots only. Export calculations without raw series.",
        session_identity=identity,
        units=units,
        time_basis="UTC, elapsed seconds from lap start",
        sampling_resolution=sampling,
        coverage=coverage,
        transformations=transforms,
        missingness=missingness,
        limitations=limits + " Original retrieval clock unavailable.",
        evidence_mode="recorded",
    )


def install(out, publish):
    assets, labs = out / "assets", out / "labs"
    if __package__:
        from . import series
    else:
        import series
    ids = series.RELEASED
    if "TEL-01" in ids:
        sources = {}
        notices = json.loads((assets / "notices.json").read_text(encoding="utf-8"))
        index = (assets / "snapshots.js").read_text(encoding="utf-8")
        for session, name, year, venue, key, drivers in [
            (10006, "suzuka", 2025, "Suzuka", 46, {1: "VER", 4: "NOR"}),
            (11436, "yas", 2026, "Yas Marina", 70, {3: "VER", 1: "NOR", 81: "PIA", 63: "RUS", 12: "ANT"}),
        ]:
            file = f"{name}-{session}-24.json"
            pack = re.search(f'"{session}":"(laps-[a-f0-9]+.b64)"', index)[1]
            laps = weekend(out, session)[0]
            flags = notices[str(session)][0]
            if not flags or any(
                re.search(r"\b(?:SAFETY CAR|VSC|RED FLAG)\b", r[3]) and (r[1] is None or 21 <= r[1] <= 25) for r in flags
            ):
                raise ValueError(f"Review caution windows before including {session}")
            if set(json.loads((assets / file).read_bytes())) != set(map(str, drivers)):
                raise ValueError("Recheck driver mapping")
            cars = []
            for number, code in drivers.items():
                lap, following = [r for r in laps if r[0] == number and r[1] in (24, 25)]
                if lap[7] or following[7] or lap[1] != 24 or abs(lap[2] - sum(lap[3:6])) > 1:
                    raise ValueError("Require a complete non-pit lap and consistent sector times")
                cars.append(dict(number=number, code=code, start=lap[8], ms=lap[2], splits=lap[3:6]))
            manifest = source(
                name,
                OPEN + "docs/",
                {p: digest(assets / p) for p in (file, pack, "notices.json", "layouts.js")},
                f"{year} {venue} race {session} lap 24",
                "ms, km/h, %, gear, binary brake",
                "Irregular car samples, approximately 3.7 Hz",
                list(drivers.values()),
                "Session, car and lap join. Distance from speed, anchored to recorded sector times.",
                "Over 1 s unavailable. No SC or pit laps selected.",
                "Reference drawing only.",
            )
            sources[name] = dict(session=session, file=file, venue=venue, year=year, key=key, cars=cars, manifest=manifest)
        # Only advertise a direct handoff when both drivers’ traces exist.
        # No extra fetch or parallel list of drivers in the replay client.
        transfer = {
            str(r["session"]): [key, [d["code"] for d in r["cars"]]]
            for key, r in sources.items()
        }
        replay = out / "replay.html"
        html = replay.read_text(encoding="utf-8")
        if html.count("data-lab-pairs=") != 1:
            raise ValueError("Expected a single comparison link in Replay")
        payload = json.dumps(transfer, separators=(",", ":"))
        if not re.fullmatch(r'[\w\[\]{}",:]+', payload):
            raise ValueError("Unexpected characters in replay destinations")
        replay.write_text(html.replace("data-lab-pairs='{}'", "data-lab-pairs='" + payload + "'"), encoding="utf-8")
        # Identify the existing payload, not the entire HTML with mutable analytics and site navigation.
        board = (out / "learn/tyres/index.html").read_text(encoding="utf-8").split('data-runs="')[1].split('"')[0]
        sources["bahrain"] = source(
            "bahrain",
            SOURCE,
            {"stint-board": sha256(board.encode()).hexdigest()},
            "2025 Bahrain race 10014",
            "ms, laps, °C, position",
            "One record per lap",
            "20 driver timelines with variable lengths",
            "Existing validated OpenF1 and TracingInsights join",
            "I pit entry, O pit exit, S safety car, X flagged timing. All excluded.",
            "Race position does not measure traffic.",
        )
        if "PWR-04" in ids:
            read = series.snapshot()
            if __package__:
                from .research import ERA_RULES
                from .car_history import DATA, photo_inventory
            else:
                from research import ERA_RULES
                from car_history import DATA, photo_inventory
            catalog = json.loads(read("data/lab-engines.json"))
            pictures = photo_inventory()
            seasons = json.loads((DATA / "season-cars.json").read_bytes())
            cards = []
            for entry in seasons:
                y = entry["year"]
                photo = {1953: 1952, 1955: 1954}.get(y, y)
                cards.append(dict(year=y, car=entry["car"], team=entry["team"], wins=entry["wins"], races=entry["races"],
                                  multiple=entry["multiple"], units=catalog["rows"][str(y)], photo=photo, credit=pictures[str(photo)]))
            catalog["rows"] = cards
            catalog["notes"] = [r for r in ERA_RULES if r[1] == "Engines"]
            (labs / "engines.json").write_text(json.dumps(catalog, separators=(",", ":")), encoding="utf-8")
            sources["engines"] = digest(labs / "engines.json")
            for key in ("weekends", "conditions"):
                if {"weekends": "DS-01", "conditions": "DS-04"}[key] not in ids:
                    continue
                target = labs / (key + ".json")
                target.write_bytes(read("data/lab-" + key + ".json"))
                sources[key] = digest(target)
            # Keep provenance with the published hashes so the notebooks and client share the same snapshot.
            notes = {
                "engines": ("1950–2026 · winning-car archive", "liters, layout", "77 seasons",
                            "Join by entrant, chassis and engine manufacturer. Retain ambiguous alternatives.",
                            "Blank when unresolved.", "Does not identify a specific race engine."),
                "weekends": ("2023–26 · race, sprint and qualifying", "positions, points, ms", "93 Grands Prix",
                             "Keep post-penalty order. Join the Studio session key by season, round and date.",
                             "Null grids and qualifying segments stay missing.", "Field membership is retrospective."),
                "conditions": ("Melbourne and Sakhir · 2025", "ms, °C, m/s, degrees", "8 drivers per race",
                               "Align session offsets to UTC lap starts. Filter outside the timed interval.",
                               "Missing or rejected station observations leave gaps.", "No corner-level inference."),
            }
            sources["investigations"] = {}
            for key, (identity, units, coverage, transforms, missing, limits) in notes.items():
                if key not in sources:
                    continue
                track = key == "conditions"
                info = source(key, SOURCE.split("/Bahrain")[0] if track else catalog["url"],
                              {key + ".json": sources[key]}, identity, units, "Per lap" if track else "Per entry",
                              coverage, transforms, missing, limits)
                info.update(time_basis="UTC" if track else "Season and event dates",
                            license_or_terms_url=[TRACE if track else "https://creativecommons.org/licenses/by/4.0/"],
                            source_version_or_commit=REVISION if track else "F1DB v2026.23.0",
                            redistribution_status="Attributed extract. Preserve source credit, changes and license.")
                sources["investigations"][key] = info

        if "OBS-02" in ids:
            (labs / "scores.json").write_bytes(series.snapshot()("site/labs/scores.json"))
            scores = labs / "scores.json"
            if json.loads(scores.read_bytes())["source"] != digest(assets / "suzuka-10006-24.json"):
                raise ValueError("Rebuild historical signal study for the updated source.")
            sources["scoreFile"] = digest(scores)
        courses = json.loads((assets / "places.json").read_bytes())
        sources["circuits"] = {
            "files": {k: digest(assets / k) for k in ("layouts.js", "circuits.js")},
            "names": [str(place[3]) for place in courses[:24]],
        }
        path = labs / "sessions.json"
        path.write_text(json.dumps(sources, separators=(",", ":")), encoding="utf-8")
    template = labs / "bench.html"
    body = template.read_text(encoding="utf-8")
    template.unlink()
    if len(ids) < len(series.ORDER):
        body += series.preview(out, hidden=True)
    version = sha256(b"".join(p.read_bytes() for p in sorted(labs.iterdir()) if p.is_file())).hexdigest()[:12]
    publish(
        "labs/index.html",
        "Engineering Labs",
        body,
        scripts=("ghost", "instruments", "tools") if "TEL-01" in ids else (),
        desc="Try a wind tunnel, inspect a race car or compare recorded laps in interactive engineering experiments.",
        payload=f'<link rel="stylesheet" href="bench.css?v={version}">'
        f'<link rel="stylesheet" href="investigate.css?v={version}">'
        f'<script type="module" src="directory.js?v={version}"></script>',
    )
