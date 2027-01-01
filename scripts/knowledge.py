"""Extend the existing reference publisher with static, progressively enhanced readings."""

from pathlib import Path
from html import escape as e
import csv
import json
import re
from datetime import date
from functools import lru_cache

if __package__:
    from . import engineering_art, industry, plates, regulations, tech_files, wayfinding
else:
    import engineering_art, industry, plates, regulations, tech_files, wayfinding

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "scripts/knowledge_data"
ROUTE = "learn/engineering/"
REVIEWED = "29 Dec 2026"
# A stable fragment identifies each module. Old topic URLs never depend on the group.
MODULES = {
    "ideas": (
        "Design innovations",
        "Mercedes DAS, the F-duct and active wings",
        "das f-duct macarena rb22 flex mini-drs active-aero p34 twin",
    ),
    "aero": (
        "Aerodynamics",
        "Diffusers, floor tunnels and exhaust flow",
        "venturi double fan sf26-vane blown-floor renault rb6 halo-fins monkey-seat",
    ),
    "garage": (
        "Inside the car",
        "Wheel geometry, controls and cooling",
        "alignment wheels differential controls cooling brake-duct",
    ),
    "dynamics": ("Driving physics", "Dirty air, cornering lines and G-forces", "wake balance loads"),
    "race": ("Race operations", "Pit stops, team radio and race control", "pit-stop signals flags freight"),
    "power": (
        "Power and control",
        "Hybrid energy, traction and suspension",
        "hybrid launch traction active brake-steer fuel oil",
    ),
    "rules": ("Safety and rules", "The Halo, penalties and testing limits", "safety decisions testing motorsport"),
    "teams": (
        "Teams and finance",
        "Wins, engine suppliers and budgets",
        "constructors suppliers lineage ford economics",
    ),
}
GROUPS = {title: ids for title, _, ids in MODULES.values()}
FAMILIES = {slug: key for key, (_, _, ids) in MODULES.items() for slug in ids.split()}

# Publish one lesson per concept. A historical URL selects that example within the comparison.
COMPARISONS = {
    "active-aero": (
        "Active wings",
        "2026 rules, Ferrari SF-26 and Red Bull RB22",
        {
            "active-aero": "2026 rules",
            "macarena": "Ferrari SF-26",
            "rb22": "Red Bull RB22",
        },
    ),
    "flex": (
        "Wing flex and mini-DRS",
        "Front-wing tests and McLaren’s rear slot",
        {
            "flex": "Front wing",
            "mini-drs": "McLaren mini-DRS",
        },
    ),
    "blown-floor": (
        "Blown diffusers",
        "From Renault’s RE40 to Red Bull’s RB6 and RB7",
        {
            "blown-floor": "Flow principle",
            "renault": "Renault RE40",
            "rb6": "Red Bull RB6 / RB7",
        },
    ),
    "sf26-vane": (
        "Exhaust vanes and winglets",
        "Ferrari SF-26 and the monkey seat",
        {
            "sf26-vane": "Ferrari vane",
            "monkey-seat": "Monkey seat",
        },
    ),
    "launch": (
        "Launch and traction control",
        "Getting away and controlling slip",
        {
            "launch": "Race start",
            "traction": "Corner exit",
        },
    ),
}
LESSON = {k: k for k in FAMILIES}
for parent, (_, _, cases) in COMPARISONS.items():
    LESSON.update(dict.fromkeys(cases, parent))


def syllabus(members):
    return list(dict.fromkeys(LESSON[key] for key in members.split()))


def examples(key):
    return list(COMPARISONS[key][2]) if key in COMPARISONS else [key]


DEMO = {
    "toe": (
        "Column pull (%)",
        0,
        100,
        0,
        1,
        "The dashed lines point straight ahead. The teal arrows show the tire directions. Travel is relative and the angles are exaggerated.",
    ),
    "wing": (
        "Flap travel (%)",
        0,
        100,
        0,
        1,
        "Compare two profiles. This is a generic motion study with exaggerated rotation, not a measured hinge path.",
    ),
    "flex": (
        "Applied load (%)",
        0,
        100,
        0,
        1,
        "Move the load control to compare the cyan edge with its dashed resting position. The bend is exaggerated. The scale represents relative load.",
    ),
    "alignment": (
        "Camber (°)",
        -5,
        3,
        -2,
        0.5,
        "Front view on the left. Top view on the right. Positive toe means toe-in. Angles enlarged five times for visibility. Colored tread shows estimated load bias.",
    ),
    "diff": (
        "Locking (%)",
        0,
        100,
        35,
        5,
        "At an illustrative 20 m radius and 1.6 m track, the inside and outside paths differ by 8% of the centerline. A linear speed blend illustrates locking.",
    ),
    "density": (
        "Altitude (m)",
        0,
        3000,
        2200,
        100,
        "At altitude, thinner air carries less heat away and produces less downforce at the same speed. The curve assumes constant temperature and an 8,400 m scale height.",
    ),
    "wake": (
        "Separation (car lengths)",
        1,
        8,
        3,
        0.5,
        "Closer to the lead car, lower drag helps on straights. Less downforce costs grip in corners. These are illustrative curves with clean air set to 100.",
    ),
    "pit": (
        "Stationary time (s)",
        0,
        2,
        0,
        0.05,
        "Quarter speed. At each corner, the gun operator works with two tire handlers. The car can leave only after all four wheels are secure and the lane is clear. Timings are illustrative.",
    ),
    "signals": (
        "Signal progress (%)",
        0,
        100,
        0,
        1,
        "Each row follows a different signal. Motion shows direction only. Actual latency differs by channel.",
    ),
    "balance": (
        "Corner progress (%)",
        0,
        100,
        48,
        1,
        "Compare an intended arc with front grip loss or rear rotation. These hand-drawn paths demonstrate direction, without a tire model.",
    ),
}


