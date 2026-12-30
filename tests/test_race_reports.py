"""Check the published classifications independently from report rendering."""
import json
from pathlib import Path
import unittest

REPORTS = Path(__file__).resolve().parents[1] / "site/season/reports"


def read(name):
    return json.loads((REPORTS / f"{name}.json").read_text(encoding="utf-8"))


def elapsed(text):
    total = 0
    for part in text.split(":"):
        total = total * 60 + float(part)
    return round(total * 1000)


class RaceReports(unittest.TestCase):
    def test_rounds_and_classifications(self):
        rounds = read("rounds")
        self.assertEqual([n for n, _ in rounds], list(range(1, 24)))
        previous = {}
        for n, name in rounds:
            race = read(n)
            with self.subTest(race=name):
                self.assertEqual((race["round"], race["name"]), (n, name))
                self.assertTrue(race["source"].startswith("/en/results/2026/races/"))
                drivers = race["drivers"]
                self.assertEqual(len({d["num"] for d in drivers}), 22)
                self.assertEqual(drivers[0]["pos"], "1")
                self.assertEqual(drivers[0]["laps"], race["laps"])
                self.assertGreater(drivers[1]["ms"], 0)
                self.assertTrue(race["weather"])
                self.assertTrue(any(stop[1] for d in drivers for stop in d["stops"]))
                for d in drivers:
                    if d["ms"] is not None:
                        self.assertEqual(elapsed(d["time"]) - elapsed(drivers[0]["time"]), d["ms"])
                    laps = {t[0]: t[1] for t in d["times"]}
                    self.assertEqual(len(laps), len(d["times"]))
                    if d["fastest"]:
                        self.assertEqual(laps[d["fl"]], d["fastest"])
                        self.assertTrue(any(s[0] <= d["fl"] <= s[1] for s in d["runs"]))
                for key in ("dc", "cc"):
                    for driver, rank, points, final, total in race[key]:
                        self.assertEqual(previous.get((key, driver), ("—", 0)), (rank, points))
                        previous[key, driver] = final, total
                for _, _, url in race["radio"]:
                    self.assertTrue(url.startswith("https://livetiming.formula1.com/static/2026/"))

    def test_finale(self):
        race = read(23)
        drivers = race["drivers"]
        self.assertEqual([d["code"] for d in drivers[:3]], ["VER", "PIA", "ANT"])
        self.assertEqual(drivers[1]["ms"], 1672)
        self.assertEqual(drivers[2]["ms"] - drivers[1]["ms"], 643)
        self.assertEqual(min(d["fastest"] for d in drivers if d["fastest"]), 87335)
        self.assertEqual(race["dc"][0][0], "Kimi Antonelli")
        self.assertEqual(race["cc"][0][0], "Mercedes")
