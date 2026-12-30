"""Reference figures for the car and the connected engineering articles."""

from html import escape
from hashlib import sha256
import json
from pathlib import Path
import re

if __package__:
    from .instrumentation import STATIONS
else:
    from instrumentation import STATIONS

FIA = "https://api.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_f_operational_-_iss_06_-_2026-02-27.pdf"
TECH = "https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_19_-_2026-06-25.pdf"
TEAM = "https://www.mercedesamgf1.com/news/"
CARS = [
    (2016, "W07", "Mercedes-AMG F1 W07 Hybrid", 19, 21,
     "Start at the open cockpit. Narrow tires and the high sidewall belong to the years before the halo. Nico Rosberg beat team-mate Lewis Hamilton to the drivers’ title."),
    (2020, "W11", "Mercedes-AMG F1 W11 EQ Performance", 13, 17,
     "Compare the width of the front wing and the tires with the W07. The driver could push or pull the steering wheel to change front toe, the angle the wheels make when viewed from above."),
    (2023, "RB19", "Red Bull Racing RB19", 21, 22,
     "Follow the ramp behind the sidepod inlet down towards the rear. The shape of the body and the floor work together. A photograph of the body alone cannot reveal the pressure beneath it."),
    (2025, "MCL39", "McLaren MCL39", 14, 24,
     "Look under the sidepods, then follow the floor back to the diffuser. Compare the 18-inch rims and short tire sidewalls with the W11."),
    (2026, "W17", "Mercedes-AMG F1 W17 E Performance", 13, 23,
     "The new car has a shorter wheelbase limit, narrower tires and adjustable wings at both ends. On a straight, reduced drag changes how much energy the car needs to maintain speed."),
]

# Keep each lesson and its explanation separate from the geometry.
PARTS = {
    "aero": ("car", "Airflow and downforce",
             "Look at the gap below the floor. Air accelerates through the narrow section. The widening exit helps pressure recover. If the flow separates, the car can lose rear grip."),
    "engine": ("power", "Power units",
               "Two banks of three cylinders share a crankshaft. Hot exhaust spins the turbine. A shaft drives the compressor, pushing more air into the engine. Removing heat from that compressed air takes space."),
    "arms": ("track", "Cornering and grip",
             "The upright holds the wheel hub. The wishbones guide it as the tire rises over a kerb. The diagonal rod sends that movement to a rocker and spring. Steering uses a separate track rod."),
    "brakes": ("telemetry", "Reading the brake trace",
               "Pads in the caliper squeeze the rotating disc. The duct supplies air to remove heat. A brake switch can show application, but cannot reveal pressure, pad wear or disc temperature."),
    "rubber": ("tyres", "Reading tire colors",
               "Only the footprint against the road can transmit braking, cornering and driving forces. A tire using much of its available grip to brake has less left to turn."),
    "energy": ("power", "Energy recovery",
               "Braking can turn the motor into a generator. Power electronics move energy to the battery. On acceleration the path reverses. A full battery limits how much more the car can recover."),
    "cell": ("car", "Building the car",
             "The composite shell surrounds the driver and carries the front suspension loads. The engine bolts to its rear. Fibre orientation and the sandwich core help resist bending with little mass."),
    "electronics": ("telemetry", "From sensor to screen",
                    "A transducer converts a physical change into a signal. The controller applies calibration and time stamps. Logged and transmitted channels can have different sample rates."),
    "cooling": ("engineer", "Development and testing",
                "Warm fluid runs through small tubes. Fins spread heat to the passing air. A larger exit can help in traffic but changes how the air reaches the rear wing."),
    "drive": ("power", "How torque reaches the wheels",
              "A gear ratio trades rotation speed for torque. The differential passes that torque to two half-shafts and lets the outside rear wheel rotate faster than the inside one in a turn."),
    "safety": ("flags", "Protection and race control",
               "The structure behind the driver and the halo above the opening protect different paths into the cockpit. Loads must travel into the survival cell. The 2016 car predates the halo requirement."),
}


