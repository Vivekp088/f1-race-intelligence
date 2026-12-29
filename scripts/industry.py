"""Build source-attributed explorer views. No remote calls at runtime."""

import json
from pathlib import Path
from html import escape as e

DATA = Path(__file__).resolve().parent / "knowledge_data"
FAMILIES = {
    "Milton Keynes": [
        ("1997", "Stewart", "A new entry backed by Ford."),
        ("2000", "Jaguar", "Ford took ownership and rebranded the team."),
        ("2005", "Red Bull", "Red Bull acquired Jaguar in 2004 and raced under its own name in 2005."),
    ],
    "Faenza": [
        ("1985", "Minardi", "First Grand Prix season for the independent team."),
        ("2006", "Toro Rosso", "Red Bull’s second entry developed drivers and raced in its own right."),
        ("2020", "AlphaTauri", "The owner used the name of its fashion brand."),
        ("2024", "RB", "A new commercial identity for the Faenza operation."),
        ("2025", "Racing Bulls", "The full Racing Bulls name returned to the entry list."),
    ],
    "Brackley": [
        ("1970", "Tyrrell", "First season of Tyrrell’s own chassis, before the operation moved."),
        ("1999", "BAR", "British American Racing took over the entry and based its operation at Brackley."),
        ("2006", "Honda", "Honda took control and entered under its own name."),
        ("2009", "Brawn", "A management buyout followed Honda’s withdrawal."),
        ("2010", "Mercedes", "Mercedes and partners acquired the championship-winning operation."),
    ],
    "Silverstone": [
        ("1991", "Jordan", "First season for Eddie Jordan’s team."),
        ("2006", "Midland", "The buyer kept the Jordan name for 2005 before rebranding."),
        ("2007", "Spyker", "A short-lived change of ownership and identity."),
        ("2008", "Force India", "A new group acquired the team."),
        (
            "2018",
            "Racing Point",
            "A new entry bought the assets midseason. The old entry’s points did not transfer. Racing Point ran under its own name in 2019.",
        ),
        ("2021", "Aston Martin", "Lawrence Stroll’s group gave the team its new works identity."),
    ],
    "Hinwil": [
        ("1993", "Sauber", "The Swiss sports-car organization entered F1."),
        ("2006", "BMW Sauber", "BMW took a controlling stake. Peter Sauber later bought back the team."),
        ("2011", "Sauber", "The Sauber name returned without BMW."),
        ("2019", "Alfa Romeo", "The partnership changed the entry name while Sauber operated the team."),
        ("2024", "Kick Sauber", "The transitional identity before Audi."),
        ("2026", "Audi", "Audi’s acquisition brought its own power unit and works identity."),
    ],
}


def selector(label, kind, items, selected=None):
    options = "".join(
        f'<option value="{e(str(key))}"'
        + (" selected" if str(key) == str(selected) else "")
        + ">"
        + e(str(text))
        + "</option>"
        for key, text in items
    )
    return f'<label>{label}<select data-key="{kind}">{options}</select></label>'


