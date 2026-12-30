"""Static engineering articles and the server-rendered tire lab example."""
from html import escape as esc
import json

if __package__:
    from .anatomy import FIA, TECH
    from .bahrain_tires import SOURCE, compare
    from .car_history import DATA, photo_inventory
else:
    from anatomy import FIA, TECH
    from bahrain_tires import SOURCE, compare
    from car_history import DATA, photo_inventory


F1 = "https://www.formula1.com/en/latest/article/"
PRESS = "https://press.pirelli.com/"
RULES = F1 + "the-key-regulation-changes-in-f1-history-and-the-teams-that-nailed-them.2iq8c5E6S1HOffT5PBLl6i"
IDEAS = F1 + "5-f1-innovations-that-caught-rival-teams-napping.2xbXomVUAOVTpEyYpW9ata"
DESIGN = F1 + "5-times-f1-teams-got-the-new-regulations-right.U6LMtEfhPHHRe37e3WXET"
TIRE = PRESS + "pirelli-reveals-2026-f1-tyres-a-fresh-logo-design-and-new-compounds/"
PIT = F1 + "the-beginners-guide-to-f1-pre-season-testing.3CuYMLp6etxlynKLz0j7Ev"


def data_notes():
    return f"""<section id="timing-tools"><h2>Compare timing sources</h2>
<p><a href="learn/tyres/#stint-lab">Bahrain 2025 tire lab</a> pairs OpenF1 session 10014 with
<a href="{SOURCE}">TracingInsights’ archived FastF1 laps</a>. We selected position, track temperature, set status and timing flags from each driver’s laptimes.json. We also kept the opening times separately. <a href="assets/evolution/tracing-LICENSE.txt">Apache 2.0 license</a>.</p>
<p>Times agree to the millisecond on 1,108 common laps after lap one. Agreement can reflect shared upstream timing. We exclude the opening lap from comparisons and leave missing laps blank. Position describes the lap record. Penalties can change the final result.</p>
<p>For an independent look at the same race, select Bahrain 2025 and match the session, driver and lap before comparing.</p>
<ul><li><a href="https://gp-tempo.com/about">GP Tempo</a> explains how interpolation affects a delta trace. Check its sector endpoints first.</li>
<li><a href="https://github.com/SarangPratap/F1-Insight-Hub">F1 Insight Hub</a> offers a desktop FastF1 replay. Compare the pit sequence with Race Director.</li>
<li><a href="https://f1cosmos.com/">F1 Cosmos</a> offers timing and telemetry views. Check coverage before comparing an archived lap with a live feed.</li></ul>
<p>These three tools open separately. This site sends them no selections and loads no scripts from them.</p></section>"""


def field_links(slug):
    links = {
        "history": ("research/", "See how teams responded to rule changes"),
        "engineer": ("research/#development", "Follow an upgrade from drawing to track"),
        "car": ("../../car/?car=2025&amp;view=anatomy#benchCar", "Take the guided anatomy tour"),
        "power": ("research/#rule-2014", "Compare two hybrid generations"),
        "tyres": ("tyres/#stint-lab", "Inspect the Bahrain tire data"),
        "strategy": ("tyres/#stint-lab", "Compare tire ages on lap 36"),
        "teams": ("facts/", "Discover unusual cars and race results"),
        "first-race": ("facts/", "How did a six-wheeled car win a race?"),
    }
    if slug not in links:
        return ""
    path, label = links[slug]
    target = path if path.startswith("../../") else "../" + path
    return f'<p><a href="{target}">{label} →</a></p>'


