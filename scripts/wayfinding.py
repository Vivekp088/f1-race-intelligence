"""Shared, build-time site directory. Keep the analytical pages directly addressable."""

from html import escape
import re
from hashlib import sha256

SECTIONS = {
    "Season": [
        ("Calendar", "calendar.html"),
        ("Standings", "standings/"),
        ("Teams", "grid/?view=teams"),
        ("Drivers", "grid/"),
    ],
    "Race Studio": [
        ("Race Director", "studio.html"),
        ("Race Workspace", "app/"),
        ("Race archive", "app/#historical-library"),
        ("Replay", "replay.html?mode=ghost"),
        ("Telemetry", "replay.html"),
        ("Strategy", "studio.html?view=strategy"),
        ("Driver comparison", "studio.html?view=dna"),
        ("Race investigation", "studio.html?view=detective"),
        ("Lap heatmap", "studio.html?view=heat"),

        ("Race walkthrough", "walkthrough.html"),
        ("Finish comparison", "analyze.html#race-files"),
        ("Championship", "studio.html?view=title"),
    ],
    "Explore": [
        ("World Tour", "explore.html#atlas"),
        ("Circuit Atlas", "circuits/"),
        ("Circuit 3D", "studio.html?view=map"),
        ("Circuit Passport", "circuits/?round=1"),
        ("My passport", "studio.html?view=passport"),
    ],
    "Garage": [
        ("3D car atlas", "car/"),
        ("Anatomy tour", "car/?car=amr23&amp;view=anatomy#benchCar"),
        ("Cars through the years", "car/history/"),
        ("Cockpit and cameras", "car/cockpit/"),
        ("FIA checks", "car/checks/"),
        ("Design eras", "car/eras/"),
        ("Component guide", "car/#components"),
        ("Research &amp; development", "learn/research/"),
        ("Tires · C1 to C5", "learn/tyres/#compounds"),
        ("How the car works", "learn/car/"),
    ],
    "Labs": [("Engineering Labs", "labs/")],
    "Learn": [
        ("F1 Explained", "learn/"),
        ("Tire lab and history", "learn/tyres/"),
        ("F1 facts", "learn/facts/"),
        ("Free practice", "learn/practice-runs/"),
        ("Pit wall", "learn/pit-wall/"),
        ("First race", "learn/first-race/"),
        ("Undercut and overcut", "learn/strategy/"),
        ("Reading telemetry", "learn/telemetry/"),
        ("Glossary", "learn/glossary/"),
        ("Watch along", "learn/watch-along/"),
        ("Investigations", "learn/practice/"),
    ],
    "Resources": [
        ("Resource directory", "resources.html"),
        ("Demos", "resources.html#demos"),
        ("Data and methodology", "credits.html"),
        ("Downloads", "app/#power-report"),
        ("Installation", "resources.html#getting-started"),
        ("Privacy", "resources.html#privacy"),
    ],
}


