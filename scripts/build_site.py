"""Build the public project website from approved, versioned repository sources.

The GitHub Pages website is *static*. It never runs Streamlit, logs into F1
accounts, proxies live data, or publishes credentials.

Usage:
    python scripts/build_site.py
    python -m http.server 8000 --directory dist/pages
"""
from __future__ import annotations

from pathlib import Path
import base64
from html import escape
from html.parser import HTMLParser
from xml.etree import ElementTree
import hashlib
import gzip
import json
import shutil


def optimize_media(out: Path) -> None:
    """Build lossless mesh transport and efficient archive previews; retain originals."""
    from PIL import Image, ImageOps

    assets = out / "assets"
    mesh = assets / "evolution/formula.glb"
    raw = mesh.read_bytes()
    (mesh.parent / "formula.glb.gz").write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    archive = assets / "car-history"
    previews = archive / "previews"
    previews.mkdir(exist_ok=True)
    for source in sorted(archive.glob("*.jpg")):
        with Image.open(source) as image:
            preview = ImageOps.exif_transpose(image).convert("RGB")
            preview.thumbnail((960, 960), Image.Resampling.LANCZOS)
            preview.save(previews / (source.stem + ".webp"), "WEBP", quality=80, method=5)


def build_grid_previews(grid: Path) -> None:
    """Expose existing, byte-identical thumbnails separately from the season metadata."""
    thumbs = grid / "thumbs"
    thumbs.mkdir(exist_ok=True)
    for source in grid.glob("20[0-9][0-9].json"):
        people = json.loads(source.read_text(encoding="utf-8"))
        for photo in people.values():
            prefix, _, data = photo[2].partition(",")
            if prefix != "data:image/webp;base64":
                raise ValueError(f"Unexpected portrait format in {source.name}")
            image = base64.b64decode(data, validate=True)
            if image[:4] != b"RIFF" or image[8:12] != b"WEBP":
                raise ValueError(f"Invalid thumbnail in {source.name}")
            filename = hashlib.sha256(image).hexdigest()[:20] + ".webp"
            (thumbs / filename).write_bytes(image)
            photo[2] = "thumbs/" + filename
        # Retain the original single-file bundles for existing consumers.
        (grid / f"index-{source.name}").write_text(
            json.dumps(people, separators=(",", ":")), encoding="utf-8"
        )


# Give each practice page a specific search title and a description of its activity.
LESSON_METADATA = {
    "first-race": (
        "How F1 points work",
        "Try the Formula 1 points calculator for a Grand Prix or Sprint and see how finishing positions affect driver and constructor scores.",
    ),
    "weekend": (
        "F1 qualifying and Sprint weekends",
        "Follow an F1 race weekend from practice to pole position. Try different qualifying results to see who advances through Q1, Q2 and Q3.",
    ),
    "car": (
        "F1 aerodynamics, downforce and drag",
        "Explore Formula 1 car parts and see why a wing that adds grip in corners can cost speed on the straights.",
    ),
    "track": (
        "How to read an F1 circuit map",
        "Explore the Bahrain circuit map. Follow the main straight, find the pit lane and see how corner exits affect speed on the next straight.",
    ),
    "flags": (
        "F1 flags and safety car rules",
        "Practice reading Formula 1 flags and compare how drivers respond to a yellow flag, a safety car and a virtual safety car.",
    ),
    "tyres": (
        "F1 tyre compounds and degradation",
        "Compare soft, medium and hard tires over a stint. See how tire wear can change lap times and when a harder compound becomes quicker.",
    ),
    "strategy": (
        "Undercut vs overcut in F1 pit strategy",
        "Try an F1 undercut from 1.5 seconds behind. Adjust tire pace, traffic and pit timing to see whether stopping first wins track position.",
    ),
    "timing": (
        "How to read the F1 timing tower",
        "Learn the difference between gap and interval on the Formula 1 timing tower. Change the time between cars and track the gap to the leader.",
    ),
    "telemetry": (
        "How to read F1 telemetry",
        "Compare speed, throttle and brake traces from a Formula 1 lap. Spot where the driver lifts off the accelerator and where braking begins.",
    ),
    "history": (
        "F1 race winners and results by season",
        "Browse Formula 1 race results by year. Compare winning margins and see why a Grand Prix win alone cannot decide the drivers’ championship.",
    ),
    "engineer": (
        "F1 race engineer pit stop challenge",
        "Make a pit stop call as a Formula 1 race engineer. Study lap times and track position, record your prediction and check the actual result.",
    ),
    "watch-along": (
        "F1 race replay and pit stop analysis",
        "Watch a guided Formula 1 timing replay. Compare two drivers before and after their first pit stops to see whether an undercut worked.",
    ),
}


