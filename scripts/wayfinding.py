"""Shared, build-time site directory. Keep the analytical pages directly addressable."""

from html import escape, unescape
from pathlib import Path
import re
from hashlib import sha256

SECTIONS = {
    "Season": [
        ("Calendar", "calendar.html"),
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
LAB_GROUPS = {
    "Inside the car": [
        ("3D anatomy", "car/?car=2025&view=anatomy#benchCar"),
        ("Inside the V6", "car/?car=2025&view=crank#benchCar"),
        ("Sensors to pit wall", "labs/?lab=OBS-01"),
        ("Sensor alerts", "labs/?lab=OBS-02"),
        ("Packet detective", "labs/?lab=OBS-03"),
        ("Camera positions", "car/?car=2025&view=sensors#benchCar"),
    ],
    "Aerodynamics": [
        ("Wind tunnel", "car/?car=2025&view=tunnel#benchCar"),
        ("Active wings", "car/?car=2025&view=tunnel&study=forces#benchCar"),
        ("Aero upgrades", "labs/?lab=AERO-03"),
        ("Wake survey", "car/?car=2025&view=tunnel&study=wake#benchCar"),
    ],
    "Vehicle dynamics": [
        ("Suspension and ride", "labs/?lab=DYN-01"),
        ("Braking distance", "labs/?lab=DYN-02"),
        ("Tire grip", "labs/?lab=DYN-03"),
        ("Weight transfer", "labs/?lab=DYN-04"),
    ],
    "Telemetry": [
        ("Lap delta", "labs/?lab=TEL-01"),
        ("Braking zones", "labs/?lab=TEL-02"),
        ("Lift and coast", "labs/?lab=TEL-03"),
        ("Tire trend", "labs/?lab=TEL-04"),
        ("Fuel effect", "labs/?lab=TEL-05"),
        ("Engine sound", "labs/?lab=TEL-07"),
    ],
    "Race strategy": [
        ("Pit strategy", "labs/?lab=SIM-03"),
        ("Qualifying traffic", "labs/?lab=TEL-06"),
    ],
    "Data science": [
        ("Points calculator", "labs/?lab=DS-01"),
        ("Podium predictions", "labs/?lab=DS-02"),
        ("Teammate pace", "labs/?lab=DS-03"),
        ("Weather and tires", "labs/?lab=DS-04"),
        ("Data playground", "labs/?lab=DS-05"),
    ],
    "Lap simulation": [
        ("Racing lines", "labs/?lab=SIM-01"),
        ("Lap time", "labs/?lab=SIM-02"),
        ("Circuit profile", "labs/?lab=SIM-04"),
    ],
    "Powertrain": [
        ("Energy deployment", "labs/?lab=PWR-02"),
        ("Hybrid energy", "labs/?lab=PWR-01"),
        ("Gears and acceleration", "labs/?lab=PWR-03"),
        ("Engine eras", "labs/?lab=PWR-04"),
    ],
    "Heat and structures": [
        ("Brake cooling", "labs/?lab=THM-01"),
        ("Cooling ducts", "labs/?lab=THM-02"),
        ("Panel design", "labs/?lab=STR-02"),
        ("Carbon sandwich", "labs/?lab=STR-01"),
    ],
}


if __package__:
    from . import series
else:
    import series

# Only the next steps appear in the menu. The complete plan is kept outside the public app.
QUEUE = {key: title for rows in LAB_GROUPS.values() for title, url in rows
         for key in series.ORDER if "lab="+key in url}
QUEUE.update({"AERO-01":"Active wings", "AERO-02":"Wake survey"})
LAB_GROUPS = {
    group: candidates for group, rows in LAB_GROUPS.items()
    if (candidates := [(title, url) for title, url in rows if series.permitted(url)
                        and (title != "Wind tunnel" or "AERO-02" in series.RELEASED)])
}


if len(series.RELEASED) < len(series.ORDER):
    upcoming = series.ORDER[len(series.RELEASED):len(series.RELEASED)+3]
    if not series.RELEASED:
        LAB_GROUPS.clear()
    LAB_GROUPS["Coming soon"] = [(QUEUE[key], "labs/?lab="+key) for key in upcoming]

# Keep the same destinations in the guide, both menus and search.
# Task headings describe the choices without introducing a second submenu.
MENU_TITLES = {
    "Season": [
        ("Season overview", ("Calendar", "Standings")),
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
        sections.append(f'<section><strong>{name}</strong>{links}</section>')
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
    if path.startswith("car/"):
        active = "Garage"
    if path.startswith("learn/engineering/") or (path.startswith("learn/") and not active):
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
