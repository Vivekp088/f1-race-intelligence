"""Flat, labeled assembly references for Tech Files. No runtime model dependency."""

from functools import lru_cache
from hashlib import sha256
from html import escape
import json

if __package__:
    from .blueprint import FIGURES, LANDMARKS, PLATES
else:
    from blueprint import FIGURES, LANDMARKS, PLATES

# Keep the example and the modern reference distinct. These drawings can
# locate a part on the MCL39, never reconstruct a past team's mechanism.
NOTES = {
    "das": (
        "suspension",
        "Follow the steering link to the upright. The link turns the wheel, while the wishbone locates it. The W11’s extra steering movement appears in the diagram.",
    ),
    "f-duct": (
        "rear",
        "Find the slot between the mainplane and the flap. On the 2010 car a jet disturbed the airflow over a fixed flap. The 2025 wing shown here changes the gap by moving the flap.",
    ),
    "sf26-vane": (
        "engine",
        "Trace the runners from the cylinder head to the turbine. The Ferrari vane sits farther downstream, in the gas leaving the tailpipe.",
    ),
    "blown-floor": (
        "engine",
        "Each bank feeds hot pulses into the exhaust. Their energy depends on engine operation, which explains the challenge of maintaining flow at the diffuser when the driver lifts.",
    ),
    "renault": (
        "engine",
        "Follow the pipes away from the cylinder head. Renault’s early exit put hot plumbing close to the sidepod, so protecting the surrounding bodywork became part of the design.",
    ),
    "rb6": (
        "engine",
        "The RB6 used a naturally aspirated engine. Its exhaust could feed the floor directly. Compare that path with the turbine that extracts energy from the exhaust here.",
    ),
    "macarena": (
        "rear",
        "Look at the clearance above the mainplane. A flap that turns over needs room along its entire arc. Compare Ferrari’s motion in the diagram with the much smaller opening on this earlier wing.",
    ),
    "rb22": (
        "rear",
        "Start at the narrow gap below the flap. Reversing its rotation changes which edge comes closest to the mainplane. This earlier wing gives you the two surfaces to compare.",
    ),
    "flex": (
        "front",
        "Use the center of the wing as a reference and follow a flap toward the endplate. The same load can produce different deflections at the root and at the tip.",
    ),
    "mini-drs": (
        "rear",
        "Trace the slot toward the outer ends. Local deflection there can change the gap even when the middle of the flap barely moves. This drawing identifies the surfaces. Actual deflection requires measurement.",
    ),
    "halo-fins": (
        "halo",
        "Air meets the central pillar, then passes around the hoop toward the airbox. Small fairings can shape that flow while the structural tube carries the impact load.",
    ),
    "monkey-seat": (
        "rear",
        "Use the space between the beam wing and the mainplane to orient yourself. Earlier cars placed a small extra surface near the exhaust in this region. It is absent on this wing.",
    ),
    "twin": (
        "tub",
        "Find the driver’s seat inside the carbon shell. Lotus separated the structure surrounding the driver from an outer structure carrying aerodynamic loads. This car has a conventional survival cell.",
    ),
    "fan": (
        "cooling",
        "The pipes carry coolant while air crosses the radiator core. The Brabham fan drew air through a radiator and from beneath the floor. Only the cooling circuit is shown here.",
    ),
    "p34": (
        "slick",
        "Compare the tire’s outer diameter with the rim inside it. Tyrrell used two pairs of small front tires to reduce the area exposed above the nose while keeping four contact patches.",
    ),
    "brake-steer": (
        "brake",
        "The pads clamp the disc. Applying that force to only one rear wheel gives the car a turning moment. This front corner shows how the clamp works.",
    ),
    "active": (
        "suspension",
        "Follow the pullrod inboard from the upright. This mechanical path turns wheel travel into suspension motion. Active systems use actuators to control the body’s attitude.",
    ),
    "traction": (
        "gearbox",
        "The differential passes torque to both rear wheels. When a driven tire spins, reducing engine torque upstream can bring its speed back toward road speed.",
    ),
    "launch": (
        "gearbox",
        "Start with first gear. Its large torque multiplication makes the clutch release critical. A small rise in transmitted torque can use up the grip available at the rear tires.",
    ),
    "fuel": (
        "engine",
        "Locate the cylinder head, where fuel enters the combustion chamber. The flow meter measures fuel upstream. A drawing of the engine cannot establish how much fuel passed the meter.",
    ),
    "oil": (
        "engine",
        "Oil lubricates the moving parts in the block. Fuel burns in the cylinders. The engineering question is how much lubricant crosses from one region into the other.",
    ),
    "brake-duct": (
        "brake",
        "Start at the pads, where friction heats the disc. Cooling air must pass through the hot assembly and escape. Heat that stays in the wheel can change tire pressure.",
    ),
    "hybrid": (
        "hybrid",
        "Under braking, follow energy from the MGU-K through the electrical connection to the battery. Under acceleration, trace the same path in reverse. Power electronics manage both directions.",
    ),
    "active-aero": (
        "rear",
        "Identify the upper flap and the mainplane. In 2025 the rear flap opened for DRS. The 2026 rules also allow changes at the front, so both ends affect the balance.",
    ),
    "alignment": (
        "suspension",
        "Follow the steering link to see how toe changes in plan view. The wishbones locate the upright and influence how camber changes as the wheel rises.",
    ),
    "wheels": (
        "slick",
        "The single nut clamps the wheel to the hub. Tethers have a separate job. They restrain the wheel assembly if the suspension breaks and are shown in the diagram.",
    ),
    "differential": (
        "gearbox",
        "Trace torque from the selected gear to the differential. Its two outputs let the outside wheel cover a longer path in the same time as the inside wheel.",
    ),
    "cooling": (
        "cooling",
        "Trace the pipes into the radiator. During preparation, external equipment can circulate warm fluid before the engine turns. On track, airflow through the core removes excess heat.",
    ),
    "wake": (
        "front",
        "Read the wing from the mainplane to the upper flaps. A disturbed inlet flow changes how much each element can turn the air, so the following car can lose front grip.",
    ),
    "balance": (
        "brake",
        "Clamp force at the disc creates braking torque. The front tires also need grip to steer. Too much front braking can leave too little grip to turn into the corner.",
    ),
    "loads": (
        "tub",
        "When the car changes direction, the seat supports the torso and the headrest limits head movement. These loads travel into the survival cell.",
    ),
    "pit-stop": (
        "slick",
        "The gun engages the central nut. The tire crew can remove the entire wheel once it releases. The new wheel must sit squarely on the hub before the nut is tightened.",
    ),
    "controls": (
        "controls",
        "Find the paddle behind the grip. A driver can request a shift without letting go, check the gear on the display and adjust a setting with a rotary dial.",
    ),
    "signals": (
        "controls",
        "A paddle sends a request from the driver. The display sends information back. Compare that local loop with the separate telemetry path to the pit wall.",
    ),
    "safety": (
        "halo",
        "Trace the hoop toward its rear mounts and the front pillar. They transfer force into the cockpit structure while keeping a space around the driver’s helmet.",
    ),
}

