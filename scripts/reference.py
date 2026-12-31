"""Publish the editorial routes and reuse the verified widgets in their own destinations."""

from html import escape as esc
from pathlib import Path
from urllib.parse import quote, urlencode
import json
import re
from hashlib import sha256

if __package__:
    from .paddock import highlights, games
    from .site_guide import guide
    from .garage import garage_pages, photograph, photo_inventory
    from .research import research_pages, tire_bench, data_notes, field_links
    from .car_history import gallery, credits as photo_credits
    from .anatomy import anatomy, field_notes, engineering_credits
    from .trackside import lap_demo, tyre_guide
else:
    from paddock import highlights, games
    from site_guide import guide
    from garage import garage_pages, photograph, photo_inventory
    from research import research_pages, tire_bench, data_notes, field_links
    from car_history import gallery, credits as photo_credits
    from anatomy import anatomy, field_notes, engineering_credits
    from trackside import lap_demo, tyre_guide

HOST = "https://vivekp088.github.io/f1-race-intelligence/"
REPO = "https://github.com/Vivekp088/f1-race-intelligence"
LINK_SYMBOLS = {
    "map": "M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16m6-14v16",
    "headset": "M3 14v-3a9 9 0 0 1 18 0v7q0 3-4 3h-5M3 11h4v7H5q-2 0-2-2zM21 11h-4v7h4",
    "shield": "M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8.5 11.5l2.5 2.5 4.5-5",
    "database": "M3 6a9 3.5 0 1 0 18 0A9 3.5 0 1 0 3 6v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0",
    "book": "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    "sliders": "M2 5h4m4 0h12M2 12h12m4 0h4M2 19h5m4 0h11M6 3h4v4H6zM14 10h4v4h-4zM7 17h4v4H7z",
    "dictionary": "M20 21H6a3 3 0 0 1 0-6h14V3H6a3 3 0 0 0-3 3v12m16-3v6M9 12l2.5-6 2.5 6m-4-2h3",
    "search": "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6M7 11l2-2 2 1 2-3",
    "screen": "M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2zM10 8v6l5-3zM8 21h8",
    "gamepad": "M8 6h8q4 0 5 5l1 6q-1 4-4 2l-3-3H9l-3 3q-3 2-4-2l1-6q1-5 5-5zM6 11h4m-2-2v4m7-1h.2m2-2h.2",
}


def track_guide(data):
    notes = json.loads((Path(__file__).with_name("knowledge_data") / "track-notes.json").read_text(encoding="utf-8"))
    if set(notes) != {r["track_id"] for r in data["races"]}:
        raise ValueError("Check track notes against the season calendar")
    cards = []
    jumps = []
    for race in data["races"]:
        number = race["round"]
        track = race["track_id"]
        sprint = " · Sprint" if race["sprint"] else ""
        jumps.append(f'<a href="#round-{number}">{number:02} · {esc(race["name"])}</a>')
        cards.append(f"""<section tabindex="-1" id="round-{number}">
<img width="112" height="112" loading="lazy" alt="" src="../../assets/tracks/{esc(track)}.svg">
<small>Round {number:02}{sprint}</small><h2>{esc(race["name"])}</h2>
<span>{esc(race["venue"])}</span><p>{esc(notes[track])}</p>
<div><a href="../../circuits/?round={number}">Circuit guide</a>
<a href="../../studio.html?view=map&amp;venue={number-1}">3D lap ↗</a>
<a href="../../calendar.html?round={number}">Times</a></div></section>""")
    return """<article class="weekend-book"><div class="wb-head"><div>
<small>2027 · Track guide</small><h1>One thing to watch at every track</h1>
<p>Choose a round and follow one car through the part of the lap that matters.</p>
<a href="../guide/">New to F1? Open the weekend guide →</a></div></div>
<details class="wb-jump"><summary>Jump to a track</summary>
<div>""" + "".join(jumps) + """</div></details>
<div class="wb-cards wb-tracks">""" + "".join(cards) + """</div>
<footer class="wb-credit" id="sources">
<h2>Sources and credits</h2>
<p>Track tour inspired by <a href="https://www.thef1formula.com/help/free-cheat-sheet">The F1 Formula’s <cite>Grid Ready</cite> (2027 edition)</a>.</p>
<p><a href="https://www.formula1.com/en/racing/2027">Official Formula 1 calendar</a> ·
<a href="../../credits.html">Reference layouts by Roy Jules / F1 circuit vectors</a>. Race layouts may change.</p>
</footer></article>"""


def season_guide(data):
    """Build one accessible race picker from the calendar used by Season."""
    from datetime import date

    options = []
    for race in data["races"]:
        sprint = race["sprint"]
        track = esc(race["track_id"])
        fields = {
            "title": esc(race["venue"]),
            "format": "Sprint weekend" if sprint else "Standard weekend",
            "date": date.fromisoformat(race["end_date"]).strftime("%d %B %Y"),
            "plan": (
                "One practice, then Sprint Qualifying sets the order for the short race. "
                "After the Sprint, separate qualifying sets the Grand Prix grid."
                if sprint else
                "Three practice sessions, then qualifying sets the starting order for the Grand Prix."
            ),
        }
        if not options:
            initial = dict(fields, track=track)
        attrs = " ".join(f'data-{key}="{value}"' for key, value in fields.items())
        options.append(
            f'<option value="{race["round"]}" {attrs} data-map="../../assets/tracks/{track}.svg">'
            f'{race["round"]:02} · {esc(race["name"])}</option>'
        )
    page = (Path(__file__).with_name("knowledge_data") / "season-guide.html").read_text(encoding="utf-8")
    initial["rounds"] = "".join(options)
    return re.sub(r"{{([a-z]+)}}", lambda match: initial[match[1]], page)


