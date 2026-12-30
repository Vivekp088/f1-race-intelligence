// Orthographic engineering plots. Z-buffer visible discontinuities and crease
// lines offline, then register projected callout targets in the same coordinates.
// Regenerate with Node 24 and ImageMagick. No 3D code ships with the drawings.
import { Box3, Vector3 } from "../../site/assets/three.module.min.js";
import { scene } from "./scene.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { season26 } from "./season26.mjs";
const meshes = await scene();
const dir = "site/assets/evolution/plates";
mkdirSync(dir, { recursive: true });
const data = {};
const individual = new Map();
const componentDir = dir + "/../components";
mkdirSync(componentDir, { recursive: true });
const anchors = [
  [-2.71, 0.227, -0.39],
  [-1.73, 0.47, -0.39],
  [-0.701, 0.624, 0.03],
  [-0.26, 0.87, -0.187],
  [0.83, 0.561, 0.043],
  [2.236, 0.85, 0.01],
  [-1.79, 0.23, 0.86],
  [-1.67, 0.418, 0.7],
  [-0.53, 0.27, 0.25],
  [0.056, 0.348, 0.502],
  [0.465, 0.3, 0.111],
  [1.67, 0.34, 0.104],
];
// An orthonormal basis, shared by the triangle pass and the SVG callouts.
function project(name, filter, az, el, w, h, explode = 0, cut = false) {
  const next = name.startsWith("formula-26");
  const src = (next ? season26(meshes) : meshes).filter((m) => filter(m.userData.id, m.userData));
  if (!src.length) throw Error("Empty figure " + name);
  const sa = Math.sin(az),
    ca = Math.cos(az),
    se = Math.sin(el),
    ce = Math.cos(el);
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  const layers = src.map((m) => {
    const g = m.geometry,
      p = g.attributes.position,
      coords = new Float32Array(p.count * 3);
    m.updateMatrix();
    const pose = m.matrix.clone(),
      d = m.userData.axis;
    pose.elements[12] += explode * d.x;
    pose.elements[13] += explode * d.y;
    pose.elements[14] += explode * d.z;
    const world = p.clone().applyMatrix4(pose);
    for (let i = 0; i < p.count; i++) {
      const x = world.getX(i),
        y = world.getY(i),
        z = world.getZ(i);
      const u = x * sa + z * ca,
        v = -ce * y + se * (-ca * x + sa * z);
      x0 = Math.min(x0, u);
      x1 = Math.max(x1, u);
      y0 = Math.min(y0, v);
      y1 = Math.max(y1, v);
      coords[3 * i] = u;
      coords[3 * i + 1] = v;
      coords[3 * i + 2] = se * y + ce * (-ca * x + sa * z);
    }
    return {
      coords,
      index: g.index?.array,
      len: g.index?.count ?? p.count,
      id: m.userData.id,
      outer: m.userData.external,
    };
  });
  // Retain registration with the 2025 envelope, including the front axle offset.
  if (next) {
    x0 = -2.95424; x1 = 2.48911; y0 = -1.09826; y1 = 0;
  }
  const s = Math.min((w - 18) / (x1 - x0), (h - 22) / (y1 - y0)),
    ox = w / 2 - ((x1 + x0) * s) / 2,
    oy = h / 2 - ((y1 + y0) * s) / 2;
  const buf = new Uint8Array(w * h * 4),
    n = w * h;
  if (w >= 2000)
    data[name] = anchors.map(([x, y, z]) => [
      +((100 * (ox + (x * sa + z * ca) * s)) / w).toFixed(3),
      +((100 * (oy + (-ce * y + se * (-ca * x + sa * z)) * s)) / h).toFixed(3),
    ]);
  // Project the centre of each assembled footprint. Use the same scale as the
  // overhead illustration, including pieces behind bodywork and repeated corners.
  if (name === "plan") {
    for (const layer of layers) {
      const box = individual.get(layer.id) ?? {
        x0: Infinity,
        y0: Infinity,
        x1: -Infinity,
        y1: -Infinity,
      };
      for (let i = 0; i < layer.coords.length; i += 3) {
        const x = (ox + layer.coords[i] * s) / w,
          y = (oy + layer.coords[i + 1] * s) / h;
        box.x0 = Math.min(x, box.x0);
        box.x1 = Math.max(x, box.x1);
        box.y0 = Math.min(y, box.y0);
        box.y1 = Math.max(y, box.y1);
      }
      individual.set(layer.id, box);
    }
  }
  const zbuf = new Float32Array(n),
    normal = new Int8Array(n * 3),
    label = new Uint16Array(n);
  function render(use, tint) {
    zbuf.fill(-1e7);
    label.fill(0);
    let obj = 0;
    for (const { coords: pts, index, len, id, outer } of layers) {
      if (!use(id, outer)) continue;
      obj++;
      for (let t = 0; t < len; t += 3) {
        const a = (index ? index[t] : t) * 3,
          b = (index ? index[t + 1] : t + 1) * 3,
          c = (index ? index[t + 2] : t + 2) * 3;
        const X = pts[a] * s + ox,
          Y = pts[a + 1] * s + oy,
          Z = pts[a + 2] * s;
        const u = pts[b] * s + ox - X,
          v = pts[b + 1] * s + oy - Y,
          e = pts[b + 2] * s - Z;
        const i = pts[c] * s + ox - X,
          j = pts[c + 1] * s + oy - Y,
          f = pts[c + 2] * s - Z;
        const det = u * j - v * i;
        if (Math.abs(det) < 0.015) continue;
        const l = Math.ceil(X + Math.min(0, u, i)),
          r = Math.floor(X + Math.max(0, u, i)),
          top = Math.ceil(Y + Math.min(0, v, j)),
          bot = Math.floor(Y + Math.max(0, v, j));
        const nx = v * f - e * j,
          ny = e * i - u * f,
          k = (Math.sign(det) * 125) / Math.hypot(nx, ny, det);
        for (let y = top; y <= bot; y++)
          for (let x = l; x <= r; x++) {
            const p = ((x - X) * j - (y - Y) * i) / det,
              q = ((y - Y) * u - (x - X) * v) / det;
            if (p < 0 || q < 0 || p + q > 1) continue;
            const z = Z + p * e + q * f,
              at = x + y * w;
            if (z <= zbuf[at]) continue;
            zbuf[at] = z;
            label[at] = obj;
            normal[at * 3] = k * nx;
            normal[at * 3 + 1] = k * ny;
            normal[at * 3 + 2] = k * det;
          }
      }
    }
    for (let y = 2; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        const t = x + y * w,
          idx = t * 3;
        if (!label[t]) continue;
        const xN = normal[idx],
          yN = normal[idx + 1],
          zN = normal[idx + 2];
        const light = Math.max(0, (-0.42 * xN - 0.75 * yN + 0.48 * zN) / 125);
        const pix = t * 4;
        let pen = 0.065 + light * 0.145;
        for (const d of [1, -1, w, -w]) {
          const to = t + d;
          if (!label[to] || zbuf[t] - zbuf[to] > 6 || label[t] !== label[to]) {
            pen = 1;
            break;
          }
          const dot =
            (normal[to * 3] * xN +
              normal[to * 3 + 1] * yN +
              normal[to * 3 + 2] * zN) /
            15625;
          if (dot < 0.877) pen = Math.max(pen, 0.78);
          else if (dot < 0.942) pen = Math.max(pen, 0.43);
        }
        const tone =
          tint === 1
            ? [132, 207, 255]
            : tint === 2
              ? [255, 203, 132]
              : [208, 237, 255];
        if (tint === 2 && pen < 0.4 && buf[pix + 3] > 120) continue;
        buf[pix] = tone[0];
        buf[pix + 1] = tone[1];
        buf[pix + 2] = tone[2];
        buf[pix + 3] = Math.floor(pen * (tint === 1 ? 205 : 255));
      }
  }
  if (cut) {
    render((id, ext) => ext, 1);
    render(
      (id, ext) =>
        !ext ||
        /^(shaft-|wheel$|display$|cell$|headrest$|seat$|rod-|upper-|lower-|steer-|paddle-)/.test(
          id,
        ),
      0,
    );
    render(
      (id) =>
        /^(bank-|head-|block$|turbine|gear-|mgu-|battery|bus$|cooler-|compressor|exhaust-|diff$|primary|secondary|rotor-|caliper-|pads-|bell-|lines-)/.test(
          id,
        ),
      2,
    );
  } else render(() => true, 0);
  if (w === 760) {
    // For each detail draw the leader to a visible pixel, never a component
    // centre hidden inside a hole, behind a wheel or under another surface.
    const sums = new Map();
    for (let n = 0; n < label.length; n++)
      if (label[n]) {
        const id = layers[label[n] - 1].id;
        const a = sums.get(id) || { x: 0, y: 0, count: 0, d: Infinity };
        a.x += n % w;
        a.y += Math.floor(n / w);
        a.count++;
        sums.set(id, a);
      }
    const coords = {};
    for (let n = 0; n < label.length; n++)
      if (label[n]) {
        const id = layers[label[n] - 1].id;
        const a = sums.get(id);
        const x = n % w,
          y = Math.floor(n / w);
        const d = (x - a.x / a.count) ** 2 + (y - a.y / a.count) ** 2;
        if (d < a.d) {
          a.d = d;
          coords[id] = [x, y];
        }
      }
    data[name] = coords;
  }
  const out = (next ? dir + "/../comparison" : w === 640 ? componentDir : dir) + "/" + name + ".webp";
  const webp = execFileSync(
    "convert",
    [
      "-size",
      w + "x" + h,
      "-depth",
      "8",
      "rgba:-",
      "-define",
      "webp:alpha-quality=90",
      "-quality",
      "76",
      "webp:-",
    ],
    { input: buf, maxBuffer: 6000000 },
  );
  writeFileSync(out, webp);
  console.log(name, src.length, webp.length);
}
const all = () => true;
mkdirSync(dir + "/../comparison", {recursive:true});
project("formula-26", all, Math.PI / 2, 0, 1920, 700);
project("formula-26-inside", all, Math.PI / 2, 0, 1920, 700, 0, true);
if (process.argv.includes("--comparison")) process.exit(0);
project("cutaway", all, 1.24, 0.435, 2688, 980, 0, true);
project("profile", all, Math.PI / 2, 0, 2688, 980);
project("profile-inside", all, Math.PI / 2, 0, 1920, 700, 0, true);
project("plan", all, Math.PI / 2, Math.PI / 2, 2688, 980);
project("nose-view", all, 0, 0, 1260, 720);
project("tail-view", all, Math.PI, 0, 1260, 720);
for (const [id, pattern, az, el, explode] of [
  ["front", /^(front-|nose$)/, 0.67, 0.55, 0.38],
  [
    "suspension",
    /^(upper|lower|rod|upright|steer|damper|hub)-lf$/,
    1.01,
    0.55,
    0.23,
  ],
  ["controls", /^(wheel$|display$|paddle-|dial$)/, 2.79, 0.3, 0.23],
  ["halo", /^(halo$|pillar$|headrest$)/, 0.95, 0.49, 0.07],
  [
    "engine",
    /^(bank-|block$|head-|turbine|plenum|turbo-shaft|intake-|exhaust-|compressor)/,
    1.05,
    0.44,
    0.08,
  ],
  ["rear", /^(rear-|beam|drs$|pylon$)/, 2.47, 0.42, 0.16],
  ["slick", /^(tyre|rim|nut|cover)-lf$/, 0.56, 0.25, 0.52],
  ["brake", /^(pads|bell|rotor|caliper|hub)-lf$/, 0.841, 0.34, 0.51],
  ["tub", /^(seat$|cell$|headrest$)/, 0.88, 0.51, 0.05],
  ["cooling", /^(cooler|lines)-l$/, 1.22, 0.36, 0.1],
  ["hybrid", /^(mgu-k|battery|bus$)/, 0.916, 0.6, 0.09],
  ["gearbox", /^(diff$|gear-|primary|secondary)/, 1.14, 0.57, 0.08],
])
  project(id, (key) => pattern.test(key), az, el, 760, 420, explode);
