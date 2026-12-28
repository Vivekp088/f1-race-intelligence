// Additional experiments plug into the shared instrument, controls and exports.
import { car, lines, timeStudy, profile, aeroStudy, deploy } from "./lap.mjs";
import { fingerprint } from "./adapter.mjs";
export const choice = (k, label, list, v = 0) => [
  k,
  label,
  "",
  0,
  list.length - 1,
  1,
  v,
  list,
];
const track = choice("course", "Teaching course", [
  "Esses",
  "Double bend",
  "110 m circle",
]);
const mass = ["mass", "Car mass", "kg", 650, 1000, 5, 800],
  grip = ["mu", "Grip coefficient", "", 0.85, 2.15, 0.05, 1.55];
const physics =
  " Flat point mass, ρ = 1.2 kg/m³, area 1.5 m², default 800 kg, μ = 1.55, 480 kW, 34 m/s² brake limit and the teaching wing map (Cd 0.88, positive Cl 3.3 before trim). Lateral acceleration v²κ shares μ(g + load/m) with propulsion and braking. Forward drive and backward brake passes repeat over the seam. Each uses v₂² = v₁² + 2aΔs, with drag ∝ v², and Δt = 2Δs/(v₁+v₂). Speed is capped at 95 m/s. This discrete envelope omits transients, gears, gradients and calibration to a real car.";