# The render and the cutaway line diagram show different views of each assembly.
STUDIES = {
    "aero": ("Stacked wing elements", "Trace the gaps between the blades. Fast air through each slot helps the flow stay attached to the next surface at a steeper angle. Compare front and rear balance readings at the same air speed before changing the flap."),
    "engine": ("Exhaust headers and turbo", "The red caps protect the intake openings on display. In the blueprint, follow the exhaust from each bank of three cylinders to the turbine. The shaft drives the compressor on the intake side. Compare boost pressure with turbo speed and intake temperature. A hot charge can be less dense at the same pressure."),
    "arms": ("From wheel to spring", "The diagonal link transmits wheel movement through a pivot to a spring and damper. The spring supports load. The damper resists motion. After a curb strike, check how quickly suspension travel settles back to its earlier value."),
    "brakes": ("Disc, hub and fixed caliper", "The disc turns with the hub while the caliper stays on the upright. Compare line pressure and individual wheel speeds. A single front wheel slowing abruptly while the car is still moving suggests a lockup. Check the onboard picture for smoke."),
    "rubber": ("Slick and center lock", "On the 2025 rear slick, 405/720–18 gives the nominal width and diameter in millimeters, then the rim diameter in inches. The yellow marking identifies the weekend’s medium compound. A single central nut clamps the wheel to the hub. Drive pegs transfer torque. A pressure sensor travels around with the rim. Check whether a pressure rise tracks temperature over several laps before diagnosing a leak."),
    "energy": ("Inside the energy store", "The case encloses the cells and high-voltage connections. Copper links join groups of cells. A cold plate carries heat away. Compare voltage and current at the same instant for electrical power, then integrate power over time to find energy. Heat losses reduce what reaches the wheels."),
    "cell": ("Cockpit opening and bulkhead", "Look for the attachment points that spread concentrated loads into the shell. Carbon skins separated by a light core resist bending. An impact can separate layers beneath intact paint, so engineers can use ultrasound to inspect the bond."),
    "electronics": ("Controller and wiring connectors", "A transducer converts pressure into an electrical signal. Calibration turns that signal into a pressure reading. When several unrelated channels drop together, check the shared supply, connector and timestamps before blaming the parts."),
    "cooling": ("Heat exchanger and end tanks", "Fluid enters a tank and divides across fine tubes. Air passes between the fins. Compare inlet and outlet temperatures at a known flow rate. A large temperature drop alone can also mean too little coolant is circulating."),
    "drive": ("Gear pairs and selector", "The gears stay in mesh. A sliding engagement mechanism locks the chosen ratio to a shaft. Compare engine speed with driven wheel speed on a straight. A shift changes the ratio in a step, while clutch slip can make it drift."),
    "safety": ("Halo and mounting feet", "Follow the top arc to the central pillar and rear feet. Those joints transfer impact load into the cockpit shell. In a structural test, engineers apply a controlled load in a defined direction and measure displacement at specific points."),
}


# Leader targets are visible vertices recorded by the offline drafting pass.
PLATES = Path(__file__).resolve().parents[1] / "site/assets/evolution/plates"
VIEWS = {
    "aero": ("front", ("front-tip-r", "Endplate"), ("front-upper", "Upper flaps"), ("front-main", "Mainplane")),
    "engine": ("engine", ("head-r", "Cylinder head"), ("turbine", "Turbine"), ("exhaust-l", "Exhaust")),
    "arms": ("suspension", ("rod-lf", "Pullrod"), ("upper-lf", "Wishbone"), ("upright-lf", "Upright")),
    "brakes": ("brake", ("hub-lf", "Hub"), ("caliper-lf", "Caliper"), ("rotor-lf", "Carbon disc")),
    "rubber": ("slick", ("tyre-lf", "Tread"), ("rim-lf", "Rim"), ("patch", "Contact patch")),
    "energy": ("hybrid", ("battery", "Battery"), ("mgu-k", "MGU-K"), ("bus", "Power leads")),
    "cell": ("tub", ("cell", "Survival cell"), ("headrest", "Headrest"), ("seat", "Seat")),
    "electronics": ("controls", ("paddle-l", "Paddle"), ("display", "Display"), ("dial", "Control dial")),
    "cooling": ("cooling", ("lines-l", "Coolant lines"), ("cooler-l", "Heat exchanger")),
    "drive": ("gearbox", ("gear-1", "First gear"), ("gear-8", "Eighth gear"), ("diff", "Differential")),
    "safety": ("halo", ("pillar", "Front pillar"), ("halo", "Halo hoop")),
}