def data_pitwall(out):
    """Count only bundled public records; no analytics or external runtime requests."""
    import base64
    import gzip
    if __package__:
        from .history_export import FOLDER
        from .history_inputs import assignment
    else:
        from history_export import FOLDER
        from history_inputs import assignment
    assets = out / "assets"
    timing = assignment(assets / "snapshots.js", "lapFiles")
    sessions = assignment(assets / "catalogue.js", "raceCatalogue")
    if set(timing) != {str(r["id"]) for r in sessions}:
        raise ValueError("Check the timing archive against the race list")
    seasons = sorted({int(r["year"]) for r in sessions})
    reports = out / "season/reports"
    rounds = json.loads((reports / "rounds.json").read_text(encoding="utf-8"))
    if any(not (reports / f"{n}.json").is_file() for n, _ in rounds):
        raise ValueError("Missing race report")
    # The lightweight offline build omits the historical database.
    history_card = ""
    manifest = out / "data" / FOLDER / "manifest.json"
    if manifest.is_file():
        history = json.loads(manifest.read_text(encoding="utf-8"))
        history_card = f"""<section><h3>Race history · 1950–2026</h3>
<p class="dp-fact"><strong>{history['events']:,}</strong> championship races</p>
<p>Pick a season to see who started on pole, who won and how the rest of the field finished.</p>
<div><a href="history.html">Browse race history →</a></div></section>"""
    shard = timing["10014"]
    laps = json.loads(gzip.decompress(base64.b64decode((assets / shard).read_bytes())))["10014"][0]
    times = {(driver, lap): ms for driver, lap, ms, *_ in laps}
    window = range(13, 16)
    totals = [sum(times[car, lap] for lap in window) for car in (63, 81)]
    if totals != [317010, 318916]:
        raise ValueError("Review the Bahrain pit-stop story against the updated timing archive")
    delta = (totals[1] - totals[0]) / 1000
    table = "".join(
        f'<tr><th scope="row">{name}</th>'
        + "".join(f'<td>{times[car, lap] / 1000:.3f}</td>' for lap in window)
        + f'<td>{total / 1000:.3f}</td></tr>'
        for car, name, total in zip((63, 81), ("Russell", "Piastri"), totals)
    )
    return f"""<details class="rest data-pitwall" id="data-pitwall">
<summary><span class="dp-mark" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
<span><b>Behind the pit wall</b><small>Follow a pit stop from timing sheet to replay</small></span>
<span class="dp-toggle" aria-hidden="true"></span></summary>
<div class="dp-body" id="pit-wall-story">
<section class="dp-case"><div><small>Bahrain 2025 · Laps 13–15</small>
<h2>Did pitting first pay off?</h2>
<p>On lap 14, Russell took 16 seconds longer than Piastri. One lap later, the picture changed. Count both stops and Russell covered the three laps faster.</p>
<a href="replay.html?session=10014&amp;mode=ghost&amp;drivers=RUS,PIA&amp;lap=13&amp;to=15">Replay the three laps →</a></div>
<div class="dp-clock"><strong>{delta:.3f} s</strong>Russell’s gain over three laps
<table><caption>Recorded times in seconds</caption><thead><tr><th>Driver</th><th>13</th><th>14</th><th>15</th><th>Total</th></tr></thead><tbody>{table}</tbody></table>
</div></section>
<p class="dp-note">Gaining time and gaining a place are different. You also need the gap before the stops. <a href="learn/strategy/">Work through the strategy</a>.</p>
<p class="dp-note"><a href="research/">Research Lab ↗</a> · Five questions about race strategy and pace</p>
<h2>Where did that number come from?</h2>
<ol class="dp-flow" aria-label="Public website data flow">
<li><b>Record</b><span><a href="https://openf1.org/docs/">OpenF1</a> supplies the lap times for session 10014.</span></li>
<li><b>Match</b><span>Find cars 63 and 81 in the saved timing file. Take laps 13, 14 and 15 for each.</span></li>
<li><b>Compare</b><span>Add each driver’s times, then subtract 317.010 from 318.916 seconds.</span></li>
<li><b>Replay</b><span>The clock uses recorded times. The car’s path between timing lines is estimated.</span></li>
</ol>
<h2 id="archive-facts">Explore the archive</h2>
<div class="dp-shelves">
{history_card}
<section><h3>Race replay · {seasons[0]}–{seasons[-1]}</h3>
<p class="dp-fact"><strong>{len(timing)}</strong> races with lap timing</p>
<p>Replay a battle lap by lap to see where one driver caught another.</p>
<div><a href="replay.html">Open race replay →</a><a href="assets/results.csv" download>Results CSV ↓</a></div></section>
<section><h3>Race reports · 2026</h3>
<p class="dp-fact"><strong>{len(rounds)}</strong> Grand Prix reports</p>
<p>Compare sector times, tire choices and pit stops for every race of the season.</p>
<div><a href="season/reports/?season=2026">Read race reports →</a></div></section></div>
<p class="dp-note">These collections overlap. Counts come from published files, not from visitors or private analytics.</p>
<h2>Meet the people behind the data</h2>
<ul class="dp-sources">
<li><a href="https://openf1.org/">OpenF1</a><span>Session timing, car samples, weather and race-control data.</span></li>
<li><a href="https://github.com/f1db/f1db">F1DB</a><span>Historical race classifications and constructor records; credited CC BY 4.0 data.</span></li>
<li><a href="https://github.com/f1db/f1-circuits-svg">Roy Jules / F1 circuit vectors</a><span>Circuit outlines used for track references.</span></li>
<li><a href="https://www.fia.com/regulation/category/110">FIA</a><span>Technical and sporting regulations, official decisions and evidence references.</span></li>
<li><a href="https://www.formula1.com/">Formula 1</a><span>Published schedules, official results and race references.</span></li>
<li><a href="https://www.pirelli.com/">Pirelli</a><span>Tire compounds and event-specific tire information referenced in the guides.</span></li>
<li><a href="https://github.com/theOehrly/Fast-F1">FastF1</a><span>Historical analysis in the separate local Python dashboard.</span></li>
<li><a href="https://github.com/IAmTomShaw/f1-race-replay">F1 Race Replay</a><span>Optional local desktop replay integration, separate from the public site.</span></li>
</ul>
<p>A thank-you to the maintainers, researchers and artists who make these comparisons possible. Even the spreadsheet has a pit crew.<br>
<a href="credits.html">Full credits and licenses</a> · <a href="{REPO}/blob/main/docs/data-flow.md">Technical architecture and data lineage on GitHub</a></p>
</div></details>"""


def contact_card(out):
    """Keep the public card, contact download and email drafts on the same address."""
    email = "theracedecoded@gmail.com"
    portfolio = "https://vivekp088.github.io/"
    linkedin = "https://www.linkedin.com/in/vivekp08/"
    vcard = (
        "BEGIN:VCARD", "VERSION:3.0", "N:Patel;Vivek;;;", "FN:Vivek Patel",
        "ORG:The Race Decoded", f"EMAIL;TYPE=INTERNET:{email}", f"URL:{portfolio}",
        f"X-SOCIALPROFILE;type=linkedin:{linkedin}", "END:VCARD", "",
    )
    (out / "assets/Vivek-Patel.vcf").write_bytes("\r\n".join(vcard).encode("utf-8"))

    def draft(subject, message):
        params = urlencode({"subject": f"The Race Decoded | {subject}",
                            "body": f"Hi Vivek,\r\n\r\n{message}\r\n\r\nThanks,\r\n"},
                           quote_via=quote)
        return esc(f"mailto:{email}?{params}")

    topics = [
        ("Share feedback", "I was exploring [page or feature] on The Race Decoded.\r\n\r\nWhat I tried to find: \r\nWhat would make it easier: "),
        ("Ask an F1 question", "I was reading about [topic] and got curious. Could you explain …?"),
        ("Suggest a collaboration", "I’m working on [project]. I’d love to team up on …"),
    ]
    links = "".join(
        f'<a href="{draft(title, body)}">{title}<span aria-hidden="true">↗</span></a>'
        for title, body in topics
    )
    hello = draft("A note for Vivek", "I came across The Race Decoded and wanted to share a thought about …")
    return f"""<section id="contact" class="contact-grid" aria-labelledby="contact-heading">
<div class="contact-pass">
<div class="pass-header">
<svg class="pass-monogram" viewBox="119 54 72 48" width="60" height="40" aria-hidden="true"
     fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round">
<path d="M127 61L142 92L157 61"/><path stroke="#ff6254" d="M161 94V63H174A9 9 0 0 1 174 81H161"/>
</svg>
<small>Paddock pass</small>
</div>
<h2 id="contact-heading">Vivek Patel</h2>
<a class="contact-mail" href="{hello}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none"
stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/>
<path d="M3 7l9 6 9-6"/></svg>{email}</a>
<div class="pass-links"><a href="{linkedin}">LinkedIn <span aria-hidden="true">↗</span></a>
<a href="{portfolio}">Portfolio <span aria-hidden="true">↗</span></a>
<a href="assets/Vivek-Patel.vcf" download>Save contact ↓</a></div>
</div>
<div class="contact-topics"><h2>Get in touch</h2>
<p>Choose a topic to start an email.</p>
{links}</div></section>"""


