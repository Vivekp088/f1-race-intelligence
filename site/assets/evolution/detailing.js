import * as T from "../three.module.min.js";

// Small features in model coordinates. Combine each assembly into a single
// draw call so the wheel hardware stays with its wheel during disassembly.
export function details(aston) {
  const meshes = [];
  let positions = [],
    normals = [],
    colors = [];
  const steel = 0x97a6b4,
    carbon = 0x151a21,
    accent = aston ? 0xc6f742 : 0xff880c;
  const add = (g, x, y, z, color) => {
    g.translate(x, y, z);
    const { position, normal } = g.attributes;
    const c = new T.Color(color);
    for (let i = 0; i < (g.index?.count ?? position.count); i++) {
      const j = g.index ? g.index.getX(i) : i;
      positions.push(position.getX(j), position.getY(j), position.getZ(j));
      normals.push(normal.getX(j), normal.getY(j), normal.getZ(j));
      colors.push(c.r, c.g, c.b);
    }
    g.dispose();
  };
  function finish(key, axis, cover = false, attachment = "") {
    const g = new T.BufferGeometry();
    for (const [n, a] of Object.entries({
      position: positions,
      normal: normals,
      color: colors,
    }))
      g.setAttribute(n, new T.Float32BufferAttribute(a, 3));
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.44,
        metalness: 0.32,
      }),
    );
    mesh.userData = {
      home: new T.Vector3(),
      axis: new T.Vector3(...axis),
      external: true,
      cover,
      key,
      attachment,
    };
    meshes.push(mesh);
    positions = [];
    normals = [];
    colors = [];
  }
  for (const sign of [-1, 1])
    for (const rear of [false, true]) {
      const x = (rear ? 1 : -1) * (aston ? 1.782 : 1.784),
        y = aston ? 0.382 : 0.36;
      const z = sign * (aston ? (rear ? 1.048 : 1.032) : rear ? 1.004 : 0.953);
      const rim = aston ? 0.238 : 0.222;
      const ring = (r, t, d, c) =>
        add(new T.TorusGeometry(r, t, 6, 72), x, y, z + sign * d, c);
      const hub = (r, d, c, n = 48) =>
        add(
          new T.CylinderGeometry(r, r, 0.01, n).rotateX(Math.PI / 2),
          x,
          y,
          z + sign * d,
          c,
        );
      ring(aston ? 0.32 : 0.302, 0.007, 0.002, aston ? 0xffc11d : 0xf72f33);
      ring(rim, 0.005, 0.003, steel);
      hub(rim - 0.004, 0.002, 0x252b32);
      for (const r of [0.09, 0.17, rim - 0.018])
        ring(r, 0.002, 0.008, 0x444952);
      hub(0.071, 0.009, carbon);
      hub(0.053, 0.018, 0xa7b1b9, 12);
      hub(0.036, 0.024, sign === 1 ? 0xcf3b28 : 0x1a69b1, 6);
      hub(0.023, 0.029, carbon);
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        add(
          new T.BoxGeometry(0.014, 0.006, 0.004).rotateZ(a),
          x + 0.192 * Math.cos(a),
          y + 0.192 * Math.sin(a),
          z + sign * 0.009,
          0x11141a,
        );
      }
      finish(
        "rubber",
        [0, 0, sign * 0.76],
        false,
        "WHEEL_" + (sign === 1 ? "L" : "R") + (rear ? "R" : "F"),
      );
    }
  const box = (x, y, z, w, h, d, c) =>
    add(new T.BoxGeometry(w, h, d), x, y, z, c);
  const knob = (x, y, z, r, c) =>
    add(
      new T.CylinderGeometry(r, r, 0.01, 14).rotateZ(Math.PI / 2),
      x,
      y,
      z,
      c,
    );
  const dy = aston ? 0.072 : 0;
  if (aston) {
    box(-0.739, 0.59 + dy, 0, 0.041, 0.14, 0.235, carbon);
    for (const s of [-1, 1]) {
      add(
        new T.TorusGeometry(0.056, 0.016, 8, 28)
          .rotateY(Math.PI / 2)
          .scale(1, 1.38, 0.71),
        -0.74,
        0.59 + dy,
        s * 0.11,
        0x1c2124,
      );
      box(-0.776, 0.59 + dy, s * 0.092, 0.012, 0.126, 0.042, steel);
    }
  }
  box(-0.697, 0.63 + dy, 0, 0.006, 0.055, 0.099, 0x06101b);
  // Stationary gear and indicator test pattern, not a live telemetry feed.
  for (const s of [-1, 1])
    box(-0.692, 0.63 + dy, s * 0.01, 0.003, 0.03, 0.003, 0xbdefff);
  // N diagonal
  for (let i = 0; i < 10; i++)
    box(
      -0.69,
      0.643 + dy - i * 0.003,
      0.009 - 0.002 * i,
      0.004,
      0.004,
      0.003,
      0xbdefff,
    );
  for (let i = 0; i < 15; i++)
    knob(
      -0.693,
      0.665 + dy,
      (i - 7) * 0.0064,
      0.0026,
      [0x44f293, 0xff3825, 0x697ffa][Math.floor(i / 5)],
    );
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      knob(
        -0.692,
        0.644 + dy - 0.021 * j,
        s * 0.075,
        0.0075,
        [accent, 0x2589fb, 0xe32231][j],
      );
    knob(-0.688, 0.569 + dy, s * 0.038, 0.015, steel);
    knob(-0.682, 0.569 + dy, s * 0.038, 0.012, carbon);
    box(-0.675, 0.576 + dy, s * 0.038, 0.005, 0.009, 0.002, accent);
  }
  finish("electronics", [-0.12, 0.54, 0]);
  const tail = aston ? 2.418 : 2.49;
  box(tail, 0.312, 0, 0.019, 0.134, 0.082, carbon);
  for (let r = 0; r < 6; r++)
    for (let i = -1; i <= 1; i++)
      knob(tail + 0.012, 0.264 + r * 0.019, 0.021 * i, 0.007, 0xff2529);
  finish("electronics", [0.2, 0.11, 0]);
  return meshes;
}

// Wrap a number panel and shoulder stripe around the modeled side profile.
// Decal texture multiplies the paint, leaving the lower carbon unaltered.
export function graphics(geo, mat, aston) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 2048, 512);
  for (const sign of [1, -1]) {
    ctx.save();
    ctx.translate(1024, 0);
    ctx.scale(sign, 1);
    ctx.translate(-1024, 0);
    ctx.fillStyle = aston ? "#335e60" : "#1a202a";
    ctx.beginPath();
    ctx.moveTo(56, 366);
    ctx.bezierCurveTo(415, 416, 531, 362, 962, 225);
    ctx.lineTo(964, 228);
    ctx.bezierCurveTo(570, 369, 464, 428, 56, 366);
    ctx.fill();
    ctx.font = "italic 900 82px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = aston ? "#081b1e" : "#0f121a";
    ctx.fillText(aston ? "14" : "4", 439, 256);
    ctx.font = "italic 800 37px sans-serif";
    ctx.fillText(aston ? "ASTON MARTIN" : "McLaren", 432, 339);
    ctx.restore();
  }
  const uv = [],
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const u = Math.max(0.005, Math.min(0.995, (x + 0.66) / 2.48));
    uv.push(
      z < 0 ? 1 - u * 0.5 : u * 0.5,
      Math.max(0, Math.min(1, (y - 0.03) / 1.22)),
    );
  }
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  mat.map = new T.CanvasTexture(canvas);
  mat.map.colorSpace = T.SRGBColorSpace;
  mat.map.anisotropy = 4;
}