def study(key, points):
    name, *items = VIEWS[key]
    src = PLATES / (name + ".webp")
    url = f"../assets/evolution/plates/{src.name}?v={sha256(src.read_bytes()).hexdigest()[:12]}"
    # Reserve two outside rails. Numbering is repeated in real, reflowable text.
    rails = [(52, 112), (928, 105), (928, 412)]
    if name in ("gearbox", "hybrid", "tub", "brake", "suspension"):
        rails[0] = (52, 363)
    if name == "cooling":
        rails[1] = (928, 378)
    markers, labels = [], []
    for i, (part, title) in enumerate(items, 1):
        # Pick the rubber surface and the inner lip instead of the nearest edge.
        if name == "slick":
            x, y = {"tyre-lf": (267, 126), "rim-lf": (462, 103), "patch": (354, 410)}[part]
        else:
            x, y = points[name][part]
        u, v = rails[i - 1]
        a = 110 if u < 200 else 870
        markers.append(f'<path d="M{u} {v}H{a}L{x+110} {y+45}"/><circle cx="{x+110}" cy="{y+45}" r="7"/>'
                       f'<circle class="bp-tag" cx="{u}" cy="{v}" r="40"/>'
                       f'<text x="{u}" y="{v+16}" text-anchor="middle">{i}</text>')
        labels.append(f'<li>{title}</li>')
    contact = ('<path class="bp-patch" d="M354 443l91 17 114-15-86-17Z"/>'
               if name == "slick" else "")
    diagram = f"""<figure class="bp-plate">
    <div class="bp-view"><img src="{url}" loading="lazy" decoding="async" alt="Exploded view of the {escape(name)} assembly" width="760" height="420">
    <svg aria-hidden="true" viewBox="0 0 980 510">{contact}{"".join(markers)}</svg></div>
    <figcaption><ol>{"".join(labels)}</ol></figcaption></figure>"""
    return diagram


def engineering_art():
    """Reference register shared by the Garage, Learn, homepage and Labs."""
    data = PLATES.parents[3] / "data/engineering-art.json"
    return json.loads(data.read_text(encoding="utf-8"))


def engineering_credits():
    catalog = engineering_art()

    def credit(key):
        ref = catalog["sources"][key]
        link = f'<a href="{escape(ref["file"])}">{escape(ref["title"])}</a> by {escape(ref["author"])}'
        if "license" in ref:
            link += f' (<a href="{escape(ref["url"])}">{escape(ref["license"])}</a>)'
        return link

    items = "".join(
        f'<li><strong>{escape(art["caption"])}</strong><br>'
        + " · ".join(credit(key) for key in art["references"]) + "</li>"
        for art in catalog["artwork"].values()
    )
    return f"""<details id="engineering-art"><summary>Garage and Engineering Labs illustrations</summary>
<p>These AI-assisted reconstructions use cars and parts from several seasons. We isolated components,
changed lighting and viewpoints, and composed fictional track scenes. Markings and internal details are approximate.</p>
<p>Reference photographs and product pages are listed below. Our adaptations of Creative Commons photographs
are available under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
Product names and marks belong to their owners.</p><ul>{items}</ul></details>"""