TIRE_ERAS = [
    ("1971", "Smooth rubber", "Early slicks removed the tread pattern. On dry asphalt a continuous surface can carry cornering loads without blocks bending under the car. Rain changes the problem entirely.", "https://www.motorsportmagazine.com/archive/article/july-1999/51/the-slick-tyre/"),
    ("1998", "Grooves in the dry", "The new rules cut available rubber and narrowed the cars. Count three grooves on each front and four on each rear that year. These channels limited dry grip, even on a sunny day.", RULES),
    ("2005", "One set to protect", "Under normal dry conditions a set had to last through qualifying and the race. A lockup could leave a flat spot that shook the steering wheel for lap after lap. Damage and weather exceptions mattered.", "https://www.spelregels.eu/wp-content/uploads/2021/01/spelregels-formule-1-sporting-regulations.pdf"),
    ("2009", "Slicks return", "The grooves disappeared from dry tires. At the same time the rules changed the wings. Engineers had to match the grip at the two axles as speed and aerodynamic load changed.", RULES),
    ("2011", "Pirelli returns", "With a single supplier, two rivals could fit the same specification and still get very different warm-up and wear. A harder compound can lose time while the driver brings it into its working range.", PRESS + "pirelli-in-formula-1/"),
    ("2017", "Wider footprints", "Pirelli made the tires about a quarter wider. The front wheels disturb the air that reaches the floor, so a change in tire width is also an aerodynamic problem.", PRESS + "pirelli-presents-new-wider-2017-formula-1-tyres/"),
    ("2022", "Less sidewall", "Wheel rims grew from 13 to 18 inches. With less rubber between rim and road, suspension engineers had to reconsider how the car absorbs a curb and keeps its floor steady.", PRESS + "a-look-into-the-future-of-formula-1-with-new-18-inch-tyres-for-2022-cars/"),
    ("2026", "A narrower tread", "The rim stays at 18 inches. Tread width falls by 25 mm at the front and 30 mm at the rear. Those figures describe the change in tread, not the total width of the tire.", TIRE),
]


def tire_bench(out):
    data = compare(out)
    options = "".join(f'<option>{code}</option>' for code in data)
    notes = "".join(f'<section><a href="{url}">{year}</a><h3>{title}</h3><p>{copy}</p></section>'
                    for year, title, copy, url in TIRE_ERAS)
    return f"""<section id="stint-lab">
<span class="eyeline">Bahrain 2025 · Race</span><h2>Same stop, different tires</h2>
<p>Piastri and Russell both switched sets for lap 33. One chose new mediums. The other took used softs. Move to lap 36 to see why three laps of prior use matter.</p>
<div class="stint-board" data-runs="{esc(json.dumps(data, separators=(',', ':')))}">
<div class="scrub" hidden><label>Driver A<select id="first-run">{options}</select></label>
<label>Driver B<select id="second-run">{options.replace('<option>RUS', '<option selected>RUS')}</select></label>
<label>Lap <output for="run-lap" id="lap-label">36</output> / 57<input type="range" id="run-lap" min="1" max="57" value="36"></label></div>
<div id="lap-cards"><p>Piastri · Medium, 4 laps old · 1:35.140</p><p>Russell · Soft, 7 laps old · 1:35.518</p></div>
<p id="lap-text" role="status">Piastri was 0.378 s quicker on lap 36. Fuel, traffic and driver inputs also affect lap time.</p>
<a id="run-replay" href="../../replay.html?session=10014&amp;drivers=PIA,RUS&amp;lap=36">Replay lap 36</a>
</div>
<p><a href="../../labs/?lab=TEL-04">Fit a pace trend in Engineering Labs →</a></p>
<details><summary>How to read this comparison</summary>
<p>Each bar shows one set. Age includes previous use. Positions and track temperatures come from the corresponding driver’s lap record. Track temperature is the surface reading, not a sensor inside the tire.</p>
<p>The comparison skips the standing start, pit entry and exit, Safety Car periods and laps flagged as deleted or unreliable. OpenF1 and TracingInsights give different lap-one times for all 20 drivers. The remaining 1,108 paired times agree to the millisecond. Sainz has 45 complete laps.</p>
<a href="../../credits.html#timing-tools">OpenF1 and TracingInsights · methods, sources and license</a></details>
</section>
<section id="tire-eras"><h2>How the tire changed the car</h2>
<div class="engineering-grid">{notes}</div>
<h3>What does a damaged surface tell the team?</h3>
<p>When a sliding tire tears at its surface, rubber can roll into little ridges. Drivers call this <a href="https://www.pirelli.com/global/en-ww/race/racingspot/formula-1/it-s-graining-men--124082/">graining</a>. Some of the tread loses firm contact with the road. If the ridges wear away, the driver may recover pace without stopping.</p>
<p>Compare several laps in clear air. Ask the driver which corners have changed, then check surface temperatures, pressures and the tread when the set comes off. Public timing alone cannot diagnose graining.</p>
<a href="../research/">What other rules changed the car? →</a></section>"""

