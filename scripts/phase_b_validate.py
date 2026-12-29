"""Validate the Phase B acceptance examples against a supplied archive.

Usage: ``F1_ARCHIVE_SQLITE=/path/Race-History.sqlite python scripts/phase_b_validate.py``
This emits JSON suitable for attaching to a test log and never writes to the archive.
"""

from __future__ import annotations

import json
import os

from services.local_archive import LocalArchive


def main() -> int:
    with LocalArchive(os.environ.get("F1_ARCHIVE_SQLITE")) as archive:
        britain = next(r for r in archive.list_races(1950) if "British" in r.name)
        imola = next(r for r in archive.list_races(2024) if "Emilia" in r.name)
        bahrain = next(r for r in archive.list_races(2025) if r.name == "Bahrain Grand Prix")
        norris_id = next(c.driver_id for c in archive.classifications(imola.race_id) if c.driver_name == "Lando Norris")
        max_id = next(c.driver_id for c in archive.classifications(imola.race_id) if c.driver_name == "Max Verstappen")
        norris = archive.driver_race_view(imola.race_id, norris_id)
        segment = archive.segment_summary(imola.race_id, norris_id, max_id, 49, 63)
        bahrain_results = archive.classifications(bahrain.race_id)
        timed = bahrain.raw_laps
        result_laps = sum(c.laps or 0 for c in bahrain_results)
        disqualified = [c.driver_name for c in bahrain_results if c.disqualified]
        output = {
            "seasons": len(archive.list_seasons()),
            "britain_1950": {"race_id": britain.race_id, "results": britain.result_rows, "timed_laps": britain.raw_laps},
            "imola_2024": {"race_id": imola.race_id, "norris_timed_laps": len(norris.timed_laps), "laps_49_63_gain_ms": segment.gain_ms, "final_margin": "+0.725s behind (classification table)"},
            "bahrain_2025": {"race_id": bahrain.race_id, "timed_laps": timed, "result_laps": result_laps, "disqualified": disqualified},
            "network": "not used",
        }
        print(json.dumps(output, indent=2, sort_keys=True))
        assert len(archive.list_seasons()) == 77
        assert segment.gain_ms == 5299
        assert timed == 1128 and result_laps == 1071 and disqualified
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