# For some lessons a different cut through the same assembly teaches more.
STEERING = [("steer-lf", "Steering link"), ("upper-lf", "Wishbone"), ("upright-lf", "Upright")]
SLOT = [("rear-main", "Mainplane"), ("drs", "Upper flap"), ("beam", "Beam wing")]
CLAMP = [("rotor-lf", "Disc"), ("caliper-lf", "Caliper"), ("pads-lf", "Pads")]
POINTS = {
    "das": STEERING,
    "alignment": STEERING,
    "oil": [("head-r", "Head"), ("bank-l", "Cylinders"), ("block", "Block")],
    **dict.fromkeys(("f-duct", "macarena", "rb22", "mini-drs", "active-aero", "monkey-seat"), SLOT),
    **dict.fromkeys(("brake-steer", "brake-duct", "balance"), CLAMP),
}

COVERS = {
    "ideas": "rear",
    "aero": "front",
    "garage": "controls",
    "dynamics": "suspension",
    "race": "slick",
    "power": "engine",
    "rules": "halo",
}
TITLES = {row[0]: row[1] for row in FIGURES}


@lru_cache(maxsize=1)
def anchors():
    return json.loads((PLATES / "anchors.json").read_bytes())


@lru_cache(maxsize=None)
def asset(name):
    version = sha256((PLATES / (name + ".webp")).read_bytes()).hexdigest()[:12]
    return f"assets/evolution/plates/{name}.webp?v={version}"


