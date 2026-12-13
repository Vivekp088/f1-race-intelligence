"""Historical demo regression tests. All provider responses are synthetic fixtures."""
from __future__ import annotations

import unittest
from unittest.mock import patch

import pandas as pd

from services.historical_demo import (
    RACE_PRESETS, HistoricalDataError, _public_fetch, build_snapshot,
    driver_summary, lap_comparison, load_historical_race, normalize_drivers,
    normalize_events, normalize_laps, normalize_stints,
)

SESSION = {
    "session_key": 9987, "session_name": "Race", "country_name": "Bahrain",
    "date_start": "2025-04-13T15:00:00Z", "date_end": "2025-04-13T17:00:00Z",
}
DRIVERS = [
    {"driver_number": 1, "name_acronym": "AAA", "full_name": "Demo Driver One",
     "team_name": "Example A"},
    {"driver_number": 2, "name_acronym": "BBB", "full_name": "Demo Driver Two",
     "team_name": "Example B"},
]
LAPS = [
    {"driver_number": 1, "lap_number": 1, "lap_duration": 93.0,
     "duration_sector_1": 30, "duration_sector_2": 31, "duration_sector_3": 32},
    {"driver_number": 1, "lap_number": 2, "lap_duration": 92.0,
     "duration_sector_1": 30, "duration_sector_2": 30, "duration_sector_3": 32},
    {"driver_number": 2, "lap_number": 1, "lap_duration": 92.2},
    {"driver_number": 2, "lap_number": 2, "lap_duration": 93.2},
    {"driver_number": 2, "lap_number": 3, "lap_duration": None},
]
STINTS = [
    {"driver_number": 1, "lap_start": 1, "lap_end": 20, "compound": "MEDIUM"},
    {"driver_number": 2, "lap_start": 1, "lap_end": 18, "compound": "SOFT"},
]
EVENTS = [
    {"date": "2025-04-13T15:21:30Z", "message": "YELLOW FLAG", "category": "Flag", "lap_number": 10},
    {"date": "2025-04-13T15:03:10Z", "message": "GREEN LIGHT", "category": "Flag", "lap_number": 1},
]


def fake_fetch(endpoint, params):
    assert isinstance(params, dict)
    if endpoint == "sessions":
        assert params == {"year": 2025, "country_name": "Bahrain", "session_name": "Race"}
        return [SESSION]
    assert params["session_key"] == 9987
    return {"drivers": DRIVERS, "laps": LAPS, "stints": STINTS, "race_control": EVENTS}[endpoint]


