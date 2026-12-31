"""Small synthetic sessions exercise the scheduled refresh without contacting OpenF1."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import unittest

from scripts.report_timing import parse, race_sessions, refresh


class ReportTiming(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.cache = self.root / "cache"
        self.day = "2027-03-07"
        self.race = dict(year=2027, date=self.day, round=1, laps=2, drivers=[
            dict(num=42, code="ABC", fastest=81001, laps=2, times=[], runs=[]),
            dict(num=7, code="DEF", fastest=None, laps=1, times=[], runs=[])])
        self.session = dict(year=2027, session_type="Race", session_name="Race",
                            date_start=self.day + "T02:00:00+00:00", session_key=100)
        self.lap = dict(driver_number=42, session_key=100, lap_number=2, lap_duration=81.001,
                        duration_sector_1=30, duration_sector_2=20, duration_sector_3=31.001,
                        is_pit_out_lap=True, st_speed=315, date_start=self.day + "T02:05:00+00:00")
        self.stint = dict(driver_number=42, session_key=100, lap_start=1, lap_end=2,
                          compound="SOFT", tyre_age_at_start=0)
        self.feeds = {"sessions": [self.session],
                      "laps": [dict(self.lap, lap_number=1, lap_duration=84), self.lap, dict(self.lap, lap_number=1, driver_number=7)],
                      "stints": [self.stint, dict(self.stint, driver_number=7)]}
        def event(second, **details):
            return dict(session_key=100, date=self.day + f"T02:05:{second:02d}+00:00", **details)
        self.feeds.update(
            pit=[event(15, driver_number=42, lap_number=2, lane_duration=21.1, stop_duration=2.2)],
            position=[dict(event(1, driver_number=42, position=2), date=self.day + "T02:04:31+00:00"),
                      event(44, driver_number=42, position=3)],
            overtakes=[event(sec, overtaking_driver_number=42, overtaken_driver_number=7) for sec in (20, 51)],
            race_control=[event(12, message="CAR 7 UNDER INVESTIGATION", lap_number=1),
                          event(52, message="5 SECOND TIME PENALTY FOR CAR 7", lap_number=2)],
            weather=[event(1, air_temperature=23, track_temperature=39, rainfall=0, wind_speed=0)])
        self.calls = []
        self.path = self.root / "2027/1.json"
        self.path.parent.mkdir()
        (self.root / "seasons.json").write_text("[2026,2027]")
        (self.path.parent / "rounds.json").write_text('[[1,"Test"]]')
        (self.root / "1.json").write_text("untouched")

    def run_refresh(self):
        self.path.write_text(json.dumps(self.race))
        self.calls.clear()

        def get(query):
            key = query.split("?")[0]
            self.calls.append(key)
            if key not in self.feeds:
                raise TimeoutError("delayed")
            return self.feeds[key]

        refresh(self.root, self.cache, get, lambda _: None)
        return json.loads(self.path.read_text())

    def test_no_requests_during_offseason(self):
        (self.root / "seasons.json").write_text("[2026]")
        self.run_refresh()
        self.assertEqual(self.calls, [])

    def test_reject_sprints_cancellations_and_ambiguous_dates(self):
        self.assertEqual(race_sessions([dict(self.session, session_name="Sprint"),
                                        dict(self.session, is_cancelled=True)], 2027), {})
        self.assertEqual(race_sessions([self.session, dict(self.session, session_key=101)], 2027), {})

    def test_retry_missing_feed_and_reuse_validated_data(self):
        del self.feeds["stints"]
        result = self.run_refresh()
        driver = result["drivers"][0]
        self.assertEqual(driver["times"][1][:6], [2, 81001, 30000, 20000, 31001, 1])
        self.assertEqual(driver["times"][1][7:], [None, None, 315])
        self.assertEqual(driver["fl"], 2)
        self.assertEqual(driver["runs"], [])
        self.feeds["stints"] = [self.stint, dict(self.stint, driver_number=7)]
        full = self.run_refresh()
        self.assertEqual(self.calls, ["stints"])
        self.assertEqual(full["drivers"][0]["runs"], [[1, 2, "SOFT", 0]])
        self.assertEqual(self.run_refresh(), full)
        self.assertEqual(self.calls, [])
        self.assertEqual((self.root / "1.json").read_text(), "untouched")
        self.assertNotIn("radio", json.dumps(full))

    def test_retry_partial_feed_without_losing_known_laps(self):
        complete = self.feeds.pop("laps")
        self.feeds["laps"] = [self.lap]
        partial = self.run_refresh()
        del self.feeds["laps"]
        self.assertEqual(self.run_refresh(), partial)
        self.assertEqual(self.calls, ["laps"])
        self.feeds["laps"] = complete
        self.assertEqual(len(self.run_refresh()["drivers"][0]["times"]), 2)

    def test_mismatched_or_incomplete_laps_do_not_block_tires(self):
        for change in (dict(session_key=200), dict(lap_number=1), dict(lap_duration=91)):
            self.feeds["laps"] = [dict(self.lap, **change)]
            driver = self.run_refresh()["drivers"][0]
            self.assertEqual(driver["times"], [])
            self.assertTrue(driver["runs"])

    def test_reject_overlaps_and_clip_to_driver_distance(self):
        with self.assertRaises(ValueError):
            parse(self.race, 100, "stints", [self.stint, dict(self.stint, lap_start=2)])
        stints = parse(self.race, 100, "stints", [self.stint, dict(self.stint, driver_number=7)])
        self.assertEqual(stints[7], [[1, 1, "SOFT", 0]])

    def test_control_weather_overtakes_and_pit_windows(self):
        self.race["drivers"][0]["code"] = "ABC"
        self.feeds["weather"].append(dict(self.feeds["weather"][0], date=self.day + "T03:00:00+00:00"))
        self.feeds["race_control"].reverse()
        self.feeds["race_control"].append(self.feeds["race_control"][0])
        result = self.run_refresh()
        self.assertEqual(result["weather"], [[0, 23, 39, 0, 0]])
        self.assertEqual(result["moves"], {"ABC": 1})
        self.assertEqual(result["drivers"][0]["stops"], [[2, 2.2, 21.1, 2, 3]])
        self.assertEqual([e[0] for e in result["events"]], [1, 2])
        self.assertNotIn("radio", self.calls)

    def test_lane_time_is_never_a_stationary_time(self):
        self.race["drivers"][0]["stops"] = [[1, None, 21.1, None, None]]
        self.feeds["pit"][0].pop("stop_duration")
        first = self.run_refresh()
        self.assertEqual(first["drivers"][0]["stops"][0][:3], [1, None, 21.1])
        self.feeds["pit"][0]["stop_duration"] = 2.3
        import time
        now = time.time()
        with patch("scripts.report_events.time.time", return_value=now + 21600):
            updated = self.run_refresh()
            self.assertEqual(updated["drivers"][0]["stops"][0][:3], [1, 2.3, 21.1])
        del self.feeds["pit"]
        with patch("scripts.report_events.time.time", return_value=now + 43200):
            self.assertEqual(self.run_refresh(), updated)

    def test_bad_session_or_missing_pit_does_not_invent_readings(self):
        self.feeds["weather"][0]["session_key"] = 99
        del self.feeds["pit"]
        result = self.run_refresh()
        self.assertEqual(result["weather"], [])
        self.assertEqual(result["moves"], {})
        self.assertTrue(result["events"])
        self.assertTrue(result["drivers"][0]["times"])
