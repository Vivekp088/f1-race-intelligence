"""Accessible side elevation and year-specific technical rules for Tech Files."""

from hashlib import sha256

FIA25 = "https://www.fia.com/sites/default/files/documents/fia_2025_formula_1_technical_regulations_-_issue_03_-_2025-04-07.pdf"
FIA26 = "https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_21_-_2026-10-19.pdf"
PIRELLI = "https://press.pirelli.com/pirelli-reveals-2026-f1-tyres-a-fresh-logo-design-and-new-compounds/"

# Numbers are rule limits or explicitly identified references. Do not infer
# fitted section width from tread width, or shaft power from DC power.
CHANGES = [
    ("Maximum wheelbase", "3,600 mm", "3,400 mm"),
    ("Body width limit", "2,000 mm", "1,900 mm"),
    ("Minimum mass without fuel", "800 kg",
     "724 kg plus nominal tire mass. Use 726 kg plus nominal tire mass for qualifying and sprint qualifying."),
    ("Wing adjustment", "DRS opens the rear flap in permitted conditions.",
     "Front and rear flaps change position in permitted zones. Overtake changes electrical deployment separately."),
    ("Hybrid system", "MGU-K up to 120 kW, plus a turbo-linked MGU-H.",
     "No MGU-H. ERS-K has a 350 kW DC ceiling. Available power also depends on speed and mode."),
    ("Rim mounting width", "335.3 mm front · 429.3 mm rear", "315 mm front · 401.3 mm rear"),
    ("Plank after wear", "At least 9 mm at the checks", "At least 8 mm at the checks"),
]
SHARED = [
    ("Combustion engine", "1.6 L turbocharged 90° V6 with four valves per cylinder"),
    ("Transmission", "Eight forward ratios"),
    ("Wheels", "18-inch rims in AZ70 or AZ80 magnesium alloy"),
    ("Rear lights", "Three"),
    ("New plank", "10 mm thick with a tolerance of ±0.2 mm"),
]
# Place corresponding labels at the same stations on each profile. Endpoints
# are drawing coordinates. The layer keys never depend on list order in JS.
INSIDE = [
    ("Front wing", 126, 20, 70, 250), ("Cover", 209, 346, 217, 220),
    ("MGU-H + K", 566, 20, 684, 188), ("Tunnels", 564, 346, 449, 265),
    ("DRS", 873, 20, 924, 109),
]
INSIDE_26 = [
    ("Active flap", 126, 20, 121, 223), ("Open rim", 209, 346, 233, 208),
    ("MGU-K only", 566, 20, 656, 188), ("Flat floor", 564, 346, 538, 263),
    ("Active flap", 873, 20, 945, 104),
]


def airflow(next_year):
    # Side projection of two different sections. Follow the OUTER silhouette
    # and draw the inboard floor stream in its own magnified road gap.
    paths = (
        ["M0 213C87 195 126 139 209 128S339 121 410 97S510 53 583 52S748 75 837 83S937 80 1000 31",
         "M0 194C103 168 117 117 215 110S334 106 406 82S497 39 580 38S759 61 833 68S921 63 1000 16",
         "M0 233C87 214 145 148 210 144S361 135 422 113S513 66 582 65S778 97 837 97S939 95 1000 47"],
        ["M0 227C66 213 131 134 213 122S334 119 419 87S522 44 580 44S733 63 825 75S953 70 1000 34",
         "M0 206C70 191 121 120 213 107S342 99 409 75S515 29 580 29S757 51 832 61S948 55 1000 18",
         "M0 246C75 220 147 144 216 137S334 136 429 100S533 59 582 59S762 82 821 89S943 91 1000 52"],
    )[next_year]
    lower = (
        ["M0 266Q97 280 198 274C310 268 385 294 510 294H666C773 294 843 263 1000 223",
         "M0 280Q94 291 201 286C310 282 398 300 510 300H668C787 300 876 279 1000 248",
         "M0 296Q113 302 203 300C320 298 387 306 510 306H670Q874 306 1000 279"],
        ["M0 267Q112 285 210 280T377 282H605C726 282 836 252 1000 238",
         "M0 282Q100 295 211 292H605Q725 292 850 274T1000 262",
         "M0 298Q120 304 198 303H609C746 303 879 295 1000 287"],
    )[next_year]
    # The tyre contact plane and tunnel section are not the same spanwise
    # slice. A muted inboard cut line removes the wheels from this layer.
    section = ("M4 261Q135 270 240 266C317 260 380 288 510 288H664C766 288 850 253 1000 217"
               if not next_year else "M4 261Q156 277 236 273L598 275C752 275 831 248 1000 230")
    curves = []
    for kind, lines in (("outside", paths), ("under", lower)):
        for i, d in enumerate(lines):
            curves.append(f'<path class="se-{kind}" d="{d}" pathLength="1000"/>'
                          f'<path class="se-pulse se-{kind}" d="{d}" pathLength="1000" style="--offset:{-i*47}"/>')
    return f"""<g fill="none"><path d="{section}V315H0Z" fill="#081729" opacity=".92"/>
    <path d="{section}" stroke="#fee3b1" stroke-width="1.3" opacity=".72"/>
    <path d="M0 313H1000" stroke="#61718b" stroke-width="2"/>
    <g class="se-flow">{"".join(curves)}</g>
    <path d="M13 167H77l-12 -8m12 8-12 8" stroke="#73e6ff" stroke-width="3"/>
    <path d="M947 293h40l-10 -6m10 6-10 6" stroke="#ffbd70" stroke-width="3"/></g>"""