def lesson_html(lesson: dict | None, topic: str) -> str:
    """Render the reading material before the interactive controls load."""
    if lesson is None:
        return """
      <h1>Watch along</h1>
      <p>Pick two drivers in a race replay. Pause before the first tire change
      and write down the gap. Which driver would you bring in first?</p>
      <details class="lesson-check">
        <summary>How can an earlier pit stop change the order?</summary>
        <p>Imagine the chasing driver starts 1.2 seconds behind and pits first.
        On fresh tires they gain 1.5 seconds before the leader stops.
        With equal time lost in the pits, the chasing driver comes out
        0.3 seconds ahead. That move is called an undercut.</p>
        <p>Resume the replay and compare the gap after both drivers have stopped.
        Check for traffic on the out-lap and differences in pit time before
        you credit the tires for the change.</p>
      </details>
      <a href="strategy/">Read about pit strategy</a>"""
    question = escape(lesson["objectives"][0])
    answer, explanation = map(escape, lesson["check"])
    return f"""
      <h1>{escape(lesson["hook"])}</h1>
      <p>{escape(lesson["summary"])}</p>
      <details class="lesson-check">
        <summary>{question}</summary>
        <p><strong>{answer}.</strong> {explanation}</p>
      </details>
      <details>
        <summary>Engineering notes</summary>
        <p>{escape(lesson["blocks"][0])}</p>
      </details>
      <a href="{escape(lesson["slug"])}/">Related guide · {escape(topic)}</a>"""


def build_lessons() -> None:
    directory = OUTPUT / "learn"
    course = json.loads((directory / "course.json").read_text(encoding="utf-8"))
    routes = {"": "F1 Explained", "glossary": "Race glossary", "watch-along": "Watch along"}
    for lesson in course:
        slug = lesson["slug"]
        if not slug.replace("-", "").isalpha() or slug in routes:
            raise ValueError(f"Invalid or duplicate lesson {slug}")
        if not lesson["sources"] or not lesson["objectives"] or not lesson["reviewedAt"]:
            raise ValueError(f"Missing lesson information for {slug}")
        if not (OUTPUT / "assets/evolution/icons" / (lesson["icon"] + ".svg")).is_file():
            raise ValueError(f"Missing icon for {slug}")
        routes[slug] = lesson["title"]
    lessons = {lesson["slug"]: lesson for lesson in course}
    template = (directory / "index.html").read_text(encoding="utf-8")
    template = template.replace("@@LAB_VERSION@@", hashlib.sha256((directory / "lab.js").read_bytes()).hexdigest()[:12])
    (directory / "index.html").unlink()
    sitemap = OUTPUT / "sitemap.xml"
    urls = []
    for slug in routes:
        if slug in ("", "glossary"):
            continue
        title, description = LESSON_METADATA[slug]
        practice = slug != "watch-along"
        path = directory / ("practice" if practice else "") / slug
        path.mkdir(parents=True,exist_ok=True)
        url = "https://vivekp088.github.io/f1-race-intelligence/learn/" + ("practice/" if practice else "") + (slug + "/" if slug else "")
        urls.append(f"  <url><loc>{url}</loc></url>")
        content = (template.replace("@@BASE@@", "../../" if practice else "../")
                   .replace("@@TITLE@@", escape(title)).replace("@@URL@@", url)
                   .replace("@@DESCRIPTION@@", escape(description))
                   .replace("@@SLUG@@", slug)
                   .replace("@@LESSON@@", lesson_html(lessons.get(slug), title)))
        (path / "index.html").write_text(content, encoding="utf-8")
    xml = sitemap.read_text(encoding="utf-8")
    sitemap.write_text(xml.replace("</urlset>", "\n".join(urls) + "\n</urlset>"), encoding="utf-8")


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "site"
OUTPUT = ROOT / "dist" / "pages"
CALENDAR = ROOT / "data" / "calendar_2027.json"
ICS = ROOT / "data" / "f1-2027-weekends.ics"
DIAGRAMS = [
    ROOT / "docs" / "assets" / "data-universe.svg",
    ROOT / "docs" / "assets" / "session-timeline.svg",
]