def rows(name):
    with (DATA / (name + ".psv")).open(encoding="utf-8") as f:
        return list(csv.DictReader(f, delimiter="|"))


@lru_cache(maxsize=1)
def reading_titles():
    return {r["slug"]: r["title"] for group in ("innovations", "lessons", "industry") for r in rows(group)}


@lru_cache(maxsize=None)
def keyed(name):
    items = rows(name)
    result = {r["slug"]: r for r in items}
    if len(items) != len(result) or any(None in r or not all(r.values()) for r in items):
        raise ValueError(f"Incomplete or duplicate {name} entry")
    return result


def registry():
    items = rows("innovations") + rows("lessons") + rows("industry")
    index = {r["slug"]: r for r in items}
    order = " ".join(GROUPS.values()).split()
    sources = json.loads((DATA / "sources.json").read_text(encoding="utf-8"))
    if sorted(order) != sorted(x["slug"] for x in items) or len(index) != len(items):
        raise ValueError("Each reading needs exactly one place in the index")
    if set(keyed("beginner")) != set(index):
        raise ValueError("Every technical reading needs a beginner explanation")
    if set(keyed("worked")) != set(LESSON.values()):
        raise ValueError("Every lesson needs a worked example")
    for code, entry in keyed("photos").items():
        asset = ROOT / "site/assets/evolution/photos" / (entry["asset"] + ".webp")
        if code not in index or not asset.is_file():
            raise ValueError(f"Unknown photo or topic {code}")
    for item in items:
        if (
            not re.fullmatch("[a-z0-9-]+", item["slug"])
            or None in item
            or not all(item.values())
            or item["lab"] not in wayfinding.QUEUE
        ):
            raise ValueError(item["slug"])
        if any(not sources[k]["url"].startswith("https://") for k in item["sources"].split()):
            raise ValueError("Reading needs HTTPS references")
    return index, sources


def search(r):
    return e(
        " ".join(
            [
                r["title"],
                r["car"],
                r["slug"].replace("-", " "),
                r["question"],
                keyed("beginner")[r["slug"]]["question"],
                keyed("beginner")[r["slug"]]["answer"],
                keyed("beginner")[r["slug"]]["why"],
                MODULES[FAMILIES[r["slug"]]][0],
                r.get("status", ""),
                {
                    "das": "DAS mercedes toe",
                    "f-duct": "f-duct f duct fduct f-duck f duck fduck mclaren mp4-25 mp425 stall rear wing",
                    "active-aero": "active aerodynamics",
                    "rb22": "rb22 red bull active wing",
                    "mini-drs": "mini drs mini-drs wing flex",
                    "blown-floor": "blown diffuser off throttle",
                    "sf26-vane": "exhaust vane winglet",
                    "launch": "launch control clutch",
                    "loads": "g-force g force telemetry",
                    "alignment": "camber toe tire",
                    "decisions": "penalty regulations fia penalties rules",
                    "signals": "broadcast radio tv",
                    "freight": "logistics",
                    "motorsport": "pinnacle gt3 nascar indycar wec formula e",
                    "balance": "understeer oversteer braking apex",
                    "wake": "slipstream drs dirty air",
                    "safety": "halo hans tethers",
                    "cooling": "altitude mexico",
                    "macarena": "macarena ferrari",
                }.get(r["slug"], ""),
            ]
        )
        .lower()
        .replace("tyre", "tire")
    )


def lesson_title(index, key):
    return COMPARISONS[key][0] if key in COMPARISONS else index[key]["title"]


def lesson_search(index, key):
    return " ".join([e(lesson_title(index, key).lower()), *(search(index[x]) for x in examples(key))])


