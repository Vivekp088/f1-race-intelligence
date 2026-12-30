"""Audit the small Research Lab extract against the site's replay snapshots."""

import json
from collections import Counter
from pathlib import Path
from statistics import median
import unittest

from scripts.trackside import weekend

SITE = Path(__file__).resolve().parents[1] / "site"
DATA = json.loads((SITE / "research/timing.js").read_text(encoding="utf-8")
                  .strip().removeprefix("const data=").removesuffix(";"))


class RaceStudies(unittest.TestCase):
    def test_race_snapshots(self):
        for key, cars in [(9662, [4, 55]), (10006, [1, 4, 81]), (9515, [1, 4])]:
            laps, stints = weekend(SITE, key)
            case = DATA[str(key)]
            self.assertEqual(case["stints"], [s for s in stints if s[0] in cars])
            for car in cars:
                records = sorted(r for r in laps if r[0] == car)
                self.assertEqual([r[1] for r in records], list(range(1, len(records) + 1)))
                self.assertEqual(case[str(car)], [r[2] for r in records])
                if key == 10006:
                    self.assertEqual(case[f"t{car}"], [r[8] for r in records])
            if key == 10006:
                for lap in range(24, 54):
                    order = [r[0] for r in sorted(laps, key=lambda r: r[8] or 0)
                             if r[1] == lap and r[8]]
                    i = order.index(1)
                    expected = {26: [1, 6, 4, 81], 31: [1, 4, 44, 81]}.get(lap, cars)
                    self.assertEqual(order[i:i+len(expected)], expected)

    def test_examples(self):
        abu = DATA["9662"]
        n, s = abu["4"], abu["55"]
        self.assertEqual(sum(s) - sum(n), 5909)
        self.assertEqual(sum(n[24:27]) - sum(s[24:27]), 1714)
        self.assertEqual((median(s[19:24]), median(s[26:31])), (89191, 88388))
        self.assertEqual(5832 - sum(s[21:24]) + 3 * 88388, 3558)
        jp = DATA["10006"]
        for car, lead, expected in [(4, 1, (18, -7.5, -59)), (81, 4, (19, -111, -71))]:
            near, far = [], []
            for i in range(23, 53):
                if i + 1 == {4: 26, 81: 31}[car]:
                    continue
                gap = jp[f"t{car}"][i] - jp[f"t{lead}"][i]
                self.assertGreater(gap, 0)
                (near if gap <= 1500 else far).append(jp[str(car)][i] - jp[str(lead)][i])
            self.assertEqual((len(near), median(near), median(far)), expected)
        times = DATA["9515"]["4"]
        delta = {i: median(times[i-3:i]) - median(times[i-6:i-3]) for i in range(29, 60)}
        self.assertEqual(delta[59], 321)
        self.assertEqual([i for i in delta if delta[i] >= 300 and delta.get(i-1, 0) < 300], [41, 59])

    def test_held_out_predictions(self):
        catalogue = (SITE / "assets/catalogue.js").read_text(encoding="utf-8")
        races = json.JSONDecoder().raw_decode(catalogue.split("window.raceCatalogue=")[1])[0]
        records, excluded = [], Counter()
        for race in races:
            if not 2023 <= race["year"] <= 2025:
                continue
            laps, stints = weekend(SITE, race["id"])
            exits = {(r[0], r[1]) for r in laps if r[7]}
            for name, number, *_ in race["drivers"]:
                sets = sorted(s for s in stints if s[0] == number)
                if (len(sets) < 2 or sets[0][2] != 1 or sets[0][3] < 1
                        or sets[1][2] != sets[0][3] + 1):
                    excluded["incomplete"] += 1
                elif sets[0][4] not in {"HARD", "MEDIUM", "SOFT"}:
                    excluded["other"] += 1
                elif (number, sets[1][2]) not in exits:
                    excluded["no_exit"] += 1
                else:
                    records.append([race["year"], race["city"], race["id"], name,
                                    sets[0][4], race["laps"], sets[0][3]])
        self.assertEqual(excluded, {"incomplete": 96, "other": 89, "no_exit": 117})
        self.assertEqual(sorted(records), sorted(row[:7] for row in DATA["pool"]))
        train = [x for x in records if x[0] < 2025]
        test = [x for x in DATA["pool"] if x[0] == 2025]
        self.assertEqual((len(train), len(test), len({x[2] for x in test})), (747, 350, 20))
        for row in test:
            group = [x for x in train if x[4] == row[4]]
            local = [x for x in group if x[1].replace("Miami Gardens", "Miami")
                     == row[1].replace("Miami Gardens", "Miami")]
            self.assertEqual(row[9], len(local))
            for index, sample in [(7, group), (8, local if len(local) >= 5 else group)]:
                self.assertEqual(row[index], int(median(x[6] for x in sample) + 0.5))
        for index, hits, error in [(7, 92, 8.74), (8, 76, 10.68)]:
            errors = [abs(x[index] - x[6]) for x in test]
            self.assertEqual(sum(e <= 3 for e in errors), hits)
            self.assertEqual(round(sum(errors) / len(errors), 2), error)
