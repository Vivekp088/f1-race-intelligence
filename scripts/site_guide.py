"""Build the site guide out of the same destinations as the masthead."""

from html import escape, unescape

if __package__:
    from .wayfinding import SECTIONS, LAB_GROUPS
else:
    from wayfinding import SECTIONS, LAB_GROUPS

if __package__:
    from . import series
else:
    import series

SUBSTITUTES = {
    "Find the biggest gap": ("Follow the traces", "Read speed, throttle and brake channels at the same point on the track.", "learn/telemetry/"),
    "Check the braking zones": ("Compare stints", "Use the Race Workspace to compare pace on similar tires.", "app/"),
    "Change the setup": ("Set a reference", "Change air speed and watch the pressure rise. Try doubling the speed.", "car/?view=tunnel#benchCar"),
    "Measure the modeled wake": ("Study the rig", "Find the instruments that measure the forces on a real car.", "learn/engineer/#tunnel"),
}

NOTES = {
    "Season": "Find your local start time, check the points and meet the drivers and teams.",
    "Race Studio": "Replay a race, compare speed traces and investigate the pit calls. Use Workspace for stint data and downloads.",
    "Circuits": "Spin the globe, follow the elevation of a circuit and look up its corners. Save places to your passport.",
    "Garage": "Rotate a car, separate its assemblies and inspect the cockpit. Follow changes in the rules and designs.",
    "Labs": "Change an input, compare it with a reference and save the result. Each experiment explains its assumptions.",
    "Learn": "Start with race weekends and flags. Follow the decisions engineers make from practice through the final lap.",
    "Resources": "Check the data behind a chart, try a historical demo or download the project for local analysis.",
}
if not series.RELEASED:
    NOTES["Labs"] = "Coming soon. Our engineers are checking the numbers. Again."
PATHS = [
    ("First race", "What should I watch for?", [
        ("Learn the format", "See how qualifying sets the grid and how teams score points.", "learn/first-race/"),
        ("Choose a weekend", "Find the start time in your city and check for a Sprint.", "calendar.html"),
        ("Follow the action", "Keep a guide to flags, gaps and pit stops open during the race.", "learn/watch-along/"),
    ]),
    ("Compare drivers", "Where did Norris lose time?", [
        ("Play lap 24 at Suzuka", "Pause the replay where the two speed traces split.", "replay.html?session=10006&lap=24&drivers=VER,NOR"),
        ("Find the biggest gap", "Read the signed time difference between Norris and Verstappen by sector.", "labs/?lab=TEL-01"),
        ("Check the braking zones", "Compare brake onset and entry speed. Look for missing samples before drawing a conclusion.", "labs/?lab=TEL-02"),
    ]),
    ("Inside the car", "How does a car turn air into grip?", [
        ("Inspect the wings", "Rotate the McLaren and isolate its aerodynamic parts.", "car/?car=2025&view=anatomy#benchCar"),
        ("Change the setup", "Pin a reference and switch between the 2026 wing settings. Compare drag and downforce.", "car/?car=2025&view=tunnel&study=forces#benchCar"),
        ("Measure the modeled wake", "Slide the probe behind a wheel. Compare the air speed with the center of the car.", "car/?car=2025&view=tunnel&study=wake#benchCar"),
    ]),
    ("Pit strategy", "Why pit before a rival?", [
        ("Learn the undercut", "See how a fast lap on fresh tires can change the order.", "learn/strategy/"),
        ("Replay Bahrain", "Compare Russell and Piastri before Russell stops in 2025.", "replay.html?session=10014&mode=ghost&drivers=RUS,PIA&lap=13"),
        ("Move the pit window", "Try a different stop lap in Race Studio and compare it with the recorded stints.", "studio.html?session=10014&view=strategy&lap=14&drivers=RUS,PIA"),
    ]),
]


