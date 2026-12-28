"""Public regulation positions plus representative engineering measurements."""

# x,y denote schematic locations in the top view. A point can cover several
# related devices. There is deliberately no claim to have a team sensor list.
STATIONS = [
    ("C1", 266, 137, "Facing the driver", "Above the survival cell just ahead of the cockpit opening. This looks back toward the driver’s hands. A matching housing can take its place."),
    ("C2", 97, 112, "Nose camera", "The left nose position takes a camera or housing. Across from it sits a lightweight housing or an FIA diagnostic camera. Its low viewpoint shows front wheel movement against the road."),
    ("C3", 360, 98, "Shoulder view", "An optional mount beside the airbox gives an offset view near the driver’s shoulder. The nearby cockpit rim gives a reference for head movement."),
    ("C4", 386, 137, "Roll hoop", "The T-shaped mount above the engine air inlet carries a required camera. The elevated view puts both front wheels in frame and makes steering corrections easier to spot."),
    ("C5", 195, 137, "360° camera", "The other required camera sits on the centerline forward of the cockpit. Low surrounding bodywork keeps the panoramic view clear."),
    ("C6", 644, 137, "Rear impact structure", "A camera requested here looks straight back through the tail. Wide-angle lenses can make a following car look farther away than the timing gap suggests."),
    ("H", 321, 137, "Inside the helmet", "A separate forward-facing camera can be requested in the helmet. Compare its bouncing horizon with the roll hoop view. The driver’s head moves relative to the chassis."),
    ("01", 135, 138, "Air speed and pressure", "A pitot probe in clean air compares total and static pressure. Engineers use air density to estimate air speed. A headwind can change this reading at the same road speed."),
    ("02", 168, 54, "Wheel speed and brake heat", "An upright pickup detects passing teeth or magnetic targets. Engineers compare the four speeds for a lockup. An infrared sensor looking at the disc tracks surface temperature, while hydraulic transducers measure brake line pressure."),
    ("03", 169, 234, "Tire pressure and surface heat", "A sensor on the rim reports internal pressure. An external infrared array can scan across the tread. Hot inner edges can motivate a camber check. Surface temperature and gas temperature respond at different rates."),
    ("04", 218, 183, "Suspension and ground clearance", "Position sensors on inboard suspension mechanisms record travel. Downward-looking optical sensors can measure clearance. Compare front and rear traces to see pitch under braking. A curb can fool a height sensor for an instant."),
    ("05", 273, 182, "Steering and pedals", "Steering angle comes from the steering mechanism, accelerator demand from pedal position sensors. Align these with brake pressure to see when the driver releases the brake and begins to turn."),
    ("06", 328, 181, "Motion and crash recorder", "A chassis inertial unit tracks acceleration and rotation. The FIA’s separate accident data recorder takes an external 500 g accelerometer bolted to the survival cell near the centerline under the seat. That range describes the instrument. It is not a typical cornering load."),
    ("07", 327, 96, "Driver safety", "In-ear accelerometers track head motion in an accident. A high-speed accident camera records the driver for safety analysis. Investigators synchronize these with chassis acceleration to separate head movement from car motion."),
    ("08", 385, 192, "Fuel and energy store", "Fuel passes from the tank through a flow meter. Inspectors check its calibration and use the fuel properties to evaluate energy flow. The battery management system tracks cell voltages and temperatures. Voltage times current gives instantaneous electrical power."),
    ("09", 447, 66, "Cooling circuits", "Temperature sensors before and after heat exchangers show how much the fluid cools. A pressure channel can reveal a sudden loss. Compare readings on laps with similar speed and clean air."),
    ("10", 469, 136, "Combustion and turbo", "Intake pressure and temperature describe the incoming charge. Shaft speed monitors the turbo. Oil pressure, oil temperature and coolant pressure help detect a problem before a driver feels it."),
    ("11", 542, 137, "Hybrid and transmission", "Shaft torque and rotational speed give mechanical power. Compare them with the electrical measurements at the motor drive. Gear position and clutch travel help isolate an interrupted shift from an engine problem."),
    ("12", 540, 220, "Practice survey", "A temporary rake behind a wheel or across the rear of the car samples pressure at many points. Run at a set speed, change one part and repeat. The team compares the wake with the tunnel and simulation."),
    ("13", 590, 82, "Wing position", "A position signal lets engineers compare a command with actual flap travel. For 2026 the FIA can check how long both front and rear wing adjusters take to transition. The 2023 and 2025 display cars predate that system."),
    ("14", 438, 200, "Timing, logging and radio", "Two official timing transponders identify the car at timing loops. Their exact mounts follow timekeeper instructions. The car’s logger time-stamps sensor channels. The antenna sends a selection to the pits, where engineers align it with lap and sector times."),
]


def instrument_map():
    pins, notes = [], []
    for code, x, y, title, text in STATIONS:
        kind = "camera" if code[0].isalpha() else "sensor"
        pins.append(f'<a href="#station-{code}" class="{kind}" aria-label="{code} · {title}"><circle cx="{x}" cy="{y}" r="17"/><text x="{x}" y="{y+5}" text-anchor="middle">{code}</text></a>')
        notes.append(f'<details id="station-{code}" class="{kind}"><summary><b>{code}</b>{title}</summary><p>{text}</p></details>')
    return f"""
<section id="instruments"><span class="eyeline">2026 · Instrument map</span><h2>Where does the data come from?</h2>
<p>Choose a marker or open a reading below. The six FIA camera positions are shown in blue with the helmet view. Amber numbers group sensor families by area. Team layouts vary and the exact inventory is private.</p>
<div class="instrument-layout">
<div class="probe-map"><svg viewBox="0 0 705 280" role="group" aria-label="F1 instrument locations viewed from above. Nose at left.">
<defs><pattern id="station-mesh" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 22V0H22" stroke="#33435a" fill="none"/></pattern></defs>
<rect width="705" height="280" fill="url(#station-mesh)"/>
<g stroke="#839ab2" stroke-width="2" fill="#2c4056">
<path d="M55 26H18V249H55L39 144Z M675 41H627V237H675Z M230 62L302 33H495L603 79V199L495 245H302L230 216Z"/>
<path d="M142 62L230 126L199 48L149 122 M142 218L230 154L199 232L149 158 M529 47L474 141L565 44 M529 233L474 139L565 236" fill="none" stroke-width="5"/>
<path d="M32 140L214 113L287 95Q371 42 432 60L535 111L655 128V152L535 169L432 220Q371 238 287 185L214 167Z" fill="#536d86"/>
<path d="M360 136L455 116L580 140L455 164L360 144" fill="#162234"/>
<ellipse cx="322" cy="140" rx="58" ry="35" fill="#091423"/>
<g fill="#070d15"><rect x="121" y="8" width="84" height="61" rx="13"/><rect x="121" y="211" width="84" height="61" rx="13"/><rect x="500" y="6" width="89" height="71" rx="13"/><rect x="500" y="203" width="89" height="71" rx="13"/></g></g>
{''.join(pins)}</svg><div class="probe-controls" hidden><button data-bank="camera">Cameras · 7</button><button data-bank="sensor">Sensors · 14</button></div>
<p><a href="../?view=driver#benchCar">Driver view in 3D</a> · <a href="../?view=onboard#benchCar">Roll hoop view</a> · <a href="../../learn/telemetry/#data-link">Car to pit wall</a></p></div>
<div class="probe-notes">{''.join(notes)}</div></div>
</section>"""
