"""Small synthetic sessions exercise the scheduled refresh without contacting OpenF1."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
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
            dict(num=42, fastest=81001, laps=2, times=[], runs=[]),
            dict(num=7, fastest=None, laps=1, times=[], runs=[])])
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
