// Original educational surfaces. Stations are in illustration space, not CAD measurements.
import * as T from "../three.module.min.js";
export function heritage(year) {
  const early = year === 2016,
    black = year === 2020,
    bull = year === 2023,
    active = year === 2026;
  const paint = early
      ? 0xb9c5ca
      : black
        ? 0x242531
        : bull
          ? 0x17285a
          : 0x9aaeb9,
    trim = bull ? 0xff3333 : 0x12e4d3,
    edge = bull ? 0xffbe13 : trim,
    carbon = 0x222936,
    rubber = 0x121419;
  const axle = early ? 1.71 : black ? 1.84 : active ? 1.69 : 1.79,
    rw = early ? 0.328 : black ? 0.335 : active ? 0.354 : 0.36;
  const width = early ? 0.89 : active ? 0.94 : 1,
    wing = early ? 0.83 : active ? 0.91 : 1;
  const parts = [],
    materials = new Map();
  const up = [0, 0.72, 0],
    nose = [-0.48, 0.03, 0],
    back = [0.47, 0.49, 0],
    low = [0, -0.32, 0];
  function piece(key, tint, geo, at, axis, cover = false) {
    const code = key + "-" + tint;
    if (!materials.has(code))
      materials.set(
        code,
        new T.MeshStandardMaterial({
          color: tint,
          metalness: tint === rubber ? 0.02 : 0.32,
          roughness: tint === rubber ? 0.88 : 0.33,
          side: T.DoubleSide,
        }),
      );
    const m = new T.Mesh(geo, materials.get(code));
    m.position.set(...at);
    m.userData = {
      external: true,
      key,
      axis: new T.Vector3(...axis),
      home: m.position.clone(),
      cover,
    };
    parts.push(m);
    return m;
  }
  function rod(k, c, points, r, a, cover = false) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
    );
    return piece(
      k,
      c,
      new T.TubeGeometry(curve, Math.max(2, points.length * 4), r, 8, false),
      [0, 0, 0],
      a,
      cover,
    );
  }
  // Cross sections along the car. Rounded rectangular profiles for coke-bottle sidepods.
  function loft(k, c, stations, a, cover = false, power = 0.74) {
    const v = [],
      idx = [],
      N = 28,
      sg = (t) => Math.sign(t) * Math.abs(t) ** power;
    stations.forEach(([x, y, z, h, w], i) => {
      for (let j = 0; j < N; j++) {
        const t = (j * 2 * Math.PI) / N;
        v.push(x, y + h * sg(Math.cos(t)), z + w * sg(Math.sin(t)));
        if (i) {
          let u = i * N + j,
            b = i * N + ((j + 1) % N);
          idx.push(u - N, b - N, b, u - N, b, u);
        }
      }
    });
    const last = (stations.length - 1) * N;
    for (let i = 1; i < N - 1; i++)
      idx.push(0, i + 1, i, last, last + i, last + i + 1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return piece(k, c, g, [0, 0, 0], a, cover);
  }
  const axis = [0, 0, 0];
  loft(
    "cell",
    paint,
    [
      [-2.74, 0.21, 0, 0.02, 0.045],
      [-2.66, 0.245, 0, 0.064, early ? 0.08 : 0.108],
      [-2.29, 0.35, 0, 0.088, 0.126],
      [-1.76, 0.49, 0, 0.126, 0.161],
      [-1.1, 0.53, 0, 0.172, 0.239],
      [-0.8, 0.444, 0, 0.249, 0.293],
      [-0.52, 0.413, 0, 0.241, 0.33],
      [0.21, 0.423, 0, 0.24, 0.32],
      [0.73, 0.382, 0, 0.251, 0.28],
      [1.87, 0.32, 0, 0.156, 0.126],
    ],
    axis,
    false,
  );
  loft(
    "cell",
    carbon,
    [
      [-0.96, 0.67, 0, 0.006, 0.08],
      [-0.76, 0.666, 0, 0.042, 0.192],
      [-0.38, 0.65, 0, 0.055, 0.219],
      [-0.15, 0.67, 0, 0.049, 0.141],
    ],
    axis,
  );
  loft(
    "aero",
    paint,
    [
      [-0.19, 0.661, 0, 0.04, 0.13],
      [-0.06, 0.766, 0, 0.24, 0.193],
      [0.08, 0.752, 0, 0.286, 0.217],
      [0.31, 0.702, 0, 0.28, 0.24],
      [0.68, 0.63, 0, 0.231, 0.27],
      [1.13, 0.542, 0, 0.18, 0.209],
      [1.73, 0.429, 0, 0.11, 0.131],
      [2.04, 0.396, 0, 0.062, 0.082],
    ],
    up,
    true,
  );
  loft(
    "safety",
    carbon,
    [
      [-0.14, 0.942, 0, 0.069, 0.083],
      [-0.08, 0.946, 0, 0.105, 0.129],
      [0.06, 0.953, 0, 0.089, 0.104],
    ],
    up,
  );
  if (!early)
    rod(
      "aero",
      paint,
      [
        [0.1, 1.026, 0],
        [0.58, 0.933, 0],
        [1.05, 0.82, 0],
        [1.65, 0.699, 0],
        [1.7, 0.453, 0],
      ],
      0.014,
      up,
      true,
    );
  loft(
    "aero",
    carbon,
    [
      [-1.32, 0.102, 0, 0.02, 0.28],
      [-0.96, 0.104, 0, 0.036, width * 0.79],
      [0.23, 0.103, 0, 0.043, width * 0.83],
      [1.3, 0.122, 0, 0.048, 0.716],
      [1.53, 0.17, 0, 0.049, 0.52],
      [2.06, 0.246, 0, 0.024, 0.48],
    ],
    low,
    false,
    0.21,
  );
  if (!early) {
    rod(
      "safety",
      black ? carbon : paint,
      [
        [-0.121, 0.724, -0.253],
        [-0.419, 0.813, -0.272],
        [-0.882, 0.802, -0.16],
        [-0.936, 0.8, 0],
        [-0.882, 0.802, 0.16],
        [-0.419, 0.813, 0.272],
        [-0.121, 0.724, 0.253],
      ],
      0.029,
      up,
    );
    rod(
      "safety",
      carbon,
      [
        [-0.976, 0.63, 0],
        [-0.936, 0.8, 0],
      ],
      0.021,
      up,
    );
  } else {
    rod(
      "safety",
      paint,
      [
        [-0.29, 0.652, -0.236],
        [-0.14, 0.735, 0],
        [-0.29, 0.652, 0.236],
      ],
      0.054,
      up,
    );
  }
  for (const s of [-1, 1]) {
    const move = [0, 0.44, s * 0.38],
      out = width * 0.514,
      side = bull ? 0.033 : black ? -0.014 : 0;
    const pod = (x, y, h, w, z = out) => [x, y, s * z, h, w];
    loft(
      "aero",
      paint,
      [
        pod(-0.593, 0.499 + side, 0.117, 0.17),
        pod(-0.451, 0.488, 0.181, 0.246),
        pod(-0.12, 0.482, 0.208, 0.259),
        pod(0.24, bull ? 0.442 : 0.475, 0.193, 0.257),
        pod(0.649, bull ? 0.36 : 0.44, 0.146, 0.196, out * 0.88),
        pod(1.003, 0.321, 0.126, 0.14, out * 0.75),
        pod(1.39, 0.271, 0.103, 0.093, out * 0.51),
      ],
      move,
      true,
    );
    loft(
      "cooling",
      rubber,
      [
        pod(-0.609, 0.513 + side, 0.073, 0.15),
        pod(-0.566, 0.513 + side, 0.078, 0.15),
      ],
      move,
    );
    rod(
      "aero",
      trim,
      [
        [-0.52, 0.53, s * (out + 0.193)],
        [-0.21, 0.53, s * (out + 0.255)],
        [0.2, 0.473, s * (out + 0.26)],
        [0.646, 0.386, s * (out * 0.88 + 0.199)],
        [1.1, 0.298, s * 0.47],
      ],
      0.019,
      move,
      true,
    );
    rod(
      "cell",
      trim,
      [
        [-2.64, 0.266, s * 0.076],
        [-1.71, 0.532, s * 0.159],
        [-1.06, 0.536, s * 0.244],
        [-0.69, 0.557, s * 0.303],
      ],
      0.009,
      axis,
    );
    rod(
      "cell",
      carbon,
      [
        [-0.834, 0.633, s * 0.227],
        [-0.737, 0.705, s * 0.461],
      ],
      0.014,
      axis,
    );
    loft(
      "cell",
      paint,
      [
        pod(-0.782, 0.713, 0.039, 0.088, 0.471),
        pod(-0.7, 0.713, 0.036, 0.092, 0.471),
      ],
      axis,
    );
    for (let j = 0; j < (early || black ? 4 : 2); j++) {
      const x = -1.1 + j * 0.058;
      rod(
        "aero",
        carbon,
        [
          [x, 0.117, s * 0.59],
          [x + 0.024, 0.263, s * 0.57],
          [x + 0.069, 0.441, s * 0.538],
        ],
        0.021,
        low,
      );
    }
    for (const front of [true, false]) {
      const x = front ? -axle : axle,
        w = early
          ? front
            ? 0.244
            : 0.327
          : active
            ? front
              ? 0.28
              : 0.375
            : front
              ? 0.305
              : 0.405;
      const z = s * (width - w / 2),
        split = [0, 0, s * 0.67];
      const profile = [
        [0.59, -0.5],
        [0.9, -0.5],
        [0.98, -0.476],
        [1, -0.4],
        [1, 0.4],
        [0.98, 0.476],
        [0.9, 0.5],
        [0.59, 0.5],
        [0.59, -0.5],
      ].map(([a, b]) => new T.Vector2(a * rw, b * w));
      piece(
        "rubber",
        rubber,
        new T.LatheGeometry(profile, 56),
        [x, rw, z],
        split,
      ).rotation.x = Math.PI / 2;
      const rim = (c, r, l, d) => {
        piece(
          "rubber",
          c,
          new T.CylinderGeometry(r, r, l, 48),
          [x, rw, z + s * d],
          split,
        ).rotation.x = Math.PI / 2;
      };
      const radius = early || black ? 0.168 : 0.217;
      rim(carbon, radius, w, 0.001);
      rim(0x8993a1, 0.047, 0.019, w / 2 + 0.01);
      for (let j = 0; j < (early || black ? 12 : 0); j++) {
        const v = (j * Math.PI) / 6;
        rod(
          "rubber",
          0x76808b,
          [
            [x, rw, z + s * w * 0.507],
            [
              x + radius * Math.cos(v),
              rw + radius * Math.sin(v),
              z + s * w * 0.507,
            ],
          ],
          0.009,
          split,
        );
      }
      for (const [r, c] of [
        [rw * 0.834, edge],
        [radius, 0x596070],
      ])
        piece(
          "rubber",
          c,
          new T.TorusGeometry(r, 0.006, 6, 56),
          [x, rw, z + s * (w * 0.5 + 0.004)],
          split,
        );
      for (const h of [0.22, 0.448])
        for (const j of [-1, 1])
          rod(
            "arms",
            carbon,
            [
              [x + 0.285 * j, h, s * 0.141],
              [x, h - 0.023, z - s * w * 0.43],
            ],
            0.02,
            [0, 0, s * 0.22],
          );
    }
    // Curved multi-element front and rear wings, with separate end plates and supports.
    for (let i = 0; i < (active ? 3 : early || black ? 5 : 4); i++) {
      const x = -2.74 + 0.082 * i,
        y = 0.133 + 0.029 * i;
      loft(
        "aero",
        i === 0 ? edge : carbon,
        [
          [x - 0.068, y - 0.016, s * wing * 0.5, 0.005, wing * 0.487],
          [x, y, s * wing * 0.5, 0.023, wing * 0.492],
          [x + 0.067, y + 0.029, s * wing * 0.5, 0.006, wing * 0.49],
        ],
        nose,
        false,
        0.2,
      );
    }
    loft(
      "aero",
      paint,
      [
        [-2.77, 0.149, s * wing, 0.051, 0.011],
        [-2.55, 0.207, s * wing, 0.127, 0.013],
        [-2.282, 0.222, s * wing, 0.095, 0.012],
      ],
      nose,
    );
    rod(
      "aero",
      carbon,
      [
        [1.855, 0.334, s * 0.116],
        [2.047, 0.699, s * 0.11],
        [2.043, 0.864, s * 0.103],
      ],
      0.025,
      back,
    );
    const span = early ? 0.381 : black ? 0.524 : active ? 0.47 : 0.55,
      top = early ? 0.892 : 0.965;
    for (let i = 0; i < (active ? 3 : 2); i++) {
      let x = 1.912 + 0.165 * i,
        y = top - 0.147 + i * 0.074;
      loft(
        "aero",
        i === 0 ? carbon : paint,
        [
          [x - 0.125, y - 0.05, s * span * 0.5, 0.006, span * 0.5],
          [x, y, s * span * 0.5, 0.029, span * 0.5],
          [x + 0.118, y + 0.078, s * span * 0.5, 0.006, span * 0.5],
        ],
        back,
        false,
        0.25,
      );
    }
    loft(
      "aero",
      paint,
      [
        [1.818, top - 0.192, s * span, 0.07, 0.011],
        [1.925, top - 0.175, s * span, 0.16, 0.016],
        [2.213, top - 0.12, s * span, 0.155, 0.013],
        [2.301, top - 0.071, s * span, 0.086, 0.01],
      ],
      back,
    );
    rod(
      "aero",
      edge,
      [
        [1.878, top - 0.119, s * span],
        [2.089, top - 0.017, s * span],
        [2.261, top + 0.014, s * span],
      ],
      0.013,
      back,
    );
  }
  if (bull)
    loft(
      "cell",
      edge,
      [
        [-2.749, 0.22, 0, 0.036, 0.066],
        [-2.65, 0.249, 0, 0.072, 0.111],
        [-2.466, 0.308, 0, 0.085, 0.124],
      ],
      axis,
    );
  return parts;
}

