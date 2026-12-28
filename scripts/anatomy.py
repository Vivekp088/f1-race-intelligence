"""Reference figures for the car and the connected engineering articles."""

from html import escape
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

# Each drawing has its own spatial vocabulary, coloured parts and text key.
PARTS = {
    "aero": ("car", "Airflow and downforce", "Wing profile", "Floor throat", "Diffuser",
             "M24 136Q58 90 136 146Q56 132 24 136Z M155 113Q234 158 295 149L396 108V94H155Z",
             "M7 101Q62 61 136 108 M8 159Q100 141 195 160T402 128 M7 181H412",
             "Look at the gap below the floor. Air accelerates through the narrow section. The widening exit helps pressure recover. If the flow separates, the car can lose rear grip."),
    "engine": ("power", "Power units", "Cylinder banks", "Crankshaft", "Turbo",
               "M47 78L105 52L166 138L222 52L281 78L195 179H136Z M308 91a40 40 0 1 1 0 1M327 92a21 21 0 1 0 0 -1",
               "M77 77L156 156L247 77 M166 137a18 18 0 1 0 1 0 M275 83H307M350 131V165H266",
               "Two banks of three cylinders share a crankshaft. Hot exhaust spins the turbine. A shaft drives the compressor, pushing more air into the engine. Removing heat from that compressed air takes space."),
    "arms": ("track", "Cornering and grip", "Wishbones", "Upright", "Pushrod",
             "M54 58H136V162H54Z M312 47H370V178H312Z M285 69H303V154H285Z",
             "M135 80L293 74V148L132 153 M136 134L255 125L294 136 M293 147L156 55H106 M303 110H342",
             "The upright holds the wheel hub. The wishbones guide it as the tire rises over a kerb. The diagonal rod sends that movement to a rocker and spring. Steering uses a separate track rod."),
    "brakes": ("telemetry", "Reading the brake trace", "Carbon disc", "Caliper", "Cooling duct",
               "M95 108a69 69 0 1 1 0 1 M135 108a29 29 0 1 0 0 -1 M256 98L377 55V150L256 121Z",
               "M192 49Q260 102 193 167L174 148Q221 104 173 70Z M370 89L259 105 M370 119L263 113",
               "Pads in the caliper squeeze the rotating disc. The duct supplies air to remove heat. A brake switch can show application, but cannot reveal pressure, pad wear or disc temperature."),
    "rubber": ("tyres", "Reading tire colors", "Tread", "Rim", "Contact patch",
               "M60 97a75 75 0 1 1 150 0Q210 155 162 175H108Q60 150 60 97 M89 97a46 46 0 1 0 92 0a46 46 0 1 0 -92 0 M264 47H354V175H264Z",
               "M35 180H385 M103 174H167 M264 174H354 M281 58V159M336 58V159",
               "Only the footprint against the road can transmit braking, cornering and driving forces. A tire using much of its available grip to brake has less left to turn."),
    "energy": ("power", "Energy recovery", "Rear axle", "MGU-K", "Battery",
               "M35 55H68V167H35Z M101 55H134V167H101Z M166 110a41 41 0 1 1 0 1M290 66H387V154H290Z",
               "M68 110H166 M249 110H290 M307 84V137M328 84V137M350 84V137 M194 109L205 93L220 110L206 126Z",
               "Braking can turn the motor into a generator. Power electronics move energy to the battery. On acceleration the path reverses. A full battery limits how much more the car can recover."),
    "cell": ("car", "Building the car", "Nose", "Survival cell", "Engine mount",
             "M20 111L131 72L215 54H348V167H215L131 148Z M179 111Q199 71 275 83V138Q199 151 179 111",
             "M37 110H125 M138 74V146 M347 69H387V152H347 M166 75L262 61 M166 145L262 159",
             "The composite shell surrounds the driver and carries the front suspension loads. The engine bolts to its rear. Fibre orientation and the sandwich core help resist bending with little mass."),
    "electronics": ("telemetry", "From sensor to screen", "Sensor", "Controller", "Radio link",
                    "M40 109a26 26 0 1 1 0 1 M145 61H250V157H145Z M164 79V137H231V79Z",
                    "M93 110H145M250 110H307V57M282 145H332 M323 70Q349 89 323 112 M340 53Q382 89 340 129",
                    "A transducer converts a physical change into a signal. The controller applies calibration and time stamps. Logged and transmitted channels can have different sample rates."),
    "cooling": ("engineer", "Development and testing", "Inlet", "Heat exchanger", "Outlet",
                "M32 70L153 44V170L32 138Z M162 42H243V170H162Z M252 44L390 79V142L252 170Z",
                "M11 96H144 M11 119H144 M177 55V155H193V55H211V155H227V55 M269 96H400 M269 119H400",
                "Warm fluid runs through small tubes. Fins spread heat to the passing air. A larger exit can help in traffic but changes how the air reaches the rear wing."),
    "drive": ("power", "How torque reaches the wheels", "Gear pair", "Differential", "Half-shafts",
              "M40 113a46 46 0 1 1 0 1 M135 113a29 29 0 1 1 0 1 M246 112L292 66L338 112L292 158Z",
              "M41 113H132M86 67V159M164 85V141M135 113H193M193 113H246M292 31V187M254 31H330M254 187H330",
              "A gear ratio trades rotation speed for torque. The differential passes that torque to two half-shafts and lets the outside rear wheel rotate faster than the inside one in a turn."),
    "safety": ("flags", "Protection and race control", "Roll structure", "Halo", "Cockpit",
               "M42 151L86 42H128L144 143H341L389 172H39Z M143 145Q187 87 248 145",
               "M117 121Q182 60 294 91Q327 101 293 119L251 112 M293 119L310 149 M74 115L99 63H116",
               "The structure behind the driver and the halo above the opening protect different paths into the cockpit. Loads must travel into the survival cell. The 2016 car predates the halo requirement."),
}