def header(path, title, prefix):
    active = next(
        (
            k
            for k, items in SECTIONS.items()
            if any(u.split("#")[0].split("?")[0] == path.removesuffix("index.html") for _, u in items)
        ),
        None,
    )
    if path.startswith("learn/") and not active:
        active = "Learn"
    if path.startswith("demo/"):
        active = "Resources"
    links = []
    for label, items in SECTIONS.items():
        first = prefix + items[0][1]
        state = ' aria-current="true"' if active == label else ""
        children = "".join(f'<a href="{prefix}{url}">{name}</a>' for name, url in items)
        group = f'<a href="{first}"{state}>{label}</a>'
        if len(items) > 1:
            group += '<div class="ri-compact">' + children + "</div>"
            group += f'<details><summary aria-label="{label} destinations"></summary><div>{children}</div></details>'
        links.append(f'<div class="ri-group">{group}</div>')
    trail = ""
    if path != "index.html":
        trail = f'<div class="ri-trail"><a href="{prefix or "./"}">Home</a>'
        if active and title != active and active != "Labs":
            trail += f' / <a href="{prefix}{SECTIONS[active][0][1]}">{active}</a>'
        trail += " / " + escape(title) + "</div>"
    if path.startswith("car/") or path in {"learn/research/index.html", "learn/tyres/index.html"}:
        tools = [
            ("Anatomy", "car/"), ("Cockpit", "car/cockpit/"),
            ("Blueprint", "car/?view=blueprint#benchCar"), ("Wind tunnel", "car/?view=tunnel#benchCar"),
            ("Tires", "learn/tyres/"), ("R&amp;D", "learn/research/"), ("FIA checks", "car/checks/"),
            ("Design eras", "car/eras/"), ("History", "car/history/"),
        ]
        trail += '<nav class="garage-tabs" aria-label="Garage tools">'
        for name, url in tools:
            mark = ' aria-current="page"' if url == path.removesuffix("index.html") else ""
            trail += f'<a href="{prefix}{url}"{mark}>{name}</a>'
        trail += '</nav>'
    return f"""<header class="mast" id="ri-top">
<a class="ri-word" href="{prefix or "./"}" aria-label="F1 Race Intelligence home"><img src="{prefix}assets/mark.svg" alt="" width="38" height="38">Race Intelligence</a>
<button id="nav-toggle" aria-controls="site-nav" aria-expanded="false" aria-label="Open navigation menu">Menu</button>
<nav class="demo-nav" id="site-nav" aria-label="Main">{"".join(links)}</nav>
<div class="ri-actions"><button id="ri-open" aria-label="Search site" aria-haspopup="dialog" hidden></button></div></header>
<dialog id="ri-dialog" aria-label="Site search"><form method="dialog"><button>Close</button></form>
<label for="ri-search">Find a tool or topic</label><input type="search" id="ri-search" autofocus>
<div id="ri-results"></div></dialog>{trail}"""


def install(out):
    for page in out.rglob("*.html"):
        path = page.relative_to(out).as_posix()
        if path.startswith("assets/") or path == "404.html":
            continue
        html = page.read_text(encoding="utf-8")
        if "content-security-policy" in html.lower():
            continue
        root = "../" if "<base " in html else "../" * path.count("/")

        def version(s):
            digest = sha256((out / "assets" / s).read_bytes()).hexdigest()[:12]
            return f"{root}assets/{s}?v={digest}"

        css = ["evolution/shell.css"]
        js = ["evolution/shell.js"]
        if "assets/theme.js" not in html:
            js.insert(0, "theme.js")
            css.insert(0, "theme.css")
        if "assets/evolution/base.css" not in html:
            css.insert(0, "evolution/base.css")
        includes = "".join(f'<link rel="stylesheet" href="{version(s)}">' for s in css)
        includes += "".join(f'<script defer src="{version(s)}"></script>' for s in js)
        html = html.replace("</head>", includes + "</head>", 1)
        title = re.search(r"<title>(.*?)</title>", html, re.S)[1].split("·")[0].strip()
        if path == "learn/car/index.html":
            title = "How the car works"
        bar = header(path, title, root)
        # Legacy tools lack the editorial template's early consent slot.
        # Mount after the skip link, before browsers can paint the masthead.
        if "<!--privacy-slot-->" not in html:
            bar = "<!--privacy-slot-->" + bar
        old = re.search(r"<header\b.*?</header>", html, re.S)
        if old:
            controls = ""
            if path == "studio.html":
                controls = '<div class="ri-tools"><button id="command">Jump ⌘K</button></div>'
                head, trail = bar.rsplit("</dialog>", 1)
                bar = head + '</dialog><div class="studio-path">' + trail + controls + '</div>'
            html = html[: old.start()] + bar + html[old.end() :]
        else:
            html = re.sub(r"(<body[^>]*>)", lambda m: m[1] + bar, html, count=1)
        page.write_text(html, encoding="utf-8")