def icon_link(label, href, symbol):
    path = LINK_SYMBOLS[symbol]
    return (f'<a href="{esc(href)}"><svg viewBox="0 0 24 24" width="20" height="20" '
            f'aria-hidden="true" focusable="false"><path d="{path}"/></svg><span>{esc(label)}</span></a>')


# Use ordinary links when the dialog API or JavaScript is unavailable.
def footer_actions(root):
    return f"""<span class="project-links">
<a href="{REPO}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7.5 6-6 6 6 6m9-12 6 6-6 6M14 3l-4 18"/></svg>GitHub</a>
<a href="{root}resources.html#contact"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg>Contact</a>
<a id="ri-feedback-open" href="{REPO}/issues/new/choose"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14q2 0 2 2v10q0 2-2 2H9l-6 4V5q0-2 2-2Zm2 5h10M7 12h6"/></svg>Feedback</a>
</span>"""


FEEDBACK = f"""<dialog id="ri-feedback" aria-labelledby="ri-feedback-title">
<form method="dialog"><button aria-label="Close feedback" type="submit">×</button></form>
<h2 id="ri-feedback-title">Box, box. What needs a fix?</h2>
<p>Spotted a bug or found a few tenths? Tell the pit wall.</p>
<div><a href="{REPO}/issues/new?template=bug_report.yml">Report a bug</a>
<a href="{REPO}/issues/new?template=feature_request.yml">Suggest a feature</a></div>
<p>Both links open GitHub. Your report becomes public when you submit it. Leave out personal details.</p>
</dialog>"""

GROUPS = {
    "explore.html": [
        ("World Tour", "#atlas"),
        ("Circuit Atlas", "circuits/"),
        ("Circuit 3D", "studio.html?view=map"),
        ("My passport", "studio.html?view=passport"),
    ],
    "analyze.html": [
        ("Compare finishes", "#race-files"),
        ("Strategy", "studio.html?view=strategy"),
    ],
}


if __package__:
    from . import series
else:
    import series

def build(out, data, *, private=False):
    # Version the static ES imports too. Changing a child now refreshes its
    # parents up to the existing entry script, including on GitHub Pages.
    assets = out / "assets/evolution"
    for name in ("drive.mjs", "detailing.js", "bodywork.js", "car.js"):
        path = assets / name
        source = path.read_text(encoding="utf-8")
        for child in ("tunnel.js", "crank.mjs", "engine-audio.mjs", "driveline.mjs", "drive.mjs", "parts.mjs", "motion.mjs", "surfaces.mjs", "detailing.js", "bodywork.js"):
            if f'"./{child}"' in source:
                tag = sha256((assets / child).read_bytes()).hexdigest()[:12]
                source = source.replace(f'"./{child}"', f'"./{child}?v={tag}"')
        path.write_text(source, encoding="utf-8")
    original = (out / "index.html").read_text(encoding="utf-8")
    course = json.loads((out / "learn/course.json").read_text(encoding="utf-8"))
    articles = json.loads((out / "learn/articles.json").read_text(encoding="utf-8"))
    topics = {l["slug"]: l for l in course}
    terms = articles.pop("terms")
    sources = articles.pop("sources")
    urls = []

    def part(begin, end):
        return original[original.index(begin) : original.index(end, original.index(begin))].strip()

    def publish(route, title, body, *, legacy=False, scripts=(), desc="", payload="", attrs=""):
        desc = desc or {
            "analyze.html": "Compare Formula 1 race results and explore the timing data behind driver performances and finishing positions.",
            "calendar.html": "Browse the Formula 1 race calendar, check Grand Prix weekend times and find each circuit.",
            "car/eras/index.html": "Explore how Formula 1 car design changed across eras, from aerodynamics to engines and safety.",
            "credits.html": "Find the data sources, coverage, licenses and limitations behind F1 Race Intelligence charts and replays.",
            "explore.html": "Explore Formula 1 circuits around the world and see where each Grand Prix takes place.",
            "learn/glossary/index.html": "Look up Formula 1 terms used in race commentary, from tyre strategy and pit stops to timing and flags.",
            "learn/index.html": "Learn how Formula 1 works with guides to race weekends, car design, strategy, tyres and the rules.",
            "learn/practice/index.html": "Try hands-on Formula 1 investigations with saved race data and interactive illustrations.",
            "resources.html": "Find Formula 1 research notes, race charts, historical replays, downloadable data and guides to the project.",
            "walkthrough.html": "Follow a Formula 1 race lap by lap and learn how to interpret timing, driver gaps and pit strategy.",
        }.get(route, title)
        root = "../" * route.count("/")
        if "evolution/assembly.webp" in body:
            poster = sha256((assets / "assembly.webp").read_bytes()).hexdigest()[:12]
            # A single, versioned image supplies both the car and the studio edges.
            src = f"{root}assets/evolution/assembly.webp"
            body = body.replace(f'src="{src}"', f'style="border-image-source:url({src})" src="{src}"')
            body = body.replace("evolution/assembly.webp", f"evolution/assembly.webp?v={poster}")
        rel = route.removesuffix("index.html")
        canonical = HOST + rel
        urls.append(canonical)

        def version(path):
            fingerprint = sha256((out / path).read_bytes())
            if route == "car/index.html" and path == "assets/evolution/navigation.js":
                # The viewer imports these lazily using the entry script's query.
                # Hash the built files so each staged wind-tunnel release refreshes too.
                for module in ("car.js", "explorer.js", "rig.mjs"):
                    fingerprint.update((out / "assets/evolution" / module).read_bytes())
            return f"{root}{path}?v={fingerprint.hexdigest()[:12]}"

        footer = " ".join(
            icon_link(label, root + url, symbol)
            for label, url, symbol in [
                ("Site guide", "about/", "map"),
                ("Pit wall resources", "resources.html", "headset"),
                ("Privacy", "resources.html#privacy", "shield"),
                ("Data & credits", "credits.html", "database"),
            ]
        )
        css = (
            [
                "site.css",
                "v04.css",
                "polish.css",
                "hero-v041.css",
                "race-finishes.css",
                "grid.css",
                "fonts.css",
                "race.css",
            ]
            if legacy
            else []
        )
        if route.startswith("car/") or route in ("learn/practice-runs/index.html", "learn/pit-wall/index.html", "learn/tyres/index.html", "learn/facts/index.html", "learn/research/index.html", "car/index.html"):
            css.append("evolution/laboratory.css")
        if route in ("index.html", "learn/play/index.html"):
            css.append("evolution/paddock.css")
        if route == "labs/index.html":
            css.append("evolution/launch.css")
        if route == "walkthrough.html":
            css.append("quick.css")
        if route == "season/reports/index.html":
            css.append("evolution/report.css")
        if route in ("season/guide/index.html", "season/tracks/index.html"):
            css.append("evolution/season-guide.css")
        if route == "about/index.html":
            css.append("evolution/guide.css")
        if route == "resources.html":
            css.extend(["evolution/data-pitwall.css", "evolution/contact.css"])
        if route == "car/history/index.html":
            css.append("evolution/history.css")
        if route.startswith("car/"):
            css.append("evolution/explorer.css")
        if route == "car/cockpit/index.html":
            css.append("evolution/wheel.css")
        if route.startswith("car/blueprint/"):
            css.append("evolution/plate.css")
        if route == "car/blueprint/parts/index.html":
            css.append("evolution/parts-index.css")
        if route.startswith("learn/engineering/"):
            css.append("evolution/engineering.css")
        elif route == "learn/index.html":
            css.append("evolution/knowledge.css")
        styles = "".join(
            f'<link rel="stylesheet" href="{version("assets/" + n)}">'
            for n in [*css, "theme.css", "evolution/base.css", "evolution/editorial.css"]
        )
        if route.startswith("learn/engineering/") and 'id="tf-plate"' in body:
            styles += f'<script src="{version("assets/evolution/drawing-start.js")}"></script>'
        if route == "index.html":
            styles = (
                '<link rel="preload" as="font" type="font/woff2" href="assets/evolution/barlow-condensed700.woff2" crossorigin>'
                + styles
            )
        tags = "".join(
            f'<script defer src="{version("assets/" + n + ".js")}"></script>'
            for n in [*scripts, "evolution/navigation"]
        )
        verification = ('<meta name="google-site-verification" content="B7BZT_WfoN6teHuuK_fd60nrrVG9y-tyaN3Z0VRiPQ4">'
                        '<meta name="google-site-verification" content="4-4OFg37-CgoyTHUqEdlO3pE0vtu76bkMJb-oRPtSGI" />'
                        if route == "index.html" and not private else "")
        social_image = "social-preview.jpg" if route == "index.html" else "evolution/icon-512.png"
        doc = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} · F1 Race Intelligence</title><meta name="description" content="{esc(desc or title)}">