def linkcards(index, stem="./"):
    result = ""
    for key, (title, description, ids) in MODULES.items():
        content = ""
        for k in syllabus(ids):
            subtitle = COMPARISONS[k][1] if k in COMPARISONS else index[k]["car"]
            cases = " ".join(examples(k))
            content += (
                f'<a data-find="{lesson_search(index, k)}" data-examples="{cases}" href="{stem}{k}/">'
                f"<b>{e(lesson_title(index, k))}</b><span>{e(subtitle)}</span></a>"
            )
        identity = f' id="module-{key}" data-family-key="{key}"' if stem == "./" else ""
        result += f"<section{identity}><h2>{title}</h2>{content}</section>"
    return result


def module_cards(*, guide_preview=False):
    cover = tech_files.cover if guide_preview else engineering_art.module_art
    return "".join(
        f'<a class="k-module" href="#module-{key}" data-module="{key}">'
        f"{cover(key)}<div><span>{len(syllabus(ids))} lessons</span>"
        f"<h3>{e(title)}</h3><p>{e(description)}</p></div></a>"
        for key, (title, description, ids) in MODULES.items()
    )


def figure(r, poster=False):
    k = r["plate"]
    controls = ""

    def slider(title, mn, mx, v, step, key="primary"):
        return f'<label>{title}<span class="k-value"></span><input type="range" data-sim="{key}" min="{mn}" max="{mx}" value="{v}" step="{step}"></label>'

    caption = "Original diagram · schematic, not to scale"
    if k == "duct":
        caption = "Cyan traces the nose signal. White follows the bypass. Cover the vent to see the jet in amber. The duct routing is schematic."
        controls = """<div class="k-vent" hidden>
        <div role="group" aria-label="Cockpit vent">
        <button type="button" data-vent-set="0" aria-pressed="true">Vent open</button>
        <button type="button" data-vent-set="1" aria-pressed="false">Vent covered</button>
        </div><p role="status" data-result>Corner · Air exits the bypass. Flow stays attached to the flap.</p></div>"""
    elif k in DEMO and not poster:
        name, mn, mx, v, step, caption = DEMO[k]
        controls = slider(name, mn, mx, v, step)
        if k == "alignment":
            controls += slider("Toe per wheel (°)", -1, 1, 0, 0.1, "toe")
        if k == "diff":
            controls += '<label>Phase<select><option value="900">Entry · coast</option><option value="700">Apex · neutral</option><option value="1100">Exit · power</option></select></label>'
        if k == "balance":
            controls += '<label>Line<select><option value="0">Balanced</option><option value="1">Understeer</option><option value="2">Oversteer</option></select></label>'
        if k in ("pit", "signals", "balance"):
            controls += '<button type="button" data-play>Play</button>'
        controls = f'<div class="k-controls" hidden>{controls}<button type="button" data-reset>Reset</button><p role="status" data-result></p></div>'
    chart = "<div data-plot hidden></div>" if k in ("pit", "wake", "density", "diff") else ""
    if k == "toe":
        intro = "Mercedes W11 · 2020" if poster else "Front axle · Top view"
        panel = f'<div class="k-comparison"><span>{intro}</span><div role="group" aria-label="Compare steering positions" hidden data-compare><button type="button" data-set="0" aria-pressed="true">Normal</button><button type="button" data-set="100" aria-pressed="false">Pulled</button></div></div>'
        controls = panel + controls
        if poster:
            return f'<figure class="k-figure" data-plate="toe"><div class="k-draft">{plates.svg(r)}</div>{controls}<p data-result role="status" class="k-sr"></p></figure>'
    return f'<figure class="k-figure" data-plate="{k}"><div class="k-draft">{plates.svg(r)}</div>{controls}{chart}<figcaption>{e(caption)}</figcaption></figure>'


def switches(labels, title):
    return (
        '<div class="k-tools"><label>'
        + title
        + "<select>"
        + "".join(f'<option value="{i}">{e(v)}</option>' for i, v in enumerate(labels))
        + "</select></label></div>"
    )


def records():
    # The comparison axis measures time above the quickest stop in this selection.
    stops = [("Germany 2019", "Red Bull", 188), ("Brazil 2019", "Red Bull", 182), ("Qatar 2023", "McLaren", 180)]
    best = min(v for _, _, v in stops)
    span = max(v for _, _, v in stops) - best
    bars = "".join(
        f"<li><span>{name}<small>{team}</small></span><strong>{v / 100:.2f} s</strong>"
        f'<span class="k-gap" aria-hidden="true"><i style="width:{(v - best) / span * 100:.2f}%"></i></span>'
        f"<b>{f'+{(v - best) / 100:.2f} s' if v > best else 'Fastest'}</b></li>"
        for name, team, v in stops
    )
    return f'<h2>Three record stops</h2><p>Just {span / 100:.2f} seconds separate these stops. The bars show the gap to the quickest of the three.</p><ol class="k-stops">{bars}</ol>'


def table(head, lines):
    return (
        '<div class="k-over" tabindex="0" role="region" aria-label="Scrollable comparison"><table><thead><tr>'
        + "".join('<th scope="col">' + e(a) + "</th>" for a in head.split("|"))
        + "</tr></thead><tbody>"
        + "".join("<tr>" + "".join("<td>" + e(str(v)) + "</td>" for v in row) + "</tr>" for row in lines)
        + "</tbody></table></div>"
    )


