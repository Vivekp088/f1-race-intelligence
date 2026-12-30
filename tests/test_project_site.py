"""Offline tests for the static GitHub Pages project homepage."""
from __future__ import annotations

from html.parser import HTMLParser
import ast
import hashlib
import gzip
import json
import os
import re
import unittest
from collections import Counter
from urllib.parse import parse_qs, urljoin, urlparse, unquote
from xml.etree import ElementTree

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
    def test_garage_entry_versions_its_lazy_controls(self):
        parts = OUTPUT / "assets/evolution"
        page = (OUTPUT / "car/index.html").read_text(encoding="utf-8")
        bundle = b"".join((parts / name).read_bytes()
                          for name in ("navigation.js", "car.js", "explorer.js", "rig.mjs"))
        key = hashlib.sha256(bundle).hexdigest()[:12]
        self.assertIn(f'evolution/navigation.js?v={key}"', page)

    def test_power_flow_imports_point_to_built_bytes(self):
        parts = OUTPUT / "assets/evolution"
        for parent, child in (("car.js", "drive.mjs"), ("car.js", "driveline.mjs"),
                              ("drive.mjs", "driveline.mjs")):
            digest = hashlib.sha256((parts / child).read_bytes()).hexdigest()[:12]
            self.assertIn(f'"./{child}?v={digest}"', (parts / parent).read_text(encoding="utf-8"))

    def test_no_pillow_image_math_imports(self):
        """Guard against introducing the affected Pillow image-expression API."""
        paths = list(ROOT.glob("*.py"))
        for folder in ("scripts", "components", "services", "utils", "views"):
            paths.extend((ROOT / folder).rglob("*.py"))
        paths.extend((ROOT / "site/labs").glob("*.ipynb"))
        for path in paths:
            source = path.read_text(encoding="utf-8")
            if path.suffix == ".ipynb":
                cells = json.loads(source)["cells"]
                source = "\n".join("".join(cell["source"]) for cell in cells if cell["cell_type"] == "code")
            for node in ast.walk(ast.parse(source, filename=str(path))):
                if isinstance(node, ast.Attribute):
                    self.assertNotIn(node.attr, {"ImageMath", "_imagingmath"}, path)
                if isinstance(node, (ast.Import, ast.ImportFrom)):
                    prefix = (node.module or "") + "." if isinstance(node, ast.ImportFrom) else ""
                    names = [prefix + target.name for target in node.names]
                    for name in names:
                        api = ".".join(name.split(".")[:2])
                        self.assertNotIn(api, {"PIL.ImageMath", "PIL._imagingmath", "PIL.*"}, path)


    @classmethod
    def setUpClass(cls) -> None:
        # Pages already built the verified archive. A default build here would
        # delete that output and replace it with the smaller offline website.
        if os.environ.get("F1_VERIFY_RELEASE") == "1":
            if not (OUTPUT / "history.html").is_file():
                raise FileNotFoundError("Expected the prebuilt Pages release with Race History")
        else:
            build()
        cls.pages = {name: (OUTPUT / (name+".html")).read_text(encoding="utf-8")
                     for name in ("index","calendar","analyze","explore","resources","credits","walkthrough")}
        cls.html = "\n".join(cls.pages.values())
        cls.home = cls.pages["index"]
        cls.markup = Markup()
        cls.markup.feed(cls.html)

    def test_review_gallery_stays_out_of_the_website(self):
        self.assertFalse((OUTPUT / "photos").exists())
        self.assertIn('id="engineering-art"', self.pages["credits"])
        for page in OUTPUT.rglob("*.html"):
            text = page.read_text(encoding="utf-8")
            self.assertNotRegex(text, r"(?i)\breplicas?\b|f1-labs-lights-out\.", page)
            self.assertNotRegex(text, r"""(?:href|src)=["'](?:\.\.?/|/)*photos/""", page)

    def test_beginner_readings_cover_every_technical_topic(self):
        from scripts import knowledge
        from html import escape
        index, _ = knowledge.registry()
        beginner = knowledge.keyed("beginner")
        self.assertEqual(set(index), set(beginner))
        for slug, lesson in beginner.items():
            page = (OUTPUT / "learn/engineering" / slug / "index.html").read_text(encoding="utf-8")
            self.assertIn('class="k-question">', page, slug)
            self.assertIn('class="k-answer">', page, slug)
            self.assertIn(escape(lesson["answer"], quote=True), page, slug)
            self.assertLess(page.index('class="k-answer">'), page.index('class="k-why">'), slug)
            self.assertLess(page.index('class="k-why">'), page.index('class="k-intro"'), slug)
            self.assertIn(escape(lesson["why"], quote=True), page, slug)
            self.assertIn('href="../../glossary/"', page, slug)
            self.assertIn("Sources and method", page, slug)
        glossary = (OUTPUT / "learn/glossary/index.html").read_text(encoding="utf-8")
        for term, route in (("Camber", "alignment"), ("Dirty air", "wake"), ("Halo", "safety")):
            self.assertIn(f'href="../engineering/{route}/"', glossary, term)

    def test_explained_why_and_strategy_arithmetic(self):
        from html import escape
        articles = json.loads((ROOT / "site/learn/articles.json").read_text(encoding="utf-8"))
        for slug, article in articles.items():
            if "sections" not in article:
                continue
            page = (OUTPUT / "learn" / slug / "index.html").read_text(encoding="utf-8")
            self.assertIn(escape(article["why"]), page, slug)
            self.assertLess(page.index('class="lead"'), page.index('class="reader-why"'), slug)
            self.assertLess(page.index('class="reader-why"'), page.index("<h2>"), slug)
            self.assertIn('href="../glossary/"', page, slug)
        from decimal import Decimal
        deficit = Decimal("1.5") - (Decimal("0.8") * 3 - Decimal("1"))
        self.assertEqual(deficit, Decimal("0.1"))
        self.assertIn("still behind by 0.1 seconds", (OUTPUT / "learn/strategy/index.html").read_text(encoding="utf-8"))

    def test_contact_card_and_drafts(self):
        page = self.pages["resources"]
        self.assertEqual(page.count('id="contact"'), 1)
        self.assertIn('class="pass-monogram"', page)
        self.assertNotIn("Creator of The Race Decoded", page)
        self.assertNotIn("Just an F1 fan", page)
        for route in ("index.html", "learn/glossary/index.html"):
            html = (OUTPUT / route).read_text(encoding="utf-8")
            self.assertIn(f'href="{"../" * route.count("/")}resources.html#contact"', html)
            self.assertNotIn("Email the project", html)
            self.assertNotIn('id="contact"', html)

        parser = Markup()
        parser.feed(page)
        drafts = [urlparse(a["href"]) for a in parser.links if a.get("href", "").startswith("mailto:")]
        self.assertEqual(len(drafts), 4)
        subjects = set()
        for draft in drafts:
            self.assertEqual(draft.path, "theracedecoded@gmail.com")
            fields = parse_qs(draft.query)
            self.assertEqual(set(fields), {"subject", "body"})
            self.assertTrue(fields["body"][0].startswith("Hi Vivek,\r\n"))
            subjects.add(fields["subject"][0])
        self.assertEqual(len(subjects), 4)
        card = (OUTPUT / "assets/Vivek-Patel.vcf").read_text()
        self.assertIn("EMAIL;TYPE=INTERNET:theracedecoded@gmail.com", card)
        for url in ("https://www.linkedin.com/in/vivekp08/", "https://vivekp088.github.io/"):
            self.assertIn(url, card)
            self.assertIn(f'href="{url}"', page)

    def test_resources_lineage_counts_and_scope(self):
        import csv
        from scripts import knowledge
        with (OUTPUT / "assets/results.csv").open(encoding="utf-8", newline="") as file:
            results = list(csv.DictReader(file))
        page = self.pages["resources"]
        self.assertIn('id="data-pitwall"', page)
        self.assertNotIn('id="data-pitwall"', self.home)
        winners = [r for r in results if r["Finish"] == "1"]
        self.assertIn(f'<strong>{len({r["Driver"] for r in winners})}</strong> different race winners', page)
        self.assertIn("Max Verstappen won 41 of the 93 Grands Prix", page)
        self.assertIn("Team titles · 1958–2026", page)
        self.assertIn("<strong>15</strong> title-winning teams", page)
        self.assertIn("Constructors’ Championship 16 times", page)
        self.assertNotIn("Team entries by year", page)
        self.assertIn("not from visitors or private analytics", page)
        self.assertIn("OpenF1", page)
        self.assertIn("F1DB", page)
        self.assertIn("FastF1", page)
        self.assertIn("docs/data-flow.md", page)
        self.assertIn("data-pitwall.css", page)
        self.assertIn("1.906 s", page)
        self.assertIn("317.010</td>", page)
        self.assertIn("318.916</td>", page)
        self.assertNotIn("data-pitwall.css", self.home)
        self.assertEqual(len(re.findall(r'class="dp-flow"', page)), 1)
        terms = json.loads((ROOT / "site/learn/articles.json").read_text(encoding="utf-8"))["terms"]
        self.assertIn(f'<strong>{len(terms)}</strong>', page)
        self.assertIn(f'>{len(knowledge.registry()[0])} Tech Files</a>', page)

    def test_glossary_is_complete_searchable_and_linked(self):
        from html import unescape
        glossary = (OUTPUT / "learn/glossary/index.html").read_text(encoding="utf-8")
        self.assertIn('class="glossary-intro"', glossary)
        self.assertIn('class="glossary-back"', glossary)
        self.assertNotIn("Search by word or tap a term", glossary)
        self.assertIn('class="glossary-search"><label for="find">', glossary)
        self.assertLess(glossary.index('class="glossary-back"'), glossary.index('class="glossary-search"'))
        terms = json.loads((ROOT / "site/learn/articles.json").read_text(encoding="utf-8"))["terms"]
        titles = [unescape(raw) for raw in re.findall(r'<a href="[^"]+" data-find="[^"]+"><b><svg class="term-icon[^"]*"[^>]*aria-hidden="true"[^>]*>.*?</svg>([^<]+)</b>', glossary)]
        self.assertEqual(titles, sorted(terms, key=str.casefold))
        self.assertGreaterEqual(len(titles), 98)
        for term in ("Clipping", "Safety Car", "Wheel tether", "Brake balance", "Understeer"):
            self.assertIn(term, titles)
        markup = Markup()
        markup.feed(glossary)
        for link in markup.links:
            if "data-find" not in link:
                continue
            target = (OUTPUT / "learn/glossary" / link["href"]).resolve()
            self.assertTrue((target / "index.html").is_file(), link["href"])

    def test_public_share_metadata_and_named_replay_controls(self):
        self.assertIn('name="google-site-verification"', self.home)
        self.assertIn('assets/social-preview.jpg', self.home)
        self.assertTrue((OUTPUT / "assets/social-preview.jpg").is_file())
        replay = (OUTPUT / "replay.html").read_text(encoding="utf-8")
        self.assertIn('id="fight" hidden>Closest battle</button>', replay)
        self.assertIn('id="stops" hidden>Pit window</button>', replay)
        self.assertIn('id="pairReplay" hidden>Replay selected lap</a>', self.pages["analyze"])
        self.assertIn('id="pairOpen" href="app/"', self.pages["analyze"])
        for path in OUTPUT.rglob("*.html"):
            parser = Markup()
            parser.feed(path.read_text(encoding="utf-8"))
            for image in parser.images:
                self.assertIn("alt", image, str(path))
            for link in parser.links:
                if link.get("target") == "_blank":
                    self.assertTrue({"noopener", "noreferrer"} & set(link.get("rel", "").split()), str(path))

    def test_season_guides_cover_every_round(self):
        guide = (OUTPUT / "season/guide/index.html").read_text(encoding="utf-8")
        tracks = (OUTPUT / "season/tracks/index.html").read_text(encoding="utf-8")
        for page in (guide, tracks):
            self.assertIn('id="sources"', page)
            self.assertIn("https://www.thef1formula.com/help/free-cheat-sheet", page)
            self.assertIn("Roy Jules", page)
        self.assertIn("Race Weekend Cheat Sheet", guide)
        for number in range(1, 25):
            self.assertIn(f'<option value="{number}" data-title=', guide)
            self.assertIn(f'href="#round-{number}"', tracks)
            self.assertIn(f'id="round-{number}"', tracks)
            self.assertIn(f'circuits/?round={number}"', tracks)
            self.assertIn(f'calendar.html?round={number}"', tracks)

    def test_public_sitemap_and_local_routes(self) -> None:
        base = "https://vivekp088.github.io/f1-race-intelligence/"
        namespace = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        sitemap = ElementTree.parse(OUTPUT / "sitemap.xml")
        urls = [node.text for node in sitemap.findall("s:url/s:loc", namespace)]
        self.assertEqual(len(urls), len(set(urls)))
        for route in ("replay.html", "standings/", "demo/", "grid/", "learn/",
                      "app/", "circuits/", "learn/practice/", "season/guide/", "season/tracks/"):
            self.assertIn(base + route, urls)
        for url in urls:
            self.assertTrue(url.startswith(base), url)
            target = OUTPUT / url[len(base):]
            self.assertTrue((target / "index.html" if target.is_dir() else target).is_file(), url)
        self.assertNotIn(base + "history.html", urls)
        for name in ("assembly.html", "compounds.html"):
            self.assertFalse((OUTPUT / "assets/evolution" / name).exists())

        class RouteMarkup(HTMLParser):
            def __init__(self):
                super().__init__()
                self.ids = []
                self.urls = []
                self.base = ""

            def handle_starttag(self, tag, attrs):
                props = dict(attrs)
                if "id" in props:
                    self.ids.append(props["id"])
                if tag == "base":
                    self.base = props.get("href", "")
                elif tag != "meta":
                    self.urls.extend(props[key] for key in ("href", "src", "poster")
                                     if props.get(key))

        documents = {}
        for path in OUTPUT.rglob("*.html"):
            parser = RouteMarkup()
            parser.feed(path.read_text(encoding="utf-8"))
            documents[path] = parser
            self.assertFalse([name for name, count in Counter(parser.ids).items()
                              if count > 1], path)
        for path, parser in documents.items():
            page_url = base + path.relative_to(OUTPUT).as_posix()
            if path.name == "index.html":
                page_url = page_url.removesuffix("index.html")
            page_url = urljoin(page_url, parser.base)
            for link in parser.urls:
                parsed = urlparse(urljoin(page_url, link))
                if parsed.netloc != urlparse(base).netloc or not parsed.path.startswith(urlparse(base).path):
                    continue
                target = OUTPUT / unquote(parsed.path[len(urlparse(base).path):])
                if target.is_dir():
                    target = target / "index.html"
                self.assertTrue(target.is_file(), (path, link))
                if parsed.fragment and target in documents:
                    self.assertIn(unquote(parsed.fragment), documents[target].ids, (path, link))

    def test_media_transfer_budgets_and_archive_previews(self):
        from PIL import Image
        assets = OUTPUT / "assets"
        mesh = assets / "evolution/formula.glb"
        encoded = mesh.with_suffix(".glb.gz")
        self.assertEqual(gzip.decompress(encoded.read_bytes()), mesh.read_bytes())
        self.assertLess(encoded.stat().st_size, 1_800_000)
        self.assertLess(encoded.stat().st_size, mesh.stat().st_size * 0.65)
        photos = assets / "car-history"
        originals = list(photos.glob("*.jpg"))
        previews = list((photos / "previews").glob("*.webp"))
        self.assertEqual({p.stem for p in originals}, {p.stem for p in previews})
        self.assertLess(sum(p.stat().st_size for p in previews),
                        sum(p.stat().st_size for p in originals) * 0.70)
        for preview in previews:
            with Image.open(preview) as image:
                self.assertEqual(image.format, "WEBP")
                self.assertLessEqual(max(image.size), 960)
                image.verify()
        home = (OUTPUT / "index.html").read_bytes()
        self.assertLess(len(home), 65_536)
        self.assertNotIn(b'formula.glb', home)
        self.assertNotIn(b'three.module.min.js', home)

    def test_race_tire_data_matches_the_replay(self) -> None:
        from scripts.bahrain_tires import compare

        grid = compare(OUTPUT)
        self.assertEqual(len(grid), 20)
        self.assertEqual(sum(len(row["laps"]) for row in grid.values()), 1128)
        self.assertEqual(len(grid["SAI"]["laps"]), 45)
        self.assertEqual(grid["PIA"]["laps"][35][:4], ["Medium", 4, 95140, 1])
        self.assertEqual(grid["RUS"]["laps"][35][:4], ["Soft", 7, 95518, 2])
        for entry in grid.values():
            self.assertNotEqual(entry["first"], entry["laps"][0][2])

    def test_build_produces_expected_assets(self) -> None:
        expected = [
            "index.html", "404.html", "assets/site.css", "assets/site.js",
            "assets/v04.css", "assets/race-finishes.css", "assets/theme.css", "assets/theme.js",
            "assets/hero-v041.js", "assets/hero-v041.css",
            "assets/polish.css", "assets/track-zoom.js",
            "assets/mark.svg", "assets/data-universe.svg",
            "assets/session-timeline.svg", "data/calendar_2027.json",
            "data/f1-2027-weekends.ics", ".nojekyll",
            "demo/index.html", "demo/demo.css", "demo/demo.js", "demo/v03.js", "demo/moments.js", "demo/library.js",
            "circuits/index.html", "circuits/circuits.js", "circuits/circuits.css",
            "standings/index.html", "standings/standings.css", "standings/standings.js",
            "standings/history.js", "standings/team-logos.js",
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

    def test_embedded_calendar_matches_published_json_and_assets_are_versioned(self) -> None:
        """One page revision must carry its matching calendar and JS helpers."""
        match = re.search(
            r'<script id="calendar-data" type="application/json">([^<]+)</script>',
            self.html,
        )
        self.assertIsNotNone(match, "The deployed page lacks embedded calendar data.")
        embedded = json.loads(match.group(1))
        published = json.loads(
            (OUTPUT / "data/calendar_2027.json").read_text(encoding="utf-8")
        )
        self.assertEqual(embedded, published)
        self.assertEqual(len(embedded["races"]), 24)
        self.assertNotIn("<!-- @CALENDAR_DATA_JSON@ -->", self.html)
        for asset, attribute in (
            ("assets/season-utils.js", "src"),
            ("assets/site.js", "src"),
            ("assets/race-finishes.css", "href"),
            ("assets/hero-v041.js", "src"),
            ("assets/hero-v041.css", "href"),
            ("assets/v04.css", "href"),
            ("assets/polish.css", "href"),
            ("assets/track-zoom.js", "src"),
            ("assets/site.css", "href"),
            ("assets/theme.css", "href"),
            ("assets/theme.js", "src"),
        ):
            digest = hashlib.sha256((OUTPUT / asset).read_bytes()).hexdigest()[:12]
            self.assertIn(f'{attribute}="{asset}?v={digest}"', self.html)

    def test_v041_homepage_real_circuit_and_tabs(self) -> None:
        self.assertIn('role="tablist"', self.html)
        for key in ("hero-intelligence", "hero-circuit-art", "hero-circuit-zoom",
                    "hero-tab-circuit", "hero-tab-pace", "hero-tab-standings",
                    "hero-panel-circuit", "hero-panel-pace", "hero-panel-standings"):
            self.assertIn(f'id="{key}"', self.html)
        self.assertNotIn("Stylized, fictional track", self.html)
        self.assertIn("Compare finishes", self.html)
        css = (OUTPUT / "assets/hero-v041.css").read_text(encoding="utf-8")
        self.assertIn(".hero-intel-panel[hidden]",css)

    def test_release_removes_superseded_duplicate_pipelines(self) -> None:
        self.assertFalse((ROOT / "scripts/fetch_standings.py").exists())
        self.assertFalse((ROOT / "tests/test_standings_pipeline.py").exists())
        self.assertFalse((OUTPUT / "standings/logo-clean.js").exists())
        self.assertFalse((ROOT / "tests/logo_clean.test.cjs").exists())
        self.assertTrue((ROOT / "scripts/fetch_f1db_standings.py").is_file())
        self.assertTrue((ROOT / "scripts/normalize_f1_logos.py").is_file())
        workflow = (ROOT / ".github/workflows/pages.yml").read_text(encoding="utf-8")
        self.assertNotIn("fetch_standings.py", workflow)
        self.assertNotIn("logo_clean.test.cjs", workflow)
        self.assertEqual(workflow.count("tests/*.cjs"), 2)
        for suite in (ROOT / "tests").glob("*.test.cjs"):
            self.assertEqual(workflow.split().count("tests/" + suite.name), 1, suite.name)

    def test_shared_track_zoom_and_compact_navigation(self) -> None:
        self.assertIn('id="hero-circuit-zoom"', self.html)
        for route in ("learn/", "calendar.html", "explore.html", "analyze.html"):
            self.assertIn('href="'+route+'"', self.home)
        self.assertIn('href="analyze.html#race-files"', self.pages["analyze"])
        self.assertIn('href="standings/"', self.html)
        css = (OUTPUT / "assets/polish.css").read_text(encoding="utf-8")
        for token in (
            ":root[data-theme=light]",
            ".passport-visual", ".standings-highlight", ".demo-main",
            ".track-zoom-dialog", ".track-zoom-stage",
            "@media(min-width:821px) and (max-width:1120px)",
        ):
            self.assertIn(token, css)

    def test_finish_comparison_preserves_the_calendar_and_links_to_recorded_laps(self):
        from html import unescape
        from urllib.parse import parse_qs, urlsplit

        self.assertNotIn('id="rc-countdown"', self.html)
        self.assertEqual(self.html.count('id="world-countdown"'), 1)
        self.assertEqual(self.html.count('name="finish-race"'), 5)
        self.assertIn('Seconds behind the winner', self.html)
        self.assertIn('id="season"', self.pages["calendar"])
        self.assertIn('id="race-files"', self.pages["analyze"])
        for widget in ["season", "race-files", "hero-intelligence", "earth", "calendar-data"]:
            self.assertNotIn('id="'+widget+'"', self.home)
        self.assertIn("Which account unlocks live timing?", self.html)
        published_finishes = [
            ("Australia", "NOR,VER", "57"),
            ("Japan", "VER,NOR", "53"),
            ("Bahrain", "PIA,RUS", "57"),
            ("China", "PIA,NOR", "56"),
            ("Saudi Arabia", "PIA,VER", "50"),
        ]
        links = re.findall(r'href="(app/\?race=[^"]+#moment-heading)"', self.html)
        for link, (country, drivers, lap) in zip(links, published_finishes, strict=True):
            params = parse_qs(urlsplit(unescape(link)).query)
            self.assertEqual(params, {
                "race": [f"2025|{country}"], "drivers": [drivers], "lap": [lap], "open": ["1"],
            })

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
            name, query, version = image["src"].partition("?v=")
            self.assertTrue((OUTPUT / name).is_file(), image["src"])
            if query:
                self.assertEqual(version, hashlib.sha256((OUTPUT / name).read_bytes()).hexdigest()[:12])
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
            'id="main"', 'class="jumpContent"',
            'id="nav-toggle"', 'aria-expanded="false"',
            'id="calendar-status"', 'aria-live="polite"',
            'id="race-grid"', 'id="tab-mac"',
            "Independent", "F1 Race Intelligence",
            'id="race-zone"', 'id="world-times-grid"',
            'id="world-primary-time"', 'id="world-countdown"',
            'id="world-session-list"', "Compare popular cities",
            'id="race-files"', 'id="finish-choice-japan"', 'id="hero-circuit-zoom"',
            "CC BY 4.0",
        ]:
            with self.subTest(expected=expected):
                self.assertIn(expected, self.html)

    def test_deployed_site_does_not_claim_live_stream(self) -> None:
        self.assertIn("VERIFIED PUBLIC DATA", self.html)
        self.assertIn("not a live race stream", self.html)
        for name, page in self.pages.items():
            sources = re.findall(r'<script[^>]+src="([^"]+)"', page)
            self.assertEqual(len(sources), len(set(sources)))
            for src in sources:
                asset, version = src.split("?v=")
                expected = hashlib.sha256((OUTPUT / asset).read_bytes()).hexdigest()[:12]
                self.assertEqual(version, expected, name)
        self.assertEqual(set(re.findall(r'src="assets/([a-z0-9/-]+)\.js', self.home)),
                         {"theme", "layouts", "guide", "circuits", "season-utils", "evolution/gallery", "evolution/navigation", "evolution/shell"})
        self.assertEqual(self.home.count('<a class="feature-card'), 0)
        self.assertIn('id="earth"', self.pages["explore"])

    def test_historical_demo_assets_and_launch_link(self) -> None:
        self.assertIn('href="demo/"', self.html)
        landing = (OUTPUT / "demo/index.html").read_text(encoding="utf-8")
        script = (OUTPUT / "demo/demo.js").read_text(encoding="utf-8")
        self.assertIn("Historical Race Demo", landing)
        self.assertIn('id="load-race"', landing)
        self.assertIn("https://api.openf1.org/v1", script)
        self.assertIn('credentials: "omit"', script)
        self.assertNotIn("Authorization", script)
        for name in ("demo.css", "demo.js", "v03.js", "moments.js", "library.js"):
            asset = (OUTPUT / "demo" / name).read_bytes()
            digest = hashlib.sha256(asset).hexdigest()[:12]
            attr = "href" if name.endswith(".css") else "src"
            self.assertIn(f'{attr}="./{name}?v={digest}"', landing)
        for section in ("pace-heading", "sector-heading", "tyre-heading", "story-heading",
                        "historical-library", "library-year", "library-meeting", "library-find", "library-use",
                        "circuit-heading", "quality-heading", "favorite-driver",
                        "share-url", "export-download", "story-filter", "recent-select", "moment-lap", "moment-body", "insights-list"):
            self.assertIn(f'id="{section}"', landing)
        self.assertIn("aria-label=", landing)
        self.assertNotIn("<script src=\"https://", landing)

    def test_circuit_passport_has_same_verified_calendar_and_cache_safe_assets(self) -> None:
        page = (OUTPUT / "circuits/index.html").read_text(encoding="utf-8")
        match = re.search(
            r'<script id="calendar-data" type="application/json">([^<]+)</script>', page
        )
        self.assertIsNotNone(match)
        self.assertEqual(
            json.loads(match.group(1)),
            json.loads((OUTPUT / "data/calendar_2027.json").read_text(encoding="utf-8"))
        )
        for attribute, asset in (
            ("href", "../assets/site.css"),
            ("href", "../assets/theme.css"),
            ("src", "../assets/theme.js"),
            ("src", "../assets/season-utils.js"),
            ("href", "./circuits.css"),
            ("src", "./circuits.js"),
            ("href", "../assets/polish.css"),
            ("src", "../assets/track-zoom.js"),
        ):
            binary = (OUTPUT / "circuits" / asset).read_bytes()
            digest = hashlib.sha256(binary).hexdigest()[:12]
            self.assertIn(f'{attribute}="{asset}?v={digest}"', page)
        for identifier in ("passport-track-zoom", "passport-race", "passport-city", "passport-detail",
                           "passport-track", "passport-sessions", "passport-index"):
            self.assertIn(f'id="{identifier}"', page)
        self.assertIn('data-round="0"', page)
        self.assertNotIn("<!-- @CALENDAR_DATA_JSON@ -->", page)
        self.assertIn("The map shows a recorded layout.", page)
        self.assertIn('id="backToTour"', page)
        self.assertIn('id="rideTrack"', page)

    def test_standings_archive_is_versioned_and_linked(self) -> None:
        self.assertIn('href="standings/"', self.html)
        page = (OUTPUT / "standings/index.html").read_text(encoding="utf-8")
        for attribute, asset in (
            ("href", "../assets/site.css"),
            ("href", "../assets/theme.css"),
            ("src", "../assets/theme.js"),
            ("src", "./team-logos.js"),
            ("src", "./history.js"),
            ("href", "./standings.css"),
            ("src", "./standings.js"),
            ("href", "../assets/polish.css"),
        ):
            data = (OUTPUT / "standings" / asset).read_bytes()
            digest = hashlib.sha256(data).hexdigest()[:12]
            self.assertIn(f'{attribute}="{asset}?v={digest}"', page)
        for name in ("standings-year", "standings-drivers", "standings-constructors",
                     "standings-lead-gap", "standings-body", "standings-years",
                     "standings-freshness", "history-svg", "history-round",
                     "history-legend", "logo-source-list"):
            self.assertIn(f'id="{name}"', page)
        self.assertIn("CC BY 4.0", page)
        self.assertIn("trademark", page.lower())
        self.assertIn('id="standings-source-details"', page)
        self.assertIn("<summary>Data and logo sources", page)
        self.assertNotIn('class="standings-sources"', page)
        self.assertNotIn('class="shell logo-sources"', page)
        self.assertEqual(page.count('id="logo-source-list"'), 1)
        self.assertIn('class="standings-credits"', page)
        logo_js = (OUTPUT / "standings/team-logos.js").read_text(encoding="utf-8")
        self.assertIn("SportsDataverse", logo_js)
        self.assertIn("2026redbullracinglogo", logo_js)
        self.assertIn("2026racingbullslogo", logo_js)
        self.assertIn("2026audilogo", logo_js)
        self.assertIn("2018", logo_js)
        self.assertIn("https://sdv.nyc3.cdn.digitaloceanspaces.com/", logo_js)



    def test_binary_theme_and_shared_readable_palette(self) -> None:
        toggle=(OUTPUT / "assets/theme.js").read_text(encoding="utf-8")
        self.assertIn('setAttribute("role", "switch")', toggle)
        self.assertIn('input.type = "checkbox"', toggle)
        self.assertNotIn('createElement("select")', toggle)
        theme=(OUTPUT / "assets/theme.css").read_text(encoding="utf-8")
        for token in ("--ui-ink", "--ui-body", "--ui-muted",
                      "--ui-link", "--ui-code-bg"):
            self.assertIn(token, theme)
        polish=(OUTPUT / "assets/polish.css").read_text(encoding="utf-8")
        for section in (".world-session-row", ".feature-card",
                        ".terminal", ".code-container pre",
                        ".passport-visual", ".standings-table-wrap"):
            self.assertIn(section, polish)

    def test_light_dark_mode_assets_on_each_page(self) -> None:
        for name in ("index.html", "circuits/index.html",
                     "standings/index.html", "demo/index.html"):
            with self.subTest(name=name):
                page=(OUTPUT / name).read_text(encoding="utf-8")
                self.assertIn("theme.css?v=",page)
                self.assertIn("theme.js?v=",page)
                self.assertIn("editorial.css?v=" if name == "index.html" else "polish.css?v=",page)

    def test_circuit_passport_copy_is_accessible_and_not_technical(self) -> None:
        page = (OUTPUT / "circuits/index.html").read_text(encoding="utf-8")
        self.assertIn('<span class="passport-track-caption">2027 SEASON</span>', page)
        self.assertNotIn("REVIEWED STATIC CIRCUIT ARTWORK", page)
        self.assertNotIn("`?round=`", page)
        self.assertIn("copy the page address", page)

    def test_no_secrets_or_personal_paths_in_public_files(self) -> None:
        readable = [OUTPUT / "index.html", OUTPUT / "assets/site.js", OUTPUT / "assets/site.css"]
        for path in readable:
            content = path.read_text(encoding="utf-8")
            self.assertNotIn("/Users/", content)
            self.assertNotIn("OPENF1_PASSWORD=", content)
            self.assertNotIn("ghp_", content)


if __name__ == "__main__":
    unittest.main()