def anatomy(html):
    stations = "".join(
        f'<option value="{code}" data-lesson="{escape(text)}">{code} · {escape(label)}</option>'
        for code, _, _, label, text in STATIONS
    )
    html = html.replace('id="probePick"></select>', 'id="probePick">' + stations + '</select>')
    # One geometry throughout the viewer. Historical cars live in the photo archive.
    html = html.replace('<div id="mclInfo">', '<div id="mclInfo" class="modelReference">')
    points = json.loads((PLATES / "anchors.json").read_text())
    illustrations = engineering_art()["artwork"]
    for key, (slug, title, desc) in PARTS.items():
        diagram = study(key, points)
        subject, observation = STUDIES[key]
        # Let the browser promote the same render when the disclosure grows.
        # The blueprint remains in the lesson and never replaces the cover.
        small, large = [
            f"../assets/evolution/studies/{path}?v={sha256((PLATES.parent / 'studies' / path).read_bytes()).hexdigest()[:12]}"
            for path in (f"cards/{key}.webp", f"{key}.webp")
        ]
        summary = f'<details id="{key}"><summary>'
        html = html.replace(
            summary,
            summary + f'<img width="480" height="270" loading="lazy" decoding="async" src="{small}" '
            f'srcset="{small} 480w, {large} 816w" sizes="auto, (max-width: 950px) 75vw, 480px" alt="{escape(illustrations[key]["caption"])}"><span>',
        )
        card = f'''<div class="inspection"><h3>{subject}</h3><p>{observation}</p></div><div class="component-study">{diagram}
<div><p>{desc}</p><button hidden type="button" data-inspect="{key}">Isolate in 3D</button>
<a href="../learn/{slug}/">{title} →</a></div></div>'''
        html = re.sub(f'(<details id="{key}">.*?)(</details>)',lambda m:m[1]+card+m[2],html,count=1)
    return html.replace('</summary><p>', '</span></summary><p>')


def eras():
    items = []
    for year, code, title, wins, races, note in CARS:
        items.append(f'''<section><h3><a href="../../car/history/?year={year}">{year} · {title}</a></h3>
<p>{note}</p><div class="era-rate"><span style="width:{100*wins/races:.2f}%"></span></div>
<a href="https://www.formula1.com/en/results/{year}/races">{wins} wins from {races} races · {wins/races:.1%}</a></section>''')
    return '''<section id="eras"><h2>Which car won most often?</h2><p><a href="../../car/history/">Compare all 77 seasons, starting with 1950</a></p>
<div class="era-cards"><p>Compare the share of Grands Prix won by both drivers combined. Sprints do not count. This measure includes strategy and reliability as well as car performance. A title alone does not tell you how close the races were.</p>''' + "".join(items) + f'''
</div><h2>What changed under the skin?</h2>
<p><strong>2014 to 2025.</strong> The 1.6-litre turbo V6 had two electric machines. The MGU-K worked with the crankshaft and could contribute up to 120 kW. The MGU-H worked on the turbo shaft. It could harvest energy or spin the compressor up before exhaust flow built. That helped the driver get power sooner.</p>
<p><strong>2018 to 2022.</strong> The halo became mandatory in 2018. The 2022 rules brought 18-inch wheels and shaped tunnels beneath the floor. Suspension movement now had a particularly visible effect on how much the floor could contribute. Bouncing on the straight could erase gains seen on a smooth test rig.</p>
<p><strong>2026.</strong> The turbo V6 remains. The MGU-H is gone and the MGU-K has a 350 kW electrical ceiling. Available power depends on speed, energy and operating rules. Multiplying peak power by a full lap would overstate what a driver can use. Front and rear wings can switch to lower drag on eligible straights. This is distinct from the electrical overtaking aid and from the old rear-wing DRS.</p>
<p>Compare the W07 and the RB19 in <a href="../../car/history/?year=2016&amp;compare=2023">the photo archive</a>. The <a href="../../car/">Car explorer</a> uses one licensed McLaren MCL39 exterior. Its internal layout is schematic.</p>
<p><a href="https://api.fia.com/news/new-era-competition-fia-showcases-future-focused-formula-1-regulations-2026-and-beyond">FIA power and aero changes</a> · <a href="{TECH}">2026 technical rules, C2–C5</a> · <a href="https://www.mercedesamgf1.com/car/2026">Mercedes W17</a></p></section>'''