class PageHead(HTMLParser):
    """Read existing metadata without rewriting the page markup."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta = {}
        self.canonical = None
        self.title = ""
        self.in_title = False
        self.has_schema = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta":
            key = attrs.get("name") or attrs.get("property")
            if key:
                self.meta[key.lower()] = attrs.get("content", "")
        elif tag == "link" and attrs.get("rel") == "canonical":
            self.canonical = attrs.get("href")
        elif tag == "script" and attrs.get("type") == "application/ld+json":
            self.has_schema = True
        elif tag == "title":
            self.in_title = True

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data


def add_discovery_metadata(out: Path, *, private: bool) -> None:
    """Complete existing public sitemap routes; never introduce new routes."""
    host = "https://vivekp088.github.io/f1-race-intelligence/"
    ns = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
    urls = [node.text for node in ElementTree.parse(out / "sitemap.xml").iter(ns + "loc")]
    destinations = {}
    for url in urls:
        if not url or not url.startswith(host):
            raise ValueError(f"Invalid sitemap URL: {url}")
        relative = url[len(host):]
        if not relative or relative.endswith("/"):
            relative += "index.html"
        path = out / relative
        if not path.is_file() or not path.resolve().is_relative_to(out.resolve()):
            raise ValueError(f"Missing sitemap page: {relative}")
        destinations[path] = url
    for path in out.rglob("*.html"):
        html = path.read_text(encoding="utf-8")
        if "</head>" not in html:
            continue
        head = PageHead()
        head.feed(html.split("</head>", 1)[0])
        additions = []
        if "referrer" not in head.meta:
            additions.append('<meta name="referrer" content="strict-origin-when-cross-origin">')
        if not private and path in destinations and "noindex" not in head.meta.get("robots", "").lower():
            url = destinations[path]
            title = head.title.strip()
            description = head.meta.get("description", "").strip()
            fallback = {
                "replay.html": "Compare driver speed, braking, throttle and lap timing in historical Formula 1 telemetry replays.",
                "grid/index.html": "Explore Formula 1 drivers and teams, career records and season-by-season passports.",
            }
            if not description:
                description = fallback.get(str(path.relative_to(out).as_posix()), title)
                additions.append(f'<meta name="description" content="{escape(description, quote=True)}">')
            if not head.canonical:
                additions.append(f'<link rel="canonical" href="{escape(url, quote=True)}">')
            elif head.canonical != url:
                raise ValueError(f"Canonical does not match sitemap: {path.name}")
            values = {
                "og:site_name": "F1 Race Intelligence",
                "og:type": "website",
                "og:title": title,
                "og:description": description,
                "og:url": url,
                "og:image": host + "assets/evolution/icon-512.png",
                "twitter:card": "summary",
            }
            if not head.has_schema and "content-security-policy" not in head.meta:
                site = {"@type": "WebSite", "@id": host + "#website", "name": "F1 Race Intelligence", "url": host}
                schema = {"@context": "https://schema.org", "@type": "WebPage", "name": title,
                          "description": description, "url": url, "inLanguage": "en", "isPartOf": site}
                payload = json.dumps(schema, ensure_ascii=False).replace("<", r"\u003c")
                additions.append(f'<script type="application/ld+json">{payload}</script>')
            for key, value in values.items():
                if key not in head.meta:
                    attribute = "property" if key.startswith("og:") else "name"
                    additions.append(f'<meta {attribute}="{key}" content="{escape(value, quote=True)}">')
        if additions:
            path.write_text(html.replace("</head>", "\n".join(additions) + "\n</head>", 1), encoding="utf-8")


def build_atlas(pages: Path) -> None:
    """Keep circuit previews and controls in the globe's own two asset requests."""
    if __package__:
        from .atlas_profile import inject_atlas_profiles
    else:
        from atlas_profile import inject_atlas_profiles
    inject_atlas_profiles(pages)
    assets = pages / "assets"
    for target, modules in (
        ("atlas.js", ("nearby.js", "atlas-profile.js", "atlas-saves.js", "atlas.js")),
        ("atlas.css", ("nearby.css", "atlas-profile.css", "atlas.css")),
    ):
        parts = [(assets / name).read_text(encoding="utf-8") for name in modules]
        separator = "\n;\n" if target.endswith(".js") else "\n"
        (assets / target).write_text(separator.join(parts), encoding="utf-8")
        for name in modules[:-1]:
            (assets / name).unlink()


