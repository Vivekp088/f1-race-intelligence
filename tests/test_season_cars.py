"""Data and source integrity for the historical car comparison."""
import json
from pathlib import Path
import struct
import unittest
from urllib.parse import urlsplit

from scripts.season_cars import podium_counts

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "site" / "assets"


def table(name):
    return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))


class CarHistory(unittest.TestCase):
    def test_constructor_seasons(self):
        seasons = table("season-cars.json")
        self.assertEqual([r["year"] for r in seasons], list(range(1950, 2027)))
        for r in seasons:
            self.assertEqual(len(r["rounds"]), r["wins"])
            self.assertGreater(r["wins"], 0)
            for n, names in r["rounds"].items():
                self.assertIn(int(n), range(1, r["races"] + 1))
                self.assertTrue(names and all(names))
        for year, score in {1950: (6, 7), 1988: (15, 16), 2016: (19, 21),
                            2020: (13, 17), 2023: (21, 22), 2025: (14, 24)}.items():
            row = seasons[year - 1950]
            self.assertEqual((row["wins"], row["races"]), score)

    def test_shared_drive(self):
        first = dict(raceId="1", positionNumber="1", constructorId="a")
        result = podium_counts([first, first.copy(), dict(first, positionNumber="2")])
        self.assertEqual(result, {"a": (1, 1, 0)})

    def test_attributed_previews(self):
        photos = table("car-photos.json")
        for row in table("season-cars.json"):
            year = row["year"]
            key = str(year - 1 if year in (1953, 1955) else year)
            p = photos[key]
            self.assertTrue(p["author"] and p["license"])
            self.assertTrue(p["file"].startswith("https://commons.wikimedia.org/wiki/File:"))
            self.assertEqual(urlsplit(p["url"]).netloc, "creativecommons.org")
            self.assertTrue(p["url"].startswith("https://"))
            self.assertTrue((ASSETS / "car-history" / (key + ".jpg")).read_bytes().startswith(b"\xff\xd8"))

    def test_garage_meshes(self):
        for model in ["amr23", "formula"]:
            glb = (ASSETS / "evolution" / (model + ".glb")).read_bytes()
            magic, version, length, size = struct.unpack_from("<4sIII", glb)
            self.assertEqual((magic, version, length), (b"glTF", 2, len(glb)))
            data = json.loads(glb[20:20 + size])
            self.assertFalse(any("uri" in buf for buf in data["buffers"]))
            if model == "amr23":
                names = {n["name"] for n in data["nodes"] if "mesh" in n}
                self.assertEqual(len(names), 18)
                self.assertTrue({"Front wing", "Halo", "Suspension_L", "WHEEL_RF"} <= names)