def decisions(refs):
    data = rows("decisions")
    years = sorted({a["event"][:4] for a in data}, reverse=True)
    result = (
        '<div data-decisions><h2>Find a case</h2><div class="k-tools"><label>Driver, team, incident or article<input type="search" placeholder="e.g. Russell"></label><label>Season<select><option value="">All years</option>'
        + "".join(f"<option>{v}</option>" for v in years)
        + '</select></label></div><p role="status">9 records</p>'
    )
    for a in data:
        doc = refs[a["source"]]["url"]
        follow = (
            "Accepted agreement, 26 October 2022."
            if a["source"] == "aba"
            else "Later review or appeal not established in this record."
        )
        result += f"""<details data-case><summary><small>{e(a["event"])} · {e(a["category"])}</small><strong>{e(a["party"])}</strong>{e(a["outcome"])}</summary>
        <p><b>{e(a["article"])}</b> · {e(a["evidence"])}</p><p>{e(a["reason"])}</p><p>{follow}</p><a href="{e(doc)}">Original FIA document →</a></details>"""
    return result + "</div>"


def extras(r, refs):
    k = r["slug"]
    if k == "decisions":
        return decisions(refs)
    if k == "freight":
        races = json.loads((ROOT / "data/calendar_2027.json").read_text(encoding="utf-8"))["races"]
        legs = [
            (a["venue"], b["venue"], (date.fromisoformat(b["start_date"]) - date.fromisoformat(a["end_date"])).days)
            for a, b in zip(races, races[1:])
        ]
        return (
            "<div data-legs><h2>Between weekends</h2>"
            + switches([f"{a} → {b}" for a, b, _ in legs], "Adjacent rounds")
            + "".join(
                f"<p data-leg><strong>{a} → {b}</strong> · {n} days from finish date to opening date</p>"
                for a, b, n in legs
            )
            + '<a href="../../../explore.html#atlas">World Tour</a> · <a href="../../../circuits/">Circuit Explorer</a> · <a href="../../../calendar.html">Calendar</a></div>'
        )
    if k == "flags":
        messages = json.loads((ROOT / "site/assets/notices.json").read_text(encoding="utf-8"))["7787"][0]
        return "<h2>Melbourne · 2023</h2><p>Archived race control · OpenF1 session 7787</p>" + "".join(
            f'<a class="k-line" href="../../../studio.html?session=7787&amp;view=director&amp;lap={m[1]}">Lap {m[1]} · {e(m[3].capitalize())} →</a>'
            for m in messages
            if "SAFETY CAR DEPLOYED" in str(m[3])
        )
    if k == "safety":
        return "<h2>Building the Halo</h2>" + table(
            "Year|Evidence",
            [
                ("2016", "Halo and Aeroscreen concepts explored cockpit intrusion and debris risks."),
                ("2017", "Shield tested at Silverstone. FIA selected Halo after impact and visibility studies."),
                ("2018", "Mandatory in F1. New attachment and load requirements shaped chassis design."),
                ("2020", "Bahrain provided impact, barrier and fire evidence."),
                ("2021", "FIA published findings and work on restraint, fuel, rescue and circuit protection."),
            ],
        )
    if k == "motorsport":
        return "<h2>What each series rewards</h2>" + table(
            "Discipline|Engineering question",
            [
                ("F1", "Can a new aero surface earn its cost across many circuits?"),
                ("IndyCar", "How does a team adapt a common chassis to street courses, roads and ovals?"),
                ("Formula E", "Where can electric energy be recovered and spent most effectively?"),
                ("WEC Hypercar", "How fast can a prototype run through traffic for hours between services?"),
                (
                    "GT3",
                    "How can a production-based customer car be competitive and serviceable under performance balancing?",
                ),
                (
                    "NASCAR Cup",
                    "How can a stock car stay balanced in a pack on a banked oval and also handle road courses?",
                ),
            ],
        )
    if k == "testing":
        return "<h2>Read the allowance</h2>" + table(
            "2026 provision|Limit",
            [
                (
                    "B11.3.6–7",
                    "20 previous-car days per competitor. For entered or intended championship drivers, 1,000 km across at most four of those days.",
                ),
                ("B11.6", "Two promotional events. At most 200 km per event."),
                (
                    "F4.6",
                    "Coefficient for aerodynamic testing ranges from 70% in first place to 115% at tenth or below or for a new team.",
                ),
            ],
        )
    if k == "pit-stop":
        return records()
    return ""


def worked(key):
    w = keyed("worked")[key]
    return f"""<section class="k-deep"><span class="k-tag">Worked example</span>
    <h2>{e(w["title"])}</h2><p>{e(w["setup"])}</p>
    <details><summary>{e(w["reveal"])}</summary><p>{e(w["answer"])}</p>
    <p class="k-limit">{e(w["limit"])}</p></details></section>"""


