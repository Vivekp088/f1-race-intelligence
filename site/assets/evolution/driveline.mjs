// A constant-speed test stand, in SI units except kW and kJ. None of the
// ratios, torques or pack parameters are from the car shown in the Garage.
export const teeth = [14, 16, 18, 20, 22, 24, 26, 28];
export const capacity = 1000,
  finalDrive = 4.5,
  efficiency = 0.9;
const wheelOmega = 160 / 3.6 / 0.36,
  electric = 72;
export function ratio(gear) {
  if (!Number.isInteger(gear) || gear < 1 || gear > teeth.length) throw RangeError("Invalid gear");
  return (50 - teeth[gear - 1]) / teeth[gear - 1];
}
export function shift(gear, direction) {
  ratio(gear);
  return Math.max(1, Math.min(8, gear + Math.sign(direction)));
}
export function point(gear, mode, stored) {
  if (
    !["brake", "engine", "deploy"].includes(mode) ||
    !Number.isFinite(stored) ||
    stored < 0 ||
    stored > capacity
  )
    throw RangeError("Invalid operating point");
  const reduction = finalDrive * ratio(gear);
  const omega = wheelOmega * reduction;
  const ice = mode === "brake" ? 0 : (330 * omega) / 1000;
  const k =
    mode === "deploy" && stored > 0 ? electric : mode === "brake" && stored < capacity ? -electric : 0;
  const rate = k > 0 ? -k / efficiency : -k * efficiency;
  return {
    gear,
    mode,
    stored,
    k,
    ice,
    rate: rate || 0,
    omega,
    wheelOmega,
    rpm: (omega * 30) / Math.PI,
    torque: ((ice + k) * 1000) / wheelOmega,
    power: ice + k,
  };
}
// Split at the exact energy boundary. Any remainder is spent with the K off.
export function advance(p, seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) throw RangeError("Invalid interval");
  const room = p.rate > 0 ? capacity - p.stored : p.stored;
  const limit = p.rate ? room / Math.abs(p.rate) : Infinity;
  const active = Math.min(limit, seconds);
  const stored =
    seconds >= limit
      ? p.rate > 0
        ? capacity
        : 0
      : Math.min(capacity, Math.max(0, p.stored + p.rate * seconds));
  return {
    next: point(p.gear, p.mode, stored),
    active,
    shaftKJ: p.k * active,
    batteryKJ: stored - p.stored,
  };
}

const routes = {
  brake: "Wheels → gearbox → generator → battery",
  engine: "V6 → clutch → gearbox → rear wheels",
  deploy: "Battery → motor + V6 → gearbox → wheels",
};
const prompts = {
  brake:
    "The rear wheels turn the motor-generator (MGU-K). Its resistance slows the car on track. The inverter sends electricity back to the battery.",
  engine:
    "Fuel burns in the cylinders. The pistons turn the crankshaft. The closed clutch carries that twist into the gearbox. Try an upshift.",
  deploy:
    "Electricity flows from the battery through the inverter to the MGU-K. It now acts as a motor, adding torque to the crank alongside the V6.",
};

