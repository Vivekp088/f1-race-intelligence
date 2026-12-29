// Independent teaching geometry. Shafts run along X and the rear axle along Z.
// The gear stack is spread out for clarity. Dimensions are arbitrary.
import * as T from "../three.module.min.js";
import { teeth, ratio, finalDrive } from "./driveline.mjs";
import { engineStudy } from "./crank.mjs";

const TAU = 2 * Math.PI;
function gearGeometry(n) {
  // Constant tooth pitch, matching pitch circles. Simplified flanks.
  const path = new T.Shape(),
    r = 0.012 * n;
  for (let i = 0; i < n; i++) {
    for (const [u, h] of [
      [-0.49, -0.021],
      [-0.32, -0.021],
      [-0.16, 0.019],
      [0.16, 0.019],
      [0.32, -0.021],
    ]) {
      const a = ((i + u) * TAU) / n;
      path[i === 0 && u === -0.49 ? "moveTo" : "lineTo"]((r + h) * Math.cos(a), (r + h) * Math.sin(a));
    }
  }
  path.closePath();
  const hole = new T.Path();
  hole.absarc(0, 0, 0.076, 0, TAU, true);
  path.holes.push(hole);
  for (let i = 0; i < 7; i++) {
    const cut = new T.Path(),
      a = (i * TAU) / 7,
      d = (r + 0.05) / 2;
    cut.absarc(d * Math.cos(a), d * Math.sin(a), Math.max(0.011, (r - 0.134) * 0.27), 0, TAU, true);
    path.holes.push(cut);
  }
  return new T.ExtrudeGeometry(path, { depth: 0.097, bevelEnabled: false, curveSegments: 5 }).center();
}

