"""Independent diagram of the 24 numbered features in McLaren's public 2017 guide."""

from html import escape

TEAM = "https://www.mclaren.com/racing/indycar/2017/steering-wheel-indy-f1-3188887/"
PHOTO = ("https://images.ctfassets.net/gy95mqeyjg28/53M5G3q9XjhvLmxrwPIbWq/"
         "e213cf380d39ef274d36645c48fe67d2/F1Wheel_InlineImage.jpg?fm=webp&q=75&w=3840")
DRIVERS = "https://www.mclaren.com/racing/formula-1/2025/another-seven-f1-questions-youve-been-afraid-to-ask/"
MERCEDES = "https://www.mercedesamgf1.com/news/how-does-an-f1-steering-wheel-work"

# Keep the public callout order. These are functional descriptions, not an ECU map.
CONTROLS = [
    ("PCU8 display", "The screen changes pages and gives color feedback when a driver selects a function. A glance can confirm a change before the next braking zone."),
    ("Launch map", "The blue toggle selects the start setting. McLaren reported that Alonso kept that map through to his first stop in 2017."),
    ("+1 · Fine adjustment", "The pink button steps through settings in ones. Pair it with the lower left dial and the +10 button for larger changes."),
    ("Brake balance", "The blue wheel shifts braking effort between the axles. Too much effort at the front can lock a front tire when grip runs out."),
    ("Braking torque", "The green roller fine-tunes how braking torque is shared. A setting that feels stable at the end of a straight can feel different in a slower turn."),
    ("PLS · Pit limiter", "Brake before the pit entry line, then use the yellow button to hold the speed limit. Arrive too fast and the limiter cannot undo the overspeed."),
    ("BRK · Spare button", "This red button had a configurable role. McLaren gives an example of cutting electric assistance under blue flags to save energy."),
    ("Engine braking", "The orange roller changes how much the engine slows the rear wheels when the driver lifts off. It can change the feel of corner entry."),
    ("MAX · Power mode", "Choose a power unit setting for several laps. Compare this with OT, a short burst for a single fight over position."),
    ("+ · Increase", "Move up within the setting selected by the lower right dial. The value being changed depends on the current menu."),
    ("H · Right selector", "This dial has 14 positions. Turn to the desired function, then use the white plus and minus buttons to adjust it."),
    ("R · Tires and pit signals", "I and W select intermediates or wets and activate the rain light. Tire diameter matters to the limiter. BOX confirms a stop if radio fails. PUNCT protects the drivetrain after a puncture."),
    ("C · Left selector", "Choose one of 14 functions. The two pink buttons help the driver enter a value while keeping both hands on the grips."),
    ("− · Decrease", "Step down within the right dial’s selected function. The matching plus button sits on the opposite side."),
    ("N · Neutral", "Disengage the drive gears when parking or stopping at a grid position. This is separate from limiting speed in the pit lane."),
    ("Differential trim", "A second differential adjustment. The inside and outside rear wheels travel different distances in a corner. The differential affects how freely they turn relative to one another."),
    ("X · Confirm or default", "Confirm a selection or access a fallback setting. One use is to work around a sensor failure under the engineer’s direction."),
    ("OT · Overtake", "Request a short change in energy deployment to attack or defend. Using battery energy now can leave less for the next straight."),
    ("Differential balance", "The red roller changes a differential setting that affects stability. More coupling between the rear wheels can also change how readily the car turns."),
    ("Deployment level", "The yellow roller raises or lowers deployment. The driver can manage how much assistance to spend over a lap."),
    ("+10 · Coarse adjustment", "Jump through the left dial’s settings in tens. Use +1 for the remaining steps."),
    ("PTT · Team radio", "The left toggle opens the radio channel. A driver can report a lockup while the engineer checks the wheel speed traces."),
    ("Flag indicators", "The two vertical light strips can repeat blue, yellow and red flag signals. McLaren also used light combinations to send messages."),
    ("Shift lights", "Alonso took the blue lights on the right as his upshift cue. Red lights occupy the middle. McLaren could assign the green lights on the left to other tasks."),
]

