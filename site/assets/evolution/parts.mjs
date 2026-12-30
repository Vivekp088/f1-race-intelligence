// Car coordinates in metres. Motion is illustrative and always relative to the assembled pose.
import * as T from "../three.module.min.js";
export const catalogue = new Map();
function part(id, key, name, x, y, z, cover = false) {
  catalogue.set(id, { id, key, name, axis: new T.Vector3(x, y, z), cover });
}
part("nose", "aero", "Nose tip", -0.87, 0.32, 0, true);
part("front-main", "aero", "Front wing mainplane", -0.69, -0.12, 0);
part("front-lower", "aero", "Front lower flaps", -0.51, 0.17, 0);
part("front-upper", "aero", "Front upper flaps", -0.31, 0.48, 0);
part("body", "cell", "Upper bodywork", 0, 0.94, 0, true);
part("floor", "aero", "Floor and diffuser", 0, -0.63, 0, true);
part("plank", "aero", "Underfloor plank", 0, -.95, 0);
part("skids", "aero", "Titanium skid rings", 0, -1.21, 0);
part("fin", "aero", "Engine cover fin", 0.1, 1.15, 0, true);
part("rear-main", "aero", "Rear wing mainplane", 0.68, 0.44, 0);
part("pylon", "aero", "Rear wing supports", 0.3, 0.21, 0);
part("beam", "aero", "Beam wing", 0.84, -0.28, 0);
part("drs", "aero", "Rear wing flap · DRS", 0.63, 0.93, 0);
part("cell", "cell", "Survival cell", 0, 0, 0, true);
part("seat", "cell", "Seat and cockpit lining", -0.07, 0.16, 0);
part("headrest", "safety", "Head restraint", -0.04, 0.46, 0);
part("halo", "safety", "Halo hoop", 0, 1.47, 0);
part("pillar", "safety", "Halo front pillar", -0.22, 1.18, 0);
part("wheel", "electronics", "Steering wheel", -0.66, 0.72, 0);
part("display", "electronics", "Steering display and LEDs", -0.37, 0.72, 0);
part("dial", "electronics", "Rotary controls", -0.39, 0.59, 0);
part("roof", "electronics", "Roll hoop camera", 0, 1.59, 0, true);
part("nose-cam", "electronics", "Nose cameras", -0.46, 0.88, 0, true);
part("lamp", "electronics", "Rear warning light", 1.04, 0.08, 0);
part("ecu", "electronics", "Control electronics", -0.84, 0.1, 0);
part("loom", "electronics", "Control loom", -0.62, -0.28, 0);
part("plenum", "engine", "Intake plenum", 0, 0.8, 0);
part("block", "engine", "V6 crankcase", 0, 0.04, 0);
part("compressor", "engine", "Compressor", 0.04, 0.51, 0);
part("turbine", "engine", "Exhaust turbine", 0.36, 0.51, 0);
part("turbo-shaft", "engine", "Turbo shaft", 0.19, 0.51, 0);
part("tailpipe", "engine", "Exhaust outlet", 0.64, 0.12, 0);
part("battery", "energy", "Energy store", 0, -0.36, 0);
part("bus", "energy", "High-voltage leads", 0.03, -0.17, 0);
part("mgu-k", "energy", "MGU-K", -0.21, 0.06, 0);
part("mgu-h", "energy", "MGU-H", 0.19, 0.27, 0);
part("primary", "drive", "Gearbox lower shaft", 0.13, -0.16, 0);
part("secondary", "drive", "Gearbox upper shaft", 0.13, 0.11, 0);
part("diff", "drive", "Differential", 0.55, -0.09, 0);
for (let i = 1; i <= 8; i++)
  part(
    "gear-" + i,
    "drive",
    "Gear pair " + i,
    0.05 + (i - 1) * 0.047,
    0.26 + (i % 2) * 0.14,
    0,
  );
