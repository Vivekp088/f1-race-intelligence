"""Technical field guides. Match rules, examples and equipment to their own season."""

import json
from html import escape

if __package__:
    from .instrumentation import instrument_map
    from .research import DATA, ERA_RULES, photo_inventory
else:
    from instrumentation import instrument_map
    from research import DATA, ERA_RULES, photo_inventory

TECH = "https://www.fia.com/system/files/documents/fia_2025_formula_1_technical_regulations_-_issue_02_-_2025-02-26.pdf"
SPORT = "https://api.fia.com/system/files/documents/fia_2025_formula_1_sporting_regulations_-_issue_5_-_2025-04-30.pdf"
PARC = "https://www.fia.com/news/fia-insights-parc-life-how-fias-parc-ferme-regulations-make-sure-car-qualifies-one-races"
TECH26 = "https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_19_-_2026-06-25.pdf"


def photograph(year, name, photo, prefix="../../", *, cover=False):
    asset = f"{year}.jpg" if cover else f"cards/{year}.webp"
    url = f"{prefix}assets/car-history/{asset}"
    image = f'<img src="{url}" width="640" height="360" decoding="async" alt="{escape(name)}">'
    if not cover:
        # A stable 16:9 frame keeps the jump targets in place before loading.
        image = (f'<a class="era-photo" href="{prefix}assets/car-history/{year}.jpg" '
                 f'aria-label="Full photograph of the {year} {escape(name)}">'
                 f'<span data-era-photo="{url}" role="img" aria-label="{escape(name)}"></span>'
                 f'<noscript>{image}</noscript></a>')
    return f"""<figure>{image}
<figcaption>{year} · {escape(name)} · <a href="{escape(photo['file'])}">{escape(photo['author'])}</a>
 / <a href="{escape(photo['url'])}">{escape(photo['license'])}</a></figcaption></figure>"""


def plate(label, drawing):
    return f"""<svg class="rig" role="img" aria-label="{label}" viewBox="0 0 520 280">
<defs><pattern id="mesh" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" stroke="#223041" fill="none"/></pattern></defs>
<rect width="520" height="280" fill="url(#mesh)"/>{drawing}</svg>"""


