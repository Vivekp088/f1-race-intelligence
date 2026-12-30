"""Static season index with optional comparisons and progressive image loading."""
from html import escape
import json
from pathlib import Path

DATA = Path(__file__).parents[1] / "data"
ERA = [
    (1950, "Front engines", "Look for the long hood. The engine sat between the front wheels and the driver, with a shaft running back to the rear axle."),
    (1959, "Moving the engine", "Moving the engine behind the driver shortened the driveline and let the cockpit sit lower. Look at how much of the nose disappears."),
    (1966, "Wings arrive", "Early cars in this period still had clean noses. By the end, teams were using wings to push the tires into the road at speed."),
    (1970, "Shaping the air", "Moving radiators to the sides freed up the nose. Later in the decade, teams shaped the space beneath the sidepods to generate downforce."),
    (1981, "Turbos and composites", "Lighter, stiffer carbon tubs changed how teams built the cockpit. Turbo engines compressed the intake air to put more oxygen into each cylinder."),
    (1989, "Naturally aspirated engines", "The turbo ban put the focus back on how well an engine could fill its cylinders without a compressor. Engine speed and airflow mattered together."),
    (1998, "Narrow cars and grooves", "Narrower cars and grooves in the dry tires reduced mechanical grip. Teams chased aerodynamic load to recover cornering speed."),
    (2006, "The V8 years", "The move to 2.4-liter V8s changed engine packaging. In 2009 slicks returned and teams could recover braking energy to use later."),
    (2014, "Turbo hybrid power", "A turbo V6 works with electrical energy recovery. Saving energy under braking changes how much power a driver can use on the next straight."),
    (2022, "Ground effect returns", "Tunnels under the car accelerate air. Floor height can change downforce, so a bump can disturb the balance even when the driver holds the wheel still."),
    (2026, "Active wings", "Front and rear wings can open on designated straights. Lower drag helps the car conserve energy. The wings return to the corner setting for grip."),
]


def photo_inventory():
    images = json.loads((DATA / "car-photos.json").read_text(encoding="utf-8"))
    for key, photo in images.items():
        if (str(int(key)) != key or
                not photo["file"].startswith("https://commons.wikimedia.org/wiki/File:") or
                not photo["url"].startswith(("https://creativecommons.org/licenses/",
                                             "https://creativecommons.org/publicdomain/"))):
            raise ValueError(f"Unexpected photo source for {key}")
    return images


