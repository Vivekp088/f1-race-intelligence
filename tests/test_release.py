import json
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts import series


class Series(unittest.TestCase):
    first = datetime(2027, 1, 5, 8)

    def test_closed_until_first_morning(self):
        for early in (datetime(2027, 1, 1, 8), datetime(2027, 1, 2, 8), self.first - timedelta(seconds=1)):
            with self.subTest(early=early), self.assertRaises(ValueError):
                series.advance([], early)
        self.assertEqual(series.advance([], self.first), [{"id": "AERO-01", "date": "2027-01-05"}])
        with TemporaryDirectory() as folder:
            out = Path(folder)
            series.materialize(out, (), lambda path: self.fail(path))
            self.assertFalse((out / "labs").exists())
        html = '<a href="labs/?lab=TEL-01">Lap delta</a>'
        self.assertIn('data-soon=', series.filter_html(html, ()))
        self.assertEqual(series.filter_html(html, ("TEL-01",)), html)
        self.assertFalse(series.permitted("car/?view=tunnel&amp;study=wake", ("AERO-01",)))
        self.assertTrue(series.permitted("car/?view=tunnel#benchCar", ()))
        self.assertEqual(series.filter_html('<a href="labs/project.ipynb">Download</a>', ()), "")

    def test_actual_release_date_sets_next_window(self):
        late = self.first + timedelta(days=12)
        rows = series.advance([], late)
        self.assertEqual(rows, [{"id":"AERO-01","date":"2027-01-17"}])
        for days in (0,1,2):
            with self.assertRaises(ValueError):
                series.advance(rows, late+timedelta(days=days))
        new = series.advance(rows, late + timedelta(days=3))
        self.assertEqual(new[-1]["id"], "AERO-02")
        for candidate, previous in [(new, []), ([], rows), (new[::-1], rows), (new[:1]*2, rows)]:
            with self.assertRaises(ValueError):
                series.validate(candidate, late+timedelta(days=3), previous)

    def test_every_slot_and_stop(self):
        self.assertEqual(len(set(series.ORDER)), 34)
        rows = []
        for i, key in enumerate(series.ORDER):
            rows = series.advance(rows, self.first + timedelta(days=3*i))
            self.assertEqual(rows[-1]["id"],key)
        self.assertEqual(rows[-1]["date"],"2027-04-14")
        with self.assertRaises(ValueError):
            series.advance(rows, self.first+timedelta(days=102))

    def test_manifest_matches_current_artifact(self):
        from scripts import build_site
        out = build_site.build()
        self.assertEqual(json.loads((out / "lab-releases.json").read_bytes()), json.loads(series.LOG.read_bytes()))
        lab_files = {p.name for p in (out/"labs").iterdir()}
        page = (out/"labs/index.html").read_text(encoding="utf-8")
        if not series.RELEASED:
            self.assertEqual(lab_files, {"index.html"})
            self.assertIn("pitPreview",page)
            self.assertIn("Tuesday, January 5, 2027 at 8 a.m. New York time", page)
            self.assertNotIn("directory.js",page)
        else:
            self.assertIn("directory.js",lab_files)
            self.assertEqual("bench.js" in lab_files, "TEL-01" in series.RELEASED)
            self.assertEqual("vehicle.js" in lab_files, "DYN-03" in series.RELEASED)
            for filename in ("conditions.json", "conditions.mjs"):
                self.assertEqual(filename in lab_files, "DS-03" in series.RELEASED)