# The render and the cutaway line diagram show different views of each assembly.
STUDIES = {
    "aero": ("Stacked wing elements", "Trace the gaps between the blades. Fast air through each slot helps the flow stay attached to the next surface at a steeper angle. Compare front and rear balance readings at the same air speed before changing the flap."),
    "engine": ("Exhaust headers and turbo", "Follow each bank of three cylinders to the turbine. The shaft drives the compressor on the intake side. Compare boost pressure with turbo speed and intake temperature. A hot charge can be less dense at the same pressure."),
    "arms": ("Upright and inboard damper", "The diagonal link transmits wheel movement through a pivot to a spring and damper. The spring supports load. The damper resists motion. After a curb strike, check how quickly suspension travel settles back to its earlier value."),
    "brakes": ("Disc, hub and fixed caliper", "The disc turns with the hub while the caliper stays on the upright. Compare line pressure and individual wheel speeds. A single front wheel slowing abruptly while the car is still moving suggests a lockup. Check the onboard picture for smoke."),
    "rubber": ("Rim, center lock and valve", "A single central nut clamps the wheel to the hub. Drive pegs transfer torque. A pressure sensor travels around with the rim. Check whether a pressure rise tracks temperature over several laps before diagnosing a leak."),
    "energy": ("Battery modules and busbars", "Copper links join groups of cells. A cold plate carries heat away. Compare voltage and current at the same instant for electrical power, then integrate power over time to find energy. Heat losses reduce what reaches the wheels."),
    "cell": ("Cockpit opening and bulkhead", "Look for the attachment points that spread concentrated loads into the shell. Carbon skins separated by a light core resist bending. An impact can separate layers beneath intact paint, so engineers can use ultrasound to inspect the bond."),
    "electronics": ("Controller and wiring connectors", "A transducer converts pressure into an electrical signal. Calibration turns that signal into a pressure reading. When several unrelated channels drop together, check the shared supply, connector and timestamps before blaming the parts."),
    "cooling": ("Heat exchanger and end tanks", "Fluid enters a tank and divides across fine tubes. Air passes between the fins. Compare inlet and outlet temperatures at a known flow rate. A large temperature drop alone can also mean too little coolant is circulating."),
    "drive": ("Gear pairs and selector", "The gears stay in mesh. A sliding engagement mechanism locks the chosen ratio to a shaft. Compare engine speed with driven wheel speed on a straight. A shift changes the ratio in a step, while clutch slip can make it drift."),
    "safety": ("Halo and mounting feet", "Follow the top arc to the central pillar and rear feet. Those joints transfer impact load into the cockpit shell. In a structural test, engineers apply a controlled load in a defined direction and measure displacement at specific points."),
}