def dimensions(next_year):
    left, right, top = (233, 852, 153) if next_year else (216, 866, 151)
    return f"""<g class="se-dim" fill="none">
    <path d="M{left} 217V310M{right} 217V310M{left} 301H{right}
    M130 {top}V282M120 {top}H{left}M120 282H{left}"/>
    <path d="M{left-8} 293l16 16M{right-8} 293l16 16M124 {top+5}l12-10M124 287l12-10"/></g>"""


LAYERS = [
    (("profile-inside", INSIDE, "Two motor-generators",
      "The MGU-K recovers energy under braking. The MGU-H also recovers energy from the turbo shaft."),
     ("formula-26-inside", INSIDE_26, "One motor-generator",
      "The MGU-H is gone. The MGU-K handles recovery and drive, with a much higher electrical power limit.")),
    (("profile", [("Front wing", 135, 14, 81, 225), ("DRS", 865, 14, 919, 114),
                  ("Inlet", 165, 352, 309, 268), ("Throat", 500, 352, 535, 288),
                  ("Diffuser", 835, 352, 801, 267)], "Deep floor tunnels",
      "Air speeds up through the narrow throat and pressure drops. The diffuser widens the passage so pressure can recover."),
     ("formula-26", [("Front flap", 135, 14, 119, 220), ("Rear flap", 865, 14, 939, 105),
                     ("Deflector", 165, 352, 341, 231), ("Flat floor", 500, 352, 502, 274),
                     ("Diffuser", 835, 352, 759, 255)], "Flatter floor and active wings",
      "A deflector guides the front wheel wake. The floor still generates load, while both wings can change angle on designated straights.")),
    (("profile", [("720 mm", 130, 18, 130, 151), ("3,568 mm", 541, 346, 541, 301),
                  ("720 mm", 850, 18, 866, 151)], "3,600 mm wheelbase limit",
      "The model measures 3,568 mm between axle centers, 32 mm below the limit. Both slicks are 720 mm tall."),
     ("formula-26", [("705 mm", 130, 18, 130, 153), ("3,400 mm", 541, 346, 541, 301),
                     ("710 mm", 850, 18, 852, 154)], "3,400 mm wheelbase limit",
      "The illustration uses the full allowance. The limit falls by 200 mm, while the two drawings differ by 168 mm.")),
]


def overlay(points, extra=""):
    lines, labels = [], []
    for name, x, y, a, b in points:
        lines.append(f'<path d="M{x} {y}L{a} {b}"/><circle cx="{a}" cy="{b}" r="4.2"/>')
        labels.append(f'<b style="left:{x / 10}%;top:{y / 3.65:.3f}%">{name}</b>')
    return f"""<div class="se-marks"><svg viewBox="0 0 1000 365" aria-hidden="true">
    {extra}<g class="se-hairs">{"".join(lines)}</g></svg>{"".join(labels)}</div>"""