export function controls(panel, redraw, allowAnimation, sound) {
  const el = (id) => document.getElementById(id);
  const say = (id, t) => {
    const n = el(id);
    if (n.textContent !== t) n.textContent = t;
  };
  const modes = [...panel.querySelectorAll("[data-energy]")];
  const signed = (n) => (n > 0 ? "+" : "") + Math.round(n);
  const initial = () => point(4, "engine", 500);
  let p = initial(),
    playing = false,
    turns = 0,
    axle = 0,
    chargeFlow = 0,
    previous = -1,
    notice = "";
  const stops = [
    [
      "V6",
      "Each connecting rod turns the same crankshaft. Watch the pistons as you change the engine speed.",
    ],
    [
      "MGU-K",
      "Look for the copper windings. This machine can resist the crank to generate electricity or help it turn as a motor.",
    ],
    [
      "Battery",
      "The cyan blocks show stored energy. The finned inverter beside them converts current between the battery and the motor.",
    ],
    [
      "Clutch",
      "A stack of friction plates links the crank to the input shaft. A separate clutch paddle lets the driver ease away at the start.",
    ],
    [
      "Gears",
      "The pairs stay meshed. A locking sleeve couples one gear to the output shaft. The gold pair changes when you pull a paddle.",
    ],
    [
      "Differential",
      "The final drive turns the power path through 90°. The differential lets the outside wheel spin faster through a bend.",
    ],
    [
      "Half-shaft",
      "One shaft connects each side of the differential to its wheel. Grip at the contact patches turns axle torque into a push against the road.",
    ],
  ];
  let station = 0,
    stacked = false;
  function stack(on) {
    stacked = on;
    el("driveStack").setAttribute("aria-pressed", String(on));
    el("driveSpread").setAttribute("aria-pressed", String(!on));
    redraw();
  }
  el("driveStack").onclick = () => {
    stack(true);
    locate(4);
  };
  el("driveSpread").onclick = () => {
    stack(false);
    locate(4);
  };
  function locate(i) {
    station = (i + stops.length) % stops.length;
    const [name, hint] = stops[station];
    say("drivePart", station + 1 + " / " + stops.length + " · " + name);
    say("driveMarker", station === 4 ? "Gear " + p.gear : name);
    say(
      "drivePartHint",
      station === 4 && stacked
        ? "In the car the output shaft sits above the input shaft. Only the gold pair transfers torque. Try Open layout to see all eight pairs."
        : hint,
    );
    redraw();
  }
  el("drivePrev").onclick = () => locate(station - 1);
  el("driveNext").onclick = () => locate(station + 1);
  locate(0);
  const idle = "The wheels keep the same speed. Watch the engine RPM as you shift.";
  function render(force = false) {
    const stopped = p.mode !== "engine" && p.k === 0;
    const rounded = Math.round(p.stored);
    if (!force && previous === rounded && !stopped) return;
    previous = rounded;
    const route = stopped
      ? p.mode === "brake"
        ? "Full battery · Regeneration stops"
        : "Battery empty · V6 only"
      : routes[p.mode];
    say("drivePath", route);
    say("driveRoute", route);
    say("driveGear", String(p.gear));
    say("driveRpm", Math.round(p.rpm).toLocaleString("en-US") + " rpm");
    say("driveRatio", ratio(p.gear).toFixed(2) + " ∶ 1");
    say("driveTorque", Math.round(p.torque).toLocaleString("en-US") + " N·m");
    say("drivePower", Math.round(p.power) + " kW");
    say("driveSplit", "V6 " + Math.round(p.ice) + " kW  /  MGU-K " + signed(p.k) + " kW");
    say("driveCharge", rounded.toLocaleString("en-US") + " / 1,000 kJ");
    say(
      "driveRate",
      p.rate === 0 ? "Holding" : (p.rate > 0 ? "+" : "−") + Math.abs(p.rate).toFixed(1) + " kJ/s",
    );
    el("driveMeter").value = p.stored;
    el("driveLeds").style.setProperty("--lit", Math.min(100, (100 * p.rpm) / 14000) + "%");
    el("driveDown").disabled = p.gear === 1;
    el("driveUp").disabled = p.gear === 8;
    for (const b of modes) b.setAttribute("aria-pressed", String(b.dataset.energy === p.mode));
    say(
      "driveLesson",
      stopped
        ? p.mode === "brake"
          ? "The store is full. On track the friction brakes still slow the car. Try Deploy to spend some energy."
          : "The store is empty. The V6 keeps driving the wheels. Try Brake to recover energy."
        : prompts[p.mode],
    );
    say("driveResponse", notice || idle);
  }
  function play(on) {
    playing = on;
    if (!on) sound?.stop();
    say("drivePlay", on ? "Pause" : "Play");
    el("drivePlay").setAttribute("aria-pressed", String(on));
    redraw();
  }
  function choose(gear, mode, explain) {
    const old = p;
    p = point(gear, mode, p.stored);
    sound?.follow(p.rpm,gear-old.gear,mode==="brake");
    locate(gear !== old.gear ? 4 : mode === "brake" ? 2 : mode === "deploy" ? 1 : 0);
    notice =
      explain ||
      "Gear " +
        gear +
        " · " +
        Math.round(old.rpm) +
        " → " +
        Math.round(p.rpm) +
        " rpm. " +
        (gear > old.gear
          ? "A taller gear gives less torque multiplication."
          : "A shorter gear gives more torque multiplication.");
    render(true);
    redraw();
  }
  for (const b of modes)
    b.onclick = () =>
      choose(
        p.gear,
        b.dataset.energy,
        b.dataset.energy === "engine"
          ? idle
          : "Press Play or step one second to see the battery change.",
      );
  el("driveUp").onclick = () => choose(shift(p.gear, 1), p.mode);
  el("driveDown").onclick = () => choose(shift(p.gear, -1), p.mode);
  // The script-only fallback steps through energy with no running clock.
  // Its calculator must keep working when WebGL and audio are both absent.
  const audioButton=el("driveSound");
  audioButton.closest(".rev-control").hidden=!sound;
  if(sound) audioButton.onclick=()=>{
    if(!playing)play(true);
    sound.toggle(p.rpm,p.mode==="brake");
  };
  el("drivePlay").onclick = () => {
    notice = "";
    render(true);
    play(!playing);
  };
  el("driveReset").onclick = () => {
    p = initial();
    turns = 0;
    axle = 0;
    chargeFlow = 0;
    notice = "";
    locate(0);
    play(false);
    render(true);
  };
  function tick(seconds) {
    const step = advance(p, seconds);
    // Visual rotation is slowed 240 times. The energy clock is in model seconds.
    turns += (p.omega * seconds) / 240;
    axle += (p.wheelOmega * seconds) / 240;
    chargeFlow += step.active * Math.sign(p.k);
    p = step.next;
    const hit = p.mode !== "engine" && !p.k;
    if (hit) {
      play(false);
      notice = "Battery limit reached. Switch modes to continue.";
    }
    render(hit);
    return step;
  }
  el("driveStep").onclick = () => {
    play(false);
    const step = tick(1);
    if (p.mode === "engine") notice = "1 s · V6 only. The crank turns and battery charge holds steady.";
    else if (step.active > 0)
      notice =
        "1 s · " +
        Math.abs(step.shaftKJ).toFixed(1) +
        " kJ " +
        (step.shaftKJ < 0 ? "recovered at the shaft" : "of motor assist") +
        " · Battery " +
        (step.batteryKJ > 0 ? "+" : "") +
        step.batteryKJ.toFixed(1) +
        " kJ.";
    render(true);
  };
  el("driveExplain").onclick = () => {
    const block = el("driveTheory");
    block.hidden = !block.hidden;
    el("driveExplain").setAttribute("aria-expanded", String(!block.hidden));
  };
  render(true);
  return {
    enter() {
      play(
        allowAnimation &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches &&
          (p.mode === "engine" || p.k !== 0),
      );
    },
    leave() {
      if (playing) play(false);
    },
    frame(seconds) {
      if (playing) tick(seconds);
      return { p, turns, axle, chargeFlow, playing, station, stacked };
    },
  };
}