def gallery():
    # Import after the reference tables and photograph helpers are defined.
    if __package__:
        from .research import ERA_RULES
    else:
        from research import ERA_RULES
    years = json.loads((DATA / "season-cars.json").read_text(encoding="utf-8"))
    photos = photo_inventory()
    templates = []
    rows, options = [], []
    for r in years:
        y = int(r["year"])
        name = escape(r["car"])
        options.append(f'<option value="{y}">{y} · {name}</option>')
        wins = r["wins"]
        n = r["races"]
        teams = ", ".join(r["tied"])
        note = f'Tied with {teams} on wins. Second places decided the order.' if teams else ""
        if r["multiple"]:
            note += " Several chassis were entered. Wins cover the full constructor season."
        ref = f'https://www.formula1.com/en/results/{y}/races'
        rows.append(f'<li id="season-{y}"><a href="{ref}"><span>{y}</span> {name}</a><b>{wins} / {n}</b>'
                    f'<meter min="0" max="{n}" value="{wins}" aria-label="{y} win rate">{wins/n:.1%}</meter>'
                    f'<span>{wins/n:.1%}</span></li>')
        r["note"] = note.strip()
        photo_year = {1953: 1952, 1955: 1954}.get(y, y)
        photo = photos[str(photo_year)]
        # Clone only the requested records. No URLs originate in client-side data.
        templates.append(
            f'<template id="entry-{y}"><img src="../../assets/car-history/{photo_year}.jpg" data-preview="../../assets/car-history/previews/{photo_year}.webp" decoding="async" alt="{name}">'
            f'<figcaption><a href="{escape(photo["file"])}">{escape(photo["author"])}</a> · Wikimedia Commons · '
            f'<a href="{escape(photo["url"])}">{escape(photo["license"])}</a></figcaption>'
            f'<a class="resultsLink" href="{ref}">Race results</a>'
            f'<a class="indexLink" href="?year={y}"><span>{y}</span> {name}</a></template>'
        )
    jumps = "".join(f'<a href="#season-{y}" data-pick="{y}">{y}</a>' for y in [1950,1960,1970,1980,1988,1992,2004,2016,2020,2023,2025,2026])
    data = json.dumps([years,ERA,[row[:5] for row in ERA_RULES]], ensure_ascii=False, separators=(",",":")).replace("<", r"\u003c")
    return f"""<div class="years">
<h1>Cars through the years</h1>
<p><a href="../../labs/?lab=PWR-04">Compare their engines →</a></p>
<p class="intro">Compare the cars that led each season in race wins, from the Alfa Romeo 158 to the Mercedes W17.</p>
<div id="yearLens" hidden>
<nav class="yearJumps" aria-label="Jump to season">{jumps}</nav>
<div class="lensGrid">
<div><div class="pick"><button id="prevModel" aria-label="Previous season">←</button>
<label><span>Season</span><select id="pickModel">{"".join(options)}</select></label>
<button id="nextModel" aria-label="Next season">→</button></div>
<figure id="photoPanel"></figure>
<details id="secondPhoto"><summary></summary><figure id="otherPanel"></figure></details>
<div id="seasonStory"><h2></h2><p></p></div></div>
<div class="seasonData">
<h2 id="featuredCar" aria-live="polite"></h2>
<p id="yearNote"></p>
<div class="compareRow" id="primaryBar"></div>
<label class="secondPick">Compare with<select id="otherModel">{"".join(options)}</select></label>
<div class="compareRow" id="otherBar"></div>
<p id="winGap"></p>
<h3>Winning rounds</h3><div id="winList"></div>
<nav class="yearActions" aria-label="Car details"><a class="go" id="openCarYear" href="../">Explore in 3D</a><a id="yearResults" href="#season-1950">Race results</a></nav>
</div></div></div>
<section class="yearMethod"><h2>How we picked each car</h2>
<p>We count championship race wins for each constructor, then second and third places to break ties. A shared drive counts once. Sprints are excluded. Indianapolis counts from 1950 through 1960. Win rate is wins divided by all championship races that season.</p>
<p>A constructor could field several designs in a year. We feature one representative car and show the constructor’s total. Photos show the model, sometimes at a later exhibition. Race wins depend on drivers, reliability and strategy too. The points champion can be different.</p>
<p><a href="https://github.com/f1db/f1db/releases/tag/v2026.23.0">F1DB v2026.23.0</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Calculations and chassis selections by Race Intelligence. <a href="https://www.ferrari.com/en-EN/formula1/d50">1956 D50</a> · <a href="../../learn/history/#eras">Regulation changes</a> · <a href="../../credits.html">Credits</a></p></section>
<section id="yearIndex"><h2>Every season</h2><p>Choose a car for that year’s race results.</p>
<label id="filterModels" hidden>Find a car, constructor or season<input type="search" id="filterYears" placeholder="Try 1988, Lotus or RB19"></label>
<p id="carCount" role="status"></p>
<ol>{"".join(rows)}</ol></section>
{"".join(templates)}<script type="application/json" id="yearData">{data}</script></div>"""


def credits():
    images = photo_inventory()
    entries = "".join(
        f'<li><a href="{escape(image["file"])}">{year} photo</a> · '
        f'{escape(image["author"])} · <a href="{escape(image["url"])}">{escape(image["license"])}</a></li>'
        for year, image in images.items()
    )
    return f"""<h2>Car history</h2><p>Race results, driver names and entry lists from <a href="https://github.com/f1db/f1db/releases/tag/v2026.23.0">F1DB v2026.23.0</a> under CC BY 4.0. The season ranking and representative car selections are our own. <a href="https://commons.wikimedia.org/wiki/File:Aston_Martin_F1_AMR23_2023.stl">AMR23 by Redgrund</a>, CC BY 4.0. Adapted geometry, grouping, paint and teaching internals.</p>
<details id="photos"><summary>Archive photography · Wikimedia Commons</summary><p>Wikimedia previews and resized thumbnails. Each photo retains its own license. The 1953 and 1955 entries reuse the preceding year's model photo.</p><ul>{entries}</ul></details>"""