for (const [s, side] of [
  [1, "l"],
  [-1, "r"],
]) {
  const prefix = s > 0 ? "Left " : "Right ";
  const add = (id, k, title, x, y, z, cover = false) =>
    part(id + "-" + side, k, prefix + title, x, y, z * s, cover);
  add("mirror", "cell", "mirror", -0.05, 0.79, 0.75, true);
  add("front-tip", "aero", "front endplate", -0.49, 0.17, 0.38);
  add("rear-tip", "aero", "rear endplate", 0.61, 0.44, 0.36);
  add("sill", "aero", "floor edge", 0, -0.27, 0.58, true);
  add("fence", "aero", "floor fences", -0.16, -0.39, 0.3, true);
  add("paddle", "electronics", "shift paddle", -0.87, 0.64, 0.16);
  add("cooler", "cooling", "radiator", 0.01, 0.19, 0.88);
  add("lines", "cooling", "coolant pipes", 0, 0.46, 0.56);
  add("bank", "engine", "cylinder bank", 0, 0.34, 0.29);
  add("head", "engine", "cylinder head", 0, 0.59, 0.45);
  add("intake", "engine", "intake runners", -0.12, 0.65, 0.18);
  add("exhaust", "engine", "exhaust manifold", 0.17, 0.23, 0.53);
  part(
    "shaft-" + side + "r",
    "drive",
    prefix + "driveshaft",
    0.24,
    -0.08,
    0.17 * s,
  );
  for (const axle of ["f", "r"]) {
    const front = axle === "f",
      arm = (id, k, title, x, y, z) =>
        part(
          id + "-" + side + axle,
          k,
          prefix + (front ? "front " : "rear ") + title,
          x,
          y,
          z * s,
        );
    arm("tyre", "rubber", "slick", 0, 0, 1.24);
    arm("rim", "rubber", "rim", 0, 0, 0.78);
    arm("cover", "rubber", "wheel cover", 0, 0, 1.55);
    arm("nut", "rubber", "wheel nut", 0, 0, 1.74);
    arm("duct", "brakes", "brake duct", -0.06, 0.12, 0.11);
    arm("rotor", "brakes", "carbon disc", 0, 0, 0.56);
    arm("bell", "brakes", "disc bell", 0, 0, 0.38);
    arm("caliper", "brakes", "caliper", 0.14, 0.26, 0.46);
    arm("pads", "brakes", "brake pads", 0.08, 0.1, 0.49);
    arm("hub", "arms", "hub", 0, 0, 0.26);
    arm("upright", "arms", "upright", 0, 0, 0.16);
    arm("upper", "arms", "upper wishbone", 0, 0.23, 0.11);
    arm("lower", "arms", "lower wishbone", 0, -0.13, 0.11);
    arm("rod", "arms", front ? "pullrod" : "pushrod", -0.13, 0.12, 0.06);
    arm("steer", "arms", front ? "steering link" : "toe link", 0.2, 0.06, 0.08);
    arm("damper", "arms", "inboard damper", front ? -0.21 : 0.07, 0.42, 0.12);
  }
}
export function assignPart(mesh, id, external = false) {
  const spec = catalogue.get(id);
  if (!spec) throw Error("Unmapped part " + id);
  Object.assign(mesh.userData, spec, { external, home: mesh.position.clone() });
  mesh.name = spec.name;
  return mesh;
}

