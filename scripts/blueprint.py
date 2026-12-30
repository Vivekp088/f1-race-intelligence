"""Static MCL39 drafting sheet. All diagrams work with JavaScript and WebGL off."""

from hashlib import sha256
from html import escape
import json
from pathlib import Path

PLATES = Path(__file__).resolve().parents[1] / "site/assets/evolution/plates"

# Figure, label, system context, related case,
# guide label, working principle, detail to find and a concrete trade-off.
FIGURES = [
    (
        "front",
        "Front wing",
        "Aerodynamics",
        "wake",
        "Follow the wake",
        "The mainplane and flaps turn the air upward. The reaction pushes the nose down. The front wing also sets up the flow that reaches the front tires and the floor.",
        "Trace the narrow slots between the elements. Air through a slot helps the flow stay attached to the next flap as it turns.",
        "Adding front flap angle can sharpen turn-in. Go too far and the flow can separate, or the extra front grip can leave the rear short of grip.",
    ),
    (
        "suspension",
        "Suspension",
        "Front pullrod",
        "alignment",
        "Explore wheel alignment",
        "Two wishbones locate the upright. When the front wheel rises, a diagonal pullrod works in tension and rotates a rocker inside the chassis. The rocker loads a torsion bar and damper.",
        "Follow the diagonal from high on the upright toward the low inboard mount. The steering link has a different job. It turns the upright to change the wheel’s heading.",
        "The front layout keeps much of the hardware low. Access is tighter for mechanics. At the rear the MCL39 uses a pushrod instead.",
    ),
    (
        "controls",
        "Steering wheel",
        "Driver controls",
        "controls",
        "Study the driver’s hands",
        "The column sends steering input to the rack. A paddle pull sends a separate electrical request for a gear change. Hydraulic actuators do the mechanical work in the gearbox.",
        "Find the paddles behind the grips, the display in the center and the shift lights along the top. These control positions are illustrative.",
        "A driver needs to change settings without letting go. More controls can reduce menu steps, but similar switches are harder to distinguish through gloves.",
    ),
    (
        "halo",
        "Halo",
        "Cockpit protection",
        "safety",
        "Study driver protection",
        "The halo provides a load path around the driver’s head. The front pillar and rear mounts pass forces into reinforced points on the survival cell.",
        "Trace both sides of the hoop back to the cockpit rim. The padded head restraint sits inside that structure and supports the helmet separately.",
        "The central support occupies part of the driver’s sight line. The shape around the halo also changes the flow toward the air intake behind the driver.",
    ),
    (
        "engine",
        "Power unit",
        "1.6 L · 90° V6",
        "hybrid",
        "Explore hybrid power",
        "Six cylinders turn a common crankshaft. Exhaust gas drives a turbine, which shares a shaft with the compressor. This lets the engine draw in a denser charge of air.",
        "Count the three exhaust runners on each bank and follow them to the turbine. The six cylinders share 24 valves in the 2025 specification.",
        "Compressing the intake air raises its temperature. Cooling it improves density, but the extra radiator and pipework need space and airflow.",
    ),
    (
        "rear",
        "Rear wing",
        "Drag reduction",
        "mini-drs",
        "Read the wing case study",
        "The fixed mainplane and upper flap create rear downforce. Opening the upper flap under the 2025 DRS rules reduces drag and also reduces rear aerodynamic load.",
        "Find the gap above the mainplane. The upper flap changes angle. The lower beam wing remains a separate surface above the diffuser.",
        "On a straight, lower drag helps acceleration. Under braking and in fast turns, the driver needs the rear load back for stability.",
    ),
    (
        "slick",
        "Wheel & tire",
        "18-inch rim",
        "wheels",
        "Examine wheel design",
        "The tire carries the load through a changing contact patch. The carcass deforms under acceleration, cornering and braking. The magnesium rim locates the tire on the hub.",
        "The 18-inch figure describes the rim diameter at the tire bead. The outside of the mounted tire is larger. The flat cover sits outboard of the rim.",
        "A pressure change alters deflection and heat generation. A surface temperature reading alone cannot tell you the temperature through the carcass.",
    ),
    (
        "brake",
        "Carbon brakes",
        "Six-piston caliper",
        "brake-duct",
        "Trace brake cooling",
        "Hydraulic pressure pushes three pistons on each side of the caliper. The pads clamp the carbon disc. Friction converts the wheel’s rotational energy into heat.",
        "Follow the load from the rotating disc through the bell to the hub. The caliper stays on the upright. Air moves through passages in the disc. The drawing simplifies the vent count.",
        "A larger inlet can cool the disc and caliper on a hard-braking circuit. Too much cooling on a long straight can leave the brakes cold for the next stop.",
    ),
    (
        "tub",
        "Survival cell",
        "Composite chassis",
        "loads",
        "Trace the loads",
        "The carbon composite tub surrounds the driver and supports the front suspension. The seat fits inside the shell. A separate front impact structure attaches ahead of it.",
        "Compare the open cockpit with the narrower section around the driver’s feet. Loads from the wishbones enter through local reinforced fittings.",
        "Adding material everywhere costs mass. Engineers orient and reinforce the laminate along the load paths and around openings where stresses concentrate.",
    ),
    (
        "cooling",
        "Cooling",
        "Sidepod radiator",
        "cooling",
        "Follow the cooling circuit",
        "Hot fluid passes through narrow tubes. Thin fins spread the heat into the airstream. Inlet pressure and outlet pressure together drive air through the core.",
        "Follow the two headers along the edges of the core. Separate circuits on the real car manage charge air, oil, water and hybrid-system temperatures.",
        "Opening the exits can help in traffic or hot weather. It also changes the air reaching the rear of the car, so cooling and aerodynamic performance are tuned together.",
    ),
    (
        "hybrid",
        "Hybrid system",
        "MGU-K · 120 kW",
        "hybrid",
        "Review energy recovery",
        "Under braking, the MGU-K can turn shaft power into electrical energy. Under acceleration it reverses that process. The 2025 MGU-H also exchanges energy with the turbo shaft.",
        "Find the low rectangular energy store, its leads and the cylindrical MGU-K. The 120 kW limit describes power. Megajoules measure how much energy passes through the system.",
        "At a constant 120 kW, using 1 MJ would take about 8.3 seconds before losses. A team has to decide where on the lap that energy will save the most time.",
    ),
    (
        "gearbox",
        "Gearbox",
        "Eight forward ratios",
        "differential",
        "Explore the differential",
        "Each gear pair gives a different ratio between shaft speeds. The selected ratio determines how much torque multiplication reaches the differential, which drives the rear wheels.",
        "Trace the rows of gears to the differential. The two output shafts can rotate at different speeds when the outside wheel travels farther through a corner.",
        "A shorter ratio gives more wheel torque for the same engine torque. It also reaches the engine speed limit sooner. Gear sizes here illustrate the principle.",
    ),
]