<link rel="canonical" href="{canonical}"><meta property="og:title" content="{esc(title)}">
<meta property="og:image" content="{HOST}assets/{social_image}">{verification}<link rel="icon" href="{root}assets/mark.svg">
<script src="{version("assets/theme.js")}"></script>{styles}{payload}{tags}</head>
<body id="top" class="publication"><a class="jumpContent" href="#main">Skip to content</a>
<!--privacy-slot-->
<header></header>
<main id="main">{body}</main>
<footer class="endnote"><nav class="endnote-links" aria-label="Footer"><span class="resource-links">{footer}</span>{footer_actions(root)}</nav>
<p>© <span id="year">2026</span> F1 Race Intelligence. Independent project. Not affiliated with Formula 1 or the FIA.</p></footer>
{FEEDBACK}
</body></html>"""
        if route == "credits.html":
            doc = doc.replace("<h2>Software and artwork</h2>", data_notes() + photo_credits() + engineering_credits() + '<h2 id="software">Software and artwork</h2>')
        path = out / route
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(doc, encoding="utf-8")

    publish("about/index.html", "About and site guide", guide(course), scripts=["evolution/guide"],
            desc="Find a race replay, explore a car and choose a hands-on engineering experiment.")

    # Old bookmarks use fragment IDs. Route them before drawing calendar or chart controls.
    sections = {
        "explore.html": part('<section class="shell" id="atlas"', '<section class="section shell" id="features"'),
        "calendar.html": part('<section class="section section-season"', '<section class="finish-section"'),
        "analyze.html": part('<section class="finish-section"', '<section id="resources"'),
        "resources.html": part('<section id="resources"', '<section class="section shell standings-promo"'),
    }
    sections["analyze.html"] += (
        '<details class="rest"><summary>Weekend, pace and championship snapshots</summary>'
        + part('<div class="hero-visual hero-intelligence"', '</div>\n    </section>\n\n    <div class="signal-band"')
        + "</div></details>"
    )
    fragments = {i: path for path, section in sections.items() for i in re.findall(r'\bid="([\w-]+)"', section)}
    fragments.update({"features": "analyze.html", "hero-title": "index.html", "standing-promo-title": "standings/"})
    # Keep old fragment targets on the directory. Forward them to the same exercise.
    tutorial, installation = sections["resources.html"].split('<section class="section section-start"', 1)
    sections["resources.html"] = '<section class="section section-start"' + installation
    publish(
        "walkthrough.html",
        "Race walkthrough",
        '<div class="chapterBand"><h1>Race walkthrough</h1></div>'
        + tutorial.replace('href="#season"', 'href="calendar.html#season"')
        .replace('href="#race-files"', 'href="analyze.html#race-files"')
        .replace('href="#getting-started"', 'href="resources.html#getting-started"'),
        legacy=True,
        scripts=["catalogue", "layouts", "guide", "quick"],
    )
    publish("season/reports/index.html", "Race reports", """
<article id="report">
<div class="rr-head"><h1>Race reports</h1><div class="rr-pickers"><select id="rr-season" aria-label="Choose a season" hidden></select><select id="rr-picker" aria-label="Choose a Grand Prix"></select></div></div>
<div id="rr-body" aria-live="polite">Loading the race report…</div>
</article>""", scripts=["evolution/report"], desc="Explore published Grands Prix by season, from the starting grid to the finish.")
    publish("season/tracks/index.html", "2027 track guide", track_guide(data),
            desc="Find every 2027 circuit with a track map, a viewing tip, a 3D lap and weekend times.")
    publish("season/guide/index.html", "2027 F1 beginner guide", season_guide(data),
            scripts=["evolution/season-guide"],
            desc="Pick a 2027 race and learn to read the timing tower, tires, flags, pit stops and points.")
    compact = [
        {k: r[k] for k in ("name", "venue", "track_id", "race_start_utc", "venue_timezone", "round", "sprint")}
        for r in data["races"]
    ]

    def blob(key, obj):
        encoded = json.dumps(obj, separators=(",", ":")).replace("<", r"\u003c")
        return f'<script type="application/json" id="{key}">{encoded}</script>'

    paths = [
        ("Race results", "Compare finishes", "analyze.html", "telemetry"),
        ("Circuits", "Tour the circuits", "explore.html", "world-tour"),
        ("Tech Files", "Explore car design", "learn/engineering/", "learn"),
        ("Engineering Labs", "Test a car setup", "labs/", "engineering") if series.RELEASED
        else ("Engineering Labs", "Coming soon · Warming the tires", "labs/", "engineering"),
    ]
    discovery = "".join(
        f'<a href="{target}"><img src="assets/evolution/{icon}.svg" alt="" width="48" height="48"><span><b>{label}</b>{text}</span></a>'
        for label, text, target, icon in paths
    )
    home = f"""<section class="front">