def photograph(key):
    photo = keyed("photos").get(key)
    if not photo:
        return ""
    commons = "https://commons.wikimedia.org/wiki/File:"
    source = commons + photo["file"]
    creator = e(photo["creator"])
    if key == "f-duct":
        creator = f'<a href="{commons}Hamilton_Canadian_GP_2010.jpg">Mark McArdle</a>, annotated by Pitlane02'
    license_url = "https://creativecommons.org/licenses/" + photo["license"] + "/"
    licence = "CC " + photo["license"].replace("/", " ").upper()
    return f"""<figure class="k-photo">
    <img alt="{e(photo["alt"])}" width="{photo["width"]}" height="{photo["height"]}" loading="lazy" decoding="async"
    src="../../../assets/evolution/photos/{photo["asset"]}.webp">
    <figcaption><p>{e(photo["caption"])}</p>{creator} · <a href="{e(source)}">Wikimedia Commons</a>
    · <a rel="license" href="{license_url}">{licence}</a> · Original framing · WebP conversion.</figcaption></figure>"""


def compare_cases(key, selected):
    if key not in COMPARISONS:
        return "", "", ""
    title, _, cases = COMPARISONS[key]
    links, rows_html, rules = [], [], []
    for code, name in cases.items():
        data = keyed("innovations")[code]
        if code == selected:
            links.append(f'<span aria-current="page">{e(name)}</span>')
        else:
            links.append(f'<a href="../{code}/#example">{e(name)}</a>')
        rows_html.append(f"<div><h3>{e(name)}</h3><p>{e(data['method'])}</p></div>")
        rules.append(f"<p><strong>{e(name)} · {e(data['status'])}</strong> {e(data['rule'])}</p>")
    switch = f'<div class="k-pick" role="group" aria-label="{e(title)} examples">{"".join(links)}</div>'
    reading = f'<section class="k-compare"><h2>Compare the designs</h2><div>{"".join(rows_html)}</div></section>'
    return switch, reading, "".join(rules)


