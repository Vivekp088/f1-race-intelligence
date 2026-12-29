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
import { race, release, duct, panelStudy, faultStudy } from "./decisions.mjs";
export const studies = {
  "SIM-03": {
    run: race,
    params: [
      choice(
        "plan",
        "Dry tire sequence",
        [
          "Soft → Medium",
          "Medium → Hard",
          "Soft → Medium → Medium",
          "Medium → Hard → Soft",
        ],
        2,
      ),
      ["first", "First stop after lap", "", 6, 28, 1, 14],
      ["second", "Second stop after lap", "", 29, 51, 1, 32],
      ["deg", "Medium pace loss", "s/lap", 0, 0.18, 0.01, 0.06],
      ["loss", "Pit loss", "s", 12, 34, 1, 23],
      ["traffic", "Traffic penalty up to", "s", 0, 10, 0.5, 3],
      ["rain", "Rain chance", "%", 0, 100, 5, 15],
      ["caution", "Safety car chance", "%", 0, 100, 5, 35],
      ["seed", "Random seed", "", 1, 5000, 1, 2025],
    ],
    notes: [
      "Would a second stop pay for itself? Race the same weather and traffic scenarios under different plans. Start with Bahrain 2025.",
      "Raise the pace loss as tires age. Watch where the two-stop plan starts to beat one stop. Keep the seed fixed to repeat the comparison.",
      "High wear",
      { deg: 0.16 },
      "Simulate 57 laps per trial with a paired random stream. Dry laps start from Piastri’s median clean lap. Soft, medium and hard add −0.54, 0 and 0.38 s plus tire age × the pace loss × 1.65, 1 or 0.63 times a shared uniform factor from 0.72 to 1.28. All dry plans use two specifications including medium. Rain after lap 19–45 replaces planned stops with one intermediate switch and adds 9 s per lap. A three-lap safety car starting on lap 5–53 adds 30 s per lap and cuts assumed pit loss to 58%. Each stop adds ±0.5 s jitter and uniform traffic loss. No rivals, overtaking model or predicted finishing order. These assumptions apply to this Bahrain exercise only.",
      "../learn/tyres/#compounds",
      "Tires and stints",
    ],
  },
  "TEL-06": {
    run: release,
    params: [
      ["remaining", "Time left", "s", 165, 360, 5, 240],
      ["out", "Expected out-lap", "s", 95, 140, 1, 115],
      ["jitter", "Out-lap uncertainty", "± s", 0, 20, 1, 8],
      ["cars", "Modeled rivals", "", 1, 9, 1, 8],
      ["phase", "Train delay", "s", 0, 85, 1, 42],
      ["interval", "Spacing", "s", 6, 30, 1, 16],
      ["guard", "Desired gap", "s", 1, 12, 0.5, 4],
    ],
    notes: [
      "When should a driver leave the garage? Pick a gap in a hypothetical qualifying queue and start a flying lap before the clock runs out.",
      "Increase uncertainty to see how a tempting gap closes. Each band shows a possible flying lap. A driver can finish a lap after the flag if it began in time.",
      "Short clock",
      { remaining: 165, phase: 5 },
      "The first rival starts after 24 s plus the train delay. Other rivals start at fixed intervals. We model a single flying lap per rival. Use three published Japanese GP 2025 Q3 durations in rotation (86.983, 86.995 and 87.027 s) and the first pace for your car. Assume constant lap progress. Evaluate minimum time separation from start to finish. A sign reversal means a catch. Search whole seconds of waiting. Reject waits that could miss the start. Rank by risk, then worst gap. No out-lap conflicts, in-laps, track position feed or red flags.",
      "https://www.fia.com/system/files/decision-document/2025_japanese_grand_prix_-_final_qualifying_classification.pdf",
      "FIA Suzuka qualifying",
    ],
  },
  "THM-02": {
    run: duct,
    params: [
      ["d", "Duct bore", "mm", 20, 60, 2, 36],
      ["v", "Air speed", "m/s", 10, 26, 1, 18],
      ["length", "Passage length", "m", 0.6, 1.5, 0.05, 0.8],
      ["loss", "Minor loss factor", "", 0, 5, 0.1, 1.4],
      ["wall", "Wall temperature", "°C", 40, 140, 5, 75],
    ],
    notes: [
      "How much heat can a duct remove, and what does it cost to move the air? Change the shape while keeping inlet speed fixed.",
      "Compare the same passage at 12 and 24 m/s. Does doubling speed double cooling? Then add bend losses and watch the pressure change.",
      "Faster air",
      { v: 24 },
      "Smooth circular passage, constant wall temperature and 25 °C air with ρ=1.18 kg/m³, μ=1.85×10⁻⁵ Pa·s, k=0.026 W/(m·K), cp=1005 J/(kg·K). Re=ρVD/μ, Pr=μcp/k. Approximate fully developed heating with Nu=0.023 Re⁰·⁸ Pr⁰·⁴ for Re>10,000, L/D≥10, h=Nu k/D. Heat ṁcp(Tw−Tin)(1−exp(−hπDL/(ṁcp))). Δp=(0.3164 Re⁻⁰·²⁵ L/D+K)ρV²/2. No CFD, ram inlet model, rotating wheel, radiator fins or variable properties.",
      "?lab=THM-01",
      "Brake cooling",
    ],
  },
  "STR-02": {
    run: panelStudy,
    params: [
      choice("material", "Face material", ["AS4 / 3501-6", "AS4 / 8553-40"]),
      ["core", "Selected core", "mm", 4, 40, 2, 16],
      ["angle", "Off-axis angle", "°", 0, 90, 15, 45],
      ["span", "Support span", "mm", 300, 850, 25, 500],
      ["load", "Center load", "N", 50, 500, 25, 200],
      ["shear", "Core shear modulus", "MPa", 15, 150, 5, 50],
      ["maxSag", "Maximum deflection", "mm", 0.25, 8, 0.25, 2],
      ["massLimit", "Maximum mass", "g", 60, 500, 10, 200],
    ],
    notes: [
      "Find the lightest panel that stays under a bending limit. Compare two face materials under the same force.",
      "Tighten maximum deflection. Compare the designs left on the gold boundary. Then rotate the off-axis plies and check the selected panel.",
      "Double load",
      { load: 400 },
      "Use the same constrained 100 mm beam as Carbon sandwich, with 0.125 mm plies and [0,+θ,−θ,90] mirrored skins. E₁/E₂/G₁₂ in GPa and ν₁₂ from NASA Table 2: 137.9/9.38/6.00 and 0.28 or 135.8/9.03/4.48 and 0.34. Assume densities of 1,550 and 80 kg/m³ for skin and core. Sum transformed ply stiffness through depth. Sag=PL³/(48EI)+PL/(4Gbt). Exclude sag above 5% of span and apply both sliders before finding mass–sag Pareto designs. No crush, failure envelope, buckling or damage analysis.",
      "https://ntrs.nasa.gov/api/citations/19980201405/downloads/19980201405.pdf#page=28",
      "NASA material data",
    ],
  },
  "OBS-02": {
    run: faultStudy,
    params: [
      choice(
        "mode",
        "Inject into a copy",
        [
          "Unchanged",
          "Spike",
          "Drift",
          "Stuck speed",
          "Missing samples",
          "Reversed clock",
          "Channel conflict",
          "Mixed",
        ],
        7,
      ),
      choice("which", "Detector", ["Rolling rules", "Isolation Forest"]),
      ["cut", "Alert threshold", "", 75, 100, 1, 98],
    ],
    notes: [
      "Can a detector tell a sensor problem from normal braking? Compare simple rules and a trained Isolation Forest on the same held-out part of a lap.",
      "Play the mixed faults, then try slow drift. Lower the threshold. Check how many extra false alerts you get for each new hit.",
      "No injection",
      { mode: 0 },
      "OpenF1 archive, Suzuka lap 24. Training uses earlier unmodified samples from two drivers. Rules use past acceleration median and median absolute deviation, flat signals, magnitude, conflicts and timing. Offline Isolation Forest uses 160 trees with seed 2046 and 128 samples per tree. Its alarm score is the percentile against a separate earlier calibration window. Both cutoffs use ≥. Each sample counts once. Precision = TP/(TP+FP), recall = TP/(TP+FN), F1 = 2TP/(2TP+FP+FN). TP and TN are correct alarms and correct quiet samples. FP and FN are false alarms and misses. Faults and missing values are intentional edits to copies. One short test interval cannot establish real reliability.",
      "?lab=OBS-03",
      "Investigate lost packets",
    ],
  },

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
      "../car/?car=2025&view=tunnel&study=forces#benchCar",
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
  if (id === "OBS-02") {
    const f = await (await fetch("./sessions.json" + rev)).json();
    const scores = JSON.parse(
      await verified("./scores.json" + rev, f.scoreFile),
    );
    if (scores.source !== f.suzuka.manifest.input_sha256[f.suzuka.file])
      throw Error("Signal record mismatch.");
    return {
      records: scores,
      files: { archive: scores.source, scores: f.scoreFile },
    };
  }
  if (id === "SIM-03") {
    const f = await (await fetch("./sessions.json" + rev)).json();
    const html = await (
      await fetch("../learn/tyres/" + rev, {
        signal: AbortSignal.timeout(12000),
      })
    ).text();
    const board = html.match(/class="stint-board" data-runs="([^"]+)"/)?.[1];
    if (
      !board ||
      board.length > 200000 ||
      (await fingerprint(board)) !== f.bahrain.input_sha256["stint-board"]
    )
      throw Error("Tire data changed");
    const rows = JSON.parse(board.replaceAll("&quot;", '"')).PIA.laps;
    const pace = rows
        .filter((r) => !r[6] && r[2] > 0)
        .map((r) => r[2])
        .sort((a, b) => a - b),
      j = Math.floor(pace.length / 2);
    return {
      records: {
        pace: (pace[j] + pace[Math.floor((pace.length - 1) / 2)]) / 2000,
        laps: rows.length,
        stops: rows.flatMap((r, i) => (r[6].includes("I") ? [i + 1] : [])),
      },
      files: f.bahrain.input_sha256,
    };
  }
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