def comparison(plates):
    def illustration(n, year):
        name, points, headline, note = LAYERS[n][year]
        folder = plates.parent / "comparison" if year else plates
        h = sha256((folder / f"{name}.webp").read_bytes()).hexdigest()[:12]
        src = f'../../assets/evolution/{folder.name}/{name}.webp?v={h}'
        title = "Reference car" if year else "McLaren MCL39"
        season = 2025 + year
        extras = ("", airflow(year), dimensions(year))[n]
        return f"""<div class="se-car"><h4><strong>{season}</strong> {title}</h4>
        <div class="se-drawing"><img src="{src}" loading="lazy" decoding="async" width="1920" height="700"
        alt="{season} {title}, side view facing left. {labels[n]} with component labels.">
        {overlay(points, extras)}</div>
        <p><strong>{headline}</strong>{note}</p></div>"""

    labels = ("Cutaway", "Airflow", "Dimensions")
    tabs = "".join(
        f'<label><input type="radio" name="se-layer" id="se-{n}" aria-controls="se-view-{n}"'
        f'{" checked" if n == 0 else ""}><span>{label}</span></label>' for n, label in enumerate(labels)
    )
    caption = ["The 2026 profile illustrates the rules. Internal positions are approximate.",
               "The amber paths show an enlarged section under the car. They illustrate direction, not measured speed or load.",
               "Dimensions run between axle centers. The vertical labels show tire diameter. Both cars use 18-inch rims."]
    figures = []
    for n, label in enumerate(labels):
        key = '''<div class="se-legend"><span>External flow</span><span>Underfloor flow</span>
        <label><input type="checkbox" id="se-run"><span>Animate flow</span></label></div>''' if n == 1 else ""
        figures.append(f"""<figure id="se-view-{n}">{key}<div class="se-pair">
            {illustration(n, 0)}{illustration(n, 1)}
            <div class="se-swipe" hidden><input type="range" min="0" max="100" value="50"
            aria-label="Reveal 2025 car from the left" aria-describedby="se-hint-{n}">
            <span aria-hidden="true"></span></div></div>
            <figcaption><span hidden class="se-hint" id="se-hint-{n}">Drag the divider or use the arrow keys. Front axles are aligned. </span>{caption[n]}</figcaption></figure>""")
    figs = "".join(figures)

    rows = "".join(
        f'<tr><th scope="row">{label}</th><td>{a}</td><td>{b}</td></tr>' for label, a, b in CHANGES
    )
    shared = "".join(f'<div><dt>{label}</dt><dd>{value}</dd></div>' for label, value in SHARED)
    return f"""<section id="season-rules" tabindex="-1" aria-labelledby="se-title">
    <div class="se-intro"><div><p>FIA technical regulations</p><h2 id="se-title">2025 vs 2026</h2></div>
    <a href="../../car/blueprint/">MCL39 blueprint</a></div>
    <div class="se-plate">
    <div class="se-bar"><fieldset><legend class="k-sr">Car illustration</legend>{tabs}</fieldset>
    <button type="button" id="se-wipe" aria-pressed="false" hidden><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v20m-3-6-5-4 5-4m6 0 5 4-5 4"/></svg>Overlay</button></div>
    {figs}</div>
    <div class="se-stats">
    <p><strong>200 mm shorter</strong>Maximum wheelbase</p>
    <p><strong>100 mm narrower</strong>Body width limit</p>
    <p><strong>Two active wings</strong>Front and rear flaps</p></div>
    <h3>What changed</h3>
    <table class="se-table"><caption class="k-sr">FIA technical limits compared by season</caption>
    <thead><tr><th scope="col">Specification</th><th scope="col">2025</th><th scope="col">2026</th></tr></thead>
    <tbody>{rows}</tbody></table>
    <div class="se-notes"><p>The body width limit excludes tires, rims and specified wheel hardware. Minimum mass can increase for heat hazards. The FIA determines nominal tire mass from new dry tires.</p>
    <p>Mounting width measures the rim. Pirelli reduced tread width separately by 25 mm at the front and 30 mm at the rear for 2026.</p></div>
    <h3>What stayed the same</h3><dl>{shared}</dl>
    <details class="se-sources"><summary>Rules, drawing credits and references</summary>
    <p><a href="{FIA25}">FIA 2025 technical regulations · Issue 3</a> · Articles 3.4, 3.5.9, 3.10.10, 4, 5, 9.7, 10.7–10.8, 14.3 and RV-PLANK.</p>
    <p><a href="{FIA26}">FIA 2026 technical regulations · Section C, Issue 21</a> · C2.3, C3.6, C3.10.10, C3.11.6, C4, C5, C9.6, C10.7 and C14.3.</p>
    <p><a href="{PIRELLI}">Pirelli tire changes</a> · <a href="https://www.formula1.com/en/latest/article/gallery-check-out-every-angle-of-the-2026-f1-car.3W738wJViWXa3NVDNHSEaQ">Formula 1’s 2026 gallery</a></p>
    <p>The two profiles are adapted from shunqi’s MCL39 by LibreCorsa and Race Intelligence. The second is a rules illustration with redrawn wings, open wheels, a flatter floor and resized wheelbase. It is not a team model. <a href="https://www.formula1.com/en/latest/article/from-smaller-cars-to-a-bigger-budget-cap-12-rule-changes-you-need-to-know-about-in.56uUTFhB0z5j3iZfhC0rGP">Formula 1’s guide to the changes</a>.
    <a href="../../assets/evolution/LICENSES.txt">Model credits</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>
    <p>Visual references · <a href="https://www.formuladream.app/blog/anatomy-of-an-f1-car">Formula Dream</a> ·
    <a href="https://formula1dashboard.com/post/a-deep-dive-into-the-components-of-a-modern-formula-1-car/">Formula 1 Dashboard</a> ·
    <a href="https://www.opticaldreamsoft.com/formula-1-2026">Optical Dream Soft</a></p></details></section>"""
