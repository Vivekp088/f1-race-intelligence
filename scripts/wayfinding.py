"""Shared, build-time site directory. Keep the analytical pages directly addressable."""

from html import escape, unescape
from pathlib import Path
import re
from hashlib import sha256

SECTIONS = {
    "Season": [
        ("Calendar", "calendar.html"),
        ("Race reports", "season/reports/"),
        ("2027 guide", "season/guide/"),
        ("Track guide", "season/tracks/"),
        ("Standings", "standings/"),
        ("Drivers", "grid/"),
        ("Teams", "grid/?view=teams"),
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
    "Circuits": [
        ("World Tour", "explore.html#atlas"),
        ("Find a circuit", "circuits/"),
        ("Circuit 3D", "studio.html?view=map"),
        ("My passport", "studio.html?view=passport"),
    ],
    "Garage": [
        ("Car explorer", "car/"),
        ("Power to the wheels", "car/?view=drive#benchCar"),
        ("Cars through the years", "car/history/"),
        ("Cockpit and cameras", "car/cockpit/"),
        ("FIA checks &amp; costs", "car/checks/"),
        ("Design eras", "car/eras/"),
        ("Component guide", "car/#components"),
        ("Research &amp; development", "learn/research/"),
        ("Tires and compounds", "learn/tyres/"),
        ("How the car works", "learn/car/"),
        ("Tech Files", "learn/engineering/"),
    ],
    "Labs": [("Engineering Labs", "labs/")],
    "Learn": [
        ("F1 Explained", "learn/"),
        ("Tech Files", "learn/engineering/"),
        ("F1 facts", "learn/facts/"),
        ("Free practice", "learn/practice-runs/"),
        ("Pit wall", "learn/pit-wall/"),
        ("First race", "learn/first-race/"),
        ("Undercut and overcut", "learn/strategy/"),
        ("Reading telemetry", "learn/telemetry/"),
        ("Glossary", "learn/glossary/"),
        ("Watch along", "learn/watch-along/"),
        ("Investigations", "learn/practice/"),
        ("Mini games", "learn/play/"),
    ],
    "Resources": [
        ("Resource directory", "resources.html"),
        ("About and site guide", "about/"),
        ("Demos", "resources.html#demos"),
        ("Data and methodology", "credits.html"),
        ("Downloads", "app/#power-report"),
        ("Installation", "resources.html#getting-started"),
        ("Privacy", "resources.html#privacy"),
    ],
}


# The site menu stays usable without loading a lab module or the 3D renderer.
if __package__:
    from . import series
else:
    import series

QUEUE = {
    "AERO-01": "Active wings",
    "AERO-02": "Wake survey",
    "AERO-03": "Aero upgrades",
    "TEL-01": "Lap delta",
    "TEL-02": "Braking zones",
    "TEL-03": "Lift and coast",
    "DYN-01": "Suspension and ride",
    "DYN-03": "Tire grip",
    "DYN-04": "Weight transfer",
    "DYN-02": "Braking distance",
    "THM-01": "Brake cooling",
    "THM-02": "Cooling ducts",
    "STR-01": "Carbon sandwich",
    "STR-02": "Panel design",
    "SIM-01": "Racing lines",
    "SIM-02": "Lap time",
    "SIM-04": "Circuit profile",
    "PWR-01": "Hybrid energy",
    "PWR-02": "Energy deployment",
    "PWR-03": "Gears and acceleration",
    "PWR-04": "Engine eras",
    "TEL-07": "Engine sound",
    "TEL-04": "Tire trend",
    "TEL-05": "Fuel effect",
    "DS-04": "Weather and tires",
    "TEL-06": "Qualifying traffic",
    "SIM-03": "Pit strategy",
    "OBS-01": "Sensors to pit wall",
    "OBS-02": "Sensor alerts",
    "OBS-03": "Packet detective",
    "DS-01": "Points calculator",
    "DS-02": "Podium predictions",
    "DS-03": "Teammate pace",
    "DS-05": "Data playground"
}
_TUNNEL = "car/?car=2025&view=tunnel"
_ROUTES = {
    "AERO-01": _TUNNEL + "&study=forces#benchCar",
    "AERO-02": _TUNNEL + "&study=wake#benchCar",
}
_SHORTCUTS = {
    "AERO-01": [("Wind tunnel", _TUNNEL + "#benchCar"), ("3D anatomy", "car/?car=2025&view=anatomy#benchCar")],
    "PWR-03": [("Inside the V6", "car/?car=2025&view=crank#benchCar")],
    "OBS-01": [("Camera positions", "car/?car=2025&view=sensors#benchCar")],
}
LAB_GROUPS = {}
for title, keys in series.GROUPS:
    if keys[0] not in series.RELEASED:
        # Preview exactly one card, even when its size is two or four.
        LAB_GROUPS["Coming soon"] = [(QUEUE[key], "labs/?lab="+key) for key in keys]
        break
    links = [(QUEUE[key], _ROUTES.get(key, "labs/?lab="+key)) for key in keys]
    LAB_GROUPS[title] = links + _SHORTCUTS.get(keys[0], [])

# Keep the same destinations in the guide, both menus and search.
# Task headings describe the choices without introducing a second submenu.
MENU_TITLES = {
    "Season": [
        ("Season overview", ("Calendar", "Race reports", "2027 guide", "Track guide", "Standings")),
        ("On the grid", ("Drivers", "Teams")),
    ],
    "Race Studio": [
        ("Watch", ("Race Director", "Replay", "Race walkthrough")),
        ("Compare", ("Telemetry", "Driver comparison", "Lap heatmap", "Finish comparison")),
        ("Investigate", ("Race Workspace", "Race archive", "Strategy", "Race investigation", "Championship")),
    ],
    "Garage": [
        ("Inspect", ("Car explorer", "Tech Files", "Cockpit and cameras", "Component guide")),
        ("History", ("Cars through the years", "Design eras")),
        ("Engineering", ("How the car works", "Tires and compounds", "Research &amp; development", "FIA checks &amp; costs")),
    ],
    "Learn": [
        ("Start here", ("F1 Explained", "Tech Files", "First race", "Watch along", "Glossary")),
        ("At the track", ("Free practice", "Pit wall", "Undercut and overcut")),
        ("Go deeper", ("Reading telemetry", "Investigations", "F1 facts", "Mini games")),
    ],
    "Resources": [
        ("Using this site", ("Resource directory", "About and site guide", "Demos")),
        ("Data and code", ("Downloads", "Data and methodology", "Installation", "Privacy")),
    ],
}


def destinations(label):
    if label == "Labs":
        return LAB_GROUPS
    if label not in MENU_TITLES:
        return {}
    urls = dict(SECTIONS[label])
    return {category: [(name, unescape(urls[name])) for name in names]
            for category, names in MENU_TITLES[label]}


def lab_menu(prefix, label="Labs"):
    sections = []
    for name, items in destinations(label).items():
        links = "".join((f'<a class="ri-in-guide" href="{prefix}{escape(url)}">{text}</a>' if url == "learn/engineering/" else f'<a href="{prefix}{escape(url)}">{text}</a>') for text, url in items)
        sections.append(f'<section><strong>{escape(name)}</strong>{links}</section>')
    return "".join(sections)


def header(path, title, prefix, *, guide_preview=False):
    active = next(
        (
            k
            for k, items in SECTIONS.items()
            if any(u.split("#")[0].split("?")[0] == path.removesuffix("index.html") for _, u in items)
        ),
        None,
    )
    if path == "history.html":
        active = "Race Studio"
    if path.startswith(("car/", "learn/engineering/")) or path in {"learn/research/index.html", "learn/tyres/index.html"}:
        active = "Garage"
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
        if label in MENU_TITLES or label == "Labs":
            grouped = lab_menu(prefix, label)
            style = "ri-flyout" if label == "Labs" else "ri-split"
            if label in ("Season", "Resources"):
                style += " ri-narrow"
            more = f'<a class="ri-all" href="{first}">All engineering labs</a>' if label == "Labs" else ""
            if label == "Labs" and not series.RELEASED:
                more = f'<a class="ri-all" href="{first}">Labs · Warming the tires</a>'
                style = "ri-soon"
            group += f'<div class="ri-compact {"ri-labs" if label == "Labs" else "ri-columns"}">{grouped}</div>'
            group += (f'<details class="{style}"><summary aria-label="{label} destinations"></summary>'
                      f'<div>{more}{grouped}</div></details>')
        elif len(items) > 1:
            group += '<div class="ri-compact">' + children + "</div>"
            group += f'<details><summary aria-label="{label} destinations"></summary><div>{children}</div></details>'
        links.append(f'<div class="ri-group" data-section="{label}">{group}</div>')
    trail = ""
    if path != "index.html":
        trail = f'<nav class="ri-trail" aria-label="Breadcrumb"><a href="{prefix or "./"}">Home</a>'
        if active and title != active and active != "Labs":
            trail += f' / <a href="{prefix}{SECTIONS[active][0][1]}">{active}</a>'
        if path.startswith("learn/engineering/") and path != "learn/engineering/index.html":
            trail += f' / <a href="{prefix}learn/engineering/">Tech Files</a>'
        trail += " / " + escape(title) + "</nav>"
    if active == "Season":
        trail += '<nav id="season-tools" class="section-tabs season-tabs" aria-label="Season">'
        for name, url in SECTIONS["Season"]:
            mark = ' aria-current="page"' if url == path.removesuffix("index.html") else ""
            view = f' data-grid-view="{name.lower()}"' if url.startswith("grid/") else ""
            trail += f'<a href="{prefix}{url}"{view}{mark}>{name}</a>'
        trail += '</nav>'
    if path.startswith(("car/", "learn/engineering/")) or path in {"learn/research/index.html", "learn/tyres/index.html"}:
        tools = [
            ("Car explorer", "car/"), ("Cockpit &amp; sensors", "car/cockpit/"),
            ("Tires", "learn/tyres/"), ("R&amp;D", "learn/research/"), ("FIA checks &amp; costs", "car/checks/"),
            ("Design eras", "car/eras/"), ("History", "car/history/"), ("Tech Files", "learn/engineering/"),
        ]
        trail += '<nav id="garage-tools" class="section-tabs garage-tabs" aria-label="Garage tools">'
        for name, url in tools:
            mark = ' aria-current="page"' if url == path.removesuffix("index.html") else ""
            if not mark and url == "learn/engineering/" and path.startswith(url):
                mark = ' aria-current="location"'
            trail += f'<a href="{prefix}{url}"{mark}>{name}</a>'
        trail += '</nav>'
    return f"""<header class="mast" id="ri-top">
<a class="ri-word" href="{prefix or "./"}" aria-label="F1 Race Intelligence home"><img src="{prefix}assets/mark.svg" alt="" width="38" height="38">Race Intelligence</a>
<button id="nav-toggle" aria-controls="site-nav" aria-expanded="false" aria-label="Open navigation menu">Menu</button>
<nav class="demo-nav" id="site-nav" aria-label="Main">{"".join(links)}</nav>
<div class="ri-actions"><button id="ri-open" aria-label="Search site" aria-haspopup="dialog" hidden></button></div></header>
<dialog id="ri-dialog" aria-label="Site search"><form method="dialog"><button>Close</button></form>
<label for="ri-search">Find a tool or topic</label><input type="search" id="ri-search" autocomplete="off" maxlength="80" placeholder="Try tires, strategy or lap time" autofocus>
<div id="ri-results"></div></dialog>{trail}"""


def install(out, *, guide_preview=False):
    if guide_preview:
        # Share the same Tech Files layout on staging and Pages.
        sheet = out / "assets/evolution/shell.css"
        sheet.write_bytes(sheet.read_bytes() + Path(__file__).with_name("guide-access.css").read_bytes())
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

        css = ["evolution/shell.css", "evolution/surface.css"]
        js = ["evolution/shell.js"]
        if "assets/theme.js" not in html:
            js.insert(0, "theme.js")
            css.insert(0, "theme.css")
        if "assets/evolution/base.css" not in html:
            css.insert(0, "evolution/base.css")
        includes = "".join(f'<link rel="stylesheet" href="{version(s)}">' for s in css)
        includes += "".join(f'<script defer src="{version(s)}"></script>' for s in js)
        html = html.replace("</head>", includes + "</head>", 1)
        title = unescape(re.search(r"<title>(.*?)</title>", html, re.S)[1].split("·")[0].strip())
        if path == "learn/car/index.html":
            title = "How the car works"
        bar = header(path, title, root, guide_preview=guide_preview)
        if (out / "history.html").is_file():
            anchor = f'<a href="{root}app/#historical-library">'
            link = f'<a href="{root}history.html">Race history · 1950–2026</a>'
            bar = bar.replace(anchor, link + anchor)
            if path == "about/index.html":
                html = html.replace(anchor, link + anchor)
        # Legacy tools lack the editorial template's early consent slot.
        # Mount after the skip link, before browsers can paint the masthead.
        if "<!--privacy-slot-->" not in html:
            bar = "<!--privacy-slot-->" + bar
        old = re.search(r"<header\b.*?</header>", html, re.S)
        if old:
            controls = ""
            if path == "studio.html":
                controls = '<div class="ri-tools"><button id="command">Jump ⌘K</button></div>'
                if (out / "history.html").is_file():
                    controls = controls.replace('<button id="command"', '<a id="race-history" href="history.html">Race history</a><button id="command"')
                head, trail = bar.rsplit("</dialog>", 1)
                bar = head + '</dialog><div class="studio-path">' + trail + controls + '</div>'
            html = html[: old.start()] + bar + html[old.end() :]
        else:
            html = re.sub(r"(<body[^>]*>)", lambda m: m[1] + bar, html, count=1)
        page.write_text(html, encoding="utf-8")