def asset_version(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


def bundle_circuit_kit(geometry: Path) -> None:
    """Flatten this fixed set of function exports into a single lazy ES module."""
    import re

    # The closure keeps each file's helper names private. Only the pit lane
    # imports a second module, so any new dependencies need an explicit review.
    def component(filename: str, names: str) -> str:
        code = (geometry / filename).read_text(encoding="utf-8")
        if filename == "pit-route.js":
            tunnel = 'import {pitTunnel} from "./tunnel.js";'
            if code.count(tunnel) != 1:
                raise ValueError("Expected a single pit tunnel dependency")
            code = code.replace(tunnel, 'const {pitTunnel} = ' + component("tunnel.js", "pitTunnel") + ';')
        functions = re.findall(r"^export (?:async )?function (\w+)\(", code, re.MULTILINE)
        if sorted(functions) != sorted(names.split(",")):
            raise ValueError(f"Unexpected circuit exports in {filename}")
        code = re.sub(r"^export (?=(?:async )?function )", "", code, flags=re.MULTILINE)
        if re.search(r"^\s*(?:import|export)\b", code, re.MULTILINE):
            raise ValueError(f"Unexpected module dependency in {filename}")
        return f"(() => {{\n// {filename}\n{code}\nreturn {{{names}}};\n}})()"

    kit = geometry / "kit.js"
    parts = []
    for line in kit.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.strip().startswith("//"):
            continue
        entry = re.fullmatch(r'export \{(\w+(?:,\w+)*)\} from "\./([a-z-]+\.js)";', line.strip())
        if not entry:
            raise ValueError(f"Unexpected circuit module declaration: {line}")
        names, filename = entry.groups()
        parts.append(f"export const {{{names}}} = {component(filename, names)};")
    kit.write_text("\n".join(parts) + "\n", encoding="utf-8")


def fingerprint_studio(assets: Path) -> None:
    """Version the copied modules from the leaves up, before hashing the HTML entry points."""
    bundle_circuit_kit(assets / "geometry")
    dependencies = {
        "geometry/profile.js": ("./widths.json",),
        "geometry/pit-route.js": ("./tunnel.js",),
        "geometry/kit.js": ("./widths.json",),
        "lap-room.js": ("assets/ghost-rivals.json",),
        "circuit-entry.js": ("./geometry/kit.js", "./layouts.js", "./reference.js", "assets/circuit-teams.json"),
        "studio.js": (
            "./geometry/kit.js", "./approach.js", "assets/circuit-teams.json", "assets/pit-times.json",
            "./openings.js", "./layouts.js", "./reference.js", "./earth.js",
        ),
    }
    for name, children in dependencies.items():
        path = assets / name
        code = path.read_text(encoding="utf-8")
        for url in children:
            # Module imports are file-relative. Data fetches are relative to studio.html.
            base = path.parent if url.startswith("./") else assets.parent
            literal = f'"{url}"'
            if literal not in code:
                raise ValueError(f"Missing dependency {url} in {name}")
            code = code.replace(literal, f'"{url}?v={asset_version(base / url)}"')
        if name in {"studio.js", "circuit-entry.js"}:
            # Preloading and normal playback must request the same per-circuit URL.
            ride = '"assets/ride-" + i + ".json"'
            if code.count(ride) != 1:
                raise ValueError(f"Expected one ride URL in {name}")
            versions = [asset_version(assets / f"ride-{i}.json") for i in range(28)]
            code = code.replace(ride, f'{ride} + "?v=" + {json.dumps(versions)}[i]')
        path.write_text(code, encoding="utf-8")


def prepare_studio_page(pages: Path) -> None:
    """Start direct flights before the deferred player and limit script fan-out."""
    assets = pages / "assets"
    page = pages / "studio.html"
    html = page.read_text(encoding="utf-8")
    entry = (assets / "circuit-entry.js").read_text(encoding="utf-8")
    # In the generated page, relative module imports start at the document.
    entry = entry.replace('import("./', 'import("./assets/')
    script = '<script defer src="assets/circuit-entry.js"></script>'
    if html.count(script) != 1 or "</script" in entry.lower():
        raise ValueError("Unexpected Studio entry point")
    html = html.replace(script, "").replace(
        '<link rel="stylesheet"', f'<script>\n{entry}</script>\n    <link rel="stylesheet"', 1
    )
    # Keep the globe's shared scripts individually cacheable. Concatenate
    # consecutive classic scripts only, in their original execution order.
    for target, modules in (
        ("studio-data.js", ("instruments", "catalogue", "archive", "snapshots")),
        ("studio-controls.js", ("tools", "replay-clock", "lap-channels", "tour-display",
                                "circuit-list", "corner-analysis", "loads", "lap-room")),
    ):
        group = '\n    '.join(f'<script defer src="assets/{name}.js"></script>' for name in modules)
        if html.count(group) != 1:
            raise ValueError(f"Check the load order for {target}")
        bundle = assets / target
        code = [(assets / f"{name}.js").read_text(encoding="utf-8") for name in modules]
        bundle.write_text("\n;\n".join(code), encoding="utf-8")
        html = html.replace(group, f'<script defer src="assets/{target}?v={asset_version(bundle)}"></script>')
    page.write_text(html, encoding="utf-8")


def build(history_csv: Path | None = None, *, private=False, context_layouts=None) -> Path:
    data = json.loads(CALENDAR.read_text(encoding="utf-8"))
    races = data.get("races", [])
    if data.get("season") != 2027 or len(races) != 24:
        raise ValueError("The published 2027 calendar must contain 24 races.")
    if sum(bool(race.get("sprint")) for race in races) != 10:
        raise ValueError("The published calendar must contain 10 Sprint weekends.")
    # Validate all published race starts using IANA timezone data before deployment.
    from datetime import datetime, timezone
    from zoneinfo import ZoneInfo
    for race in races:
        if not all(race.get(field) for field in ("track_id", "race_start_utc", "race_start_local", "venue_timezone")):
            raise ValueError(f'Missing circuit or start time in round {race.get("round")}')
        local = datetime.fromisoformat(race["race_start_local"]).replace(
            tzinfo=ZoneInfo(race["venue_timezone"])
        )
        actual = local.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        if actual != race["race_start_utc"]:
            raise ValueError(f'Invalid race-time conversion for {race["name"]}')
        if not (SOURCE / "assets" / "tracks" / (race["track_id"] + ".svg")).is_file():
            raise FileNotFoundError(f'Missing track outline for {race["name"]}')
        for field in ("qualifying", "sprint"):
            if field == "sprint" and not race["sprint"]:
                if race.get("sprint_start_utc"):
                    raise ValueError(f'Unexpected Sprint for {race["name"]}')
                continue
            if not race.get(f"{field}_start_local") or not race.get(f"{field}_start_utc"):
                raise ValueError(f'Missing published {field} start for {race["name"]}')
            local_session = datetime.fromisoformat(race[f"{field}_start_local"]).replace(
                tzinfo=ZoneInfo(race["venue_timezone"])
            )
            actual_session = local_session.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            if actual_session != race[f"{field}_start_utc"]:
                raise ValueError(f'Incorrect {field} UTC conversion for {race["name"]}')


    # The target is fixed and intentionally limited to derived build output.
    if OUTPUT.exists():
        if not OUTPUT.is_dir() or OUTPUT.is_symlink():
            raise ValueError("Build output path is not an ordinary directory.")
        shutil.rmtree(OUTPUT)

    shutil.copytree(SOURCE, OUTPUT)
    optimize_media(OUTPUT)
    if __package__:
        from . import series
    else:
        import series
    series.prepare(OUTPUT)
    # Retain licensed archival sources in Git. Only the MCL39 ships in the viewer.
    for archived in ("amr23.glb", "heritage.js"):
        (OUTPUT / "assets/evolution" / archived).unlink(missing_ok=True)
    if __package__:
        from .sector_bests import install as install_sectors
    else:
        from sector_bests import install as install_sectors
    install_sectors(OUTPUT)
    build_grid_previews(OUTPUT / "grid")
    destination = OUTPUT / "data"
    destination.mkdir(parents=True, exist_ok=True)
    shutil.copy2(CALENDAR, destination / CALENDAR.name)
    shutil.copy2(ICS, destination / ICS.name)
    for file in DIAGRAMS:
        if not file.is_file():
            raise FileNotFoundError(file)
        shutil.copy2(file, OUTPUT / "assets" / file.name)
    (OUTPUT / ".nojekyll").touch()

    # Bundle the calendar into the deployed document. A user must never see a
    # broken season because the HTML, JS and JSON were cached from different
    # deployments. Keep the standalone JSON too, for scripts and direct links.
    page = OUTPUT / "index.html"
    html = page.read_text(encoding="utf-8")
    guide = json.loads((ROOT / "data" / "visitor_guide.json").read_text(encoding="utf-8"))
    html = html.replace("<!-- @VISITOR_FAQ@ -->", "\n".join(
        f"<details><summary>{escape(question)}</summary><p>{escape(answer)}</p></details>"
        for question, answer in guide.items()
    ))
    placeholder = "<!-- @CALENDAR_DATA_JSON@ -->"
    if html.count(placeholder) != 1:
        raise ValueError("Homepage is missing its unique calendar-data slot.")
    # Escape '<' to ensure calendar fields cannot terminate the script element.
    payload = json.dumps(data, separators=(",", ":"), ensure_ascii=True).replace("<", "\\u003c")
    html = html.replace(
        placeholder,
        '<script id="calendar-data" type="application/json">' + payload + "</script>",
    )
    # Content-addressed assets prevent browsers/CDNs from pairing new HTML
    # with old cached helpers, which previously hid the calendar and tracks.
    for asset, attribute in (
        ("assets/season-utils.js", "src"),
        ("assets/site.js", "src"),
        ("assets/hero-v041.js", "src"),
        ("assets/hero-v041.css", "href"),
        ("assets/v04.css", "href"),
        ("assets/finishes.js", "src"),
        ("assets/race-finishes.css", "href"),
        ("assets/polish.css", "href"),
        ("assets/track-zoom.js", "src"),
        ("assets/site.css", "href"),
        ("assets/theme.css", "href"),
        ("assets/theme.js", "src"),
    ):
        digest = hashlib.sha256((OUTPUT / asset).read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if html.count(literal) != 1:
            raise ValueError(f"Homepage does not reference {asset} exactly once.")
        html = html.replace(literal, f'{attribute}="{asset}?v={digest}"')
    page.write_text(html, encoding="utf-8")

    # Fingerprint the browser demo assets as a unit, avoiding mixed cached v0.2/v0.3 scripts.
    demo_page = OUTPUT / "demo" / "index.html"
    demo_html = demo_page.read_text(encoding="utf-8")
    for asset, attribute in (("demo.css", "href"), ("library.js", "src"), ("moments.js", "src"), ("v03.js", "src"), ("demo.js", "src")):
        digest = hashlib.sha256((OUTPUT / "demo" / asset).read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="./{asset}"'
        if demo_html.count(literal) != 1:
            raise ValueError(f"Demo must reference {asset} exactly once.")
        demo_html = demo_html.replace(literal, f'{attribute}="./{asset}?v={digest}"')
    for asset, attribute in (("../assets/theme.css","href"),("../assets/theme.js","src"),("../assets/polish.css","href")):
        digest = hashlib.sha256((demo_page.parent / asset).read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if demo_html.count(literal) != 1:
            raise ValueError(f"Demo must reference {asset} exactly once.")
        demo_html = demo_html.replace(literal,f'{attribute}="{asset}?v={digest}"')
    details_slot = "<!-- @WORKSPACE_DETAILS@ -->"
    # Both entry points should show saved timing before asking for optional network feeds.
    demo_html = demo_html.replace(
        details_slot,
        '<div class="data-panel">'
        '<button id="load-details" class="button button-outline" type="button">Load race events and stints</button>'
        '<p id="details-status" class="chart-note" role="status">'
        'Load optional data to see race control, pit stops and tire stints.</p></div>',
    )
    demo_page.write_text(demo_html.replace('id="race-main"', 'id="race-main" data-example="10014"'), encoding="utf-8")

    # Serve a second entry point using the same race UI and fingerprinted code.
    workspace = demo_html.replace(
        "Historical Race Demo · F1 Race Intelligence", "Race Workspace · F1 Race Intelligence"
    ).replace("HISTORICAL EXPLORER", "RACE WORKSPACE").replace(
        "Explore a <em>real race.</em>", "Race <em>Workspace.</em>"
    ).replace(" in a free open-source demo.", " in the browser.")
    for asset in ("demo.css", "library.js", "moments.js", "v03.js", "demo.js"):
        workspace = workspace.replace(f'"./{asset}?v=', f'"../demo/{asset}?v=')
    workspace_page = OUTPUT / "app" / "index.html"
    workspace_page.parent.mkdir(exist_ok=True)
    workspace_page.write_text(workspace, encoding="utf-8")

    # Circuit Passport reuses exactly the same reviewed 2027 calendar and fixed
    # asset mappings. Do not fetch or interpolate unreviewed circuit art URLs.
    passport_page = OUTPUT / "circuits" / "index.html"
    passport_html = passport_page.read_text(encoding="utf-8")
    if passport_html.count(placeholder) != 1:
        raise ValueError("Circuit Passport is missing its verified calendar-data slot.")
    passport_html = passport_html.replace(
        placeholder,
        '<script id="calendar-data" type="application/json">' + payload + "</script>",
    )
    for asset, attribute in (
        ("../assets/site.css", "href"),
        ("../assets/theme.css", "href"),
        ("../assets/theme.js", "src"),
        ("../assets/season-utils.js", "src"),
        ("./circuits.css", "href"),
        ("../assets/polish.css", "href"),
        ("../assets/track-zoom.js", "src"),
        ("./circuits.js", "src"),
    ):
        asset_path = (passport_page.parent / asset).resolve()
        if not asset_path.is_relative_to(OUTPUT.resolve()):
            raise ValueError("Circuit Passport references an asset outside the website.")
        digest = hashlib.sha256(asset_path.read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if passport_html.count(literal) != 1:
            raise ValueError(f"Circuit Passport must reference {asset} exactly once.")
        passport_html = passport_html.replace(literal,f'{attribute}="{asset}?v={digest}"')
    passport_page.write_text(passport_html, encoding="utf-8")

    # Version the standings UI assets. Its API-derived data is written later by
    # the workflow as a separate attributed, non-commercial snapshot.
    standings_page = OUTPUT / "standings" / "index.html"
    standings_html = standings_page.read_text(encoding="utf-8")
    for asset, attribute in (
        ("../assets/site.css", "href"),
        ("../assets/theme.css", "href"),
        ("../assets/theme.js", "src"),
        ("./team-logos.js","src"),
        ("./history.js","src"),
        ("./standings.css", "href"),
        ("../assets/polish.css", "href"),
        ("./standings.js", "src"),
    ):
        asset_path = (standings_page.parent / asset).resolve()
        if not asset_path.is_relative_to(OUTPUT.resolve()):
            raise ValueError("Standings page references an asset outside the site.")
        digest = hashlib.sha256(asset_path.read_bytes()).hexdigest()[:12]
        literal = f'{attribute}="{asset}"'
        if standings_html.count(literal) != 1:
            raise ValueError(f"Standings page must reference {asset} exactly once.")
        standings_html = standings_html.replace(
            literal, f'{attribute}="{asset}?v={digest}"'
        )
    standings_page.write_text(standings_html, encoding="utf-8")



    # Version the replay worker and its parent in dependency order.
    replay = OUTPUT / "replay.js"
    worker_version = hashlib.sha256((OUTPUT / "telemetry.js").read_bytes()).hexdigest()[:12]
    replay.write_text(replay.read_text(encoding="utf-8").replace(
        'new Worker("telemetry.js")', f'new Worker("telemetry.js?v={worker_version}")'
    ), encoding="utf-8")
    studio = OUTPUT / "assets/studio.js"
    studio.write_text(studio.read_text(encoding="utf-8").replace(
        'new Worker("telemetry.js")', f'new Worker("telemetry.js?v={worker_version}")'
    ), encoding="utf-8")
    build_atlas(OUTPUT)
    fingerprint_studio(OUTPUT / "assets")
    prepare_studio_page(OUTPUT)
    page_assets = (
        "instruments.js", "instruments.css", "bearing.js", "circuit-entry.js", "resume.js", "studio.js", "replay-clock.js", "studio.css",
        "tools.js", "tour.css", "lap-room.css", "lap-channels.js", "tour-display.js", "circuit-list.js",
        "corner-analysis.js", "loads.js", "lap-room.js", "quick.css", "quick.js", "replay.css", "ghost.js",
        "openings.js", "reference.js", "layouts.js", "track-zoom.js", "grid.css", "fonts.css", "race.css",
        "archive.js", "catalogue.js", "snapshots.js", "circuits.js", "guide.js", "earth.js", "atlas.js",
        "evolution/base.css", "evolution/context.js",
    )
    versions = {name: asset_version(OUTPUT / "assets" / name) for name in page_assets}
    replay_version = hashlib.sha256(replay.read_bytes()).hexdigest()[:12]
    for document in OUTPUT.rglob("*.html"):
        content = document.read_text(encoding="utf-8")
        content = content.replace('src="replay.js"', f'src="replay.js?v={replay_version}"')
        if document == OUTPUT / "grid" / "index.html":
            for asset in ("passports.css", "passports.js"):
                version = hashlib.sha256((document.parent / asset).read_bytes()).hexdigest()[:12]
                content = content.replace(f'"{asset}"', f'"{asset}?v={version}"')
        for name, digest in versions.items():
            content = content.replace(f'assets/{name}"', f'assets/{name}?v={digest}"')
        document.write_text(content, encoding="utf-8")
    build_lessons()
    if __package__:
        from . import reference
    else:
        import reference
    if history_csv is not None:
        if __package__:
            from . import history_export
        else:
            import history_export
        history_export.install(OUTPUT, history_csv, context_layouts)
    reference.build(OUTPUT, data, private=private)
    # These are build-time fragments, not standalone pages. Their relative
    # links are correct only after insertion into the generated routes.
    for fragment in ("assembly.html", "compounds.html"):
        (OUTPUT / "assets/evolution" / fragment).unlink()
    if __package__:
        from .wayfinding import install
    else:
        from wayfinding import install
    if __package__:
        from . import research_notes
    else:
        import research_notes
    research_notes.install(OUTPUT, private=private)
    install(OUTPUT, guide_preview=True)
    # Optional analytics on public pages only; retain restrictive CSP pages unchanged.
    consent = (ROOT / "scripts" / "site_privacy.js").read_text(encoding="utf-8")
    analytics = f"<script>\n{consent}</script>"
    for document in OUTPUT.rglob("*.html"):
        content = document.read_text(encoding="utf-8")
        if private or document == OUTPUT / "history.html":
            content = content.replace("<!--privacy-slot-->", "").replace("</head>", '<meta name="robots" content="noindex,nofollow"></head>')
        elif "content-security-policy" not in content.lower() and "</head>" in content and "vp-analytics-consent" not in content:
            # Editorial pages reserve a slot after the skip link, before the first visible row.
            if "<!--privacy-slot-->" in content:
                content = content.replace("<!--privacy-slot-->", analytics, 1)
            else:
                content = content.replace("</head>", analytics + "\n</head>", 1)
        document.write_text(series.filter_html(content), encoding="utf-8")
    add_discovery_metadata(OUTPUT, private=private)
    if private:
        (OUTPUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")
    required = [
        "index.html", "404.html", "assets/site.css", "assets/site.js",
        "assets/v04.css", "assets/theme.js", "assets/theme.css",
        "assets/hero-v041.js", "assets/hero-v041.css",
        "assets/polish.css", "assets/track-zoom.js",
        "assets/mark.svg", "assets/data-universe.svg",
        "assets/session-timeline.svg", "data/calendar_2027.json",
        "data/f1-2027-weekends.ics",
        "app/index.html", "demo/index.html", "demo/demo.css", "demo/demo.js", "demo/v03.js", "demo/moments.js", "demo/library.js",
        "circuits/index.html", "circuits/circuits.js", "circuits/circuits.css",
        "standings/index.html", "standings/standings.js", "standings/standings.css",
        "standings/history.js", "standings/team-logos.js",
        "assets/season-utils.js",
    ]
    for relative in required:
        if not (OUTPUT / relative).is_file():
            raise FileNotFoundError(f"Missing built site asset: {relative}")
    print(f"Built F1 Race Intelligence website at {OUTPUT}")
    print(f"Verified data: {len(races)} rounds, 10 Sprint weekends")
    return OUTPUT


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history-csv", type=Path, help="Reviewed F1DB CSV ZIP for the opt-in historical browser")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--release", action="store_true", help="Publish verified history with weekend context")
    mode.add_argument("--private", action="store_true", help="Exclude analytics for staging")
    parser.add_argument("--context-layouts", type=Path, help="Pinned F1 circuit layout archive")
    args = parser.parse_args()
    if args.release and not (args.history_csv and args.context_layouts):
        parser.error("--release requires both --history-csv and --context-layouts")
    if args.context_layouts and not (args.history_csv and (args.private or args.release)):
        parser.error("Context requires --history-csv and either --private or --release")
    build(args.history_csv, private=args.private, context_layouts=args.context_layouts)