<div><h1 id="hero-title">The Race, <br><span>Decoded.</span></h1><p>Follow a race from lights out to the pit calls that decided it.</p>
<div class="actions"><a class="go" href="studio.html">Open Race Studio</a><a href="learn/">Learn Formula 1</a></div></div>
<figure class="circuitPlate" id="feature-reel" aria-label="Race highlights">
<figcaption><span id="trace">Sakhir</span><a id="circuitLink" href="circuits/?round=1">Circuit details</a></figcaption>
<div class="circuitPlot">
<img id="outline" alt="" width="440" height="300" src="assets/tracks/bahrain-1.svg"><span id="drawingPreview" aria-hidden="true"></span></div>
<div id="sectorTimes"></div><small id="lapSource"></small>{highlights(assets)}</figure></section>
<section class="nextRace" aria-label="Upcoming race"><div><small>Next Grand Prix</small><h2 id="grandPrix">2027 season</h2><span id="venue"></span></div>
<div><label for="city">Race start</label><select id="city"><option value="local">My time zone</option><option value="venue">Circuit time</option></select>
<time id="lights" aria-live="polite"></time></div><a href="calendar.html" id="full">Full calendar</a></section>
<nav class="paths" aria-label="Discover">{discovery}</nav>
"""
    publish(
        "index.html",
        "The Race, Decoded.",
        home,
        scripts=["season-utils", "circuits", "layouts", "guide", "evolution/gallery"],
        payload=blob("stops", compact) + blob("bookmarks", fragments),
        desc="Explore Formula 1 race replays, driver telemetry, pit strategy and circuit maps. Follow the next Grand Prix or test a strategy in the Research Lab.",
    )
    timings = part('<script id="calendar-data"', "</script>") + "</script>"
    for route, title, widgets in [
        ("calendar.html", "Race calendar", ["season-utils", "site", "circuits", "layouts", "guide", "track-zoom"]),
        (
            "explore.html",
            "Circuits",
            ["season-utils", "circuits", "layouts", "guide", "track-zoom", "earth", "bearing", "atlas"],
        ),
        (
            "analyze.html",
            "Analyze",
            [
                "catalogue",
                "archive",
                "snapshots",
                "season-utils",
                "hero-v041",
                "circuits",
                "layouts",
                "guide",
                "track-zoom",
                "finishes",
            ],
        ),
        ("resources.html", "Resources", ["site"]),
    ]:
        items = GROUPS.get(route, [])
        intro = (
            '<nav class="topicLinks" aria-label="Tools">'
            + "".join(f'<a href="{url}">{name}</a>' for name, url in items)
            + "</nav>"
            if items
            else ""
        )
        if route == "resources.html":
            intro = """<div id="resources" class="ri-directory">
<section id="about"><h2>Learn by example</h2>
<a href="season/guide/">2027 beginner guide</a><a href="about/">About and site guide</a>
<a href="walkthrough.html">Follow a race lap</a>
<a href="demo/">Historical demo</a>
<a href="car/?view=tunnel#benchCar">Wind tunnel</a>
<a href="research/">Research Lab</a>
<a href="studio.html?session=10014&amp;view=strategy&amp;lap=14&amp;drivers=RUS,PIA">Try the Bahrain pit strategy</a></section>
<section id="demos"><h2>Race replays</h2>
<a href="replay.html?session=10014&amp;mode=ghost&amp;drivers=RUS,PIA&amp;lap=13"><span><small>Bahrain 2025 · Lap 13</small>Russell pits before Piastri</span></a>
<a href="replay.html?session=9693&amp;mode=ghost&amp;lap=43&amp;drivers=NOR,VER"><span><small>Australia 2025 · Lap 43</small>When to switch to intermediates</span></a>
<a href="replay.html?session=10006&amp;lap=24&amp;drivers=VER,NOR"><span><small>Japan 2025 · Lap 24</small>Compare speed at Suzuka</span></a></section>
<section><h2>Data and credits</h2>
<a download href="data/f1-2027-weekends.ics">2027 calendar</a>
<a href="app/#power-report">Power BI files</a><a download href="assets/results.csv">Race results CSV</a>
<a href="credits.html">Data sources and coverage</a><a href="credits.html#timing-tools">Compare timing sources</a>
<a href="credits.html#software">Licenses and attribution</a></section>
<section><h2>Run and build</h2><a href="#getting-started">Installation</a><a href="https://github.com/Vivekp088/f1-race-intelligence/blob/main/historical_demo.py">Python dashboard</a><a href="https://github.com/Vivekp088/f1-race-intelligence/blob/main/docs/historical-demo.md">Deployment guide</a>
<a href="https://github.com/Vivekp088/f1-race-intelligence/wiki/Race-Studio">Studio models</a><a href="https://github.com/Vivekp088/f1-race-intelligence/tree/main/docs">Developer documentation</a><a href="#community">Contribute</a><a href="https://github.com/Vivekp088/f1-race-intelligence/blob/main/docs/CHANGELOG.md">Release notes</a></section>
<p id="privacy"><strong>Privacy</strong> Analytics are optional. Open Privacy settings to review your choice.</p></div>"""
        if route == "calendar.html":
            intro = '<a href="app/">Browse historical seasons</a>'
        if route == "explore.html":
            locations = json.loads((out / "assets/places.json").read_text(encoding="utf-8"))
            stops = "".join(
                f'<a href="{url}"' + (' aria-current="page"' if url == "#atlas" else "") + f'>{name}</a>'
                for name, url in items
            )
            intro = (
                '<div class="circuit-head"><h1>World <span>Tour</span></h1>'
                '<p>Follow the 2027 calendar around the globe. Pick a circuit, then choose a sector to ride along in 3D.</p></div>'
                f'<nav class="circuit-rail" aria-label="Circuit tools">{stops}</nav>'
                + blob("locations", locations[: len(compact)])
            )
        panel = sections[route].replace("<pre>", '<pre tabindex="0">')
        if route == "explore.html":
            panel = panel.replace('<div class="planet">', intro + '<div class="planet">', 1)
        if route == "calendar.html":
            panel = panel.replace('<h3 id="world-times-title">2027 Grand Prix start times</h3>',
                                  '<h2 id="world-times-title">2027 Grand Prix start times</h2>')
            panel = panel.replace('<h4>Race weekend sessions</h4>', '<h3>Race weekend sessions</h3>')
            # Keep the season anchor while giving the calendar one heading and one rail.
            panel = re.sub(r'<div class="section-label">.*?<div class="season-metrics">',
                           '<div class="season-head"><div><h1 id="season-title">2027 race calendar</h1>'
                           + intro + '</div><div class="season-metrics">', panel, count=1, flags=re.S)
            panel = re.sub(r'<div class="calendar-title">.*?</div>', '', panel, count=1, flags=re.S)
        panel = re.sub(
            r'href="#([\w-]+)"',
            lambda m: 'href="' + (fragments.get(m[1], "") if fragments.get(m[1]) != route else "") + "#" + m[1] + '"',
            panel,
        )
        if route == "resources.html":
            intro += data_pitwall(out)
            panel = (
                '<details class="rest" id="install"><summary>Install locally</summary>'
                + panel.replace(
                    '<section class="section shell community"',
                    '</details><details class="rest" id="contribute"><summary>Contributing</summary><section class="section shell community"',
                )
                + "</details>"
                + contact_card(out)
            )
        if route == "analyze.html":
            intro = intro.replace("<nav ", '<nav id="features" ')
            panel = panel.replace('id="pairOpen">', 'id="pairOpen" href="app/">').replace('id="pairReplay"></a>', 'id="pairReplay" hidden>Replay selected lap</a>')
            panel = (
                '<nav class="analysis-start" aria-label="Choose an analysis"><a href="app/"><b>Race Workspace →</b>Compare pace, tires and sectors.</a><a href="replay.html?session=10006&amp;lap=24&amp;drivers=VER,NOR"><b>Lap telemetry →</b>Compare Norris and Verstappen at Suzuka.</a><a href="studio.html?view=director"><b>Race Director →</b>Watch a replay from saved timing, not a live race stream.</a></nav>'
                + panel
            )
        publish(
            route,
            title,
            panel if route in ("calendar.html", "explore.html") else f'<div class="chapterBand"><h1>{title}</h1>{intro}</div>' + panel,
            legacy=True,
            scripts=widgets,
            payload=timings if route != "resources.html" else "",
        )
    credits = part('<details style="margin:0;padding:0"><summary', "</details>") + "</details>"
    publish(
        "credits.html",
        "Sources and credits",
        """<article class="reader"><h1>Sources and credits</h1>