def garage_pages(publish):
    photos = photo_inventory()
    archive = {row["year"]: row for row in json.loads((DATA / "season-cars.json").read_text(encoding="utf-8"))}

    def guide(slug, eyebrow, title, intro, drawing, sections, resources, extra=""):
        panels = "".join(f'<article><h2>{title}</h2><p>{text}</p></article>' for title, text in sections)
        sources = "".join(f'<a href="{link}">{label}</a>' for label, link in resources)
        publish(slug + "/index.html", title, f"""<div class="reading workshop field-guide">
<div class="research-intro"><div><span class="eyeline">{eyebrow}</span><h1>{title}</h1><p class="lead">{intro}</p></div>{drawing}</div>
{extra}<div class="field-panels">{panels}</div><h2>Follow the evidence</h2>
<nav class="lab-links" aria-label="Sources and further reading">{sources}</nav></div>""", desc=intro)

    eras = []
    for year, category, title, change, response, source in ERA_RULES:
        row = archive[year]
        if row["wins"] * 2 <= row["races"]:
            continue
        eras.append(f"""<article>{photograph(year, row['car'], photos[str(year)])}
<span class="eyeline">{escape(row['team'])} · {row['wins']} wins in {row['races']} races</span>
<h2>{title}</h2><p>{change}</p><a href="../../learn/research/#rule-{year}">Team response</a>
 · <a href="../history/?year={year}">Season results</a></article>""")
    publish("car/eras/index.html", "Design eras", f"""<div class="reading workshop field-guide"><h1>Design eras</h1>
<p class="lead">Which cars won when the rules changed? Start with a photograph, then follow the engineering decision.</p>
<p>From the <a href="../../learn/research/">R&amp;D timeline</a>, these seasons had a constructor win more than half the Grands Prix. The photo shows a representative car. Wins count the whole constructor, including any other chassis it raced.</p>
<div class="research-intro">{photograph(2016, archive[2016]['car'], photos['2016'], cover=True)}
<div><span class="eyeline">Before the change · 2016</span><h2>Look above the cockpit</h2><p>The W07 won 19 of 21 races. Its cockpit was open. Under the wider 2017 rules the front wing span grew from 1,650 to 1,800 mm. The halo became mandatory in 2018. Follow those two steps in the photos to separate the changes.</p>
<a href="../history/?year=2016&amp;compare=2018">Compare the W07 and W09</a> · <a href="https://www.formula1.com/en/latest/article/f1-faster-cars-cockpit-protection-set-for-2017.6PhSaGfUmEm9qyeEZB7wqN">2017 dimensions</a></div></div>
<div class="field-panels era-plates">{''.join(eras)}</div></div>""")

    def items(phase, rows):
        return f'<fieldset><legend>{phase}</legend>' + "".join(
            f'<label><input type="checkbox"><span><strong>{name}</strong>{notes}</span></label>' for name, notes in rows
        ) + '</fieldset>'

    checklist = items("Before practice", [
        ("Declare the car", "The team submits its inspection declaration before running. The FIA can inspect the car independently and request parts, evidence or tests at any stage."),
        ("Establish the driver reference", "For 2026, driver reference mass with seat and equipment plus designated ballast must reach 82 kg. This limits the advantage of a lighter driver. It is a separate calculation from the whole-car minimum."),
        ("Load the wings", "A wing can match the drawings when still but bend at speed. Officials apply loads at specified points and check measured deflection against the tolerance for that test. Floor edges and the central floor can be loaded separately."),
        ("Record the floor", "The plank assembly under the floor starts at 10 mm with a 0.2 mm tolerance. Check the specified measuring holes and skids. The familiar ‘wooden plank’ can be a composite."),
    ]) + items("Qualifying and race", [
        ("Freeze the setup", "Parc fermé restricts setup changes from the qualifying window. Teams must document repairs and obtain permission where required. Inspectors can compare its specification against the record. Sprint weekends have separate windows."),
        ("Monitor fuel", "Check the fuel flow meter and logged flow. The 2025 maximum of 100 kg/h is a rate, with further limits at lower engine speed. In 2026 the key ceiling is fuel energy flow, 3,000 MJ/h. These values measure different quantities."),
        ("Check both wing adjusters", "For 2026 officials compare how long the front and rear mechanisms take to switch position. The static deflection test cannot tell them how quickly an actuator moves."),
        ("Audit the power unit", "Inspectors check meter calibration identifiers, fuel temperature, turbo speed and the way combustion and electrical power fall away. A peak on a broadcast speed trace cannot prove compliance."),
        ("Check the tires", "Officials can check set allocation, pressure and camber against event prescriptions. A slower lap alone does not show a breach. Teams separately track tread wear, temperatures and pace to decide when to pit."),
    ]) + items("After the flag", [
        ("Weigh the car and driver", "Officials can call in classified cars. If the driver has left the car, their measured mass is added back. Teams can also compare pre- and post-race body mass to plan hydration. Those readings serve a different purpose."),
        ("Sample and drain", "C6.5.2 requires a 0.70 L sample in 2026. Extra fuel can be required after a stop in practice. For mass checks, officials drain the fuel. Add nominal tire mass to 726 kg in qualifying or sprint qualifying and to 724 kg in other sessions. Apply any heat hazard increase."),
        ("Compare fluid fingerprints", "Gas chromatography separates fuel components. Inspectors compare the pattern and density with approved fuel. For oil, an infrared spectrum checks chemistry and a viscosity test checks resistance to flow."),
        ("Reconstruct the start", "Inspect the start logs for single clutch paddle use and compare the paddle input with clutch response. Inspectors can also scrutinize the pedal assembly and compare it with the drawings filed by the team."),
        ("Measure and report", "In 2026 C3.6.1 permits wear down to 8 mm around the three specified holes. The old 9 mm threshold applied to the 2025 cases below. Inspectors report discrepancies to the stewards, who hear the evidence and decide the outcome. Different cars may receive different detailed checks."),
    ])
    floor = plate("Plank thickness from new to the 2025 and 2026 wear limits.", """
<text x="26" y="37">PLANK THICKNESS · C3.6.1</text>
<path d="M28 84H492" stroke="#8397af" stroke-width="10"/>
<path fill="#48bfe3" d="M36 90h122v100H36z"/><path fill="#34c98a" d="M199 90h122v90H199z"/><path fill="#ffc357" d="M361 90h122v80H361z"/>
<path d="M17 180H503" stroke="#fff" stroke-width="2" stroke-dasharray="5 6"/>
<g text-anchor="middle"><text x="97" y="222">10 mm</text><text x="260" y="222">9 mm</text><text x="422" y="222">8 mm</text>
<text x="97" y="253">New</text><text x="260" y="253">2025 limit</text><text x="422" y="253">2026 limit</text></g>""")
    guide("car/checks", "Scrutineering · 2026", "How the FIA checks a car",
          "Follow an inspection from the first declaration to the scales. Tick each step as you learn it. This is a teaching checklist. The actual checks vary by event.", floor,
          [("Miami 2026 · The outline was 2 mm too wide", "Isack Hadjar lost his qualifying result after the floor boards on car 6 extended 2 mm beyond the permitted volume. The stewards applied C3.5.5. An inspector could measure a perfectly fresh plank and still find this separate geometry breach."),
           ("Monaco 2026 · Tape over a safety switch", "When Lando Norris stopped in second practice, a marshal needed to disengage the clutch. Clear tape covering the button made that impossible by hand. McLaren received a €30,000 fine with €10,000 suspended for 12 months under conditions. The team kept its results."),
           ("Belgium 2024 · Russell loses the win", "George Russell took the flag first at Spa. His Mercedes initially read 798.0 kg. After officials drained 2.8 liters of fuel, the scales showed 796.5 kg, 1.5 below that year’s minimum. The stewards disqualified car 63 and Lewis Hamilton inherited victory. The scales establish the shortfall, not which part caused it."),
           ("Hungary 2021 · A sample costs second place", "Sebastian Vettel finished second. The FIA could extract only 0.3 liters from the Aston Martin. The rule then required one liter. The team believed more remained inside, but officials needed a physical sample to test the fuel. Vettel was disqualified."),
           ("China 2025 · Two cars underweight", "Charles Leclerc and Pierre Gasly each recorded 799 kg after draining. Both missed the minimum by 1 kg. A final classification can change after the podium."),
           ("China 2025 · One floor too thin", "Lewis Hamilton’s readings were 8.6, 8.6 and 8.5 mm. The lowest was half a millimeter below the limit. An aggressive ride height can increase contact with the road, but a reading alone cannot tell us the cause.")],
          [("2026 technical rules · C3–C9, issue 19", TECH26),
           ("São Paulo inspection report", "https://www.fia.com/system/files/decision-document/2026_sao_paulo_grand_prix_-_race_scrutineering.pdf"),
           ("Hadjar decision", "https://www.fia.com/system/files/decision-document/2026_miami_grand_prix_-_infringement_-_car_6_-_technical_nonconformity_floor_board.pdf"),
           ("McLaren decision", "https://www.fia.com/system/files/decision-document/2026_monaco_grand_prix_-_infringement_-_car_1_-_technical_non-conformity_cds.pdf"),
           ("Russell decision", "https://www.fia.com/news/f1-russell-disqualified-belgian-gp-hamilton-inherits-victory"),
           ("Vettel decision", "https://www.fia.com/news/f1-vettel-disqualified-hungarian-grand-prix-result"),
           ("2025 technical rules · 3–6", TECH), ("Sporting rules · 31, 35, 40", SPORT), ("FIA inspection procedure", PARC),
           ("China decisions", "https://www.fia.com/news/f1-ferraris-leclerc-and-hamilton-and-alpines-gasly-disqualified-china"),
           ("Fuel meter checks", "https://www.fia.com/system/files/decision-document/2025_abu_dhabi_grand_prix_-_p1_and_p2_scrutineering.pdf"),
           ("What can teams change?", "../../learn/practice-runs/")],
          '<div class="field-panels checks">'+checklist+'''</div><h2>Inside the 2026 São Paulo inspection</h2>
<div class="field-panels"><article><h3>Every car</h3><p>Officials checked starting pressures, tire sensor coverage, fuel energy flow, turbo speed, clutch use at the start and transition times for both sets of adjustable wings.</p></article>
<article><h3>Selected cars</h3><p>Car 14 underwent rear wing and floor edge flex tests. Cars 63 and 77 had clutch paddle linearity checks. Officials analyzed fuel from 12, 6 and 30 during the race and sampled 16 afterward.</p></article>
<article><h3>Random inspection</h3><p>After the finish, the FIA selected car 23 for a physical throttle pedal inspection against its technical submissions. All reported checks passed. A car appearing in this report does not imply wrongdoing.</p></article></div>
<h2>What happens when a car fails?</h2><p>The technical delegate reports measurements. Stewards hear the team, consider the rule in force that weekend and decide which result or penalty changes.</p>''')

    wheel = plate("Illustrative steering wheel with shift LEDs, radio, DRS, pit limiter, display, paddles and rotary settings.", """
<path d="M130 40v190m260-190v190" stroke="#8896aa" stroke-width="34" stroke-linecap="round"/>
<path d="M97 62Q60 46 56 90L47 208Q49 254 110 229L160 204H360L410 229Q471 254 473 208L464 90Q460 46 423 62L352 42H168Z" stroke="#72849a" stroke-width="3" fill="#202a39"/>
<path d="M94 96L86 190M426 96L434 190" stroke="#070e17" stroke-linecap="round" stroke-width="48"/>
<rect x="175" y="64" width="170" height="88" rx="9" fill="#060810"/><path d="M192 52h136" stroke="#34c98a" stroke-width="7" stroke-dasharray="6 4"/>
<g text-anchor="middle"><text x="260" y="99">GEAR</text><text x="260" y="137" style="font-size:36px">5</text>
<circle cx="141" cy="94" r="17" fill="#ba0600"/><text x="141" y="101">R</text>
<circle cx="379" cy="94" r="17" fill="#086a8e"/><text x="379" y="101">P</text>
<text x="140" y="151">DRS</text><text x="379" y="151">BB</text></g>
<g stroke="#ffb547" fill="#131821" stroke-width="4"><circle cx="219" cy="185" r="21"/><circle cx="301" cy="185" r="21"/><path d="M218 185l12-12M301 185l-8-14"/></g>""")
    guide("car/cockpit", "2025 wheel · 2026 instrumentation", "Behind the wheel",
          "Follow a driver into the pits. Shift with the paddles, confirm the call by radio and slow down before engaging the limiter. Each team arranges the controls differently.", wheel, [
           ("R · Talk to the engineer", "A radio button opens the voice channel. A driver can report front locking or poor traction. Engineers compare the report with brake and wheel speed traces. A broadcast clip can reach viewers later."),
           ("P · Control pit speed", "The driver brakes before the line and engages a speed limiter. That button cannot instantly slow a car arriving too fast. The limiter stays on through the restricted zone."),
           ("Paddles and rotary dials", "Paddles behind the grips request shifts and control clutch engagement. Shift lights help the driver keep eyes on the road. BB adjusts brake balance. More front bias asks the front tires for more braking force and can raise the risk of a front lockup."),
           ("DRS · A 2025 control", "In eligible zones a driver could open a rear wing flap to reduce drag. Braking closed it. The 2026 active aero system changes both wings. Overtake assistance is a separate electrical function."),
           ("Camera or housing?", "The high camera above the air intake looks over the halo. Nose positions give a much lower view. Rear-facing footage helps explain how close a pursuing car was. The 2025 rules specify positions and allow housings at some points, so a visible pod need not contain a live camera."),
           ("What the pit wall receives", "Pictures, driver radio and the measurements from electronic control units are different streams. A speed trace can show acceleration but cannot recover every wheel setting or the driver’s steering effort.")],
          [("2026 cameras, recorders and timing · C8", TECH26), ("Mercedes data systems", "https://www.mercedesamgf1.com/news/feature-data-and-electronics-in-f1-explained"), ("McLaren testing", "https://www.mclaren.com/racing/formula-1/guide-to-pre-season-testing/"), ("Wheel photo and controls", "https://www.mercedesamgf1.com/news/how-does-an-f1-steering-wheel-work"), ("2025 cameras · 8.17", TECH),
           ("Data path", "../../learn/telemetry/#data-link"), ("2026 changes", "../../learn/research/#rule-2026")],
          instrument_map() + '<h2>Read the 2025 wheel</h2>')

    rake = plate("A rake samples the wake at a grid of points. Tubes connect probes to a pressure scanner.", """
<text x="26" y="38">AIRFLOW</text><text x="211" y="38">RAKE</text><text x="364" y="38">SCANNER</text>
<path class="flow-test" d="M20 79H210M20 127H210M20 175H210M20 223H210" stroke="#48bfe3" stroke-width="4" stroke-dasharray="12 6"/>
<path d="M213 60V250M246 60V250M279 60V250M200 79H291M200 127H291M200 175H291M200 223H291" stroke="#c4ccd5" stroke-width="3"/>
<g fill="none" stroke="#ffb547" stroke-width="3"><path d="M279 79Q340 79 384 126M279 127L384 142M279 175L384 158M279 223Q343 223 384 174"/></g>
<rect x="384" y="93" width="96" height="114" rx="6" fill="#123144" stroke="#48bfe3"/><path d="M393 160L407 135L420 157L431 108L444 151L456 145L468 180" fill="none" stroke="#48bfe3" stroke-width="3"/>""")
    guide("learn/practice-runs", "Trackside engineering", "What teams learn in practice",
          "The fastest lap rarely answers the first question on Friday. Does the car on track behave like the one in the wind tunnel? Follow a front wing test from the factory to qualifying.", rake, [
           ("FP1 · Establish a baseline", "On a standard weekend, start with a known setup. Run a measured sequence, then change one variable such as front flap angle. Keep tire age, fuel and run length close. Check the driver’s comments alongside steering input and corner speed."),
           ("Read the metal grid", "An aero rake holds many pressure probes in a known pattern. Tubes feed a scanner. A team maps the readings by position to see how a tire or wing disturbs the air behind it. A low total-pressure region can reveal a wake. The grid itself disturbs the flow, so test runs are short."),
           ("Read the paint", "Flow visualization paint leaves streaks as the air moves it over the surface. A sudden change in direction may suggest separation. Compare photos with computer predictions. Paint alone cannot tell you how many newtons of load the wing made."),
           ("FP2 · Separate pace and wear", "Run a short, lighter-fuel sequence and a longer stint. Log lap and sector times, temperatures, tire age, fuel use and traffic. A lighter tank can hide tire degradation. Remove pit laps and flag interruptions before comparing trends."),
           ("FP3 · Check the compromise", "Try a qualifying run, then check the curbs and braking stability. More wing can improve corner speed but cost speed on the straight. A Sprint weekend compresses the work into one practice, so teams can divide tests between cars."),
           ("How many changes?", "There is no universal number of setup edits before qualifying. Teams face limited track time, component allocations, tire rules and specification requirements. A legal wing adjustment and a replacement power unit are different decisions. Exceeding an allocation can carry a grid penalty."),
           ("When the setup is locked", "Under the 2025 rules teams can adjust the existing front wing flap within the permitted limits. Changing suspension setup under parc fermé can force a pit lane start. A requested repair outside the permitted list needs the FIA technical delegate’s agreement. The team supplies evidence and a replacement of equivalent specification where required."),
           ("Close the loop", "Compare pressure at the same probe, speed, yaw and ride height in the tunnel, simulation and track run. If a difference persists, check probe calibration and alignment before redesigning a part. Repeat the baseline as the track improves.")],
          [("Practice preparation", "https://www.formula1.com/en/latest/article/the-insiders-guide-to-preparing-a-car-through-practice.5xWpgp8nsTh6PCowm7bDEE"),
           ("Rake photos", "https://www.formula1.com/en/latest/article/from-aero-rakes-to-flow-vis-5-key-terms-you-need-to-know-for-f1-pre-season-testing.7gcryzPYiJAm1FqJGIrC9u"),
           ("FIA procedure", PARC), ("Sporting rules · 40", SPORT), ("FIA checks", "../../car/checks/"), ("Run a tunnel test", "../../car/?view=tunnel#benchCar")])

    lane = plate("Pit wall above the fast lane, pit boxes and garages in the working lane. Traffic travels left to right.", """
<rect x="72" y="20" width="376" height="42" rx="5" fill="#314257"/><text x="260" y="48" text-anchor="middle">Pit wall · race engineers</text>
<path d="M22 86H498M22 139H498" stroke="#9eadbf" stroke-width="2"/>
<path d="M50 113H458l-13-10m13 10l-13 10" fill="none" stroke="#48bfe3" stroke-width="4"/>
<text x="260" y="104" text-anchor="middle">Fast lane</text>
<path d="M48 113Q92 113 140 170H248Q315 170 369 113" stroke="#ffb547" stroke-width="4" stroke-dasharray="9 6" fill="none"/>
<text x="380" y="186" text-anchor="middle">Working lane</text>
<rect x="118" y="201" width="162" height="56" fill="#664323"/><text x="199" y="236" text-anchor="middle">Garage</text>""")
    guide("learn/pit-wall", "Race operations", "From pit wall to pit box",
          "The driver hears a short instruction to come in. Before that call, the team has to find a gap, choose tires and confirm the crew can service the car safely.", lane, [
           ("Where the team sits", "The pit wall faces the track across the pit lane from the garages. Race engineers and senior decision makers monitor the cars there or inside the garage. Other strategists work at the factory on the same timing feed. Seating varies by team and circuit."),
           ("Why this garage?", "Teams usually occupy garages in the previous constructors’ championship order, subject to the event layout. This does not give a team priority in traffic. Pit control governs the exit and the team must release its driver safely."),
           ("From timing to a call", "A strategist estimates the time to enter, stop and return. Compare that cost with the gaps to slower cars. A faster new tire helps little if the driver rejoins behind traffic. The race engineer relays the call to the driver while the crew prepares the selected set."),
           ("Two cars, one box", "A car travels along the fast lane, moves into its working area and stops on the marks. The crew lifts it, changes wheels and confirms they are secure. Two teammates arriving too close together can force the second to wait. This is a double stack."),
           ("Why simulate?", "Vary the tire pace, pit delay, safety car timing and rival response across repeated virtual races. Compare the spread of outcomes and the cost of the worst plausible delay. Re-run as real laps replace assumptions. The result depends on what the model includes."),
           ("Red Bull and Oracle", "Oracle reports more than 200 billion strategy simulations for Red Bull in 2025. Running many scenarios at once helps explore how an opponent might react. Our simulator is an independent teaching example. Its parameters do not reproduce Red Bull’s private model.")],
          [("Red Bull paddock guide", "https://www.redbullracing.com/int-en/bulls-guide-to-the-paddock"), ("Oracle case study", "https://www.oracle.com/redbullracing/"),
           ("Strategy roles", "https://www.formula1.com/en/latest/article/watch-the-insiders-guide-to-f1-strategists.6VT3445ugVd0bh85Pw5slO"),
           ("Pit lane rules", SPORT), ("Bahrain 2025 · lap 14", "../../studio.html?session=10014&amp;lap=14&amp;view=strategy&amp;drivers=RUS,PIA"),
           ("Try a pit window", "../strategy/#simulation")])