def guide(course):
    def links(rows):
        return "".join(f'<a href="../{escape(unescape(url))}">{escape(unescape(name))}</a>'
                       for name, url in rows if url != "about/")

    choices, paths, sections = [], [], []
    for i, (label, question, steps) in enumerate(PATHS):
        steps = [step if series.permitted(step[2]) else SUBSTITUTES[step[0]] for step in steps]
        choices.append(f'<button type="button" aria-controls="path{i}" aria-pressed="{str(i == 0).lower()}">{label}</button>')
        path = "".join(f'<li><a href="../{escape(url)}"><b>{title} <span aria-hidden="true"></span></b>{text}</a></li>'
                       for title, text, url in steps)
        paths.append(f'<section id="path{i}"><h2>{question}</h2><ol>{path}</ol></section>')
    for name, rows in SECTIONS.items():
        extra = ""
        if name == "Season":
            rows = [*rows, ("Teams", "grid/?view=teams")]
        if name == "Learn":
            pages = {path for _, path in rows}
            rows = [*rows, *((item["title"], "learn/" + item["slug"] + "/") for item in course
                             if "learn/" + item["slug"] + "/" not in pages)]
        if name == "Resources":
            rows = [*rows, ("Historical demo", "demo/"), ("Race results CSV", "assets/results.csv"),
                    ("Lap analysis notebook", "labs/project.ipynb"), ("Vehicle notebook", "labs/vehicle.ipynb"),
                    ("Lap simulation notebook", "labs/circuit.ipynb"),
                    ("Sensor notebook", "labs/signals.ipynb"),
                    ("Engine and telemetry notebook", "labs/instruments.ipynb"),
                    ("Race data notebook", "labs/science.ipynb"), ("Podium model notebook", "labs/podium.ipynb")]
        if name == "Garage":
            rows = [*rows, ("FIA cost cap and penalties", "car/checks/#cost-cap")]
        if name == "Race Studio":
            rows = [*rows, ("Pit stops and strategy", "learn/strategy/")]
        if name == "Labs":
            extra = "".join(f"<h3>{label}</h3>{links(items)}" for label, items in LAB_GROUPS.items())
        rows = [(label, link) for label, link in rows if series.permitted(link)]
        sections.append(f'<details><summary><b>{name}</b><span>{NOTES[name]}</span></summary>'
                        f'<div>{links(rows)}{extra}</div></details>')
    return f"""<article class="siteGuide">
<div class="guideHead"><div><small>About F1 Race Intelligence</small><h1>The site <span>guide</span></h1>
<p>Race Intelligence lets you explore Formula 1 through archived races and interactive car models. Use Race Studio to see what happened and the Garage to investigate the car.</p>
<a href="#guide-index">Find a feature ↓</a></div>
<div class="itinerary"><div role="group" aria-label="Choose a walkthrough" hidden>{''.join(choices)}</div>
<div aria-live="polite">{''.join(paths)}</div></div></div>
<section id="guide-index"><div class="indexHead"><h2>Where to find everything</h2>
<form role="search" hidden><label>Find a feature<input type="search" maxlength="64" placeholder="Try pit stops, wings or tires"></label>
<button type="reset">Clear</button></form></div>
<p class="guideNote">Use the header search from any page. On a phone, open Menu and type a feature name. Where available, switch between metric and US units in the tool.</p><output></output><div class="guideList">{''.join(sections)}</div></section>
<section class="guideKey"><h2>Reading the numbers</h2><div>
<p><b>Recorded</b>A saved session supplies a lap time or speed. A gap means the sample is unavailable.</p>
<p><b>Derived</b>A calculation uses those records, such as the gap between two sector times.</p>
<p><b>Estimated</b>A result depends on assumptions. Fuel burn can change how a tire trend looks.</p>
<p><b>Simulated</b>A model predicts a scenario. The wind tunnel uses illustrative airflow.</p></div>
<p>Race Intelligence is an independent project. Replays use historical sessions. Check <a href="../credits.html">coverage and credits</a> or review <a href="../resources.html#privacy">privacy choices</a>.</p></section></article>"""