<h2>Timing and classification</h2><p><a href="https://openf1.org/docs/">OpenF1</a> supplies session timing, laps, stints and sampled car data. The browser matches saved coverage by session ID. A gap in the feed does not mean a car stopped. Replay interpolates between recorded timings.</p>
<p>Classifications and grids adapt <a href="https://github.com/f1db/f1db">F1DB v2026.23.0</a>. Circuit outlines adapt <a href="https://github.com/f1db/f1-circuits-svg">Roy Jules’ circuit vectors</a>. Both use <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
<h2>Schedule and engineering</h2><p>The <a href="https://www.formula1.com/en/racing/2027">published calendar</a> uses local circuit times converted to UTC and checked at build time. Check the organizer before travelling. Each article links to the rules and source data it uses.</p>
<h2>Software and artwork</h2><p>The Garage poster is an AI-assisted illustration of the number 4 car. The interactive model and its engineering drawings use licensed and original geometry.</p><p>See the <a href="https://github.com/Vivekp088/f1-race-intelligence/blob/main/LICENSE">project license</a>, <a href="assets/evolution/LICENSES.txt">font and model credits</a> and <a href="https://github.com/Vivekp088/f1-race-intelligence">repository</a> for source code and dependencies. Third-party rights remain with their owners. The 2025 McLaren MCL39 model by shunqi was adapted by LibreCorsa and Race Intelligence with a steering wheel by DeX (CC BY 4.0).</p>"""
        + credits
        + "</article>",
    )
    research_pages(publish)
    library(out, articles, topics, terms, sources, publish)
    assembly = (out / "assets/evolution/assembly.html").read_text(encoding="utf-8")
    assembly = assembly.replace("../../assets/", "../assets/").replace('href="../power/', 'href="../learn/power/').replace('href="../telemetry/', 'href="../learn/telemetry/')
    livery = photograph(2025, "McLaren MCL39", photo_inventory()["2025"], "../")
    assembly = assembly.replace('<div id="mclInfo">', '<div id="mclInfo">' + livery)
    if __package__:
        from .blueprint import component_index, drawing
    else:
        from blueprint import component_index, drawing
    publish("car/blueprint/index.html", "McLaren MCL39 blueprint", drawing(),
            scripts=("evolution/plate",), desc="Explore twelve labeled systems on a flat technical drawing of the 2025 McLaren.")
    publish("car/blueprint/parts/index.html", "MCL39 parts index", component_index(),
            scripts=("evolution/parts-index",), desc="Find any of 137 McLaren components and locate it on a flat drawing.")
    publish("car/index.html", "Car explorer", '<div class="vehicle">' + anatomy(assembly) + "</div>",
            desc="Inspect the 2025 McLaren MCL39, isolate eleven systems and explore the wind tunnel and the instrument map.")
    publish("car/history/index.html", "Cars through the years", gallery(),
            scripts=("evolution/history",), desc="See the winningest F1 constructors and their cars from 1950 to 2026. Compare two seasons by win rate.")
    garage_pages(publish)
    if __package__:
        from . import knowledge
    else:
        import knowledge
    knowledge.install(out, publish, series.RELEASED, guide_preview=True)
    if __package__:
        from . import labs
    else:
        import labs
    if series.RELEASED:
        labs.install(out, publish)
    else:
        publish("labs/index.html","Engineering Labs",series.preview(out),
                desc="Coming soon. Explore how engineers test a setup, read telemetry and compare results.")
    sitemap = out / "sitemap.xml"
    xml = sitemap.read_text(encoding="utf-8")
    extra = "".join(f"<url><loc>{u}</loc></url>\n" for u in urls if u not in xml)
    sitemap.write_text(xml.replace("</urlset>", extra + "</urlset>"), encoding="utf-8")


def library(out, articles, topics, terms, sources, publish):
    if __package__:
        from .illustrations import diagram
    else:
        from illustrations import diagram
    cards = {}
    investigations = []

    def browse(title, content):
        return (f'<section class="reading glossary-reading"><h1>{title}</h1>'
                f'<div class="glossary-intro">{content}</div>'
                '<div class="glossary-search"><label for="find">Search topics and terms</label>'
                '<input id="find" type="search" placeholder="Try brakes, DRS or pit loss">'
                '<span id="matches" role="status"></span></div>')

    def entry(label, text, url, keywords, *, icon=""):
        return f'<a href="{url}" data-find="{esc((label + " " + text + " " + keywords).lower())}"><b>{icon}{esc(label)}</b><span>{esc(text)}</span></a>'

    sessions = {
        10014: ("PIA,RUS", 13, 57),
        9693: ("NOR,VER", 43, 57),
        10006: ("VER,NOR", 21, 53),
        11436: ("VER,PIA", 24, 24),
    }
    for slug, a in articles.items():
        title, lead = a["title"], a["answer"]
        content = (f'<article class="reader paired"><div class="story"><h1>{esc(title)}</h1>'
                   f'<p class="lead">{esc(lead)}</p>'
                   f'<p class="reader-why"><strong>Why it matters:</strong> {esc(a["why"])}</p>'
                   '<p class="reader-language"><a href="../glossary/">Look up an unfamiliar term</a></p>')
        if slug == "car":
            content += '<p id="assembly"><a class="go" href="../../car/">Open the 3D car atlas →</a></p>'

        if slug == "tyres":
            content += '<nav class="lab-links" aria-label="Tire topics"><a href="#stint-lab">Compare 20 drivers</a><a href="#tire-eras">Tire history</a><a href="#compounds">C1–C5 selector</a></nav>'
            extra_guide = tyre_guide(out, "../../")
        for index, (heading, *paras) in enumerate(a["sections"]):
            if slug == "first-race" and index == 1:
                content += lap_demo(out)
            content += f"<h2>{esc(heading)}</h2>" + "".join("<p>" + esc(x) + "</p>" for x in paras)
        extra = field_notes(slug)
        if slug == "tyres":
            extra = (out / "assets/evolution/compounds.html").read_text(encoding="utf-8") + tire_bench(out) + extra_guide
        content += '</div><div class="race-notes">'
        race = a["race"]
        drivers, start, end = sessions[race]
        if slug == "teams":
            drivers = "NOR,PIA"
        plate = diagram(slug)
        content = content.replace('class="reader paired"', f'class="reader paired" data-topic="{esc(slug)}"')
        content = content.replace('<div class="race-notes">', '<div class="race-notes">'+ plate, 1)
        if slug == "strategy":
            content += '<p><a href="../tyres/#compounds">Compare C1–C5 tire nominations</a></p>'

        mode = "&amp;mode=ghost&amp;to=" + str(end) if end != start else ""
        url = f"../../replay.html?session={race}&amp;drivers={drivers}&amp;lap={start}" + mode
        content += f"<aside><h2>From the race archive</h2><p>{esc(a['example'])}</p>"
        if slug in ("strategy", "telemetry"):
            rows = (
                [
                    ["Driver", "Lap 13", "Lap 14", "Lap 15"],
                    ["Russell", "101.867", "117.315", "97.828"],
                    ["Piastri", "98.763", "101.297", "118.856"],
                ]
                if slug == "strategy"
                else [
                    ["Driver", "S1", "S2", "S3"],
                    ["Verstappen", "18.351", "37.667", "33.651"],
                    ["Piastri", "18.350", "37.869", "34.045"],
                ]
            )
            content += "<table><caption>Recorded times in seconds</caption>"
            for i, row in enumerate(rows):
                content += (
                    "<tr>"
                    + "".join(
                        (
                            '<th scope="col">' + v + "</th>"
                            if not i
                            else '<th scope="row">' + v + "</th>"
                            if not j
                            else "<td>" + v + "</td>"
                        )
                        for j, v in enumerate(row)
                    )
                    + "</tr>"
                )
            content += "</table>"
            if slug == "strategy":
                from decimal import Decimal
                # Compare equal lap windows, never infer a pass from isolated out-laps.
                totals = [sum(map(Decimal, row[1:])) for row in rows[1:]]
                content += f"""<details><summary>What if you count only the out-lap?</summary>
