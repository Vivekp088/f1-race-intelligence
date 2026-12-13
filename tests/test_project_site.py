"""Offline tests for the static GitHub Pages project homepage."""
from __future__ import annotations

from html.parser import HTMLParser
import json
import re
import unittest

from scripts.build_site import OUTPUT, ROOT, build


class Markup(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.ids: set[str] = set()
        self.links: list[dict[str, str]] = []
        self.images: list[dict[str, str]] = []

    def handle_starttag(self, tag: str, attrs) -> None:
        props = dict(attrs)
        if props.get("id"):
            self.ids.add(props["id"])
        if tag == "a":
            self.links.append(props)
        elif tag == "img":
            self.images.append(props)


class ProjectSiteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        build()
        cls.html = (OUTPUT / "index.html").read_text(encoding="utf-8")
        cls.markup = Markup()
        cls.markup.feed(cls.html)

    def test_build_produces_expected_assets(self) -> None:
        expected = [
            "index.html", "404.html", "assets/site.css", "assets/site.js",
            "assets/mark.svg", "assets/data-universe.svg",
            "assets/session-timeline.svg", "data/calendar_2027.json",
            "data/f1-2027-weekends.ics", ".nojekyll",
            "demo/index.html", "demo/demo.css", "demo/demo.js",
            "assets/season-utils.js",
        ]
        for path in expected:
            with self.subTest(path=path):
                self.assertTrue((OUTPUT / path).is_file())

    def test_calendar_is_same_as_verified_repository_source(self) -> None:
        original = ROOT / "data" / "calendar_2027.json"
        self.assertEqual(
            json.loads((OUTPUT / "data/calendar_2027.json").read_text(encoding="utf-8")),
            json.loads(original.read_text(encoding="utf-8")),
        )
        races = json.loads(original.read_text(encoding="utf-8"))["races"]
        self.assertEqual(len(races), 24)
        self.assertEqual(sum(bool(race["sprint"]) for race in races), 10)
        self.assertEqual(sum(bool(race.get("qualifying_start_utc")) for race in races), 24)
        self.assertEqual(sum(bool(race.get("sprint_start_utc")) for race in races), 10)
        self.assertEqual(len({r["track_id"] for r in races}), 24)
        self.assertEqual(sum(bool(r.get("race_start_utc")) for r in races), 24)
        for race in races:
            self.assertTrue(
                (OUTPUT / "assets" / "tracks" / (race["track_id"] + ".svg")).is_file(),
                race["name"],
            )

    def test_ical_export_is_unmodified(self) -> None:
        self.assertEqual(
            (OUTPUT / "data/f1-2027-weekends.ics").read_bytes(),
            (ROOT / "data/f1-2027-weekends.ics").read_bytes(),
        )

    def test_each_internal_section_anchor_has_target(self) -> None:
        links = [link["href"] for link in self.markup.links if link.get("href", "").startswith("#")]
        self.assertTrue(links)
        for destination in links:
            with self.subTest(destination=destination):
                self.assertIn(destination.lstrip("#"), self.markup.ids)

    def test_local_images_and_styles_exist(self) -> None:
        for image in self.markup.images:
            self.assertIn("alt", image)
            self.assertTrue((OUTPUT / image["src"]).is_file(), image["src"])
        for path in ["assets/site.css", "assets/site.js", "assets/mark.svg"]:
            self.assertTrue((OUTPUT / path).is_file())

    def test_external_links_open_safely(self) -> None:
        external = [link for link in self.markup.links if link.get("target") == "_blank"]
        self.assertTrue(external)
        for link in external:
            self.assertTrue(link.get("href", "").startswith("https://"))
            self.assertIn("noopener", link.get("rel", ""))
            self.assertIn("noreferrer", link.get("rel", ""))

    def test_accessibility_and_identity(self) -> None:
        for expected in [
            '<html lang="en">', 'name="viewport"',
            'id="main"', 'class="skip-link"',
            'id="nav-toggle"', 'aria-expanded="false"',
            'id="calendar-status"', 'aria-live="polite"',
            'id="race-grid"', 'id="tab-mac"',
            "Independent", "F1 Race Intelligence",
            'id="race-zone"', 'id="world-times-grid"',
            'id="world-primary-time"', 'id="world-countdown"',
            'id="world-session-list"', "Compare popular cities",
            "CC BY 4.0",
        ]:
            with self.subTest(expected=expected):
                self.assertIn(expected, self.html)

    def test_deployed_site_does_not_claim_live_stream(self) -> None:
        self.assertIn("NOT LIVE DATA", self.html)
        self.assertIn("not a live race stream", self.html)
        scripts = re.findall(r'<script[^>]+src="([^"]+)"', self.html)
        self.assertEqual(scripts, ["assets/season-utils.js", "assets/site.js"])

    def test_historical_demo_assets_and_launch_link(self) -> None:
        self.assertIn('href="demo/"', self.html)
        landing = (OUTPUT / "demo/index.html").read_text(encoding="utf-8")
        script = (OUTPUT / "demo/demo.js").read_text(encoding="utf-8")
        self.assertIn("Historical Race Demo", landing)
        self.assertIn('id="load-race"', landing)
        self.assertIn("https://api.openf1.org/v1", script)
        self.assertIn('credentials: "omit"', script)
        self.assertNotIn("Authorization", script)

    def test_no_secrets_or_personal_paths_in_public_files(self) -> None:
        readable = [OUTPUT / "index.html", OUTPUT / "assets/site.js", OUTPUT / "assets/site.css"]
        for path in readable:
            content = path.read_text(encoding="utf-8")
            self.assertNotIn("/Users/", content)
            self.assertNotIn("OPENF1_PASSWORD=", content)
            self.assertNotIn("ghp_", content)


if __name__ == "__main__":
    unittest.main()