# Original drawing coordinates. A native selector duplicates all targets for small screens.
def face():
    def control(n, x, y, body, w=43, h=43):
        mark = (f'<rect x="{-w/2}" y="{-h/2}" width="{w}" height="{h}" '
                f'rx="{min(w,h)/2 if w==h else 7}"/>')
        return (f'<g data-key="{n}" transform="translate({x} {y})">'
                f'<title>{n} · {escape(CONTROLS[n-1][0])}</title>{body}'
                f'<g class="hw-zone">{mark}</g></g>')

    def button(n, x, y, label, color, ink="#111722"):
        return control(n, x, y,
            f'<circle r="20" fill="url(#hw-steel)"/><circle r="18.5" fill="#030608"/>'
            f'<circle r="15" fill="{color}"/><circle r="15" fill="url(#hw-gloss)"/>'
            f'<text y="4.5" font-size="{12 if len(label)>2 else 15}" fill="{ink}">{label}</text>')

    def roller(n, x, y, color):
        notches = "".join(f'<path d="M-12 {v}h24" stroke="#000" stroke-opacity=".55" stroke-width="2"/>' for v in range(-17,18,7))
        return control(n, x, y,
            f'<rect x="-17" y="-28" width="34" height="56" rx="8" fill="url(#hw-steel)"/>'
            f'<rect x="-15" y="-26" width="30" height="52" rx="7" fill="#080a0c"/>'
            f'<rect x="-12" y="-22" width="24" height="44" rx="5" fill="{color}"/>{notches}'
            f'<rect x="-12" y="-22" width="24" height="44" rx="5" fill="url(#hw-gloss)"/>'
            '<path d="M-10 0H10" stroke="#fff" stroke-width="2"/>',40,60)

    def dial(n, x, y, label, angle):
        ticks = "".join(f'<path transform="rotate({-135+i*270/13:.2f})" d="M0 -29V-34" stroke="#eee" stroke-width="2"/>' for i in range(14))
        if n==12:
            ticks=''.join(f'<path transform="rotate({a})" d="M-8 -30L-10 -44H10L8 -30Z" fill="{c}"/>' for a,c in [
                (-62,"white"),(-24,"#b4f058"),(12,"#5acfff"),(49,"#ffdf4f"),(90,"#ff6939")])
        return control(n,x,y,
            f'<circle r="38" fill="#070a0d" stroke="#434c5c"/>{ticks}'
            f'<g transform="rotate({angle})"><circle r="26" fill="url(#hw-rubber)" stroke="#778292"/>'
            '<rect x="-8" y="-28" width="16" height="56" rx="6" fill="url(#hw-steel)" stroke="#090d15"/>'
            f'<path d="M0 -26v11" stroke="#fff" stroke-width="3"/></g><text y="49" font-size="14" fill="white">{label}</text>',90,90)

    def lamps(n, x, y, colors, step):
        row = "".join(f'<circle cx="{step[0]*i}" cy="{step[1]*i}" r="5.6" fill="{c}"/>' for i,c in enumerate(colors,-(len(colors)//2)))
        return control(n,x,y,row,224 if n==24 else 24,20 if n==24 else 54)

    frame = """<svg id="hw-face" viewBox="0 0 744 414" role="img" aria-label="Schematic of Alonso’s 2017 McLaren wheel, with its display between two handgrips and three selector dials below.">
<defs>
<linearGradient id="hw-rubber"><stop stop-color="#171b22"/><stop offset=".22" stop-color="#464f59"/><stop offset=".54" stop-color="#252c34"/><stop offset="1" stop-color="#090b10"/></linearGradient>
<linearGradient id="hw-steel" x2=".3" y2="1"><stop stop-color="#a8b3c0"/><stop offset=".4" stop-color="#46505c"/><stop offset=".75" stop-color="#171d28"/><stop offset="1" stop-color="#778296"/></linearGradient>
<linearGradient id="hw-gloss" x2="0" y2="1"><stop stop-color="white" stop-opacity=".47"/><stop offset=".42" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="black" stop-opacity=".32"/></linearGradient>
<linearGradient id="hw-glass" x2=".5" y2="1"><stop stop-color="#233446"/><stop offset=".6" stop-color="#080d14"/><stop offset="1" stop-color="#111820"/></linearGradient>
<pattern id="hw-weave" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path fill="#14181f" d="M0 0h7v7H0z"/><path fill="#272d36" d="M0 0h3.5v3.5H0zM3.5 3.5H7V7H3.5Z"/></pattern>
<g id="hw-grip">
<path d="M153 88C103 154 108 279 148 352L106 386Q71 382 61 342Q21 189 62 87Q77 47 142 48Z" fill="url(#hw-rubber)" stroke="#667182" stroke-width="2"/>
<path d="M78 140C57 203 72 286 101 349" fill="none" stroke="#596675" stroke-width="2" stroke-dasharray="4 5"/>
<path d="M117 187L215 185V241L121 238Q104 210 117 187Z" fill="url(#hw-steel)" stroke="#12171d" stroke-width="3"/>
</g></defs>
<use href="#hw-grip"/><use href="#hw-grip" transform="translate(744 0) scale(-1 1)"/>
<path d="M92 87Q105 53 155 44Q372 -4 589 44Q639 53 652 87L637 109L558 107L542 244L585 255L562 316Q372 354 182 316L159 255L202 244L186 107L107 109Z" fill="url(#hw-weave)" stroke="url(#hw-steel)" stroke-width="5"/>
<path d="M161 78Q372 41 583 78L558 252L521 309H223L186 252Z" fill="#111722" stroke="#404a58" stroke-width="3"/>
<path d="M198 217H546L527 315H217Z" fill="url(#hw-weave)"/>
<g font-family="Manrope, system-ui" font-weight="800" text-anchor="middle">"""
    pieces = [
        control(1,372,135,'<rect x="-121" y="-76" width="242" height="152" rx="15" fill="#030509" stroke="#657182" stroke-width="3"/><rect x="-112" y="-67" width="224" height="134" rx="9" fill="url(#hw-glass)"/><path d="M-110 -64H76L-110 18Z" fill="white" opacity=".04"/>'
            '<g id="hw-screen" fill="#efeff2" aria-hidden="true"><text y="-32" font-size="13" letter-spacing="3">CONTROL GUIDE</text>'
            '<text id="hw-index" y="12" font-size="43" fill="#ffb563"></text>'
            '<text id="hw-title" y="42" font-size="16"></text></g>',246,158),
        button(2,564,74,"","#21a8fa"),
        button(3,625,72,"+1","#ff9ad9"),
        roller(4,656,114,"#495dcd"), roller(5,578,139,"#14a75a"),
        button(6,528,139,"PLS","#ffdd1b"), button(7,528,196,"BRK","#ed303a","white"),
        roller(8,596,207,"#ea9416"), button(9,528,248,"MAX","#232835","white"),
        button(10,522,298,"+","#f1f4f8"),
        dial(11,462,266,"H",20),dial(12,372,266,"R",-18),dial(13,282,266,"C",4),
        button(14,222,298,"−","#f1f4f8"),button(15,216,248,"N","#29db79"),
        roller(16,148,207,"#999fa9"),button(17,216,196,"X","#222731","white"),
        button(18,216,139,"OT","#ffdc1b"),roller(19,166,139,"#c6282c"),
        roller(20,88,114,"#f2c313"),button(21,119,72,"+10","#ff9ad9"),
        button(22,180,74,"","#454e5a"),
        lamps(23,234,78,["#358cff","#ffda30","#ff615d"],(0,16)),
        lamps(23,510,78,["#358cff","#ffda30","#ff615d"],(0,16)),
        lamps(24,372,40,["#53d898"]*5+["#ff605d"]*5+["#5fa4ff"]*5,(15,0)),
    ]
    return frame+"".join(pieces)+"</g></svg>"


def cockpit(publish, instrument_map, tech26, tech):
    opts, notes = [], []
    for i,(topic, text) in enumerate(CONTROLS,1):
        opts.append(f'<option value="{i}">{i:02d} · {escape(topic)}</option>')
        notes.append(f'<div><h3>{escape(topic)}</h3><p>{escape(text)}</p></div>')
    publish("car/cockpit/index.html","Behind the wheel",f"""
<div class="reading workshop field-guide">
<header id="wheel">
<span class="eyeline">Cockpit · McLaren MCL32 · 2017</span>
<h1>Behind the wheel</h1>
<p class="lead">Where does the driver reach when the engineer calls “box”? Find the yellow PLS button, then explore the other controls on Fernando Alonso’s wheel.</p></header>
<section id="hw-study" aria-label="Interactive steering wheel guide">
<div class="hw-picture">{face()}
<p>Illustrated reference · Numbers follow McLaren’s 2017 guide</p></div>
<div class="hw-reader">
<div class="hw-tools" hidden>
<label for="hw-pick">Choose a control or tap the wheel</label>
<select id="hw-pick">{"".join(opts)}</select>
<div><button type="button" id="hw-back" aria-label="Previous wheel feature">←</button>
<span id="hw-count"></span>
<button type="button" id="hw-next" aria-label="Next wheel feature">→</button></div>
</div>
<div id="hw-notes" aria-live="polite" aria-atomic="true">{"".join(notes)}</div>
<nav class="hw-sources" aria-label="Team references">
<a href="{escape(PHOTO)}" target="_blank" rel="noopener noreferrer">McLaren’s numbered photo</a>
<a href="{TEAM}">Team guide</a></nav>
</div></section>
<div class="field-panels">
<article><h2>What sits behind the grips?</h2><p>Drivers use rear paddles for gear changes and clutch control. Watch the shift lights across the top, then listen for the engine pitch to drop as the next gear engages. The front view shows only the controls visible from the seat. <a href="../?view=drive#benchCar">Try the paddles and watch the gears change</a></p></article>
<article><h2>Do Norris and Piastri use the same layout?</h2><p>McLaren says the two drivers could assign different functions to similar buttons on the 2025 MCL39. Each had personal grips, display preferences and rear toggle settings. <a href="{DRIVERS}">Read McLaren’s explanation</a></p></article>
</div>
{instrument_map()}
<h2>Follow the evidence</h2>
<nav class="lab-links" aria-label="Sources and further reading">
<a href="{tech26}">2026 cameras and recorders · C8</a><a href="{tech}">2025 cameras · 8.17</a>
<a href="{MERCEDES}">Mercedes on paddles and braking</a>
<a href="../../learn/telemetry/#data-link">Car to pit wall</a><a href="../../learn/research/#rule-2026">2026 changes</a>
</nav></div>""",
          scripts=("evolution/wheel",),
          desc="Find the pit limiter, brake balance and shift lights on Fernando Alonso’s 2017 McLaren. Explore the 2026 sensor and camera map.")