export function gearbox() {
  const rig = new T.Group(),
    pairs = [],
    cells = [],
    leads = [];
  const material = (color, metalness = 0.68, roughness = 0.33) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const steel = material(0xa6b7c9),
    gunmetal = material(0x445467),
    black = material(0x192231),
    rotor = material(0xcd7143),
    rubber = material(0x1a1e26, 0.02, 0.78),
    gold = material(0xffaf32, 0.45),
    charged = material(0x22d4da, 0.25),
    silver = material(0xe9f1ff, 0.46);
  const cyan = new T.MeshBasicMaterial({ color: 0x64f9ff }),
    amber = new T.MeshBasicMaterial({ color: 0xffc258 });
  const group = (base, x = 0, y = 0, z = 0) => {
    const item = new T.Group();
    item.position.set(x, y, z);
    base.add(item);
    return item;
  };
  function mesh(base, g, m, x, y, z) {
    const item = new T.Mesh(g, m);
    item.position.set(x, y, z);
    base.add(item);
    return item;
  }
  const box = (b, m, x, y, z, w, h, d) => mesh(b, new T.BoxGeometry(w, h, d), m, x, y, z);
  function cyl(b, m, x, y, z, r, len, axis = "x", segments = 36) {
    const item = mesh(b, new T.CylinderGeometry(r, r, len, segments), m, x, y, z);
    if (axis === "x") item.rotation.z = Math.PI / 2;
    if (axis === "z") item.rotation.x = Math.PI / 2;
    return item;
  }
  function ring(b, m, x, y, z, r, w, axis = "x") {
    const item = mesh(b, new T.TorusGeometry(r, w, 8, 64), m, x, y, z);
    if (axis === "x") item.rotation.y = Math.PI / 2;
    return item;
  }
  const engine = engineStudy();
  engine.rig.scale.setScalar(0.408);
  engine.rig.position.set(-1.89, 0.32, -0.3);
  rig.add(engine.rig);
  const cradle = group(rig, 0, 0.32, -0.3);
  const input = group(rig, 0, 0.32, -0.3),
    output = group(cradle, 0, 0, 0.6);
  cyl(input, steel, 0.06, 0, 0, 0.073, 2.56);
  cyl(output, gunmetal, 0.612, 0, 0, 0.074, 2.35);
  // Cutaway representation of the K and its crank coupling.
  cyl(input, gunmetal, -1.015, 0, 0, 0.173, 0.34);
  for (let i = 0; i < 12; i++) {
    const stator = group(rig, -1.015, 0.32, -0.3);
    stator.rotation.x = (TAU * i) / 12;
    box(stator, rotor, 0, 0.225, 0, 0.259, 0.084, 0.088);
    for (const x of [-0.102, 0, 0.102]) box(stator, charged, x, 0.228, 0, 0.024, 0.094, 0.093);
  }
  for (const x of [-1.183, -0.848]) ring(rig, steel, x, 0.32, -0.3, 0.241, 0.027);
  // Alternating plates of the engaged multi-plate clutch.
  for (let j = 0; j < 7; j++) cyl(input, j % 2 ? black : steel, -0.786 + 0.037 * j, 0, 0, 0.208, 0.031);
  for (let j = 0; j < 6; j++) {
    const a = (TAU * j) / 6;
    cyl(input, rotor, -0.675, 0.203 * Math.cos(a), 0.203 * Math.sin(a), 0.016, 0.269);
  }
  // The free gears mesh continuously. Only the selected dog sleeve transmits torque.
  const xFor = (i) => -0.426 + i * 0.234;
  for (let i = 0; i < 8; i++) {
    const x = xFor(i),
      n = teeth[i],
      free = group(cradle, x, 0, 0.6);
    const a = mesh(input, gearGeometry(n), steel, x, 0, 0);
    const b = mesh(free, gearGeometry(50 - n), gunmetal, 0, 0, 0);
    a.rotation.y = b.rotation.y = Math.PI / 2;
    cyl(input, gunmetal, x, 0, 0, 0.095, 0.131);
    cyl(free, steel, 0, 0, 0, 0.095, 0.125);
    const collar = cyl(output, steel, x + 0.097, 0, 0, 0.117, 0.054);
    pairs.push({ a, b, free, collar });
  }
  // Schematic final drive and open differential. Both shafts turn equally on the stand.
  cyl(output, rotor, 1.5, 0, 0, 0.14, 0.15, "x", 12);
  const rear = group(rig, 1.83, 0.32, 0);
  cyl(rear, steel, 0, 0, 0, 0.058, 2.86, "z");
  cyl(rear, gunmetal, 0, 0, 0, 0.21, 0.51, "z", 10);
  const crown = group(rear);
  cyl(crown, steel, 0, 0, 0.24, 0.294, 0.094, "z");
  for (let i = 0; i < 36; i++) {
    const tooth = group(crown, 0, 0, 0.271);
    tooth.rotation.z = (i * TAU) / 36;
    box(tooth, rotor, 0, 0.292, 0, 0.033, 0.048, 0.086);
  }
  for (const s of [-1, 1]) {
    cyl(rear, black, 0, 0, 0.34 * s, 0.15, 0.105, "z");
    for (let i = 0; i < 5; i++)
      cyl(rear, gunmetal, 0, 0, s * (0.44 + i * 0.033), 0.126 - 0.008 * i, 0.026, "z");
    const wheel = group(rear, 0, 0, 1.317 * s);
    const profile = [
      [0.34, -0.231],
      [0.418, -0.236],
      [0.5, -0.223],
      [0.548, -0.196],
      [0.559, -0.148],
      [0.561, 0],
      [0.559, 0.148],
      [0.548, 0.196],
      [0.5, 0.223],
      [0.418, 0.236],
      [0.34, 0.231],
      [0.34, -0.231],
    ];
    mesh(
      wheel,
      new T.LatheGeometry(
        profile.map(([r, v]) => new T.Vector2(r, v)),
        72,
      ),
      rubber,
      0,
      0,
      0,
    ).rotation.x = Math.PI / 2;
    cyl(wheel, black, 0, 0, 0, 0.358, 0.312, "z");
    cyl(wheel, gunmetal, 0, 0, s * 0.17, 0.292, 0.039, "z");
    for (let i = 0; i < 10; i++) {
      const spoke = group(wheel);
      spoke.rotation.z = (i * TAU) / 10;
      box(spoke, steel, 0, 0.201, 0.201 * s, 0.031, 0.255, 0.043);
    }
    for (const face of [-1, 1]) {
      ring(wheel, steel, 0, 0, 0.226 * face, 0.347, 0.014, "z");
      ring(wheel, gold, 0, 0, 0.235 * face, 0.445, 0.008, "z");
      for (const start of [0.28, 3.42])
        mesh(
          wheel,
          new T.TorusGeometry(0.478, 0.014, 5, 32, 1.02),
          gold,
          0,
          0,
          0.232 * face,
        ).rotation.z = start;
    }
    cyl(wheel, black, 0, 0, 0.215 * s, 0.12, 0.057, "z");
    cyl(wheel, rotor, 0, 0, 0.251 * s, 0.079, 0.043, "z", 6);
  }
  // A cutaway battery tray and inverter beside the V6 for visibility.
  box(rig, black, -1.972, 0.013, 0.885, 1.32, 0.155, 0.63);
  for (let i = 0; i < 10; i++) {
    const x = -2.524 + i * 0.122;
    box(rig, gunmetal, x, 0.14, 0.887, 0.107, 0.187, 0.539);
    cells.push(box(rig, charged, x, 0.25, 0.887, 0.101, 0.049, 0.475));
    for (const z of [0.69, 1.083]) cyl(rig, steel, x, 0.279, z, 0.017, 0.014, "y", 8);
  }
  box(rig, gunmetal, -1.1, 0.117, 0.875, 0.3, 0.253, 0.485);
  for (let i = 0; i < 6; i++) box(rig, steel, -1.212 + i * 0.044, 0.255, 0.875, 0.019, 0.042, 0.42);
  const cable = new T.CatmullRomCurve3(
    [
      [-1.38, 0.142, 0.82],
      [-1.1, 0.152, 0.7],
      [-1.046, 0.186, 0.432],
      [-1.014, 0.283, -0.02],
    ].map((v) => new T.Vector3(...v)),
  );
  mesh(rig, new T.TubeGeometry(cable, 28, 0.029, 8, false), rotor, 0, 0, 0);
  for (let i = 0; i < 4; i++) leads.push(mesh(rig, new T.SphereGeometry(0.045, 12, 8), cyan, 0, 0, 0));
  const path = [];
  for (let i = 0; i < 17; i++) {
    const dot = mesh(rig, new T.ConeGeometry(0.049, 0.102, 9), amber, 0, 0, 0);
    path.push(dot);
  }
  const waypoints = [
    [-1.89, 0.62, -0.3],
    [-1.02, 0.32, -0.3],
    [-1.97, 0.24, 0.89],
    [-0.67, 0.32, -0.3],
    [0, 0.32, 0.3],
    [1.83, 0.32, 0.08],
    [1.83, 0.32, 0.78],
  ];
  const marker = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3();
  let line, lineId;
  function update({ p, turns, axle, chargeFlow, station, stacked }) {
    const index = p.gear - 1;
    // The regulation layout places the secondary shaft above the primary.
    // In the open cutaway, swing it toward the viewer to expose the mesh.
    const tilt = stacked ? Math.PI / 2 : 0;
    cradle.rotation.x = -tilt;
    rear.position.set(1.83, stacked ? 0.92 : 0.32, stacked ? -0.3 : 0);
    crown.position.z = stacked ? -0.3 : 0;
    engine.update((turns * 360) / TAU, true, false);
    input.rotation.x = turns;
    output.rotation.x = -axle * finalDrive + tilt;
    rear.rotation.z = axle;
    pairs.forEach(({ a, b, free, collar }, i) => {
      const active = i === index;
      a.material = active ? gold : steel;
      b.material = active ? gold : gunmetal;
      free.rotation.x = -(turns + tilt) / ratio(i + 1) + Math.PI / (50 - teeth[i]);
      collar.material = active ? gold : steel;
      collar.position.x = xFor(i) + (active ? 0.073 : 0.111);
    });
    for (let i = 0; i < cells.length; i++)
      cells[i].material = i < Math.round(p.stored / 100) ? charged : black;
    leads.forEach((d, i) => {
      d.visible = !!p.k;
      cable.getPointAt((((chargeFlow + i / 4) % 1) + 1) % 1, d.position);
    });
    const reverse = p.power < 0,
      x = xFor(index),
      start = reverse ? -1.03 : -2.41;
    marker.set(...waypoints[station]);
    if (station === 4) marker.set(x, stacked ? 0.92 : 0.32, stacked ? -0.3 : 0.3);
    if (stacked && station > 4) {
      marker.y += 0.6;
      marker.z -= 0.3;
    }
    if (lineId !== x + start + tilt) {
      lineId = x + start + tilt;
      const marks = stacked
        ? [
            [start, 0.32, 0.18],
            [x, 0.32, 0.18],
            [x, 0.92, 0.18],
            [1.83, 0.92, 0.18],
            [1.83, 0.92, -0.3],
          ]
        : [
            [start, 0.89, -0.3],
            [x, 0.89, -0.3],
            [x, 0.89, 0.3],
            [1.83, 0.89, 0.3],
            [1.83, 0.89, 0],
          ];
      line = new T.CurvePath();
      for (let i = 1; i < marks.length; i++)
        line.add(new T.LineCurve3(new T.Vector3(...marks[i - 1]), new T.Vector3(...marks[i])));
    }
    path.forEach((d, i) => {
      d.visible = p.power !== 0;
      d.material = reverse ? cyan : amber;
      if (i < 11) {
        const t = (axle * 0.39 + i / 11) % 1,
          u = reverse ? 1 - t : t;
        line.getPoint(u, d.position);
        line.getTangent(u, dir);
      } else {
        const s = i < 14 ? 1 : -1,
          t = (axle * 1.2 + ((i - 11) % 3) / 3) % 1;
        d.position.set(
          1.83,
          rear.position.y + 0.36,
          rear.position.z + s * (0.34 + (reverse ? 1 - t : t) * 0.85),
        );
        dir.set(0, 0, s);
      }
      d.quaternion.setFromUnitVectors(up, reverse ? dir.negate() : dir);
    });
  }
  return {
    rig,
    update,
    marker,
    dispose() {
      rig.remove(engine.rig);
      engine.dispose();
      const materials = new Set([charged, cyan, amber, black, gold, rotor, silver]);
      rig.traverse((m) => {
        if (m.geometry) {
          m.geometry.dispose();
          materials.add(m.material);
        }
      });
      for (const m of materials) m.dispose();
    },
  };
}