EARLY = "https://www.motorsportmagazine.com/archive/article/may-2020/62/the-1950s-on-the-edge/"
HONDA = "https://global.honda/en/technical-review/PDF/F1-SP2/F1-SP2e.pdf#page=24"
BRABHAM = "https://www.formula1.com/en/information/drivers-hall-of-fame-jack-brabham.3XK2XWdL0moCmnSC55m84J"
HALO = F1 + "tech-insight-how-the-teams-are-developing-the-halo.5zjzo4O4oM0k0WeUoOWqac"
SAFETY = F1 + "re-writing-the-f1-rulebook-part-2--from-driver-aids-to-stepped.6ng1HQEGGsImQKekgaG4sw"
ERA_RULES = [
    (1950, "Engines", "Two ways to fill a cylinder", "The first championship paired small supercharged engines with larger engines that breathed at atmospheric pressure.", "Alfa Romeo used a supercharger on its 1.5-liter engine. Compressing the intake air put more oxygen into each cylinder. Driving the compressor also took power from the crankshaft.", EARLY),
    (1952, "Engines", "A Formula 2 stopgap", "With very few competitive Formula 1 entries available, organizers used Formula 2 cars for championship Grands Prix in 1952 and 1953. Indianapolis ran to separate rules.", "Ferrari already had the four-cylinder 500. Alberto Ascari took both drivers’ titles in it. When you compare seasons, check which formula the championship actually used.", "https://www.formula1.com/en/latest/article/6-times-the-best-f1-drivers-and-best-cars-combined-to-produce-relentless.1CTkcvRroW9ejeyjnKDTTU"),
    (1954, "Engines", "One engine, two shapes", "Formula 1 returned with a 2.5-liter limit for naturally aspirated engines. The rules still allowed bodywork over the wheels.", "Mercedes built the W 196 with an inline eight. On fast tracks its streamlined body reduced drag. The open-wheel version gave the driver a clearer view of where to place the car in tight corners.", "https://www.mercedesamgf1.com/news/marking-a-milestone-125-years-of-motorsport"),
    (1961, "Engines", "A smaller engine", "The limit for naturally aspirated engines dropped from 2.5 to 1.5 liters.", "Ferrari put a compact V6 behind the driver of its 156. With less power to overcome drag, the area of the car facing the air mattered even more.", DESIGN),
    (1966, "Engines", "Double the displacement", "The new formula allowed three liters without forced induction. Displacement is the volume swept by the pistons.", "Jack Brabham asked Repco to build a V8 around an existing Oldsmobile design. A compact engine left room for the rear suspension. He won the drivers’ title in his own car.", BRABHAM),
    (1981, "Aerodynamics", "The gap under a moving car", "A 60 mm minimum clearance and a ban on sliding skirts challenged teams that used flexible seals to keep outside air from leaking under the car.", "Lotus tried two chassis on the 88. The outer structure would move under aerodynamic load independently of the driver’s compartment. Officials kept it out of competition.", "https://www.formula1.com/en/latest/article/re-writing-the-f1-rule-book-part-1-from-wing-cars-to-flat-bottoms.EJZ73Lnn0c6EgcMKMAWOU"),
    (1983, "Aerodynamics", "The flat floor", "The new flat-bottom requirement removed the deep underbody tunnels that teams had used to pull the car toward the road.", "Brabham had to replace its planned design. The BT52 went from redesign to racing in weeks. Nelson Piquet won in Brazil on its debut.", RULES),
    (1988, "Engines", "Less fuel and less boost", "Turbo cars faced two tighter limits. Fuel fell from 195 to 150 liters and maximum boost pressure from 4 to 2.5 bar.", "Honda revised the V6 for McLaren’s MP4/4. Each liter had to carry the car farther. An engine that converted more of the fuel’s energy into useful work could race harder for longer.", "https://www.formula1.com/en/latest/article/ferrari%27s-divine-deliverance-remembering-an-emotional-monza-1-2-for-the.7upr6UiYRa4sEcE6AkuySi"),
    (1989, "Engines", "The turbo disappears", "After limits on fuel and boost, turbocharging was banned. Teams had to use naturally aspirated engines.", "McLaren and Honda switched from a turbo V6 to a V10. Without a compressor feeding the cylinders, the shape of the intake and the engine speed became especially valuable.", RULES),
    (1994, "Controls", "The driver takes over", "Rules removed aids including active suspension, traction control and anti-lock braking.", "Williams lost the automatic ride-height control used on the previous generation. Passive springs and dampers had to keep the floor working as fuel burned off and the car pitched under braking.", RULES),
    (1995, "Safety", "Less power, less wing", "The engine ceiling fell from 3.5 to 3.0 liters. Restrictions on the wings reduced the area available to generate load.", "Designers had to recover grip while meeting tighter cockpit safety requirements. Move the center of aerodynamic load too far forward and the rear can become unstable in fast corners.", SAFETY),
    (1998, "Tires", "Narrower cars", "Overall width fell from two meters to 1.8 meters. The dry tires gained grooves.", "McLaren’s MP4/13 won nine races. A narrower track changes how much load moves between the inside and outside tires in a corner. Teams had to rethink suspension and balance together.", RULES),
    (2005, "Tires", "One set for the distance", "Ordinary dry running required one set through qualifying and the race, subject to specific exceptions.", "An engineer chasing a quick qualifying lap also had to think about the last stint. Locking a wheel could wear a flat patch into a tire needed for the entire afternoon.", TIRE_ERAS[2][-1]),
    (2006, "Engines", "Two cylinders fewer", "The standard formula changed from 3.0-liter V10s to 2.4-liter V8s. A restricted V10 provision remained.", "Honda built a new V8. Different firing pulses changed the vibrations passing into the chassis. A bracket that lasted a race on the old engine needed testing again.", HONDA),
    (2009, "Aerodynamics", "A second path for air", "Simpler wings and bodywork came with a return to dry slicks. Kinetic energy recovery was optional.", "Brawn used a second channel in its diffuser, the expanding passage at the back of the floor. More room for exiting air helped the floor generate load. Rivals developed their own versions.", IDEAS),
    (2010, "Strategy", "The fuel goes in before the start", "The ban on refueling during the race separated the fuel plan from the pit schedule. Drivers could qualify with little fuel and start with enough for the whole race.", "Designers had to package the larger fuel cell. Engineers had to find a setup that would work both with a heavy car on the opening lap and with a much lighter one at the finish.", "https://www.formula1.com/en/latest/article/deciding-the-grid-a-history-of-f1-qualifying-formats.1oh1hemlnZ4x9rt2nff8vn"),
    (2011, "Controls", "Drag on demand", "F1 replaced the brief F-duct era with a regulated movable rear flap, DRS.", "McLaren’s 2010 duct changed how air flowed over the rear wing. Under DRS, engineers designed for two flap positions. Low drag on the straight had to give way to predictable grip for braking.", IDEAS),
    (2014, "Engines", "Two electric machines", "A 1.6-liter turbo V6 replaced the naturally aspirated V8. The MGU-K worked on the drivetrain and the MGU-H on the turbo shaft.", "Mercedes integrated combustion, electrical deployment and cooling. A fast lap depended on where energy was recovered and spent. The W05 won 16 of 19 Grands Prix.", DESIGN),
    (2017, "Tires", "More rubber, more air to move", "Wider cars, tires and wings reversed much of the narrow-track approach.", "The front wheels now displaced more air. Teams had to manage that wake before it reached the floor. A design with more cornering grip could still lose time on a long straight.", RULES),
    (2018, "Safety", "A new load path", "The halo became compulsory above the cockpit. The surrounding chassis had to sustain the forces transmitted through the mounts.", "Teams reinforced the survival cell and shaped fairings around the halo. The air passing the driver also feeds the engine inlet just behind the helmet.", HALO),
    (2019, "Aerodynamics", "A wider, simpler front wing", "The FIA restricted the devices that steered air around the front tires. This aimed to reduce the disturbed air a following driver had to race through.", "Engineers could still vary the loading across the wing. More load near its tips changes where the wake of the rotating front wheels goes. Test the floor behind them as well as the wing itself.", "https://www.formula1.com/en/latest/article/f1-rules-and-regulations-what7s-new-for-2019.2DIt7TEs9YqI8IY6mEcwsM"),
    (2020, "Controls", "Steering in two directions", "The rules allowed a driver to steer the front wheels. Could moving the steering wheel in and out also count as steering?", "Mercedes’ dual-axis steering (DAS) let drivers change front toe, the angle the wheels make with the car’s centerline when viewed from above. That gave them another way to manage tire temperatures. At the Austrian GP the stewards rejected Red Bull’s protest. The 2021 rules closed that option.", F1 + "mercedes-das-system-ruled-legal-as-red-bull-protest-rejected.6LLyYKJ0BFRQD4t6v6m1c0"),
    (2021, "Aerodynamics", "A diagonal cut in the floor", "The allowable floor narrowed toward the rear tires and teams lost the slots along its edges. Both measures aimed to trim downforce.", "Removing area can cost load even at unchanged pressure. Engineers also had to control air spilling under the remaining floor. A pressure map could separate those two effects.", "https://www.formula1.com/en/latest/article/tech-tuesday-what-exactly-are-the-revised-2021-aero-regs-and-will-they-shake.43LD6esoOR8JHy5gZOicYz"),
    (2022, "Aerodynamics", "Tunnels under the floor", "Shaped floor tunnels returned with 18-inch wheels. The rules aimed to help one car follow another through turns.", "Red Bull’s RB18 made effective use of the new floor. Running lower can accelerate the air, but too little clearance can break down the flow. Engineers must test bumps and braking, too.", RULES),
    (2023, "Aerodynamics", "Steadying the floor", "After cars bounced at speed in 2022, the FIA raised floor edges by 15 mm and the narrowest part of the diffuser also moved up.", "A higher edge changes how much outside air reaches the tunnels. Sweep the model through several heights to see whether the load changes smoothly as the suspension compresses.", "https://www.formula1.com/en/latest/article/from-cutting-curfews-to-grid-penalties-10-rule-changes-you-need-to-know-about-for-the-2023-f1-season.5EN5ENd23oOqFDnw8fD0rp"),
    (2025, "Controls", "How far can a wing bend?", "From the Spanish Grand Prix the FIA reduced the permitted front wing deflection in its symmetric load test from 15 mm to 10 mm. The limit applies to a specific test fixture.", "Designers can change the direction and number of carbon fiber layers to adjust stiffness. A stiffer wing can shift the balance at speed, so engineers must check the effect on the rear of the car too.", "https://www.fia.com/news/fia-insights-staying-ahead-curve-why-fia-stiffening-tests-around-wing-flexibility"),
    (2026, "Engines", "Power and drag on the same lap", "The MGU-H disappears. The MGU-K electrical limit rises to 350 kW, with deployment restrictions. Both wings can change configuration.", "Teams balance cooling openings, battery use and wing settings. Lower drag reduces the energy needed to reach a target speed. Electrical overtaking assistance is a separate function.", TECH),
]