def reading(r, refs, opened, *, guide_preview=False):
    k = r["slug"]
    simple = keyed("beginner")[k]
    opening = (
        f'<p class="k-question">{e(simple["question"])}</p>'
        f'<p class="k-answer">{e(simple["answer"])}</p>'
        f'<p class="k-why"><strong>Why it matters:</strong> {e(simple["why"])}</p>'
        '<p class="k-language"><a href="../../glossary/">Look up an unfamiliar term</a></p>'
    )
    is_case = "status" in r
    topic = LESSON[k]
    switch, comparison, common_rules = compare_cases(topic, k)
    title = e(COMPARISONS[topic][0] if comparison else r["title"])
    rule_label = "FIA regulations" if is_case else "Evidence and limits"
    family = FAMILIES[k]
    group_name, _, members = MODULES[family]
    vehicle = r["car"].removeprefix(group_name + " · ")
    series = syllabus(members)
    code = r["lab"]
    active = code in opened
    target = "labs/" + ("?lab=" + code if active else "")
    other = wayfinding.QUEUE[code]
    related = {
        "constructors": "suppliers",
        "lineage": "constructors",
        "suppliers": "ford",
        "ford": "suppliers",
        "economics": "decisions",
        "alignment": "das",
        "das": "alignment",
        "wake": "hybrid",
        "flags": "pit-stop",
        "pit-stop": "decisions",
        "safety": "wheels",
        "decisions": "flags",
        "brake-steer": "balance",
        "halo-fins": "safety",
        "loads": "balance",
        "f-duct": "active-aero",
        "active-aero": "f-duct",
        "flex": "active-aero",
        "blown-floor": "double",
        "sf26-vane": "blown-floor",
        "launch": "controls",
        "brake-duct": "cooling",
    }
    garage = "car/?car=2025&amp;view=anatomy#benchCar"
    target2 = related.get(topic, series[(series.index(topic) + 1) % len(series)])
    learn = (
        "Compare camber, toe and the contact patch"
        if k == "das"
        else COMPARISONS[target2][0]
        if target2 in COMPARISONS
        else reading_titles()[target2]
    )
    garage_hint = (
        "Locate the front suspension on the 2025 reference car" if k == "das" else "Explore the 2025 car in 3D"
    )
    path = [
        ("learn", "Learn", "../" + target2 + "/", learn),
        ("engineering", "Garage", "../../../" + garage, garage_hint),
        ("settings", "Engineering Labs", "../../../" + target, ("Open · " if active else "Scheduled · ") + other),
        (
            "flags",
            "FIA regulations",
            "#rules" if is_case else "../../../car/checks/",
            "Read the 2020 ruling and 2021 change" if k == "das" else "Check the evidence and rules",
        ),
    ]
    rail = "".join(
        f'<a href="{url}"><img width="24" height="24" src="../../../assets/evolution/icons/{icon}.svg" alt=""><span><b>{heading}</b>{e(detail)}</span><i>→</i></a>'
        for icon, heading, url, detail in path
    )
    citing = [keyed("innovations")[x] for x in examples(topic)] if comparison else [r]
    sources = "".join(
        f'<li><a href="{e(refs[x]["url"])}">{e(refs[x]["title"])}</a> <small>{e(refs[x]["publisher"])}</small></li>'
        for x in dict.fromkeys(ref for item in citing for ref in item["sources"].split())
    )
    status = r.get("status", "")
    note = (
        "Published technical interpretation"
        if is_case
        else "Engineering estimate"
        if k in ("alignment", "wake", "balance", "differential", "cooling")
        else "Officially documented"
    )
    if k in ("fuel", "oil"):
        note = "Historical allegation · Unverified or unresolved"
    if k == "loads":
        note = "Derived from public telemetry"
    if k in ("pit-stop", "flags"):
        note = "Confirmed historical result"
    business = FAMILIES[k] == "teams"
    add = industry.widget(k, table) if business else extras(r, refs)
    if k in ("constructors", "suppliers", "ford"):
        note = "Confirmed historical result"
    if k == "economics":
        note = "Simplified simulation"
    if k == "lineage":
        note = "Published technical interpretation"
    if k == "safety":
        note = "Officially documented"
    if k == "motorsport":
        note = "Published technical interpretation"
    heading = "How it works" if is_case else "Look closer"
    rivals = {
        "economics": "Commercial income and valuation",
        "lineage": "From Jaguar to champions",
        "suppliers": "The 2026 grid",
        "constructors": "Compare the 2009 season",
        "ford": "Developing a new power unit",
        "freight": "Setting up the next garage",
        "signals": "Inside the broadcast",
        "safety": "Bahrain 2020",
        "testing": "Planning a test",
        "decisions": "Who makes the decision?",
        "pit-stop": "When to release",
        "wheels": "What breaks first?",
        "alignment": "What changes with toe?",
    }.get(k, "Rival response" if is_case else "On track")
    studio = (
        "studio.html?session=7787&amp;view=director&amp;lap=18"
        if k == "flags"
        else "studio.html?session=10014&amp;view=strategy&amp;lap=14&amp;drivers=RUS"
        if k == "pit-stop"
        else "studio.html"
    )
    studio = {
        "ford": "studio.html?session=11436&amp;view=director&amp;driver=VER&amp;lap=58",
        "cooling": "studio.html?session=11404&amp;view=director&amp;lap=10",
        "sf26-vane": "studio.html?session=11731&amp;view=director&amp;driver=LEC&amp;lap=2",
        "macarena": "studio.html?session=11307&amp;view=director&amp;driver=LEC&amp;lap=2",
        "decisions": "studio.html?session=7787&amp;view=director&amp;lap=54",
        "constructors": "standings/",
        "lineage": "car/history/",
        "suppliers": "standings/",
    }.get(k, studio)
    action = {"standings/": "Compare standings", "car/history/": "Open car history"}.get(studio, "Open Race Studio")
    sequence = ""
    rules = f"<p>{e(r['rule'])}</p>"
    if k == "das":
        sequence = """<ol class="k-process"><li><b>Pull the wheel</b>The driver slides it toward the cockpit.</li><li><b>Move the links</b>The steering rack changes both front wheel angles.</li><li><b>Reduce toe-out</b>The fronts point closer to parallel, changing tire scrub.</li></ol>"""
        rules = """<div class="k-eras"><div><b>2020 · Permitted</b>At the Austrian GP, the stewards accepted the second movement as part of the steering system.</div><div><b>2021 · Prohibited</b>Article 10.4.2 tied front wheel alignment to the steering wheel’s rotation. Sliding the column could no longer change toe.</div></div><p>The drawing shows a possible motion. The actual angle, rack design and lap-time effect remain unknown.</p>"""
    if k == "f-duct":
        sequence = """<ol class="k-process">
        <li><b>Send a signal</b>Covering the cockpit vent diverts air from the small nose scoop to the switch.</li>
        <li><b>Redirect the supply</b>The pressure signal routes the larger airbox stream away from the bypass and toward the wing slot.</li>
        <li><b>Unload the flap</b>The jet separates flow over part of the wing. Rear downforce and drag fall together.</li></ol>"""
    if comparison:
        rules = common_rules
        status = ""
        heading = r["title"]
    primary = e(r["rivals"] if comparison else r["method"])
    detail = (
        "" if comparison else f'<details class="k-more"><summary>{rivals}</summary><p>{e(r["rivals"])}</p></details>'
    )
    graphic = ""
    if not business:
        art = figure(r)
        if guide_preview:
            art = tech_files.illustrate(k, art)
        graphic = f'<div class="k-visual" id="example">{switch}{art}</div>'
    intro = f'<div class="k-intro"><h2>{e(heading)}</h2><p>{primary}</p>{detail}{worked(topic)}</div>'
    if business:
        intro = f'<div class="k-business">{intro}</div>'
    method = f"""<section id="evidence"><h2>Sources and method</h2><p class="k-note">{note} · Reviewed {REVIEWED}</p>
    <p class="k-note">{"Original data view · Scoped to the records shown." if business else "Original illustration · Simplified simulation. Controls use teaching assumptions." if r["plate"] in DEMO or k == "f-duct" else "Schematic geometry. No team drawings used."}</p><ol>{sources}</ol></section>"""
    if guide_preview:
        # The shortcuts are part of the lesson, independent of the site's
        # primary navigation. Keep the destination-specific lap and view.
        items = [(url, learn if name == "Learn" else name, hint) for _, name, url, hint in path]
        if studio != "studio.html":
            items.append(("../../../" + studio, action, action))
        short_links = "".join(f'<a href="{url}" title="{e(hint)}">{e(label)}</a>' for url, label, hint in items)
        jump = f"""<details class="k-jump"><summary>Related</summary>
        <nav aria-label="Related to this lesson">{short_links}</nav></details>"""
        photo = photograph(topic)
        if comparison:
            rules = f'<div class="tf-rule-grid">{rules}</div>'
        if not business:
            rules += '<a class="tf-rules-link" href="../#season-rules">Compare 2025 and 2026 regulations →</a>'
        return f"""<article class="k-read k-study" data-topic="{k}" data-lesson="{topic}">
        <header><div class="k-tools"><div class="k-kicker"><a href="../#module-{family}">{group_name}</a><span>{e(vehicle)}</span></div>{jump}</div>
        <h1>{title}</h1>{opening}</header>
        <div class="k-copy">
        {f'<div class="k-spread">{graphic}{intro}</div>' if not business else add + intro}
        {sequence}{comparison}{"" if business else add}
        <div class="k-bottom"><section id="rules"><h2>{rule_label}</h2>{f'<p class="k-decision">{e(status)}</p>' if status and k != "das" else ""}{rules}</section>{photo}</div>
        {method}</div></article>"""
    return f"""<article class="k-read" data-topic="{k}" data-lesson="{topic}">
    <header><div class="k-kicker"><a href="../#module-{family}">{group_name}</a><span>{e(vehicle)}</span></div><h1>{title}</h1>{opening}</header>
    <div class="k-layout"><div class="k-copy">
    {f'<div class="k-spread">{graphic}{intro}</div>' if not business else add + intro}
    {sequence}{comparison}{"" if business else add}
    <section id="rules"><h2>{rule_label}</h2>{f'<p class="k-decision">{e(status)}</p>' if status and k != "das" else ""}{rules}</section>
    {method}</div>
    <aside>{photograph(topic)}<h2>Explore further</h2>{rail}<a class="k-next" href="../../../{studio}">{action} →</a><a href="../">All modules →</a></aside></div></article>"""