<p>Russell took 117.315 s on lap 14, while Piastri was still circulating on the previous set. Comparing those laps alone charges only one driver for a pit stop.</p>
<p>Count laps 13 through 15 for both. Russell took {totals[0]} s and Piastri took {totals[1]} s. Russell covered that window {totals[1]-totals[0]} s quicker. To tell whether he emerged in front, check their starting gap too.</p></details>"""
        content += f'<p>{esc(a["limit"])}</p><a href="{url}">Open the recorded comparison</a><p><small>OpenF1 session {race} · results adapted from F1DB v2026.23.0, CC BY 4.0</small></p></aside>'
        content += field_links(slug)
        content += f'<p><a href="../../studio.html?view=director&amp;session={race}&amp;drivers={drivers}&amp;lap={start}">Race Director · lap {start}</a></p>'
        content += (
            "<h2>Read next</h2><ul>"
            + "".join(f'<li><a href="../{key}/">{esc(articles[key]["title"])}</a></li>' for key in a["related"])
            + "</ul>"
        )
        if slug in topics:
            related = topics[slug]["relatedTerms"]
            content += '<p><a href="../glossary/">Glossary</a> · ' + esc(" · ".join(related)) + "</p>"
            investigations.append(
                f'<li><a href="{slug}/">{esc(topics[slug]["title"])}</a> · {esc(topics[slug]["hook"])}</li>'
            )
            content += f'<a href="../practice/{slug}/">Optional investigation</a>'
        content += (
            "<details><summary>References and coverage</summary><ul>"
            + "".join(f'<li><a href="{sources[key][1]}">{esc(sources[key][0])}</a></li>' for key in a["sources"])
            + f"</ul><p>Reviewed 27 December 2026. Check the event’s applicable rules and amendments.</p></details></div>{extra}</article>"
        )
        publish(f"learn/{slug}/index.html", title, content, desc=lead,
                scripts=("evolution/stints",) if slug == "tyres" else ())
        keywords = " ".join(" ".join(block) for block in a["sections"])
        keywords += " " + {"engineer":"aerodynamic testing wind tunnel FIA CFD occupancy", "history":"W07 W11 RB19 MCL39 W17 rule changes hybrid 2016 2020 2023 2025 2026", "telemetry":"sensors telemetry radio electronics", "strategy":"simulation box traffic pit wall"}.get(slug,"")
        cards[slug] = entry(title, "", slug + "/", keywords + " " + lead + " " + a["group"])
    reference_tools = "".join(
        icon_link(*tool) for tool in [
            ("Tech Files", "engineering/", "book"),
            ("Engineering Labs", "../labs/", "sliders"),
            ("Glossary", "glossary/", "dictionary"),
            ("Investigations", "practice/", "search"),
            ("Watch along", "watch-along/", "screen"),
            ("Mini games", "play/", "gamepad"),
        ]
    )
    head = f"""<section class="reading primer">
<div class="pit-intro"><div><h1>F1 <span class="ri-brand">Explained</span></h1>
<p class="lead">Follow a race in six steps, from the first practice lap to the final inspection. Each step ends with something to try.</p>
<a class="go" href="first-race/">Start here: how F1 works</a></div>
<a class="pit-model" href="../car/"><img src="../assets/evolution/assembly.webp" width="1774" height="887" alt="Number 4 McLaren in papaya and carbon">
<span>Explore the 3D Garage</span></a></div>