def credits(prefix):
    return f'<a href="{prefix}assets/evolution/LICENSES.txt">Drawing credits · CC BY 4.0</a>'


def cover(key):
    if key == "teams":
        # Decorative isometric stacks. Numerical comparisons live on the data pages.
        blocks = []
        for i, height in enumerate((68, 119, 83, 145)):
            blocks.append(f"""<g transform="translate({68 + i * 60} {175 - i * 4})">
            <path d="M0 0l-21 -10v-{height}l21 -10 21 10v{height}Z" fill="#173f64"/>
            <path d="M-21 -{height + 10}l21 10 21 -10M0 -{height}V0" fill="none"/></g>""")
        art = f"""<svg viewBox="0 0 320 210" fill="none" stroke="#d7f3ff" stroke-width="1.7">
        <path d="M21 190L300 170 M32 178V38 M285 158V28" stroke-dasharray="4 5"/>
        {"".join(blocks)}<path d="M35 84L120 31L187 74L245 9" stroke="#ffbd69" stroke-width="4"/></svg>"""
    else:
        name = COVERS[key]
        art = f'<img width="760" height="420" src="../../{asset(name)}" alt="">'
    return f'<span class="k-glyph tf-cover" aria-hidden="true">{art}</span>'


def reference(slug):
    """Leaders and their destinations share the same source of truth as the parts index."""
    name, note = NOTES[slug]
    title = escape(TITLES[name])
    markers, links = [], []
    for i, (part, label) in enumerate(POINTS.get(slug, LANDMARKS[name])):
        x, y = anchors()[name][part]
        key = "ABC"[i]
        tx, ty = [(49, 78), (711, 71), (711, 353)][i]
        stop = tx + (55 if i == 0 else -55)
        # Run the leader outside the car if it would cross another anchor.
        elbow = f"H{stop}"
        if part == "rear-main":
            elbow = "V195H161"
        if part == "rotor-lf":
            elbow = "V243H165"
        if part == "drs":
            elbow = "H565L532 43H485"
        if part == "nut-lf":
            elbow = "H625"
        url = f"../../../car/blueprint/parts/#part-{part}"
        # These larger hit areas duplicate the named links below for pointer
        # users. Only the text links belong in the keyboard tab order.
        markers.append(f"""<g><path d="M{tx} {ty}{elbow}L{x} {y}"/>
        <circle cx="{x}" cy="{y}" r="7"/><a href="{url}" tabindex="-1" aria-label="{escape(label)}"><circle cx="{tx}" cy="{ty}" r="45" class="tf-hit"/><circle cx="{tx}" cy="{ty}" r="31"/>
        <text x="{tx}" y="{ty}" text-anchor="middle" dominant-baseline="central">{key}</text></a></g>""")
        links.append(f'<a href="{url}"><b>{key}</b> {escape(label)}</a>')
    return f"""<div id="tf-plate" class="tf-plate">
    <div class="tf-paper"><div class="tf-spec"><strong>{title}</strong> <span>2025 MCL39 reference</span></div>
    <div class="tf-drawing"><img width="760" height="420" fetchpriority="low" src="../../../{asset(name)}"
    alt="{title} assembly on the 2025 McLaren MCL39. Labeled parts are listed below.">
    <svg viewBox="0 0 760 420" aria-hidden="true">{"".join(markers)}</svg></div></div>
    <nav class="tf-key" aria-label="Open a labeled part in the blueprint index">{"".join(links)}</nav>
    <p>{escape(note)}</p>
    <div class="tf-source"><a href="../../../car/blueprint/#{name}">Full blueprint →</a>{credits("../../../")}</div></div>"""