class HistoricalModelTests(unittest.TestCase):
    def test_snapshot_consistency_and_provenance(self):
        snapshot = load_historical_race(2025, "Bahrain", fake_fetch)
        self.assertEqual(snapshot.session_key, 9987)
        self.assertEqual(snapshot.grand_prix, "Bahrain")
        self.assertEqual(snapshot.driver_codes, ["AAA", "BBB"])
        self.assertEqual(len(snapshot.laps), 4)
        self.assertEqual(len(snapshot.events), 2)
        self.assertEqual(snapshot.events.iloc[0]["message"], "GREEN LIGHT")
        self.assertEqual(set(snapshot.laps.driver), set(snapshot.drivers.code))
        self.assertEqual(snapshot.warnings, ())

    def test_pace_delta_sign_and_overlap(self):
        snapshot = load_historical_race(2025, "Bahrain", fake_fetch)
        pair = lap_comparison(snapshot, "AAA", "BBB")
        self.assertEqual(pair.lap.tolist(), [1, 2])
        self.assertAlmostEqual(pair.delta_s.iloc[0], -0.8)
        self.assertAlmostEqual(pair.delta_s.iloc[1], 1.2)
        summary = driver_summary(snapshot)
        self.assertEqual(summary.Driver.tolist(), ["AAA", "BBB"])
        self.assertEqual(summary.Laps.tolist(), [2, 2])

    def test_pit_out_laps_removed_from_head_to_head(self):
        marked = [dict(x) for x in LAPS]
        marked[0]["is_pit_out_lap"] = True
        snapshot = build_snapshot(SESSION, DRIVERS, marked, STINTS, EVENTS)
        self.assertEqual(lap_comparison(snapshot, "AAA", "BBB").lap.tolist(), [2])

    def test_bad_and_duplicate_records_are_safely_filtered(self):
        augmented = LAPS + [
            {"driver_number": 99, "lap_number": 1, "lap_duration": 91.0},
            {"driver_number": 1, "lap_number": 99, "lap_duration": -1},
            {"driver_number": 1, "lap_number": 2, "lap_duration": 92.0},
        ]
        snapshot = build_snapshot(SESSION, DRIVERS, augmented, STINTS, EVENTS)
        self.assertEqual(len(snapshot.laps), 4)
        self.assertTrue(snapshot.laps.lap_seconds.notna().all())

    def test_validation_and_empty_states(self):
        snapshot = build_snapshot(SESSION, DRIVERS, LAPS)
        self.assertTrue(snapshot.stints.empty)
        self.assertTrue(snapshot.events.empty)
        with self.assertRaisesRegex(HistoricalDataError, "different drivers"):
            lap_comparison(snapshot, "AAA", "AAA")
        with self.assertRaisesRegex(HistoricalDataError, "available"):
            lap_comparison(snapshot, "AAA", "ZZZ")
        with self.assertRaisesRegex(HistoricalDataError, "demo list"):
            load_historical_race(2026, "Unapproved", fake_fetch)
        with self.assertRaisesRegex(HistoricalDataError, "no usable lap"):
            normalize_laps([], snapshot.drivers)

    def test_optional_service_failure_does_not_block_lap_data(self):
        def partial(endpoint, params):
            if endpoint in ("stints", "race_control"):
                raise RuntimeError("Cannot fetch optional data")
            return fake_fetch(endpoint, params)
        snapshot = load_historical_race(2025, "Bahrain", partial)
        self.assertEqual(len(snapshot.warnings), 2)
        self.assertEqual(len(snapshot.laps), 4)

    def test_no_completed_session_is_actionable(self):
        def no_race(endpoint, params):
            return []
        with self.assertRaisesRegex(HistoricalDataError, "completed race"):
            load_historical_race(2025, "Bahrain", no_race)

    def test_future_race_not_loaded(self):
        session = dict(SESSION)
        session["date_start"] = "2999-04-13T15:00:00Z"
        session["date_end"] = "2999-04-13T17:00:00Z"
        def future(endpoint, params):
            return [session]
        with self.assertRaisesRegex(HistoricalDataError, "completed race"):
            load_historical_race(2025, "Bahrain", future)

    def test_public_http_never_sends_authorization_headers(self):
        with patch("services.historical_demo.get_json", return_value=[]) as request:
            self.assertEqual(_public_fetch("laps", {"session_key": 9987}), [])
            self.assertEqual(request.call_args.kwargs["headers"], {})
            self.assertEqual(request.call_args.args[0], "https://api.openf1.org/v1/laps")

    def test_provider_exception_does_not_echo_secrets(self):
        with patch("services.historical_demo.get_json", side_effect=RuntimeError("token=SECRET")):
            with self.assertRaises(HistoricalDataError) as caught:
                _public_fetch("laps", {"session_key": 9987})
            self.assertNotIn("SECRET", str(caught.exception))

    def test_non_list_provider_response_fails_closed(self):
        with patch("services.historical_demo.get_json", return_value={"error": "bad"}):
            with self.assertRaisesRegex(HistoricalDataError, "unexpected"):
                _public_fetch("laps", {})


def test_streamlit_demo_starts_without_network():
    """AppTest does not click Load, so no provider calls are expected."""
    from pathlib import Path
    from streamlit.testing.v1 import AppTest

    with patch("services.historical_demo._public_fetch", side_effect=AssertionError("Unexpected network")):
        page = Path(__file__).resolve().parents[1] / "historical_demo.py"
        app = AppTest.from_file(str(page), default_timeout=25).run()
        assert not app.exception
        assert any("Historical Race Explorer" in heading.value for heading in app.title)
        assert any("Load historical race" in button.label for button in app.button)
