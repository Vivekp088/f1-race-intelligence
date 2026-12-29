// Teaching inputs only. Each tuple is [key,label,unit,min,max,step,default].
// SI internally. Each solver returns columns, numerical rows and scalar checks.
export const settings = {
  "DYN-01": [
    ["k", "Spring stiffness", "kN/m", 35, 200, 5, 100],
    ["c", "Damping", "N·s/m", 200, 6500, 100, 1800],
    ["m", "Sprung mass", "kg", 150, 320, 5, 205],
    ["freq", "Road frequency", "Hz", 0.5, 10, 0.1, 3.5],
    ["bump", "Road amplitude", "mm", 0, 10, 0.5, 4],
    ["aero", "Peak aero load", "N", 0, 1600, 50, 400],
    ["gap", "Static clearance", "mm", 20, 90, 1, 45],
  ],
  "DYN-03": [
    ["fx", "Brake − / drive +", "N", -9000, 9000, 100, -4200],
    ["fy", "Corner demand", "N", -9000, 9000, 100, 4000],
    ["load", "Vertical load", "N", 1000, 6500, 100, 3200],
    ["mu", "Reference grip", "", 0.6, 2.5, 0.05, 1.6],
    ["slope", "Load sensitivity", "", 0, 0.3, 0.01, 0.12],
    ["ratio", "Lateral factor", "%", 65, 120, 1, 95],
  ],
  "DYN-04": [
    ["ax", "Brake − / drive +", "g", -2, 1.5, 0.05, -1],
    ["ay", "Left turn +", "g", -1.8, 1.8, 0.05, 0.85],
    ["height", "Mass center height", "mm", 180, 430, 5, 275],
    ["m", "Vehicle mass", "kg", 600, 1100, 10, 800],
    ["base", "Wheelbase", "m", 2.6, 3.8, 0.05, 3.4],
    ["track", "Track width", "m", 1.4, 2, 0.05, 1.6],
    ["bias", "Static front share", "%", 40, 60, 1, 46],
    ["down", "Downforce", "N", 0, 12000, 100, 0],
  ],
  "PWR-01": [
    ["regen", "Recovery efficiency", "%", 0, 95, 1, 75],
    ["kw", "Deployment request", "kW", 0, 350, 5, 225],
    ["initial", "Starting charge", "%", 0, 100, 1, 60],
    ["m", "Vehicle mass", "kg", 650, 1000, 10, 800],
    ["drive", "Drive efficiency", "%", 50, 100, 1, 88],
    ["cap", "Recharge limit", "MJ", 5, 8.5, 0.5, 8.5],
  ],
  "PWR-03": [
    ["final", "Final drive", "", 2, 5, 0.05, 3.45],
    ["shift", "Shift threshold", "rpm", 8500, 13500, 100, 11500],
    ["cut", "Torque interruption", "ms", 0, 200, 10, 60],
    ["torque", "Crank torque", "N·m", 200, 650, 5, 440],
    ["limit", "Traction limit", "kN", 5, 25, 0.5, 13],
    ["area", "Drag area", "m²", 0, 1.8, 0.05, 0.9],
    ["mass", "Vehicle mass", "kg", 600, 1100, 10, 800],
  ],
  "THM-01": [
    ["power", "Brake heating", "kW", 0, 250, 5, 135],
    ["duty", "Braking per 10 s", "s", 1, 4, 0.5, 2],
    ["h", "Duct convection", "W/(m²·K)", 10, 360, 5, 150],
    ["holes", "Cooling passages", "", 0, 60, 2, 36],
    ["width", "Rotor thickness", "mm", 18, 36, 1, 25],
    ["start", "Initial temperature", "°C", 25, 750, 5, 300],
    ["eps", "Emissivity", "", 0, 0.95, 0.05, 0.8],
  ],
  "STR-01": [
    ["core", "Core depth", "mm", 3, 40, 1, 15],
    ["angle", "Off-axis plies", "°", 0, 90, 5, 45],
    ["blocks", "Ply groups per skin", "", 1, 4, 1, 1],
    ["load", "Center load", "N", 25, 600, 25, 200],
    ["span", "Support span", "mm", 300, 900, 25, 500],
    ["shear", "Core shear modulus", "MPa", 15, 150, 5, 50],
  ],
  "OBS-01": [
    ["begin", "First sample", "", 1, 150, 1, 1],
    ["length", "Window", "samples", 10, 100, 5, 65],
    ["gap", "Gap threshold", "ms", 400, 1600, 50, 800],
  ],
};
export const defaults = (id) =>
  Object.fromEntries(settings[id].map((row) => [row[0], row[6]]));