const tum = "https://github.com/TUMFTM/laptime-simulation";
export const studies = {
  "SIM-01": {
    run: lines,
    params: [
      track,
      choice(
        "line",
        "Follow a line",
        ["Center", "Shortest", "Least curvature", "Quickest"],
        3,
      ),
      ["width", "Road width", "m", 6, 20, 1, 14],
      grip,
    ],
    notes: [
      "Can a longer route be faster? Four lines share one road. Follow the marker and compare the speed you can carry through each turn.",
      "Start with Shortest. Pin it as your reference and switch to Quickest. Check the lap time and how much width is left.",
      "Narrow road",
      { width: 7 },
      "Original courses, 240 periodic stations with a 1 m margin per side. Each option offsets the center along the normal by a bounded combination of constant, normalized curvature and cos(2θ) terms. Rank up to 45 candidates by length, ∑κ²Δs and estimated time. Margin is spare room after the 1 m allowance. This searches a small family of paths, with no driver GPS or surveyed widths." +
        physics,
      "https://github.com/TUMFTM/global_racetrajectory_optimization",
      "Trajectory research at TUM",
    ],
  },
  "SIM-02": {
    run: timeStudy,
    params: [
      track,
      mass,
      grip,
      ["kw", "Wheel power", "kW", 300, 750, 10, 480],
      ["brake", "Braking limit", "m/s²", 10, 48, 1, 34],
      ["cd", "Drag coefficient", "", 0.4, 1.5, 0.02, 0.88],
      ["cl", "Downforce coefficient", "", 0, 5, 0.1, 3.3],
      choice("mesh", "Track samples", ["120", "240", "480", "960"], 1),
    ],
    notes: [
      "A car needs room to slow down before a corner. The model starts at the corner speed limit, works backward under braking and forward under power.",
      "Compare 120 and 960 samples on the same course. Then add grip. Which change moves lap time more?",
      "Low grip",
      { mu: 1.1 },
      "The sensitivity table changes one input per row. Original center path. At a steady corner the tires must also overcome drag." +
        physics,
      tum,
      "TUM lap simulation",
    ],
  },
  "SIM-04": {
    run: profile,
    params: [
      choice(
        "track",
        "Reference circuit",
        Array.from({ length: 24 }, (_, i) => "Round " + (i + 1)),
      ),
      ["step", "Sample spacing", "m", 10, 40, 5, 15],
      ["smoothing", "Smoothing passes", "", 1, 5, 1, 2],
      grip,
      ["eff", "Recovery assumption", "%", 0, 95, 5, 60],
    ],
    notes: [
      "Which circuit asks more of the brakes? Use the same car on two reference drawings. These are estimated demands, independent of a recorded driver.",
      "Choose a circuit and pin it. Pick another and compare braking distance as a share of the lap. Try coarser spacing to see what changes.",
      "Finer map",
      { step: 10, smoothing: 1 },
      "Resample the existing path to the published lap length, then apply a cyclic [1,2,1]/4 filter. Three-point curvature is resolution sensitive. Braking distance uses wheel demand below −0.05 m/s². Drive distance uses net acceleration above 0.5 m/s². Mean load uses time-weighted mean square speed. Brake work excludes drag. Its recoverable share ignores motor and storage limits. No GPS, elevation or actual driving line." +
        physics,
      "../credits.html",
      "Reference data and credits",
    ],
  },
  "AERO-03": {
    run: aeroStudy,
    params: [
      track,
      ["dc", "Change in drag coefficient", "", -0.22, 0.28, 0.01, 0.05],
      ["dl", "Change in downforce coefficient", "", -0.8, 1, 0.05, 0.3],
      ["bias", "Balance shift", "points", -8, 8, 1, 0],
      mass,
    ],
    notes: [
      "An upgrade that adds grip can also slow the car on a straight. See which combinations give a faster lap for less drag.",
      "Try zero change and compare the lap with stock. Raise downforce and add drag in small steps. Test the same package on a different course.",
      "Stock package",
      { dc: 0, dl: 0, bias: 0 },
      "Model changes are illustrative. A 3-by-3 coefficient sweep compares each 240-point lap and drag at 60 m/s. A Pareto option cannot be improved in one measure without worsening the other. Balance uses an assumed 0.2% grip penalty per absolute percentage point from target. It is a sensitivity test without a measured aero map." +
        physics,
      "../car/?car=2026&view=tunnel&study=forces#benchCar",
      "Wind tunnel",
    ],
  },
  "PWR-02": {
    run: deploy,
    params: [
      track,
      ["budget", "Usable energy", "MJ", 0, 4, 0.1, 1.5],
      ["limit", "DC power cap", "kW", 0, 350, 10, 300],
      ["kw", "Engine at wheels", "kW", 320, 600, 10, 480],
    ],
    notes: [
      "Spend a limited electrical budget where it buys time. The optimizer compares even assistance with different power requests in four parts of a lap.",
      "Set a small energy budget. Compare the fastest feasible plan and the best even request. Raise the budget until full power fits.",
      "Motor off",
      { budget: 0 },
      "At 240 stations, compare nine even requests and 80 nonzero patterns with each quarter at zero, half or full cap. The engine supplies wheel demand first. Charge ∑ Pdc Δt with 90% assist efficiency under the Phase 2 speed ceiling. Test the budget in MJ. No recharge or event-specific deployment zones. The best discrete plan is not a global optimum." +
        physics,
      "?lab=PWR-01",
      "Regeneration and charge",
    ],
  },
};
export function trial(id, p, data) {
  const s = studies[id];
  for (const [k, label, , lo, hi, step] of s.params) {
    const z = p[k];
    if (
      !Number.isFinite(z) ||
      z < lo ||
      z > hi ||
      Math.abs((z - lo) / step - Math.round((z - lo) / step)) > 1e-6
    )
      throw RangeError("Check " + label);
  }
  return s.run({ ...car, ...p }, data);
}
export async function verified(url, hash) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error("Input missing");
  const s = await response.text();
  if ((await fingerprint(s)) !== hash) throw Error("Input changed");
  return s;
}
export async function inputs(id, rev) {
  if (id !== "SIM-04") return null;
  const f = await (await fetch("./sessions.json" + rev)).json();
  const { files, names } = f.circuits;
  const [paths, distances] = await Promise.all(
    ["layouts", "circuits"].map(async (k) => {
      const url = k + ".js";
      const raw = await verified("../assets/" + url, files[url]);
      return JSON.parse(
        raw.slice(
          raw.indexOf("[", raw.indexOf("window.")),
          raw.lastIndexOf("]") + 1,
        ),
      );
    }),
  );
  const records = paths.map((entry, i) => {
    const xy = [];
    for (const part of entry.s)
      for (const pt of part.slice(1).trim().split(/\s+/)) {
        const [x, y] = pt.split(",").map(Number);
        if (!Number.isFinite(x + y)) throw Error("Invalid map");
        if (!xy.length || Math.hypot(x - xy.at(-1)[0], y - xy.at(-1)[1]) > 0.01)
          xy.push([x, y]);
      }
    if (Math.hypot(xy[0][0] - xy.at(-1)[0], xy[0][1] - xy.at(-1)[1]) < 0.1)
      xy.pop();
    return {
      name: names[i],
      meters: distances[i][2] * 1000,
      year: entry.year,
      xy,
    };
  });
  studies[id].params[0][7] = names;
  const round = Number(new URL(location.href).searchParams.get("round"));
  if (Number.isInteger(round) && round >= 1 && round <= records.length)
    studies[id].params[0][6] = round - 1;
  return { records, files };
}
