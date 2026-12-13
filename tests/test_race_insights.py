"""Synthetic, offline regression coverage for v0.3 race insights."""
from __future__ import annotations

import unittest

from services.historical_demo import build_snapshot
from services.race_insights import (
    clean_lap_table, pace_summary, sector_summary, stint_lap_table,
    stint_summary, race_story,
)

SESSION = {"session_key": 12345, "country_name": "Bahrain", "date_start": "2025-04-13T15:00:00Z"}
DRIVERS = [
    {"driver_number": 1, "name_acronym": "AAA"},
    {"driver_number": 2, "name_acronym": "BBB"},
]


def sample():
    laps = []
    for driver, values in [(1, [92, 91, 130, 92]), (2, [94, 93, 93, 95])]:
        for lap, seconds in enumerate(values, 1):
            laps.append({
                "driver_number": driver, "lap_number": lap, "lap_duration": seconds,
                "duration_sector_1": 30, "duration_sector_2": 31,
                "duration_sector_3": seconds - 61,
                "is_pit_out_lap": driver == 2 and lap == 4,
            })
    stints = [
        {"driver_number": 1, "lap_start": 1, "lap_end": 2, "compound": "MEDIUM"},
        {"driver_number": 1, "lap_start": 3, "lap_end": 4, "compound": "HARD"},
        {"driver_number": 2, "lap_start": 1, "lap_end": 4, "compound": "SOFT"},
    ]
    events = [
        {"date": "2025-04-13T15:01:00Z", "lap_number": 2,
         "message": "YELLOW FLAG", "category": "Flag"},
        {"date": "2025-04-13T15:04:00Z", "lap_number": 4,
         "message": "Driver under investigation", "category": "Other"},
    ]
    return build_snapshot(SESSION, DRIVERS, laps, stints, events)


class RaceInsightsTests(unittest.TestCase):
    def test_exclusions_and_no_extrapolated_event_laps(self):
        snapshot = sample()
        clean = clean_lap_table(snapshot)
        self.assertFalse(clean.loc[(clean.driver == "AAA") & (clean.lap == 2), "analysis_clean"].iloc[0])
        self.assertFalse(clean.loc[(clean.driver == "AAA") & (clean.lap == 3), "analysis_clean"].iloc[0])
        self.assertFalse(clean.loc[(clean.driver == "BBB") & (clean.lap == 4), "analysis_clean"].iloc[0])
        self.assertTrue(clean.loc[(clean.driver == "AAA") & (clean.lap == 4), "analysis_clean"].iloc[0])
        self.assertTrue(clean_lap_table(snapshot, exclude_flagged=False).loc[
            lambda df: (df.driver == "AAA") & (df.lap == 2), "analysis_clean"
        ].iloc[0])

    def test_green_flag_is_not_mistaken_for_neutralization(self):
        snapshot = sample()
        snapshot.events.loc[len(snapshot.events)] = [
            __import__("pandas").Timestamp("2025-04-13T15:06:00Z"),
            "Flag", "GREEN FLAG", 4,
        ]
        filtered = clean_lap_table(snapshot)
        self.assertTrue(filtered.loc[
            (filtered.driver == "AAA") & (filtered.lap == 4), "analysis_clean"
        ].iloc[0])

    def test_pace_and_sector_summary(self):
        snapshot = sample()
        pace = pace_summary(snapshot)
        self.assertEqual(pace["Driver"].tolist(), ["AAA", "BBB"])
        self.assertEqual(pace.loc[0, "Clean laps"], 2)
        self.assertAlmostEqual(pace.loc[0, "Median (s)"], 92.0)
        sector = sector_summary(snapshot)
        self.assertEqual(set(sector.Driver), {"AAA", "BBB"})
        self.assertAlmostEqual(sector.loc[sector.Driver == "AAA", "S1 median (s)"].iloc[0], 30)

    def test_stint_age_is_not_tyres_actual_age(self):
        snapshot = sample()
        joined = stint_lap_table(snapshot)
        row = joined.loc[(joined.driver == "AAA") & (joined.lap == 4)].iloc[0]
        self.assertEqual(row.compound, "HARD")
        self.assertEqual(row.stint_lap, 2)
        result = stint_summary(snapshot)
        self.assertEqual(len(result), 3)

    def test_race_story_does_not_claim_recorded_pit(self):
        result = race_story(sample())
        self.assertEqual(len(result), 3)
        transitions = result[result.Type == "Stint change"]
        self.assertEqual(len(transitions), 1)
        self.assertIn("Inferred", transitions.Source.iloc[0])
        self.assertTrue(result["Event"].str.contains("under investigation").any())

    def test_missing_optional_data(self):
        snapshot = build_snapshot(SESSION, DRIVERS, [
            {"driver_number": 1, "lap_number": 1, "lap_duration": 91}
        ])
        self.assertTrue(race_story(snapshot).empty)
        self.assertTrue(stint_summary(snapshot).empty)
        self.assertEqual(pace_summary(snapshot)["Clean laps"].iloc[0], 1)