FACTS = [
    (1951, "Two winners in one car", "Luigi Fagioli and Juan Manuel Fangio share the French Grand Prix victory. A driver change can create two names on a results sheet for a single winning car.", "https://www.formula1.com/en/results/1951/races"),
    (1966, "Whose name was on the nose?", "Jack Brabham became world champion in a Brabham. His team built the car around a Repco engine derived from an Oldsmobile V8.", BRABHAM),
    (1976, "A winner with six wheels", "The Tyrrell P34 used four small front wheels. They could hide behind the nose more easily than two tall ones. Jody Scheckter won the Swedish Grand Prix in it.", IDEAS),
    (1977, "An upside-down wing under the driver", "Lotus shaped the passages beneath the 78 to speed up the air under the car. Lower pressure beneath the body let the air above press the car down.", IDEAS),
    (1992, "A car that adjusted its own height", "Williams used active suspension on the FW14B. The system adjusted the car’s attitude, helping its wings and floor work through braking and acceleration.", IDEAS),
    (2009, "The winning idea was underneath", "Look behind the rear wheels of the Brawn. Its double diffuser gave air another route out from beneath the car. Jenson Button and Brawn ended the year with both titles.", IDEAS),
    (2010, "The driver was part of an air duct", "In McLaren’s MP4-25 the driver could block a cockpit opening and redirect air to stall the rear wing. The reduced drag helped on straights. The device lasted one season.", IDEAS),
    (2023, "One loss each. Which season was stronger?", "McLaren won 15 of 16 Grands Prix in 1988. Red Bull won 21 of 22 in 2023. One missed win cost McLaren a larger share of its shorter season.", "../../car/history/?year=1988&compare=2023"),
]