def widget(slug, table):
    data = json.loads((DATA / "constructors.json").read_text(encoding="utf-8"))
    items = data["records"]
    years = [(v, v) for v in range(2026, 1949, -1)]
    credit = '<p class="k-note">Adapted from <a href="https://github.com/f1db/f1db/releases/tag/v2026.23.0">F1DB v2026.23.0</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Grand Prix results only unless marked Sprint.</p>'
    if slug in ("constructors", "suppliers"):
        team = sorted({r[1] for r in items})
        makers = sorted({m for r in items for m in r[8]})
        options = selector("Season", "season", ([("", "All seasons")] if slug == "constructors" else []) + years, 2026)
        if slug == "constructors":
            options += selector("Constructor", "team", [("", "All constructors")] + [(t, t) for t in team])
            options += selector(
                "Decade", "decade", [("", "All decades")] + [(n, str(n) + "s") for n in range(2020, 1949, -10)]
            )
        options += selector("Engine", "engine", [("", "All suppliers")] + [(t, t) for t in makers])
        labels = (
            "Pick a name to see every recorded season. An engine filter selects entire constructor-seasons. For mixed engine years the stats include every supplier in that row."
            if slug == "constructors"
            else "One constructor can appear under several engine names in the same season. Select a supplier to isolate its relationships."
        )
        payload = json.dumps(items, separators=(",", ":")).replace("<", "\\u003c")
        return f"""<section data-history="{slug}"><h2>{"Season records" if slug == "constructors" else "Supply map"}</h2><p>{labels}</p><div class="k-tools" hidden>{options}<button type="button" data-history-reset>Reset</button></div><div data-summary role="status"></div><div data-records></div><script type="application/json" id="entry-rows">{payload}</script>
        <noscript>Interactive filters need JavaScript. The original season records are linked below.</noscript>{credit}</section>"""
    if slug == "ford":
        ref = json.loads((DATA / "gp-2026.json").read_text(encoding="utf-8"))
        wins = [link for link, pod in ref if pod[0][1] == "red-bull"]

        def race_name(link):
            n = link.split("/")[-2]
            return {"abu-dhabi": "Abu Dhabi", "las-vegas": "Las Vegas"}.get(n, n.title())

        sources = "".join(
            f'<a class="k-line" href="https://www.formula1.com{e(link)}"> {race_name(link)} · Race classification →</a>'
            for link in wins
        )
        return (
            '<div class="k-data"><h2>Grand Prix podium finishes</h2>'
            + "".join(
                f'<div class="k-bar"><b>{label}</b><meter value="{value}" min="0" max="17">{value}</meter><strong>{value}</strong></div>'
                for label, value in [("Verstappen", 14), ("Hadjar", 3), ("Racing Bulls", 0)]
            )
            + "</div><h2>All cars by engine supplier</h2>"
            + table("Supplier|GP wins|GP podiums|Car entries|DNF|DNS|Engine¹|Sprint wins", data["manufacturers"])
            + '<p class="k-note">¹ Only retirements coded Engine. DNF includes accidents. DNS means did not start. Compare exposure before comparing counts. A customer car contributes to its supplier total.</p>'
            + credit
            + "<details><summary>Check the five Grand Prix wins</summary>"
            + sources
            + '</details><a class="k-line" href="../../../standings/">Compare season standings →</a>'
        )
    if slug == "lineage":
        menu = selector("Operation", "family", [(i, f) for i, f in enumerate(FAMILIES)])
        trees = ""
        for f, path in FAMILIES.items():
            events = "".join(
                f"<li><small>{year}</small><strong>{name}</strong><p>{e(note)}</p></li>" for year, name, note in path
            )
            trees += f"<section data-family><h2>{e(f)}</h2><ol>{events}</ol></section>"
        return f'<div data-lineage><div class="k-tools">{menu}</div><p>Follow an operating base through changes of name and owner. Red Bull owns both the Milton Keynes and Faenza branches.</p>{trees}<a href="../constructors/">Check results under each constructor identity →</a></div>'
    if slug == "economics":
        inputs = [
            ("Chassis and floor", 16),
            ("Aero surfaces", 8),
            ("Suspension and brakes", 4),
            ("Gearbox and driveline", 5),
            ("Engine package allocation", 12),
            ("Electronics and cooling", 5),
        ]
        rows = "".join(
            f'<label>{n}<span class="k-value"></span><input type="range" min="0" max="35" value="{v}" step="1" data-part></label>'
            for n, v in inputs
        )
        return f"""<section data-cost><h2>Build a hypothetical parts bill</h2><p>All sliders use fictional amounts in US$ millions. Adjust a single car’s allocation. For the cap example assume the parts are already in the base. Only extra damage and development are added.</p>
        <div class="k-cost k-tools">{rows}</div><div data-total></div>
        <h2>Room for another upgrade</h2><p>Scenario for 23 events. The $215m base cap assumes zero indexation. Assume all incremental costs below count, and eligible exclusions have already been taken.</p><div class="k-cost k-tools">
        <label>Base relevant costs<span class="k-value"></span><input type="range" min="1950" max="2150" value="2090" data-base></label><label>Extra R&amp;D<span class="k-value"></span><input type="range" min="0" max="100" value="42" data-development></label><label>Additional crash repairs<span class="k-value"></span><input type="range" min="0" max="100" value="12" data-damage></label></div>
        <div role="status"></div><button type="button" data-cost-reset>Reset scenario</button><a class="k-line" href="../../../car/checks/#cost-cap">Change event count or audit exclusions →</a></section>"""
    raise ValueError(slug)
