"""Check social previews and publication boundaries without replacing a release build."""
import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path
from xml.etree import ElementTree

from PIL import Image

from scripts.research_notes import HOST, NOTES, install, series


class ResearchNotesTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.out = Path(temp.name)
        shutil.copytree(Path(__file__).resolve().parents[1]/"site/research", self.out/"research")
        for name in ("resources.html", "index.html"):
            (self.out/name).write_text("<head></head><h2>Data and credits</h2><h2>Run and build</h2>")
        (self.out/"sitemap.xml").write_text("<urlset></urlset>")

    def test_chart_data(self):
        points = series(self.out)
        self.assertEqual([n for n, _ in points["bahrain"]], list(range(36, 58)))
        self.assertAlmostEqual(sum(v for _, v in points["bahrain"]), 15.023)
        self.assertEqual(min(points["bahrain"], key=lambda r: r[1]), (42, .031))
        self.assertEqual(points["ferrari"][-1], (58, 5.832))
        self.assertEqual(points["tyres"][-1], (59, .321))
        self.assertAlmostEqual(points["pits"][3][1], 100*92/350)
        self.assertNotIn(26, dict(points["following"]))

    def test_publication(self):
        install(self.out)
        base = self.out/"research/notes"
        urls = ElementTree.parse(self.out/"sitemap.xml").findall(".//loc")
        self.assertEqual(len(set(x.text for x in urls)), 8)
        self.assertEqual(len(ElementTree.parse(base/"feed.xml").findall(".//item")), 5)
        with zipfile.ZipFile(base/"media-kit.zip") as kit:
            sources = kit.read("Sources.txt").decode()
            self.assertIn("OpenF1", sources)
            self.assertNotIn("Cite the", sources)
            for slug, *_ in NOTES:
                html = (base/slug/"index.html").read_text(encoding="utf-8")
                self.assertIn(HOST+"research/notes/"+slug+".png", html)
                self.assertNotIn('"@type":"Person"', html)
                self.assertNotIn("<small>By ", html)
                self.assertIn("?study="+slug, html)
                self.assertIn('application/ld+json', html)
                with Image.open(kit.open(slug+".png")) as chart:
                    self.assertEqual(chart.size, (1200, 630))
        self.assertIn("share-study", (self.out/"research/index.html").read_text(encoding="utf-8"))

    def test_private(self):
        install(self.out, private=True)
        self.assertFalse(ElementTree.parse(self.out/"sitemap.xml").findall(".//loc"))
        for page in (self.out/"research").rglob("*.html"):
            self.assertNotIn("og:image", page.read_text(encoding="utf-8"))