def connect(out, index):
    routes = {
        "learn/facts": "das f-duct double p34",
        "learn/research": "sf26-vane macarena flex testing",
        "car": "alignment wheels differential cooling",
        "car/cockpit": "controls signals",
        "car/history": "constructors suppliers lineage venturi",
        "car/checks": "decisions safety testing economics",
        "learn/teams": "constructors suppliers lineage ford economics",
        "learn/engineer": "testing signals",
        "learn/track": "wake balance",
        "learn/tyres": "alignment",
        "learn/pit-wall": "pit-stop freight",
        "learn/flags": "flags decisions",
        "learn/practice-runs": "testing",
        "learn/power": "cooling hybrid",
        "learn/car": "das brake-steer",
        "learn/telemetry": "loads balance",
    }
    for page, links in routes.items():
        file = out / page / "index.html"
        if not file.exists():
            raise ValueError(page)
        prefix = "../" * len(page.split("/")) + ROUTE
        nav = (
            f'<nav class="k-related" aria-label="Further engineering reading"><a href="{prefix}">Tech Files</a>'
            + "".join(f'<a href="{prefix}{i}/">{e(index[i]["title"])}</a>' for i in links.split())
            + "</nav>"
        )
        html = file.read_text(encoding="utf-8")
        html = html.replace("</main>", nav + "</main>", 1)
        file.write_text(html, encoding="utf-8")
    file = out / "learn/index.html"
    html = file.read_text(encoding="utf-8")
    file.write_text(
        html.replace(
            '<div class="catalogue academy">',
            '<div class="k-hits" hidden>' + linkcards(index, "engineering/") + '</div><div class="catalogue academy">',
            1,
        ),
        encoding="utf-8",
    )
    file = out / "assets/evolution/shell.js"
    lessons = list(dict.fromkeys(LESSON.values()))
    labels = [[ROUTE, "Tech Files"]] + [
        [ROUTE + k + "/", lesson_title(index, k) + " · " + (COMPARISONS[k][1] if k in COMPARISONS else index[k]["car"])]
        for k in lessons
    ]
    terms = [[ROUTE, "engineering guide blueprints car design"]] + [
        [ROUTE + k + "/", lesson_search(index, k)] for k in lessons
    ]
    html = file.read_text(encoding="utf-8")
    for marker, pairs in (("for (const [path,name] of [", labels), ("for (const [link, aliases] of [", terms)):
        assert marker in html
        html = html.replace(marker, marker + json.dumps(pairs, ensure_ascii=False)[1:-1] + ",", 1)
    file.write_text(html, encoding="utf-8")