LANDMARKS = {
    "front": [("front-tip-r", "Endplate"), ("front-upper", "Upper flaps"), ("front-main", "Mainplane")],
    "suspension": [("rod-lf", "Pullrod"), ("upper-lf", "Upper wishbone"), ("upright-lf", "Upright")],
    "controls": [("paddle-l", "Paddle"), ("display", "Display"), ("dial", "Dials")],
    "halo": [("pillar", "Front pillar"), ("halo", "Halo hoop")],
    "engine": [("head-r", "Cylinder head"), ("turbine", "Turbine"), ("exhaust-l", "Exhaust runners")],
    "rear": [("pylon", "Support"), ("drs", "DRS flap"), ("beam", "Beam wing")],
    "slick": [("tyre-lf", "Slick"), ("cover-lf", "Wheel cover"), ("nut-lf", "Wheel nut")],
    "brake": [("hub-lf", "Hub"), ("caliper-lf", "Caliper"), ("rotor-lf", "Disc")],
    "tub": [("cell", "Carbon tub"), ("headrest", "Headrest"), ("seat", "Seat")],
    "cooling": [("cooler-l", "Radiator"), ("lines-l", "Pipes")],
    "hybrid": [("bus", "Leads"), ("mgu-k", "MGU-K"), ("battery", "Battery")],
    "gearbox": [("gear-1", "First gear"), ("gear-8", "Eighth gear"), ("diff", "Differential")],
}