// Castings, fittings and vent paths. Only schematic surfaces use these radii and counts.
export function mechanical(add) {
  const steel = 0x8a96a6,
    cast = 0x4b5666,
    carbon = 0x252b33,
    amber = 0xc18949,
    brass = 0xb6a27d;
  function put(id, g, c, x, y, z) {
    const spec = catalogue.get(id);
    return assignPart(add(spec.key, spec.axis.toArray(), g, c, x, y, z), id);
  }
  // 2025 3.5.9 and Appendix 1 §39. X along the car, Z across.
  // Model the inspection bores and a representative annular skid surround.
  // The bevels and small fasteners are simplified for the web.
  const front = -1.784, rear = 1.784, start = front+.430, end = rear-.600;
  const board = new T.Shape();
  board.moveTo(start,-.054);
  board.quadraticCurveTo(start,-.075,start+.020,-.079);
  board.lineTo(front+.500,-.0885);
  board.quadraticCurveTo(front+.690,-.125,front+.881,-.125);
  board.lineTo(end,-.125); board.lineTo(end,.125);
  board.lineTo(front+.881,.125);
  board.quadraticCurveTo(front+.690,.125,front+.500,.0885);
  board.lineTo(start+.020,.079);
  board.quadraticCurveTo(start,.075,start,.054);
  board.closePath();
  function slice(id, shape, color, x, z) {
    const geom = new T.ExtrudeGeometry(shape,{depth:.010, bevelEnabled:false,curveSegments:16});
    geom.rotateX(Math.PI/2);
    // Fit to the underside's slight rake, leaving no air gap.
    const pos = geom.attributes.position;
    for(let i=0;i<pos.count;i++)
      pos.setY(i,pos.getY(i)+.0022*(pos.getX(i)+x-start));
    const m = put(id,geom,color,x,.0763,z);
    m.userData.external = true;
  }
  for (const [x,z] of [[front+.500,0],[front+1.080,-.075],[front+1.080,.075],[rear-.925,0]]) {
    const recess = new T.Path(), bore = new T.Path(), skid = new T.Shape();
    recess.absarc(x,z,.040,0,Math.PI*2,true);
    board.holes.push(recess);
    skid.absarc(0,0,.040,0,Math.PI*2,false);
    bore.absarc(0,0,.025,0,Math.PI*2,true);
    skid.holes.push(bore);
    slice("skids",skid,steel,x,z);
  }
  slice("plank",board,0xc58140,0,0);
  const box = (id, c, x, y, z, w, h, d) =>
    put(id, new T.BoxGeometry(w, h, d), c, x, y, z);
  const tube = (id, c, p, q, r, n = 14) => {
    const a = new T.Vector3(...p),
      b = new T.Vector3(...q),
      v = b.clone().sub(a);
    const m = put(
      id,
      new T.CylinderGeometry(r, r, v.length(), n),
      c,
      ...a.lerp(b, 0.5).toArray(),
    );
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  };
  const pipe = (id, c, r, pts) =>
    put(
      id,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))),
        20,
        r,
        8,
        false,
      ),
      c,
      0,
      0,
      0,
    );
  for (const s of [1, -1]) {
    const side = s === 1 ? "l" : "r";
    for (const front of [true, false]) {
      const suffix = "-" + side + (front ? "f" : "r"),
        x = front ? -1.784217 : 1.784217,
        y = front ? 0.3605 : 0.36,
        z = front ? 0.701 : 0.68;
      const axial = (id, c, r, d, l, X = 0, Y = 0, n = 40) =>
        put(
          id + suffix,
          new T.CylinderGeometry(r, r, l, n).rotateX(Math.PI / 2),
          c,
          x + X,
          y + Y,
          (z + d) * s,
        );
      const hollow = (id, c, ri, ro, d, w, arc = 2 * Math.PI, angle = 0) => {
        const profile = [
          [ri, -w],
          [ro - 0.002, -w],
          [ro, -w + 0.002],
          [ro, w - 0.002],
          [ro - 0.002, w],
          [ri, w],
          [ri, -w],
        ];
        const g = new T.LatheGeometry(
          profile.map(([r, h]) => new T.Vector2(r, h)),
          arc < 5 ? 16 : 64,
          angle,
          arc,
        );
        put(id + suffix, g.rotateX(Math.PI / 2), c, x, y, (z + d) * s);
      };
      const ro = front ? 0.164 : 0.14,
        ri = ro - 0.061;
      // Two friction faces enclose radial channels. The web is inset at the vent openings.
      for (const h of [-0.012, 0.012])
        hollow("rotor", 0x464c53, ri, ro, h, 0.004);
      hollow("rotor", carbon, ri, ro - 0.009, 0, 0.008);
      for (let j = 0; j < 60; j++) {
        const a = (Math.PI * j) / 30;
        box(
          "rotor" + suffix,
          0x525960,
          x + (ro - 0.005) * Math.cos(a),
          y + (ro - 0.005) * Math.sin(a),
          z * s,
          0.009,
          0.006,
          0.016,
        ).rotation.z = a;
      }
      hollow("bell", cast, 0.045, ri + 0.002, -0.003, 0.014);
      hollow("bell", steel, 0.039, 0.054, 0.011, 0.012);
      for (let i = 0; i < 10; i++) {
        const t = (i * Math.PI) / 5;
        axial(
          "bell",
          brass,
          0.007,
          0.009,
          0.017,
          (ri - 0.006) * Math.cos(t),
          (ri - 0.006) * Math.sin(t),
          6,
        );
      }
      axial("hub", steel, 0.04, -0.019, 0.155);
      axial("hub", cast, 0.066, -0.046, 0.021);
      axial("hub", carbon, 0.025, 0.059, 0.008);
      hollow("caliper", 0x8f8269, ro + 0.003, ro + 0.029, 0, 0.056, 1.22, 0.96);
      for (const a of [-1, 1]) {
        hollow(
          "pads",
          carbon,
          ri + 0.005,
          ro - 0.002,
          0.023 * a,
          0.006,
          1.07,
          1.035,
        );
        hollow(
          "caliper",
          brass,
          ri - 0.002,
          ro + 0.011,
          0.044 * a,
          0.014,
          1.34,
          0.901,
        );
        for (const t of [-0.41, 0, 0.41]) {
          const r = ro - 0.022;
          axial(
            "caliper",
            0x988567,
            0.023,
            0.058 * a,
            0.014,
            r * Math.cos(t),
            r * Math.sin(t),
            16,
          );
          axial(
            "caliper",
            cast,
            0.013,
            0.065 * a,
            0.004,
            r * Math.cos(t),
            r * Math.sin(t),
            10,
          );
        }
      }
      for (const t of [-0.53, 0.53])
        axial(
          "caliper",
          steel,
          0.006,
          0,
          0.129,
          (ro + 0.012) * Math.cos(t),
          (ro + 0.012) * Math.sin(t),
          6,
        );
      // The rear model has no separate brake inlet. Add a bellmouth near its upright.
      if (!front) {
        hollow("duct", carbon, 0.057, 0.157, -0.066, 0.007, 4.3, 2.25);
        pipe("duct" + suffix, carbon, 0.034, [
          [x - 0.18, 0.42, s * 0.54],
          [x - 0.115, 0.42, s * 0.56],
          [x - 0.045, 0.377, 0.6 * s],
        ]);
      }
      const a = x + (front ? 0.035 : -0.06),
        h = front ? 0.289 : 0.484;
      tube(
        "damper" + suffix,
        cast,
        [a - 0.157, h, 0.121 * s],
        [a + 0.157, h, 0.121 * s],
        0.014,
      );
      tube(
        "damper" + suffix,
        steel,
        [a - 0.103, h, 0.121 * s],
        [a + 0.054, h, 0.121 * s],
        0.031,
      );
      for (const d of [-0.114, -0.094, 0.033, 0.054])
        tube(
          "damper" + suffix,
          amber,
          [a + d, h, 0.121 * s],
          [a + d + 0.012, h, 0.121 * s],
          0.035,
        );
      for (const d of [-0.147, 0.147])
        axial("damper", cast, 0.023, 0.121 - z, 0.031, a - x + d, h - y, 12);
      for (const h0 of [0.235, 0.46]) {
        axial("upright", cast, 0.023, 0.604 - z, 0.043, 0, h0 - y, 14);
        axial("upright", steel, 0.014, 0.616 - z, 0.036, 0, h0 - y, 6);
      }
    }
    // Fin caps and a pair of shaped cam covers.
    const id = "head-" + side;
    box(id, cast, 0.84, 0.542, 0.215 * s, 0.505, 0.058, 0.122).rotation.x =
      s * 0.42;
    for (let j = 0; j < 5; j++)
      box(
        id,
        steel,
        0.84,
        0.575 - 0.008 * j,
        (0.186 + 0.018 * j) * s,
        0.49,
        0.012,
        0.008,
      ).rotation.x = s * 0.42;
    for (const ax of [0.615, 0.84, 1.065])
      tube(id, steel, [ax, 0.57, 0.26 * s], [ax, 0.59, 0.272 * s], 0.011, 6);
    pipe("loom", carbon, 0.013, [
      [-0.9, 0.42, 0.118 * s],
      [-0.97, 0.37, 0.166 * s],
      [-0.83, 0.31, 0.2 * s],
      [-0.19, 0.282, 0.214 * s],
      [0.315, 0.287, 0.161 * s],
    ]);
    for (let i = 0; i < 6; i++)
      box(
        "ecu",
        cast,
        -0.84 + i * 0.035,
        0.499,
        0.012 * s,
        0.018,
        0.014,
        0.155,
      );
  }
  for (let j = 0; j < 5; j++)
    box("plenum", cast, 0.68 + j * 0.08, 0.619, 0, 0.016, 0.012, 0.144);
}
