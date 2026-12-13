"""Offline tests for the attributed historical standings pipeline; no network calls."""
from __future__ import annotations

import json
from pathlib import Path
import tempfile
import unittest

from scripts.fetch_standings import convert, generate, write, START_YEAR


def payload(year: int, kind: str, *, round: int = 20) -> dict:
    if kind == "drivers":
        records = [
            {"position": "1", "points": "385.5", "wins": "8",
             "Driver": {"driverId": "driver_one", "givenName": "Driver", "familyName": "One",
                        "code": "ONE"},
             "Constructors": [{"constructorId": "team_one", "name": "Team One"}]},
            {"position": "2", "points": "382", "wins": "6",
             "Driver": {"driverId": "driver_two", "givenName": "Driver", "familyName": "Two",
                        "code": "TWO"},
             "Constructors": [{"constructorId": "team_two", "name": "Team Two"}]},
        ]
        field = "DriverStandings"
    else:
        records = [
            {"position": "1", "points": "700", "wins": "12",
             "Constructor": {"constructorId": "team_one", "name": "Team One"}},
            {"position": "2", "points": "650.5", "wins": "7",
             "Constructor": {"constructorId": "team_two", "name": "Team Two"}},
        ]
        field = "ConstructorStandings"
    return {"MRData": {"StandingsTable": {
        "season": str(year),
        "StandingsLists": [{"season": str(year), "round": str(round), field: records}]
    }}}


class StandingsPipelineTests(unittest.TestCase):
    def test_driver_and_constructor_points_and_round_are_preserved(self) -> None:
        drivers = convert(payload(2020, "drivers"), 2020, "drivers")
        self.assertEqual(drivers["round"], 20)
        self.assertEqual(drivers["rows"][0]["points"], 385.5)
        self.assertEqual(drivers["rows"][0]["wins"], 8)
        self.assertEqual(drivers["rows"][0]["teams"][0]["name"], "Team One")
        constructors = convert(payload(2020, "constructors"), 2020, "constructors")
        self.assertEqual(constructors["rows"][1]["points"], 650.5)

    def test_rejects_unrelated_year_duplicate_rank_and_unknown_ids(self) -> None:
        with self.assertRaises(ValueError):
            convert(payload(2019, "drivers"), 2020, "drivers")
        data = payload(2020, "drivers")
        data["MRData"]["StandingsTable"]["StandingsLists"][0]["DriverStandings"][1]["position"] = "1"
        with self.assertRaises(ValueError):
            convert(data, 2020, "drivers")
        data = payload(2020, "drivers")
        data["MRData"]["StandingsTable"]["StandingsLists"][0]["DriverStandings"][0]["Driver"]["driverId"] = "unsafe/slug"
        with self.assertRaises(ValueError):
            convert(data, 2020, "drivers")

    def test_missing_provider_rank_remains_unranked_without_invented_position(self) -> None:
        raw = payload(2019, "drivers")
        entrant = raw["MRData"]["StandingsTable"]["StandingsLists"][0]["DriverStandings"][1]
        entrant["position"] = None
        entrant["positionText"] = "D"
        entrant["wins"] = None
        normalized = convert(raw, 2019, "drivers")
        self.assertIsNone(normalized["rows"][-1]["position"])
        self.assertEqual(normalized["rows"][-1]["position_label"], "D")
        self.assertIsNone(normalized["rows"][-1]["wins"])
        self.assertEqual(normalized["rows"][-1]["points"], 382)

    def test_empty_current_season_is_distinct_from_missing_historical_data(self) -> None:
        empty = {"MRData": {"StandingsTable": {"season": "2026", "StandingsLists": []}}}
        self.assertEqual(convert(empty, 2026, "drivers"), {"round": None, "rows": []})

    def test_generator_requests_one_snapshot_per_season_and_type_with_source_terms(self) -> None:
        calls: list[str] = []
        delays: list[float] = []

        def request(url: str) -> dict:
            calls.append(url)
            year = int(url.split("/f1/")[1].split("/")[0])
            kind = "drivers" if "/driverstandings" in url else "constructors"
            return payload(year, kind)

        result = generate(current=2017, request=request, sleep=delays.append)
        self.assertEqual(result["start_season"], START_YEAR)
        self.assertEqual(result["current_season"], 2017)
        self.assertEqual(len(calls), 4)
        self.assertTrue(all("?limit=100" in item for item in calls))
        self.assertTrue(all(delay >= 0.25 for delay in delays))
        self.assertIn("non-commercial", result["usage"].lower())
        self.assertIn("creativecommons.org", result["data_license"])
        self.assertEqual(len(result["seasons"]["2016"]["drivers"]["rows"]), 2)
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "nested" / "standings.json"
            write(result, output)
            self.assertEqual(json.loads(output.read_text())["schema_version"], 1)

    def test_missing_historical_standings_blocks_an_incomplete_release(self) -> None:
        def request(url: str) -> dict:
            year = int(url.split("/f1/")[1].split("/")[0])
            return {"MRData": {"StandingsTable": {"season": str(year), "StandingsLists": []}}}
        with self.assertRaisesRegex(ValueError, "Missing completed"):
            generate(current=2017, request=request, sleep=lambda _: None)


if __name__ == "__main__":
    unittest.main()