def drawing():
    coords = json.loads((PLATES / "anchors.json").read_text())

    def image(name):
        path = PLATES / (name + ".webp")
        return f"../../assets/evolution/plates/{name}.webp?v={sha256(path.read_bytes()).hexdigest()[:12]}"

    def lead(i, point):
        x, y = point[0] * 12, point[1] * 4.375 + 42
        start = (i % 6) * 200 + 100
        edge, lane, direction = (0, 21, 1) if i < 6 else (521.5, 500, -1)
        elbow = y - direction * min(52, 0.48 * abs(y - lane))
        return f'''<g data-point="{i}"><path d="M{start} {edge}V{lane}L{x:.1f} {elbow:.1f}V{y:.1f}"/>
        <circle cx="{x:.1f}" cy="{y:.1f}" r="4.7"/>
        <text x="{start}" y="{edge - 25 * direction}" text-anchor="middle" dominant-baseline="middle">{i + 1:02d}</text></g>'''

    labels, notes, drawings = [], [], []
    for i, (slug, title, tag, topic, read, action, look, trade) in enumerate(FIGURES):
        name = escape(title)
        num = f"{i + 1:02d}"
        src = image(slug)
        labels.append(f'''<a href="#{slug}" data-fig="{i}"><img width="760" height="420" src="{src}" alt="">
        <span><b>{num}</b> {name}</span></a>''')
        dots, links = [], []
        for j, (part, label) in enumerate(LANDMARKS[slug]):
            key = "ABC"[j]
            x, y = coords[slug][part]
            tx, ty = [(49, 80), (711, 70), (711, 354)][j]
            stop = tx + (52 if not j else -52)
            dots.append(f'''<g><path d="M{tx} {ty}H{stop}L{x} {y}"/><circle cx="{x}" cy="{y}" r="7"/>
            <circle cx="{tx}" cy="{ty}" r="32"/><text x="{tx}" y="{ty + 1}" text-anchor="middle" dominant-baseline="central">{key}</text></g>''')
            links.append(
                f'<a href="../?piece={part}#assembly"><b>{key}</b>{escape(label)} <i aria-hidden="true">↗</i></a>'
            )
        notes.append(f'''<article id="{slug}" class="fig-note" data-id="{i}" tabindex="-1">
        <div class="fig-assembly"><div class="fig-art"><div class="fig-detail"><img width="760" height="420" src="{src}" loading="lazy" alt="{name} in isolation">
        <svg aria-hidden="true" viewBox="0 0 760 420">{"".join(dots)}</svg></div>
        <span>FIG. {num} &nbsp; / &nbsp; {tag}</span></div>
        <nav class="fig-lookup" aria-label="Inspect {name} in 3D"><strong>Isolate a part in 3D</strong>{"".join(links)}</nav></div>
        <div class="fig-text"><h3>{name}</h3><p>{action}</p><h4>Look closer</h4><p>{look}</p>
        <h4>Engineering trade-off</h4><p>{trade}</p><nav aria-label="{name} resources">
        <a href="../../learn/engineering/{topic}/">{read} →</a></nav></div></article>''')
    for key, desc in [
        ("cutaway", "Three-quarter cutaway with mechanical systems picked out in amber"),
        ("profile", "Left side elevation"),
        ("plan", "Plan view from above"),
    ]:
        leaders = "".join(lead(i, pt) for i, pt in enumerate(coords[key]))
        drawings.append(f'''<div class="fig-view" data-projection="{key}">
        <img src="{image(key)}" width="2688" height="980" alt="{desc} of the McLaren MCL39" {'fetchpriority="high"' if key == "cutaway" else 'loading="lazy"'}>
        <svg aria-hidden="true" viewBox="0 0 1200 521.5">{leaders}</svg></div>''')
    return f'''<article class="mcl-sheet">
    <header class="draft-head"><div><p>2025 &nbsp; / &nbsp; McLaren MCL39</p><h1>Technical blueprint</h1></div>
    <nav aria-label="Blueprint resources"><a href="parts/">All 137 parts →</a></nav></header>
    <div class="draft-bar"><span>Select a labeled assembly to see how it works.</span>
    <div hidden id="projections" role="group" aria-label="Drawing view">
    <button type="button" data-proj="cutaway" aria-pressed="true">Cutaway</button>
    <button type="button" data-proj="profile" aria-pressed="false">Side</button>
    <button type="button" data-proj="plan" aria-pressed="false">Top</button></div></div>
    <section class="fig-board" aria-label="Component drawings">
    <div class="fig-rail">{"".join(labels[:6])}</div>
    <div class="fig-car">{"".join(drawings)}</div>
    <div class="fig-rail">{"".join(labels[6:])}</div>
    <div class="fig-key"><span>MCL39 &nbsp; / &nbsp; 2025</span><span>Illustrative internals · Not to scale</span></div></section>
    <div class="fig-attribution">MCL39 by shunqi · Wheel by DeX · Adapted by LibreCorsa and Race Intelligence ·
    Exterior and derived drawings under CC BY 4.0 · creativecommons.org/licenses/by/4.0/ ·
    <a href="https://github.com/librecorsa/librecorsa/blob/main/CREDITS.md">Source credits</a></div>
    <section id="figures"><h2>Inside the car</h2>{"".join(notes)}</section>
    <div class="fig-ends"><figure><img alt="Front view showing the wing span and halo pillar" src="{image("nose-view")}" loading="lazy" width="1260" height="720"><figcaption>Front elevation</figcaption></figure>
    <figure><img alt="Rear view showing the beam wing and diffuser" src="{image("tail-view")}" loading="lazy" width="1260" height="720"><figcaption>Rear elevation</figcaption></figure>
    <div><h2>Reading the drawing</h2><p>Use the front view to compare the wing to the width of the tires. At the rear, look for the diffuser opening below the beam wing.</p>
    <p>Blue traces the body in the cutaway. Amber picks out the brakes, cooling and powertrain. Internal positions, shapes and separation paths are illustrative. The views use independent scales.</p>
    <p><a href="../">Return to the car explorer</a></p>
    <button type="button" id="plotPrint" hidden>Print drawing</button></div></div>
    <details class="fig-sources"><summary>Specifications, drawing method and credits</summary>
    <p>Orthographic projections of the licensed exterior with original teaching assemblies. We projected the geometry, traced surface edges and registered the callouts against the same model coordinates. These are educational drawings, not factory CAD.</p>
    <p><a href="https://www.mclaren.com/racing/formula-1/2025/mcl39-technical-specification/">McLaren Racing · 2025 specification</a> ·
    <a href="https://www.brembo.com/en/motorsport/formula1/f1-brake-ventilation">Brembo · Brake ventilation</a> ·
    <a href="https://www.formula1.com/en/latest/article/f1-explains-downforce-and-why-f1-cars-have-wings-with-mclaren-aero.10xj8CJPz8s7CmwfoyWmCU">Formula 1 · Wing design</a></p>
    <p><a href="https://sketchfab.com/3d-models/f1-2025-mclaren-mcl39-c6194270002b401bb25be7e35ab56e34">MCL39 by shunqi</a> ·
    <a href="https://skfb.ly/pKNCK">Wheel by DeX</a> ·
    <a href="https://github.com/librecorsa/librecorsa/blob/main/CREDITS.md">LibreCorsa adaptations</a> ·
    <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <a href="../../assets/evolution/LICENSES.txt">Full credits and modifications</a></p></details>
    <dialog id="fig-reader" aria-labelledby="fig-label"><div class="fig-actions">
    <span id="fig-label" aria-live="polite"></span><button data-step="-1" type="button">Previous</button>
    <button data-step="1" type="button">Next</button><button id="fig-close" autofocus type="button">Close</button></div>
    <div id="fig-slot"></div></dialog>
    </article>'''