def research_pages(publish):
    photos = photo_inventory()
    archive = {row["year"]: row for row in json.loads((DATA / "season-cars.json").read_text(encoding="utf-8"))}

    def picture(year):
        photo = photos[str(year)]
        name = esc(archive[year]["car"])
        return f"""<figure><img loading="lazy" decoding="async" src="../../assets/car-history/cards/{year}.webp" alt="{name}">
<figcaption>{name} · <a href="{esc(photo['file'])}">{esc(photo['author'])}</a> /
<a href="{esc(photo['url'])}">{esc(photo['license'])}</a></figcaption></figure>"""

    def note(year, title, copy, source, label):
        return f"""<article id="fact-{year}">{picture(year) if year not in (1976, 2010) else illustration(year)}
<span class="eyeline">{year}</span><h2>{title}</h2><p>{copy}</p>
<a href="{esc(source)}">{label} →</a></article>"""

    facts = "".join(note(year, title, copy, source, "Compare results" if year == 2023 else "Source")
                    for year, title, copy, source in FACTS)
    publish("learn/facts/index.html", "F1 facts", f"""<div class="reading workshop">
<h1>F1 facts</h1><p class="lead">Eight details to look for the next time you see an old race car.</p><p><strong>Why it matters:</strong> Cars that look unusual often reveal a real engineering problem. Each example links to a source so you can check the story yourself.</p><p><a href="../glossary/">Look up an unfamiliar term</a></p>
<nav class="lab-links" aria-label="Jump to a story"><a href="#fact-1976">Six wheels</a><a href="#fact-2010">F-duct</a><a href="#fact-2023">Dominant seasons</a><a href="../../car/history/">All 77 seasons →</a></nav>
<div class="engineering-grid">{facts}</div></div>""", desc="Shared wins, six wheels and the engineering stories behind eight surprising F1 results.")
    timeline = []
    for year, category, title, change, response, source in ERA_RULES:
        ref = esc(source)
        timeline.append(f"""<article id="rule-{year}" data-kind="{category}">
<span class="eyeline">{year} · {category}</span><h3>{title}</h3><p>{change}</p><p>{response}</p>
<div class="case-foot"><a href="{ref}">Reference</a><a href="../../car/history/?year={year}">Season results →</a></div></article>""")
    filters = "".join(f'<button type="button" aria-pressed="false">{category}</button>'
                      for category in sorted({row[1] for row in ERA_RULES}))
    publish("learn/research/index.html", "Research and development", f"""<div class="reading workshop">
<div class="research-intro"><header><span class="eyeline">Car engineering</span>
<h1>Research &amp; development</h1><p class="lead">A new floor can make a car faster in a wind tunnel and slower at the track. The team needs to understand where that difference comes from before building a second one.</p><p><strong>Why it matters:</strong> Improving a car requires checking whether a computer model, a wind tunnel and the real track tell the same story. A part that looks faster in one test is not automatically faster in a race.</p><p><a href="../glossary/">Look up an unfamiliar term</a></p>
<nav class="lab-links" aria-label="Research topics"><a href="#rules">FIA rule changes</a><a href="../engineer/#tunnel">Testing allowances</a><a href="../../car/?car=2025&amp;view=tunnel#assembly">3D wind tunnel</a></nav>
</header>{picture(2022)}</div>
<section id="development"><h2>Follow a floor upgrade</h2>
<div class="engineering-grid">
<article><span class="eyeline">Design</span><h3>Where does grip disappear?</h3><p>Suppose the driver loses the rear on corner entry. Compare steering, speed and ride height with a stable lap. If braking lifts the rear too far, the diffuser may stop drawing air smoothly through the floor.</p><a href="../telemetry/#data-link">Follow the sensor signals</a></article>
<article><span class="eyeline">Simulation</span><h3>Change one edge</h3><p>Start with a computer model of the original floor, using computational fluid dynamics (CFD). The simulation divides the air into small cells and calculates pressure and air speed. Compare a changed edge at several heights and angles. Check that the downward force changes gradually as the car tilts forward or back.</p><a href="../car/">How the floor works</a></article>
<article><span class="eyeline">Tunnel</span><h3>Will it work off center?</h3><p>Run both shapes over a moving belt. Turn the model a few degrees to mimic a crosswind. Repeat the baseline. A gain smaller than the variation between identical runs is weak evidence for spending a limited test allowance.</p><a href="../engineer/#tunnel">Check the FIA testing scale</a></article>
<article><span class="eyeline">Track</span><h3>Does the evidence agree?</h3><p>Make the part, check its stiffness and dimensions, then compare old and new specifications in practice. Pressure probes sample the air. Flow paint reveals surface patterns. Check tire age, fuel and wind before trusting a faster lap.</p><a href="{PIT}">Track testing explained</a></article>
</div>
<div class="balance"><div><h3>Would you race the new floor?</h3><p>In this example the extra load saves 0.18 seconds in corners but adds drag. Move the straight-line loss. At what point would you keep the original part?</p></div>
<div><label>Time lost on straights <input id="drag-trade" type="range" min="0" max="36" value="11" step="1"></label>
<output id="trade-answer" for="drag-trade">0.11 s lost · 0.07 s faster per lap</output><small>Illustration with fixed corner gain. Actual load and drag change with speed.</small></div></div></section>
<section id="rules"><h2>When the FIA changes the rules</h2>
<p>Explore 26 turning points from 1950 to 2026. Each example pairs a rule with a design decision. For a specific event, check the dated rules and amendments.</p>
<nav class="lab-links" aria-label="Rule sources"><a href="https://historicdb.fia.com/regulations/formula-one">Historic F1 regulations</a><a href="https://www.fia.com/regulation/category/110">FIA editions and amendments</a><a href="{TECH}">2026 technical rules</a><a href="{FIA}">2026 testing restrictions</a><a href="../tyres/#tire-eras">Tire history</a></nav>
<div id="filter-rules" hidden><button type="button" aria-pressed="true">All</button>{filters}</div>
<div class="engineering-grid">{''.join(timeline)}</div></section></div>""",
            scripts=("evolution/research",), desc="Follow a floor upgrade and explore how F1 teams responded to regulation changes from 1950 to 2026.")