const PI = Math.PI,
  G = 9.80665;
export function simulate(id, p, rows, refine = 1) {
  if (!Object.hasOwn(settings, id) || ![1, 2, 4].includes(refine))
    throw RangeError("Invalid experiment");
  for (const [k, label, , lo, hi] of settings[id]) {
    if (
      !Number.isFinite(p[k]) ||
      p[k] < lo ||
      p[k] > hi ||
      (["blocks", "holes", "length", "begin"].includes(k) &&
        !Number.isInteger(p[k]))
    )
      throw RangeError(label);
  }
  return solvers[id](p, refine, rows);
}
const packet = (columns, rows, stats, extra = {}) => ({
  columns,
  rows,
  stats,
  ...extra,
});
function ride(p, d) {
  const k = p.k * 1000,
    w = Math.sqrt(k / p.m),
    z = p.c / (2 * p.m * w),
    wd = w * Math.sqrt(Math.abs(1 - z * z)),
    rows = [],
    dt = 0.002 / d;
  let y = 0.008,
    v = 0,
    minimum = Infinity,
    err = 0;
  const road = (t) => (p.bump / 1000) * Math.sin(2 * PI * p.freq * t);
  const accel = (t, x, u) => {
    const height = p.gap + 1000 * (x - road(t));
    const load =
      p.aero * (0.25 + 0.75 * Math.exp(-(((height - 28) / 20) ** 2)));
    const roadVelocity =
      (p.bump / 1000) * 2 * PI * p.freq * Math.cos(2 * PI * p.freq * t);
    return (-k * (x - road(t)) - p.c * (u - roadVelocity) - load) / p.m;
  };
  for (let n = 0; n <= 2000 * d; n++) {
    const t = n * dt;
    const analytic =
      0.008 *
      Math.exp(-z * w * t) *
      (wd < 1e-7
        ? 1 + w * t
        : z > 1
          ? Math.cosh(wd * t) + ((z * w) / wd) * Math.sinh(wd * t)
          : Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
    err = Math.max(err, Math.abs(y - analytic));
    const clear = p.gap + (y - road(t)) * 1000;
    minimum = Math.min(minimum, clear);
    if (n % (4 * d) === 0)
      rows.push([t, 1000 * y, clear, 1000 * road(t), 1000 * analytic]);
    const a = accel(t, y, v),
      v2 = v + 0.5 * dt * a,
      b = accel(t + dt / 2, y + 0.5 * dt * v, v2),
      v3 = v + 0.5 * dt * b,
      c = accel(t + dt / 2, y + 0.5 * dt * v2, v3),
      v4 = v + dt * c,
      e = accel(t + dt, y + dt * v3, v4);
    y += (dt / 6) * (v + 2 * v2 + 2 * v3 + v4);
    v += (dt / 6) * (a + 2 * b + 2 * c + e);
  }
  return packet(
    ["Time · s", "Body · mm", "Gap · mm", "Road · mm", "Free solution · mm"],
    rows,
    {
      "Natural · Hz": w / (2 * PI),
      "Damping ratio": z,
      "Min gap · mm": minimum,
    },
    {
      errorMM: !p.bump && !p.aero ? err * 1000 : null,
      warning:
        minimum <= 0
          ? "Ground contact predicted. The linear model has no bump stops. Ignore the response after first contact."
          : "",
    },
  );
}
function grip(p) {
  const x = p.load * p.mu * (p.load / 3000) ** -p.slope,
    y = (x * p.ratio) / 100;
  const effort = Math.hypot(p.fx / x, p.fy / y),
    s = Math.max(1, effort);
  const rows = Array.from({ length: 161 }, (_, i) => {
    const a = (i - 80) / 80;
    return [a * x, y * Math.sqrt(1 - a * a), -y * Math.sqrt(1 - a * a)];
  });
  return packet(
    ["Drive · N", "Left · N", "Right · N"],
    rows,
    {
      "Demand · %": 100 * effort,
      "Applied X · N": p.fx / s,
      "Applied Y · N": p.fy / s,
    },
    {
      limits: [x, y],
      point: [p.fx / s, p.fy / s],
      warning:
        effort > 1
          ? "Demand exceeds the grip envelope. The applied vector is shortened along the same direction."
          : "",
    },
  );
}
function transfer(p) {
  const rows = [],
    weight = p.m * G,
    b = p.bias / 100;
  for (let i = 0; i <= 100; i++) {
    const h = ((p.height / 1000) * i) / 100,
      dx = (p.ax * weight * h) / p.base,
      dy = (p.ay * weight * h) / p.track;
    const f = b * weight - dx + 0.45 * p.down,
      r = (1 - b) * weight + dx + 0.55 * p.down;
    const wheel = [
      f / 2 - dy * b,
      f / 2 + dy * b,
      r / 2 - dy * (1 - b),
      r / 2 + dy * (1 - b),
    ];
    if (Math.min(...wheel) < 0)
      throw RangeError(
        "Wheel lift. Reduce acceleration or mass center height, or add downforce. This model needs four contact patches.",
      );
    rows.push([i, ...wheel]);
  }
  const [, fl, fr, rl, rr] = rows.at(-1);
  return packet(
    [
      "Demand · %",
      "Front left · N",
      "Front right · N",
      "Rear left · N",
      "Rear right · N",
    ],
    rows,
    {
      "Front axle · N": fl + fr,
      "Rear axle · N": rl + rr,
      "Total · N": fl + fr + rl + rr,
    },
  );
}
// Baseline Section C issue 19, C5.2. No special sectors, low-grip reduction or override.
export const ceiling = (v) =>
  Math.max(0, Math.min(350, v <= 340 ? 1800 - 5 * v : 6900 - 20 * v));
function hybrid(p, d) {
  const rows = [],
    dt = 0.05 / d;
  let soc = (4 * p.initial) / 100,
    stored = 0,
    spent = 0,
    braking = 0,
    work = 0;
  // Synthetic 90-second duty trace with six braking zones.
  for (let i = 0; i <= 1800 * d; i++) {
    const t = i * dt,
      u = t % 15,
      v = u < 2 ? 345 - u * 112.5 : u < 12 ? 120 + (u - 2) * 22.5 : 345;
    const decel = u < 2,
      initialSoc = soc,
      priorStored = stored,
      priorSpent = spent;
    let power = 0;
    if (i < 1800 * d && decel) {
      const energy =
        (p.m * (v * v - (v - 112.5 * dt) ** 2)) / (2 * 3.6 ** 2 * 1e6);
      braking += energy;
      const inc = Math.max(
        0,
        Math.min((energy * p.regen) / 100, 0.35 * dt, p.cap - stored, 4 - soc),
      );
      power = (-inc * 1000) / dt;
      stored += inc;
      soc += inc;
    } else if (i < 1800 * d && u < 12) {
      const use = Math.min(soc, (Math.min(p.kw, ceiling(v)) * dt) / 1000);
      power = (use * 1000) / dt;
      spent += use;
      work += (use * p.drive) / 100;
      soc -= use;
    }
    if (i % (2 * d) === 0)
      rows.push([t, 25 * initialSoc, power, v, priorStored, priorSpent]);
  }
  return packet(
    [
      "Time · s",
      "Charge · %",
      "DC power · kW",
      "Speed · km/h",
      "Recovered · MJ",
      "Deployed · MJ",
    ],
    rows,
    {
      "Recovered · MJ": stored,
      "Deployed · MJ": spent,
      "Motor work · MJ": work,
    },
    {
      residual: soc - (4 * p.initial) / 100 - stored + spent,
      braking,
      losses: spent - work,
      net: soc,
    },
  );
}
const gears = [3.3, 2.64, 2.14, 1.77, 1.52, 1.34, 1.18, 1.05];
export function wheel(torque, ratio, radius) {
  if (
    ![torque, ratio, radius].every(Number.isFinite) ||
    torque < 0 ||
    ratio <= 0 ||
    radius <= 0
  )
    throw RangeError("Invalid gear geometry");
  return (torque * ratio) / radius;
}
function acceleration(p, d) {
  let v = 60 / 3.6,
    gear = 0,
    coast = 0,
    dist = 0;
  const dt = 0.01 / d,
    rows = [];
  for (let i = 0; i <= 1500 * d; i++) {
    const t = i * dt;
    let ratio = gears[gear] * p.final,
      rpm = (v * ratio * 30) / (0.34 * PI);
    if (rpm >= p.shift && gear < 7 && coast <= 0) {
      gear++;
      coast = p.cut / 1000;
      ratio = gears[gear] * p.final;
      rpm = (v * ratio * 30) / (0.34 * PI);
    }
    const torque =
      coast > 0
        ? 0
        : p.torque *
          0.94 *
          Math.max(0.4, 1 - 0.25 * ((rpm - 9500) / 6500) ** 2);
    const thrust = Math.min(p.limit * 1000, wheel(torque, ratio, 0.34));
    const drag = 0.6 * p.area * v * v,
      top = (p.shift * 0.34 * PI) / (30 * ratio);
    const next =
      gear === 7
        ? Math.min(top, v + ((thrust - drag) * dt) / p.mass)
        : v + ((thrust - drag) * dt) / p.mass;
    const applied = gear === 7 && next >= top ? Math.min(thrust, drag) : thrust;
    if (i % (2 * d) === 0)
      rows.push([
        t,
        v * 3.6,
        gear + 1,
        rpm,
        applied,
        (applied * v) / 1000,
        applied * 0.34,
      ]);
    if (i < 1500 * d) dist += v * dt;
    v = next;
    coast = Math.max(0, coast - dt - 1e-10);
  }
  return packet(
    [
      "Time · s",
      "Speed · km/h",
      "Gear",
      "Engine · rpm",
      "Thrust · N",
      "Wheel power · kW",
      "Wheel torque · N·m",
    ],
    rows,
    {
      "End speed · km/h": rows.at(-1)[1],
      "Top gear used": gear + 1,
      "Distance · m": dist,
    },
    { gears },
  );
}
function heat(p, d) {
  const dt = 0.025 / d,
    rows = [],
    width = p.width / 1000;
  const side = PI * (0.165 ** 2 - 0.085 ** 2),
    holes = p.holes,
    voidArea = holes * PI * 0.003 ** 2;
  const V = (side - voidArea) * width,
    A =
      2 * (side - voidArea) + 2 * PI * (0.165 + 0.085 + 0.003 * holes) * width;
  const C = V * 1800 * 950;
  let temp = p.start,
    J = 0,
    cool = 0,
    peak = temp;
  for (let i = 0; i <= 2400 * d; i++) {
    const t = i * dt,
      on = i % (400 * d) < p.duty * 40 * d;
    const input = on ? p.power * 1000 : 0;
    const conv = p.h * A * (temp - 25),
      rad = p.eps * 5.670374419e-8 * A * ((temp + 273.15) ** 4 - 298.15 ** 4);
    if (i % (4 * d) === 0)
      rows.push([t, temp, input / 1000, conv / 1000, rad / 1000]);
    if (i === 2400 * d) break;
    J += dt * input;
    cool += dt * (conv + rad);
    temp += (dt * (input - conv - rad)) / C;
    peak = Math.max(peak, temp);
  }
  const hot = peak + 273.15,
    hr = p.eps * 5.670374419e-8 * (hot + 298.15) * (hot * hot + 298.15 ** 2),
    bi = ((p.h + hr) * V) / (35 * A);
  return packet(
    [
      "Time · s",
      "Bulk · °C",
      "Input · kW",
      "Convection · kW",
      "Radiation · kW",
    ],
    rows,
    { "Peak · °C": peak, "Final · °C": temp, "Max Biot": bi },
    {
      C,
      A,
      J,
      cool,
      residual: C * (temp - p.start) - J + cool,
      warning:
        bi > 0.1
          ? "Biot number exceeds 0.1. A uniform temperature may hide large internal gradients."
          : "",
    },
  );
}
// Reduced stiffness for a unidirectional orthotropic ply under plane stress.
// Angles are measured from the beam axis. Engineering shear strain convention.
export function ply(a, elastic = [135, 9, 5, 0.28]) {
  const m = Math.cos((a * PI) / 180),
    n = Math.sin((a * PI) / 180),
    E1 = elastic[0] * 1e9,
    E2 = elastic[1] * 1e9,
    G = elastic[2] * 1e9,
    nu = elastic[3];
  const b = 1 - (nu ** 2 * E2) / E1,
    q = E1 / b,
    r = E2 / b,
    s = r * nu;
  const t = m * m * n * n,
    c = m ** 4 + n ** 4;
  const xx = q * m ** 4 + 2 * (s + 2 * G) * t + r * n ** 4,
    yy = r * m ** 4 + 2 * (s + 2 * G) * t + q * n ** 4;
  const xy = (q + r - 4 * G) * t + s * c;
  const u = q - s - 2 * G,
    v = r - s - 2 * G;
  const xz = u * m ** 3 * n - v * m * n ** 3,
    yz = u * m * n ** 3 - v * m ** 3 * n;
  return [
    [xx, xy, xz],
    [xy, yy, yz],
    [xz, yz, (q + r - 2 * s - 2 * G) * t + G * c],
  ];
}
export function beam(P, L, EI) {
  if (!(EI > 0 && L > 0 && P >= 0)) throw RangeError("Invalid beam");
  return (P * L ** 3) / (48 * EI);
}
// Euler–Bernoulli elements with nodal translation and slope. Only bending
// is discretized. Center force is consistent with cubic Hermite interpolation.
// Reference: TU Delft, Computational Modelling, Euler-Bernoulli beam elements.
export function bendingMesh(P, L, EI, n) {
  if (
    ![P, L, EI].every(Number.isFinite) ||
    P < 0 ||
    L <= 0 ||
    EI <= 0 ||
    ![3, 7, 15, 31].includes(n)
  )
    throw RangeError("Invalid beam mesh");
  const h = L / n,
    size = 2 * n + 2;
  const K = Array.from({ length: size }, () => new Float64Array(size + 1));
  const ke = [
    [12, 6 * h, -12, 6 * h],
    [6 * h, 4 * h * h, -6 * h, 2 * h * h],
    [-12, -6 * h, 12, -6 * h],
    [6 * h, 2 * h * h, -6 * h, 4 * h * h],
  ];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++)
        K[2 * i + j][2 * i + k] += (EI * ke[j][k]) / h ** 3;
  // An odd element count puts the load between nodes, even after refinement.
  const N = [0.5, h / 8, 0.5, -h / 8];
  N.forEach((v, i) => (K[n - 1 + i][size] = P * v));
  // Prescribe vertical displacements only. Rotations are free.
  for (const i of [0, 2 * n]) {
    for (const row of K) row[i] = 0;
    K[i].fill(0);
    K[i][i] = 1;
  }
  // Symmetric positive definite system with half-bandwidth three.
  for (let i = 0; i < size; i++) {
    if (!(K[i][i] > 0)) throw RangeError("Singular stiffness");
    for (let j = i + 1; j < Math.min(size, i + 4); j++) {
      const f = K[j][i] / K[i][i];
      for (let k = i; k < Math.min(size, i + 4); k++) K[j][k] -= f * K[i][k];
      K[j][size] -= f * K[i][size];
    }
  }
  const u = new Float64Array(size);
  for (let i = size - 1; i >= 0; i--) {
    let v = K[i][size];
    for (let j = i + 1; j < Math.min(size, i + 4); j++) v -= K[i][j] * u[j];
    u[i] = v / K[i][i];
  }
  const center = N.reduce((sum, v, i) => sum + v * u[n - 1 + i], 0);
  const nodes = Array.from({ length: n + 1 }, (_, i) => ({
    x_m: i * h,
    sag_m: u[2 * i],
    slope_rad: u[2 * i + 1],
  }));
  return { elements: n, center_m: center, nodes };
}
function sandwich(p) {
  const layers = Array.from({ length: p.blocks }, () => [
      0,
      p.angle,
      -p.angle,
      90,
    ]).flat(),
    th = 0.000125,
    c = p.core / 1000,
    b = 0.1,
    L = p.span / 1000;
  const [A, B, D] = Array.from({ length: 3 }, () =>
    Array.from({ length: 3 }, () => [0, 0, 0]),
  );
  layers.forEach((a, i) => {
    const q = ply(a);
    for (const sign of [-1, 1]) {
      const z0 = c / 2 + i * th,
        z1 = z0 + th;
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 3; k++) {
          A[j][k] += q[j][k] * (z1 - z0);
          B[j][k] += (sign * q[j][k] * (z1 * z1 - z0 * z0)) / 2;
          D[j][k] += (q[j][k] * (z1 ** 3 - z0 ** 3)) / 3;
        }
    }
  });
  const EI = b * D[0][0],
    bend = beam(p.load, L, EI),
    shear = (p.load * L) / (4 * b * c * p.shear * 1e6);
  const meshes = [3, 7, 15, 31].map((n) => {
    const mesh = bendingMesh(p.load, L, EI, n);
    return { ...mesh, relativeError: Math.abs(mesh.center_m - bend) / bend };
  });
  const mass = b * L * (2 * layers.length * th * 1550 + c * 80);
  const rows = Array.from({ length: 101 }, (_, i) => {
    const x = (L * Math.min(i, 100 - i)) / 100;
    return [
      i * L * 10,
      1000 *
        ((p.load * x * (3 * L ** 2 - 4 * x * x)) / (48 * EI) +
          (2 * shear * x) / L),
      (p.load * x) / 2,
    ];
  });
  return packet(
    ["Position · mm", "Sag · mm", "Moment · N·m"],
    rows,
    {
      "Center sag · mm": (bend + shear) * 1000,
      "Mass · g": mass * 1000,
      "EI/mass · N·m²/kg": EI / mass,
    },
    {
      A,
      B,
      D,
      EI,
      bend,
      shear,
      layers,
      meshes,
      warning:
        bend + shear > L / 20
          ? "Large deflection. The linear approximation is unreliable here."
          : "",
    },
  );
}
export function decode(samples, reading, year) {
  let prev = -Infinity,
    dropped = 0;
  const frames = [];
  for (const [i, row] of samples.entries()) {
    const [stamp, speed, rpm, brake, n_gear, throttle] = Array.isArray(row)
      ? row
      : [];
    const ms = typeof stamp === "string" ? Date.parse(stamp) : NaN;
    if (!Number.isFinite(ms) || ms <= prev) {
      dropped++;
      continue;
    }
    const r = reading({ speed, rpm, brake, n_gear, throttle }, year);
    frames.push({
      sequence: i + 1,
      ms,
      stamp,
      source: "OpenF1 · historical",
      channels: [
        r.speed,
        r.rpm,
        r.gear,
        r.throttle,
        r.brake === "—" ? null : Number(r.brake === "On"),
      ],
    });
    prev = ms;
  }
  return { frames, dropped };
}
function signals(p, _, data) {
  const samples = data.frames.slice(p.begin - 1, p.begin - 1 + p.length);
  if (samples.length < 2) throw RangeError("Choose an earlier window");
  const quality = [],
    rows = samples.map((f, i) => {
      const prev = samples[i - 1],
        gap =
          i > 0 && (f.ms - prev.ms > p.gap || f.sequence > prev.sequence + 1);
      quality.push({
        stamp: f.stamp,
        sequence: f.sequence,
        source: f.source,
        gap,
        missing: f.channels.includes(null),
      });
      return [(f.ms - samples[0].ms) / 1000, ...f.channels];
    });
  return packet(
    [
      "Elapsed · s",
      "Speed · km/h",
      "RPM · rpm",
      "Gear",
      "Throttle · %",
      "Brake · 0/1",
    ],
    rows,
    {
      Samples: rows.length,
      Gaps: quality.filter((f) => f.gap).length,
      "Discarded in lap": data.dropped,
    },
    { quality },
  );
}
const solvers = {
  "DYN-01": ride,
  "DYN-03": grip,
  "DYN-04": transfer,
  "PWR-01": hybrid,
  "PWR-03": acceleration,
  "THM-01": heat,
  "STR-01": sandwich,
  "OBS-01": signals,
};