def tunnel():
    rows = []
    teams = ["McLaren", "Mercedes", "Red Bull", "Ferrari", "Williams", "Racing Bulls", "Aston Martin", "Haas", "Audi*", "Alpine", "Cadillac"]
    for rank, team in enumerate(teams):
        c = min(115, 70+rank*5)
        rows.append(f'<tr><th scope="row">{team}</th><td>{c}%</td><td>{320*c//100}</td><td>{80*c//100}</td><td>{400*c//100}</td></tr>')
    return f'''<section id="tunnel"><h2>How do teams test an idea before making a full-size wing?</h2>
<p>Imagine a front wing that adds grip in a fast corner. The car may lose speed on the straight or upset the rear tires. An aerodynamicist needs to know where the extra force acts and what it costs in drag.</p>
<figure class="wind-section"><svg viewBox="0 0 480 185" role="img" aria-label="A model above a moving belt, held by a force balance. Air moves from left to right.">
<path stroke="#aabaca" stroke-width="6" d="M50 155H430 M240 10V99"/>
<path fill="#ff825a" d="M88 132L161 114L219 111L258 79L362 114L390 98V135H88Z"/>
<path fill="#121720" stroke="#cadfea" stroke-width="6" d="M137 121a22 22 0 1 0 44 0a22 22 0 1 0-44 0 M318 120a23 23 0 1 0 46 0a23 23 0 1 0-46 0"/>
<path class="wind-stream" stroke="#65dcff" stroke-width="3" stroke-dasharray="11 7" fill="none" d="M8 53H461M8 98Q122 101 203 78T460 83M8 147H460"/>
</svg><figcaption>The overhead support measures forces. The belt moves with the air to reproduce the road passing beneath a car. Paths are illustrative.</figcaption></figure>
<a class="go" href="../../car/?car=2025&amp;view=tunnel#assembly">Enter the 3D wind tunnel</a>
<h3>What comes back from a run?</h3>
<p>Start with a known setup. Change one flap, repeat the same speed, then sweep through ride heights and yaw angles. Yaw is the angle between the car and the incoming air. A balance measures forces and moments. Pressure taps sample individual surfaces. A rake of probes can show how much energy the air behind the car has lost.</p>
<p>Divide measured force by dynamic pressure and reference area to compare coefficients. With air density 1.2 kg/m³ and airspeed 40 m/s, dynamic pressure is ½ × 1.2 × 40² = 960 Pa. On a model with reference area 0.5 m², a 48 N increase in downforce corresponds to 0.10 more downforce coefficient in magnitude. These are example inputs.</p>
<p>The next decision is whether to manufacture the part. Engineers compare the change with computational fluid dynamics (CFD), then check track measurements at similar speeds and ride heights. Even a neat match in the tunnel can disappear when a real tire deforms, the wind changes or the driver rides a kerb.</p>
<h3>How much testing does each team get?</h3>
<p>For restricted testing in 2026, the FIA caps model scale at 60% and airspeed at 50 m/s. It splits the year into six periods. The first three use the previous championship order. The last three use the order at the end of period three. Lower-ranked teams get more development time.</p>
<div class="wind-budget" tabindex="0" role="region" aria-label="Scrollable wind tunnel limits"><table><caption>2026 · calculated limits for one of periods 1–3</caption>
<thead><tr><th>Team</th><th>Share</th><th>Runs</th><th>Wind on (h)</th><th>Occupancy (h)</th></tr></thead>
<tbody>{''.join(rows)}</tbody></table></div>
<p>Wind-on time counts air above 15 m/s. Occupancy counts the booked testing shifts under FIA timing rules, including time between runs. At 100% the limits are 320 runs, 80 wind-on hours and 400 occupancy hours. A team must meet all three. These figures describe allowances before adjustments, not actual usage.</p>
<p>* The calculation treats Audi as the successor to ninth-placed Sauber and Cadillac as a new entrant. A new-team allocation would instead be 115%, 368 runs and 92 wind-on hours. CFD has separate geometry and computing limits.</p>
<p><a href="{FIA}#page=16">FIA Section F, F4.2–F4.6</a> · <a href="https://www.formula1.com/en/results/2025/team">2025 standings</a> · <a href="https://racingnews365.com/f1-2026-teams-wind-tunnel-time">Allocation basis</a></p></section>'''