// Illustrative paths move along the test section. No CFD data is inferred.
export function tunnel() {
  const g = new T.Group();
  for (const s of [-1, 0, 1])
    for (let j = 0; j < 3; j++) {
      const z = s * (0.51 + 0.206 * j),
        y = 0.23 + 0.26 * j;
      const curve = new T.CatmullRomCurve3(
        [
          [-3, y, z],
          [-2.1, y + 0.167, z],
          [-1.28, y + 0.32, z],
          [-0.1, y + (s ? 0.48 : 0.88), z * 1.26],
          [0.88, y + (s ? 0.39 : 0.72), z * 1.23],
          [1.8, y + 0.61, z],
          [2.92, y + 0.97, z],
        ].map((x) => new T.Vector3(...x)),
      );
      const geo = new T.BufferGeometry().setFromPoints(curve.getPoints(95));
      const line = new T.Line(
        geo,
        new T.LineDashedMaterial({
          color: j === 0 ? 0xffba63 : 0x69dfff,
          dashSize: 0.183,
          gapSize: 0.073,
          transparent: true,
          opacity: 0.85,
        }),
      );
      line.computeLineDistances();
      line.userData.base = geo.getAttribute("lineDistance").array.slice();
      g.add(line);
    }
  const belt = new T.Mesh(
    new T.BoxGeometry(6, 0.034, 2.45),
    new T.MeshStandardMaterial({ color: 0x282e37 }),
  );
  belt.position.y = -0.024;
  g.add(belt);
  // Painted lines on the rolling road provide a fixed direction cue during orbit.
  for (const z of [-1.11,1.11]) {
    const edge = new T.Line(new T.BufferGeometry().setFromPoints([
      new T.Vector3(-3,-.005,z), new T.Vector3(3,-.005,z)
    ]),new T.LineDashedMaterial({color:0x92aabe,dashSize:.09,gapSize:.10}));
    edge.computeLineDistances();
    edge.userData.base=edge.geometry.getAttribute("lineDistance").array.slice();
    g.add(edge);
  }
  return g;
}