def component_index():
    import re
    if __package__:
        from .component_notes import SYSTEMS, NOTES
    else:
        from component_notes import SYSTEMS, NOTES

    parts = json.loads(Path(__file__).with_name("component-positions.json").read_bytes())
    assert len({x["id"] for x in parts}) == len(parts) == 137
    figures = {slug: title for slug, title, *_ in FIGURES}
    links, cards, options = [], [], []
    plan = sha256((PLATES / "plan.webp").read_bytes()).hexdigest()[:12]
    for group, (name, slug) in SYSTEMS.items():
        options.append(f'<option value="{group}">{name}</option>')
        pieces = [v for v in parts if v["system"] == group]
        for item in sorted(pieces, key=lambda item: (item["id"] != "front-main", item["name"])):
            ident = item["id"]
            label = escape(item["name"])
            kind = re.sub(r"-(?:[lr][fr]?|[1-8])$", "", ident)
            if kind == "rod":
                kind = "pullrod" if ident.endswith("f") else "pushrod"
            elif kind == "steer":
                kind = "steering" if ident.endswith("f") else "toe"
            note = escape(NOTES[kind])
            x, y = item["x"], item["y"]
            assert 0 < x < 100 and 0 < y < 100
            pos = ("Front" if x < 35 else "Rear" if x > 68 else "Mid-car")
            pos += (" · Left" if y > 55 else " · Right" if y < 45 else " · Center")
            art = PLATES.parent / "components" / (ident + ".webp")
            src = f'../../../assets/evolution/components/{ident}.webp?v={sha256(art.read_bytes()).hexdigest()[:12]}'
            number = f"{len(links) + 1:03d}"
            links.append(f'<a data-system="{group}" href="#part-{ident}"><b>{number}</b>{label}</a>')
            if ident.startswith("rear-") or ident in ("pylon", "drs", "beam"):
                parent = "rear"
            elif ident in ("skids","plank"):
                parent = None
            elif group == "cell" and ident in ("body", "fin", "nose"):
                parent = "front" if ident == "nose" else "tub"
            else:
                parent = slug
            cards.append(f"""<article id="part-{ident}" class="pi-card" tabindex="-1" aria-label="{label}">
            <div class="pi-drawing"><img src="{src}" loading="lazy" decoding="async" alt="Isolated drawing of {label.lower()}" width="640" height="360">
            <span>{number} &nbsp; / &nbsp; {name}</span></div>
            <div class="pi-copy"><h2>{label}</h2><p class="pi-size">Model bounds · {" × ".join(map(str,item["mm"]))} mm<br><small>Length × width × height · illustrative</small></p><p>{note}</p>
            <div class="pi-map"><img src="../../../assets/evolution/plates/plan.webp?v={plan}" width="2688" height="980" alt="" loading="lazy">
            <svg viewBox="0 0 2688 980" aria-hidden="true"><circle cx="{x*26.88:.1f}" cy="{y*9.8:.1f}" r="69"/><circle cx="{x*26.88:.1f}" cy="{y*9.8:.1f}" r="21"/></svg>
            <span>Top view &nbsp; / &nbsp; {pos}</span></div>
            <div class="pi-links"><a href="../{f'#{parent}' if parent else ''}">{escape(figures[parent]) if parent else 'Whole car'} drawing</a>
            <a href="../../?piece={ident}#assembly">Inspect in 3D ↗</a></div></div></article>""")
    assert len(cards) == len(parts)
    return f"""<section class="mcl-sheet pi-index">
    <header class="draft-head"><div><p>2025 &nbsp; / &nbsp; McLaren MCL39</p><h1>Parts index</h1></div>
    <nav aria-label="Drawing resources"><a href="../">← Blueprint</a></nav></header>
    <div class="pi-tools" hidden><label>Find a part<input type="search" id="pi-search" placeholder="Try caliper, rear wing or MGU-K" autocomplete="off" maxlength="80"></label>
    <label>System<select id="pi-filter"><option value="">All 11 systems</option>{"".join(options)}</select></label>
    <output id="pi-count" aria-live="polite">137 parts</output><button id="pi-prev" type="button">Previous</button><button id="pi-next" type="button">Next</button></div>
    <div class="pi-body"><nav aria-label="Component drawings" id="pi-list">{"".join(links)}</nav>
    <div id="pi-pages"><div hidden id="pi-empty"><p>No matching parts. Try another name or system.</p><button type="button">Clear filters</button></div>{"".join(cards)}</div></div>
    <p class="pi-note">The marker shows the approximate center of each part from above. Dimensions describe the model in its assembled orientation, excluding tire lettering. They are estimates, not factory drawings. Drawings use independent scales. Internal geometry is illustrative.</p>
    <p class="pi-note">MCL39 by shunqi · Wheel by DeX · Adapted by LibreCorsa and Race Intelligence · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <a href="../../../assets/evolution/LICENSES.txt">Full credits</a> · <a href="https://www.mclaren.com/racing/formula-1/2025/mcl39-technical-specification/">McLaren specification</a> · <a href="https://www.brembo.com/en/motorsport/formula1/f1-brake-ventilation">Brembo brake ventilation</a></p>
    </section>"""