def anatomy(html):
    stations = "".join(
        f'<option value="{code}" data-lesson="{escape(text)}">{code} · {escape(label)}</option>'
        for code, _, _, label, text in STATIONS
    )
    html = html.replace('id="probePick"></select>', 'id="probePick">' + stations + '</select>')
    choices = []
    for year, code, name, wins, races, note in CARS:
        text = f"{wins} wins in {races} Grands Prix · {wins / races:.1%}. {note}"
        poster = "assembly.webp" if year == 2025 else f"{year}.jpg"
        visible = "" if year == 2025 else "hidden "
        choices.append(f'<a {visible}href="?car={year}#assembly" data-year="{year}" data-title="{name}" '
                       f'data-description="{escape(text)}" data-poster="../assets/evolution/{poster}">{year} <b>{code}</b></a>')
    choices.append('<a href="?car=amr23#assembly" data-year="amr23" data-title="2023 Aston Martin AMR23" data-poster="../assets/evolution/amr23.jpg" data-description="A different way to study 2023. Aston Martin earned eight podiums. Separate the front wing, brake ducts and suspension to see how closely they fit around each wheel.">2023 <b>AMR23</b></a>')
    html = html.replace('id="garage" aria-label="Select a car" role="group"></div>',
                        'id="garage" aria-label="Select a car" role="group">' + "".join(choices) + '</div>')
    html = html.replace('<div id="mclInfo">', '<div id="amrInfo" hidden><p class="model-note">Exterior by <a href="https://commons.wikimedia.org/wiki/File:Aston_Martin_F1_AMR23_2023.stl">Redgrund</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Rescaled, grouped and repainted. Internal systems are teaching models. <a href="https://www.astonmartin.com/en/our-world/brand-stories/the-best-aston-martin-f1-season-yet">Season results</a></p></div><div id="mclInfo">')
    for key, (slug, title, label1, label2, label3, metal, signal, desc) in PARTS.items():
        subject, observation = STUDIES[key]
        html = html.replace(f'<details id="{key}"><summary>', f'<details id="{key}"><summary><img width="480" height="270" loading="lazy" decoding="async" src="../assets/evolution/studies/cards/{key}.webp" data-full="../assets/evolution/studies/{key}.webp" alt=""><span>')
        card = f'''<div class="inspection"><h3>{subject}</h3><p>{observation}</p></div><div class="component-study"><figure>
<svg viewBox="0 0 420 208" role="img" aria-label="{label1}, {label2} and {label3}. Schematic.">
<path d="{metal}" fill="#2b415a" stroke="#b6c3d4" stroke-width="2" fill-rule="evenodd"/>
<path d="{signal}" fill="none" stroke="#63d8e6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>
<figcaption>{label1} · {label2} · {label3}</figcaption></figure>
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
<p>Compare the W07 cockpit with the RB19, then look at the W17. In the viewer, the four original studies illustrate changes in architecture. The MCL39 and AMR23 use licensed exterior meshes. Internal layouts are schematic throughout.</p>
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