<div class="pit-search"><label for="find">Find a topic<input id="find" type="search" placeholder="Try tires, brakes or pit stops"></label>
<nav class="topicLinks" aria-label="Reference tools">{reference_tools}</nav>
</div><span id="matches" role="status"></span>"""
    cards["research"] = entry("How rule changes reshape a car", "", "research/", "research development R&D FIA rules testing engine regulations")
    cards["facts"] = entry("F1 facts from the archive", "", "facts/", "curiosities fun facts history car records unusual innovations")
    sections = [
        ("Race weekend", "flags", ["first-race", "weekend", "flags"]),
        ("Driving and timing", "telemetry", ["track", "timing", "telemetry"]),
        ("Strategy and tires", "pit-stop", ["tyres", "strategy", "engineer"]),
        ("Car design", "engineering", ["car", "power"]),
        ("Teams and history", "team", ["teams", "history"]),
        ("Rules and records", "history", ["research", "facts"]),
    ]
    ordered = [key for _, _, keys in sections for key in keys]
    if set(ordered) != cards.keys() or len(ordered) != len(cards):
        raise ValueError("Every lesson needs exactly one place in the topic directory")
    # Keep guides and the corresponding hands-on activity together.
    activities = {
        "flags": ("Follow practice, qualifying and the race. Learn what each flag means.", "Follow a race", "watch-along/"),
        "telemetry": ("Trace a corner and use sector times to find where a gap opened.", "Compare two laps", "../labs/?lab=TEL-01") if "TEL-01" in series.RELEASED else ("Trace a corner and use sector times to find where a gap opened.", "Compare laps in Replay", "../replay.html?session=10006&amp;lap=24&amp;drivers=VER,NOR"),
        "pit-stop": ("Read tire wear and decide when to bring a driver into the pits.", "Test a pit call", "../studio.html?session=10014&amp;view=strategy&amp;lap=14&amp;drivers=RUS,PIA"),
        "engineering": ("See how airflow creates grip and how braking recovers energy.", "Take the car apart", "../car/?car=2025&amp;view=anatomy#benchCar"),
        "team": ("Add up both drivers’ points and compare champions across eras.", "Rescore a championship", "../labs/?lab=DS-01") if "DS-01" in series.RELEASED else ("Add up both drivers’ points and compare champions across eras.", "Explore the standings", "../standings/"),
        "history": ("See how a new rule changes the car and what inspectors measure.", "Inspect a car", "../car/checks/"),
    }
    entries = ""
    for step, (label, icon, keys) in enumerate(sections, 1):
        goal, activity, url = activities[icon]
        entries += (
            f'<section id="step-{step}"><small>Step {step} of {len(sections)}</small><h2><img width="24" height="24" src="../assets/evolution/icons/{icon}.svg" alt="">{label}</h2><p class="lesson-goal">{goal}</p>'
            + "".join(cards[key].replace("<span></span>", "") for key in keys)
            + f'<a data-activity href="{url}">{activity}</a></section>'
        )
    weekend = '<nav class="lesson-path" aria-label="Weekend field guide"><a href="practice-runs/"><b>Practice</b>Read an aero rake</a><a href="../car/checks/"><b>Qualifying</b>Follow the FIA checks</a><a href="pit-wall/"><b>Race day</b>Make a pit call</a></nav>'
    publish("learn/play/index.html", "Mini games", games(), scripts=["evolution/games"],
            desc="Test your race start reaction and brake on the pit marks in two short driving games.")
    publish("learn/index.html", "F1 Explained", head + '<div class="catalogue academy">' + entries
            + '</div><h2 class="field-heading">Put it to work on race weekend</h2>' + weekend + "</section>")
    # Direct readers to the lesson that actually explains each engineering term.
    term_lessons = {
        "Camber": "engineering/alignment", "Toe": "engineering/alignment",
        "Dirty air": "engineering/wake", "Slipstream": "engineering/wake",
        "Differential": "engineering/differential", "Lockup": "engineering/balance",
        "Understeer": "engineering/balance", "Oversteer": "engineering/balance",
        "Halo": "engineering/safety", "Clutch": "engineering/controls",
        "Active aero": "engineering/active-aero", "FIA": "flags",
        "Constructor": "teams", "Compound": "tyres", "Downforce": "car",
        "Drag": "car", "Diffuser": "car", "Torque": "power",
        "Telemetry": "telemetry", "Throttle": "telemetry",
        "Clipping": "engineering/hybrid", "ERS": "engineering/hybrid",
        "State of charge": "engineering/hybrid", "Power unit": "power",
        "Lift and coast": "power", "Gear ratio": "power",
        "Safety Car": "flags", "Red flag": "flags", "Yellow flag": "flags",
        "Blue flag": "flags", "Black flag": "flags", "Chequered flag": "flags",
        "Steward": "engineering/decisions", "Penalty": "engineering/decisions",
        "Moving under braking": "engineering/decisions", "Track limits": "flags",
        "Formation lap": "weekend", "Standing start": "engineering/launch",
        "Rolling start": "flags", "Qualifying": "weekend", "Sprint": "weekend",
        "Pole position": "weekend", "Grid": "weekend", "DNF": "first-race",
        "DNS": "first-race", "Paddock": "first-race",
        "Pit lane": "engineering/pit-stop", "Pit stop": "engineering/pit-stop",
        "Pit window": "strategy", "In-lap": "strategy", "Out-lap": "strategy",
        "Warm-up lap": "weekend", "Graining": "tyres", "Blistering": "tyres",
        "Degradation": "tyres", "Tire blanket": "tyres", "Tire temperature": "tyres",
        "Brake balance": "engineering/controls", "Brake duct": "engineering/brake-duct",
        "ABS": "engineering/balance", "Traction control": "engineering/traction",
        "G-force": "engineering/loads", "Ride height": "car",
        "Ground effect": "engineering/venturi", "Porpoising": "engineering/venturi",
        "Suspension": "car", "Damper": "car", "Aero balance": "car",
        "Wheel tether": "engineering/wheels", "Monocoque": "engineering/safety",
        "Power unit supplier": "engineering/suppliers", "Customer team": "engineering/suppliers",
        "Cost cap": "engineering/economics", "Wind tunnel": "engineering/testing",
        "Aero rake": "practice-runs", "DAS": "engineering/das",
        "F-duct": "engineering/f-duct", "Active aerodynamics": "engineering/active-aero",
        "Sparks": "engineering/wheels", "DRS train": "strategy",
        "Mini DRS": "engineering/mini-drs", "Data logger": "telemetry",
        "Team radio": "engineering/signals",
    }
    # Inline the small drawings so filtering never starts an image request.
    icon_file = Path(__file__).with_name("knowledge_data") / "glossary-icons.json"
    icons = json.loads(icon_file.read_text(encoding="utf-8"))
    if icons.keys() != terms.keys():
        raise ValueError(f"Glossary icons out of sync: {icons.keys() ^ terms.keys()}")

    def term_icon(term):
        drawing = icons[term]
        if drawing.startswith("@"):
            name = drawing[1:]
            if not re.fullmatch(r"[a-z-]+", name):
                raise ValueError(f"Invalid shared icon for {term}")
            asset = out / "assets/evolution/icons" / f"{name}.svg"
            svg = asset.read_text(encoding="utf-8").strip()
        else:
            svg = (f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
                   f'stroke-linecap="round" stroke-linejoin="round"><path d="{esc(drawing)}"/></svg>')
        flag = term.split()[0].lower() if drawing == "@flags" else ""
        modifier = f" flag-{flag}" if flag else ""
        return svg.replace("<svg ", f'<svg class="term-icon{modifier}" width="20" height="20" '
                           'aria-hidden="true" focusable="false" ', 1)

    definitions = "".join(
        entry(
            k,
            v,
            "../"
            + (term_lessons.get(k) or next((slug for slug, a in articles.items() if k.lower() in str(a["sections"]).lower()), "first-race"))
            + "/",
            "",
            icon=term_icon(k),
        )
        for k, v in sorted(terms.items(), key=lambda item: item[0].casefold())
    )
    publish(
        "learn/glossary/index.html",
        "Race glossary",
        browse("Race glossary", '<a class="glossary-back" href="../">← All topics</a>')
        + '<div class="catalogue">'
        + definitions
        + "</div></section>",
    )
    publish(
        "learn/practice/index.html",
        "Practical investigations",
        '<article class="reader"><h1>Practical investigations</h1><p>Use the controls with a saved race or an illustrative model. Each activity stands alone and uses JavaScript.</p><ul>'
        + "".join(investigations)
        + "</ul></article>",
    )