# Keep this as a section through one flow path. The 2009 upper passage
# cannot be inferred from the 2025 exterior mesh.
SECTIONS = {
    "venturi": "Read from left to right. At the throat the gap to the road is smallest. Air speeds up here. The diffuser widens the passage gradually so pressure can recover before the air leaves the car.",
    "double": "Follow the amber path through the opening above the floor. This second passage lets more air expand toward the rear. The blue path still uses the lower ramp, so the two outlets work together.",
}


def floor_section(slug):
    upper = slug == "double"
    title = "Two diffuser decks" if upper else "Venturi tunnel"
    split = (
        """
        <path d="M330 185L393 170Q490 62 636 60L636 72Q505 78 427 166L355 195Z" fill="url(#section-ink)" stroke="#d8efff" stroke-width="2"/>
        <path d="M257 224C350 224 351 198 388 176Q457 135 605 99" class="tf-upper" marker-end="url(#flow-top)"/>
        <text x="321" y="61" text-anchor="middle">Upper outlet</text>
        <path d="M343 73H452L519 122" stroke="#ffc375" stroke-width="2"/>"""
        if upper
        else """
        <path d="M310 195L407 191" stroke="#d8efff" stroke-width="14"/>
        <text x="317" y="61" text-anchor="middle">Throat</text>
        <path d="M321 76V180 M375 211V263 M365 218L375 208L385 218 M365 254L375 264L385 254" stroke="#ffc375" stroke-width="2.5"/>"""
    )
    outlet = "Lower outlet" if upper else "Diffuser"
    return f"""<div id="tf-plate" class="tf-plate">
    <div class="tf-paper"><div class="tf-spec"><strong>{title}</strong> <span>Side section</span></div>
    <svg class="tf-floor" viewBox="0 0 680 365" role="img" aria-label="{title}. {SECTIONS[slug]}" fill="none">
    <defs>
      <pattern id="section-ink" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
        <path d="M0 0V9" stroke="#c6eaff" stroke-width="3"/>
      </pattern>
      <marker id="flow-top" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path fill="#ffc375" d="M0 0L5 2.5L0 5Z"/></marker>
      <marker id="flow-base" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path fill="#7cf7ff" d="M0 0L5 2.5L0 5Z"/></marker>
    </defs>
    <g fill="url(#section-ink)" stroke="#d8efff" stroke-width="2">
      <path d="M40 82Q125 84 182 140T337 188V203Q231 205 172 152T40 97Z"/>
      <path d="M390 188Q475 179 626 137V151Q478 196 390 201Z"/>
      <path d="M26 274H654V292H26" stroke-width="1"/>
    </g>
    <path d="M26 274H654" stroke="#d8efff" stroke-width="3"/>
    <g stroke="#7cf7ff" stroke-width="4" marker-end="url(#flow-base)">
      <path d="M30 172Q88 168 173 207T401 224Q520 218 645 179"/>
      <path d="M30 229Q94 229 166 243T416 251Q527 245 645 227"/>
    </g>
    <path d="M78 68V128 M480 335L458 321V212" stroke="#cae6ff" stroke-width="2"/>
    <text x="29" y="48">Inlet</text><text x="29" y="333">Road</text>
    <text x="640" y="343" text-anchor="end">{outlet}</text>{split}
    </svg></div>
    <p>{SECTIONS[slug]}</p><div class="tf-source"><a href="../../../car/blueprint/parts/#part-floor">Compare the 2025 floor →</a>
    <span>Conceptual section · Not to scale</span></div></div>"""


def illustrate(slug, diagram):
    if slug in SECTIONS:
        detail = floor_section(slug)
    elif slug in NOTES:
        detail = reference(slug)
    else:
        return diagram
    return f"""<div id="blueprint"><div class="tf-views" role="group" aria-label="Illustration view" hidden>
    <button type="button" aria-pressed="true" aria-controls="tf-diagram">Diagram</button>
    <button type="button" aria-pressed="false" aria-controls="tf-plate">Blueprint</button></div>
    <div id="tf-diagram">{diagram}</div>{detail}</div>"""