def compact_styles(css):
    tokens = r"""("[^"]*"|'[^']*')|(/\*.*?\*/)|\s*([,;{}])\s*|(:)\s+|\s+"""

    def replace(m):
        if m[1] is not None:
            return m[1]
        if m[2] is not None:
            return ""
        return m[3] or m[4] or " "

    return re.sub(tokens, replace, css, flags=re.S)


def install(out, publish, released, *, guide_preview=False):
    if guide_preview:
        sheet = out / "assets/evolution/knowledge.css"
        css = sheet.read_text() + Path(__file__).with_name("guide-reading.css").read_text()
        css += Path(__file__).with_name("tech-drawings.css").read_text()
        css += Path(__file__).with_name("season-rules.css").read_text()
        # Browsers can wait until deferred scripts finish to resolve :target.
        # Establish only the two supported first-paint states. Never echo a URL.
        sheet.with_name("drawing-start.js").write_text(
            'if (location.hash === "#blueprint") document.documentElement.setAttribute("data-start-blueprint", "");\n'
        )
        # Preserve strings and selector combinators, including descendant
        # spaces before pseudo-classes. Compact only our local CSS bundle.
        sheet.with_name("engineering.css").write_text(compact_styles(css))
    index, sources = registry()
    args = dict(scripts=("evolution/knowledge",))
    for k, r in index.items():
        options = args
        if FAMILIES[k] == "teams":
            options = dict(
                scripts=("evolution/budget", "evolution/industry") if k == "economics" else ("evolution/industry",)
            )
        publish(
            ROUTE + k + "/index.html",
            r["title"],
            reading(r, sources, released, guide_preview=guide_preview),
            desc=keyed("beginner")[k]["answer"],
            **options,
        )
    count = len(set(LESSON.values()))
    home = f"""<article class="k-read k-home">
    <div class="k-lead"><header><h1>Tech <span>Files</span></h1>
    <p>Curious how F1 cars work? Start with a simple answer, then explore the diagrams, real examples and engineering details.</p>
    <div class="k-features"><a class="k-next" href="das/">Explore Mercedes DAS <span aria-hidden="true">→</span></a>
    <a href="f-duct/">Try the F-duct <span aria-hidden="true">→</span></a></div></header>
    <div class="k-cover">{figure(index["das"], True)}</div></div>
    <div class="k-find" id="browse"><h2 tabindex="-1" id="k-title">Browse modules</h2>
    <label hidden data-search-field><span class="k-sr">Search all {count} lessons</span><input type="search" placeholder="Search {count} lessons" id="k-search" autocomplete="off"></label></div>
    <div class="k-back" hidden><a href="#browse" data-back>← All modules</a><span id="k-count" role="status"></span></div>
    <div class="k-modules">{module_cards()}</div>
    <div class="k-index">{linkcards(index)}</div></article>"""
    if guide_preview:
        home = f"""<article class="k-read k-home k-directory">
        <header class="k-heading"><h1>Tech <span>Files</span></h1>
        <label hidden data-search-field><span class="k-sr">Search all {count} lessons</span><input type="search" placeholder="Search {count} lessons" id="k-search" autocomplete="off"></label></header>
        <div class="k-find" id="browse"><h2 tabindex="-1" id="k-title">Browse modules</h2><a href="#season-rules">2025 vs 2026 rules →</a></div>
        <div class="k-back" hidden><a href="#browse" data-back>← All modules</a><span id="k-count" role="status"></span></div>
        <div class="k-modules">{module_cards(guide_preview=True)}</div>
        <div class="k-index">{linkcards(index)}</div>
        {regulations.comparison(tech_files.PLATES)}
        <div class="k-lead"><header><h2>What changes when the driver pulls the wheel?</h2>
        <p>Switch between the two steering positions on the Mercedes W11. Watch the front tires change angle together.</p>
        <div class="k-features"><a class="k-next" href="das/">Explore Mercedes DAS <span aria-hidden="true">→</span></a>
        <a href="f-duct/">Try the F-duct <span aria-hidden="true">→</span></a></div></header>
        <div class="k-cover">{figure(index["das"], True)}</div></div>
        <p class="tf-credit">{tech_files.credits("../../")}</p></article>"""
    publish(
        ROUTE + "index.html",
        "Tech Files",
        home,
        desc="Illustrated race engineering, from the steering rack to race control.",
        **args,
    )
    connect(out, index)