def radio():
    return f'''<section id="data-link"><h2>How does a signal get from a wheel to the pit wall?</h2>
<ol class="relay"><li>Sensor</li><li>Car logger</li><li>Radio</li><li>Garage</li><li>Factory</li></ol>
<p>Start with a wheel-speed pickup. Each passing tooth on a rotating target produces a pulse. Divide pulse frequency by the tooth count to get revolutions per second. A wheel can spin faster than the car travels, so engineers compare wheels and other speed measurements.</p>
<p>The electronics time-stamp channels and store them on board. Selected data travels by radio to trackside receivers. The garage receives the stream and shares data with engineers at the factory over a network link. The driver’s voice radio is a separate conversation. A race engineer can request a setting change, and the driver operates the controls.</p>
<h3>How would you recognise a bad reading?</h3>
<p>Compare the same moment on several channels. If one wheel speed collapses while brake is on, a lock-up is possible. If the channel goes flat and stays there through acceleration, check the sensor and timestamps first. A missing transmission must not become a zero. Higher-resolution logs can be examined after a run.</p>
<p><a href="../../replay.html?session=10006&amp;lap=24&amp;drivers=VER,NOR">Try Suzuka lap 24</a>. Find a brake application, then look for the drop in speed and the downshifts. OpenF1 gives a brake switch here. You cannot diagnose a particular wheel lock from those channels alone.</p>
<p><a href="{TEAM}feature-data-and-electronics-in-f1-explained">Mercedes electronics guide</a> · <a href="https://openf1.org/#car-data">OpenF1 channels</a></p></section>'''


def strategy():
    return f'''<section id="simulation"><h2>Who decides when to pit?</h2>
<p>Before the start, strategists estimate pit loss, tire pace and wear from practice. They model rival stops and traffic. The pit wall tests those plans against the running gaps, weather, driver feedback and whether the crew can service both cars. The race engineer relays the call. “Box” means enter the pits.</p>
<p>For a one-lap undercut, imagine following another car by 1.5 seconds. Stop first and try to gain enough on the new tires to be ahead once the rival also stops. Similar pit losses largely cancel. Extra time in your stop, a cold tire or traffic on the out-lap can undo the gain.</p>
<form class="pit-math"><h3>Can you take the place?</h3>
<label>Gap before stopping (s)<input type="range" min="0" max="5" step=".1" value="1.5"></label>
<label>Fresh-tire gain (s)<input type="range" min="0" max="5" step=".1" value="2.2"></label>
<label>Traffic and warm-up cost (s)<input type="range" min="0" max="5" step=".1" value=".4"></label>
<output>2.2 − 1.5 − 0.4 = 0.3 seconds ahead</output></form>
<p>This example assumes equal pit losses. The gain is an input, not a prediction. In a full simulation, a computer advances the field a lap at a time and updates tire age, pace and gaps. A traffic model delays a car caught behind a slower one. A Safety Car changes both the gaps and the cost of stopping.</p>
<p>Run the same hypothetical race with a range of stop delays and rival responses. Compare finishing positions for both strategies under the same scenarios. A strategy ahead in most trials can still be the wrong call if the wear model misses a sudden loss of grip. Check the predicted pace against each new lap and rerun the alternatives.</p>
<p><a href="../../studio.html?view=strategy&amp;session=10014">Study the Bahrain pit window</a> · <a href="{TEAM}what-goes-into-f1-strategy">Mercedes strategy room</a> · <a href="{TEAM}how-does-f1-simulation-work">Simulation methods</a></p></section>'''


def field_notes(slug):
    build = {"engineer": tunnel, "history": eras, "telemetry": radio, "strategy": strategy}.get(slug)
    return build() if build else ""
