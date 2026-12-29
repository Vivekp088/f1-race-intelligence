"""Offline acceptance checks. Run python -m scripts.phase_b_validate --all-races."""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from services.local_archive import ArchiveError, LocalArchive, SNAPSHOT_SHA256, summarize


def require(actual, expected, label):
    if actual != expected:
        raise ValueError(f"{label} expected {expected!r}, got {actual!r}")


def cases(archive: LocalArchive) -> dict:
    seasons = archive.list_seasons()
    require(seasons, tuple(range(1950, 2027)), "season selector")
    britain = archive.race_view(833)
    require(
        (britain.race.year, britain.race.name, len(britain.entries), britain.recorded),
        (1950, "British Grand Prix", 23, 0),
        "Britain coverage",
    )

    imola = archive.race_view(1127)
    norris = imola.driver(846)
    max_v = imola.driver(830)
    segment = summarize(norris, max_v, 49, 63)
    require(
        (imola.race.year, imola.race.name, segment.comparable_laps, segment.missing_laps, segment.gain_ms),
        (2024, "Emilia Romagna Grand Prix", 15, 0, 5299),
        "Imola pace",
    )
    require(
        (norris.classification.position_text, norris.classification.time, max_v.classification.position_text),
        ("2", "+0.725", "1"),
        "Imola result",
    )

    bahrain = archive.race_view(1148)
    car = bahrain.driver(807)
    result = car.classification
    require(
        (bahrain.race.year, bahrain.race.name, bahrain.recorded, bahrain.result_laps),
        (2025, "Bahrain Grand Prix", 1128, 1071),
        "Bahrain coverage",
    )
    require(
        (result.car, result.status, result.position_text, result.disqualified, result.laps),
        ("27", "Disqualified", "D", True, 0),
        "Bahrain car 27 result",
    )
    require(
        [lap.lap for lap in car.timed_laps if lap.milliseconds and lap.milliseconds > 0],
        list(range(1, 58)),
        "Bahrain car 27 timing",
    )
    return {
        "seasons": len(seasons),
        "britain_1950": {"results": len(britain.entries), "timed_laps": britain.recorded},
        "imola_2024": {
            "paired_laps": segment.comparable_laps,
            "norris_ms": segment.left_total_ms,
            "verstappen_ms": segment.right_total_ms,
            "gain_ms": segment.gain_ms,
            "classification_gap": norris.classification.time,
        },
        "bahrain_2025": {
            "timed_laps": bahrain.recorded,
            "result_laps": bahrain.result_laps,
            "car_27_timed": len(car.timed_laps),
            "car_27_result": result.laps,
            "car_27_status": result.status,
        },
    }


def sweep(archive: LocalArchive) -> dict:
    """Exercise the same read surface as the UI for every selectable event."""
    totals = Counter()
    races = set()
    unlinked = {}
    disputes = {}
    for year in archive.list_seasons():
        for race in archive.list_races(year):
            view = archive.race_view(race.race_id)
            require(view.race, race, "season selection")
            require(race.year, year, "year")
            require(race.race_id in races, False, "duplicate race")
            races.add(race.race_id)
            require(view.recorded + view.unassigned_laps, race.clean_laps, "attribution")
            if view.unassigned_laps:
                unlinked[race.race_id] = view.unassigned_laps
            if race.conflicted_keys:
                disputes[race.race_id] = race.conflicted_keys
            totals.update(
                races=1,
                results=len(view.entries),
                timed_events=int(view.recorded > 0),
                raw_rows=race.raw_laps,
                clean_rows=race.clean_laps,
                assigned=view.recorded,
                disputed=race.conflicted_keys,
                repeated_drivers=len({row.classification.driver_id for row in view.entries if row.ambiguous}),
            )
    require(
        dict(totals),
        dict(
            races=1172,
            results=27744,
            timed_events=815,
            raw_rows=892621,
            clean_rows=890370,
            assigned=890188,
            disputed=272,
            repeated_drivers=85,
        ),
        "archive coverage",
    )
    require(unlinked, {1188: 69, 1190: 56, 1191: 57}, "unassigned laps")
    require(disputes, {372: 119, 356: 153}, "disputed lap keys")
    return {**totals, "unassigned": sum(unlinked.values()), "results_only": totals["races"] - totals["timed_events"]}


def block_network(event, args):
    if event in {"socket.connect", "socket.getaddrinfo", "socket.sendto"}:
        raise RuntimeError(f"Unexpected network access during offline check ({event})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all-races", action="store_true", help="Check every selector entry and all timing counts")
    args = parser.parse_args()
    sys.addaudithook(block_network)
    try:
        with LocalArchive(verify_snapshot=True) as archive:
            report = {"sha256": SNAPSHOT_SHA256, **cases(archive)}
            if args.all_races:
                report["coverage"] = sweep(archive)
    except (ArchiveError, ValueError, KeyError) as exc:
        parser.error(str(exc))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