writeFileSync(dir + "/anchors.json", JSON.stringify(data, null, 1) + "\n");

// Isolate each of the same 137 named pieces once. No browser rendering needed.
const directory = [];
for (const [id, b] of individual) {
  const item = meshes.find((m) => m.userData.id === id).userData;
  const x = Math.round(5000 * (b.x0 + b.x1)) / 100,
    y = Math.round(5000 * (b.y0 + b.y1)) / 100;
  const endOn = /^(wheel|display|paddle-|dial$|turbo-shaft)/.test(id);
  const az = endOn ? 2.68 : y < 49 ? -1.04 : 1.04;
  project(id, (k) => k === id, az, endOn ? 0.24 : 0.48, 640, 360);
  const bounds = new Box3();
  for (const m of meshes) if(m.userData.id===id &&
    (!id.startsWith("tyre-") || m.material.name==="ext_tyre"))
      bounds.expandByObject(m,true);
  const size = bounds.getSize(new Vector3());
  const mm = [size.x,size.z,size.y].map(v=>Math.round(v*1000));
  if (mm.some(v=>v<=0)) throw Error("Missing bounds for "+id);
  directory.push({ id, name: item.name, system: item.key, x, y, mm });
}
writeFileSync(
  "scripts/component-positions.json",
  JSON.stringify(directory, null, 1) + "\n",
);