def illustration(year):
    if year == 1976:
        path = '<path fill="#327acf" stroke="#acc8f9" stroke-width="2" d="M68 64H170L208 90H311L389 62H415V178H389L311 150H208L170 176H68Z"/><ellipse fill="#0c1420" cx="221" cy="120" rx="35" ry="19"/>'
        for x, size in [(104, 40), (158, 40), (348, 74)]:
            path += f'<path d="M{x} 46V194" stroke="#a5b1c6" stroke-width="6"/>'
            for y in [46,194]:
                path += f'<rect x="{x-size/2}" y="{y-size/4}" width="{size}" height="{size/2}" rx="6" stroke="#8898a8" fill="#070a0f"/>'
        label = "Tyrrell P34 · four front wheels, two rear"
    else:
        path = """<path d="M41 158L170 127L222 77L350 141L396 141L399 78H438V166H41Z" fill="#768ba5"/>
<path stroke="#57daf4" stroke-width="5" d="M30 65H137L175 120H298L394 98L458 60m-24 0h24l-10 22" fill="none"/>
<circle cx="136" cy="156" r="36" fill="#171921" stroke="#a5b1c6"/><circle cx="354" cy="156" r="40" fill="#171921" stroke="#a5b1c6"/>"""
        label = "McLaren F-duct · airflow toward the rear wing"
    return f'<figure><svg viewBox="0 0 480 240" role="img" aria-label="{label}">{path}</svg><figcaption>{label} · schematic</figcaption></figure>'
