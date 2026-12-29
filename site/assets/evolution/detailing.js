import * as T from "../three.module.min.js";

// Small features in model coordinates. Combine each assembly into a single
// draw call so the wheel hardware stays with its wheel during disassembly.
export function details(aston) {
  const meshes = [];
  let type;
  function lettering() {
    if (type) return type;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    ctx.scale(2,2);
    ctx.translate(256, 256);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe455";
    ctx.font = "italic 900 35px sans-serif";
    for (const [text, start] of [
      ["P ZERO", 0],
      ["PIRELLI", Math.PI],
    ]) {
      for (const [i, letter] of [...text].entries()) {
        ctx.save();
        ctx.rotate(start + (i - (text.length - 1) / 2) * 0.122);
        ctx.fillText(letter, 0, -216);
        ctx.restore();
      }
    }
    type = new T.CanvasTexture(canvas);
    type.colorSpace = T.SRGBColorSpace;
    type.anisotropy = 4;
    return type;
  }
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
      ring(aston ? 0.317 : 0.302, 0.004, 0.005, 0xe1bc44);
      ring(aston ? 0.353 : 0.331, 0.0025, -0.004, 0x34363d);
      // The outer surface of each authored tire sits slightly beyond the rim.
      const face = new T.Mesh(
        new T.RingGeometry(rim + 0.008, rim + 0.082, 96),
        new T.MeshStandardMaterial({
          map: lettering(),
          transparent: true,
          alphaTest: 0.27,
          roughness: 0.84,
          side: T.DoubleSide,
        }),
      );
      face.position.set(x, y, z + sign * (aston ? 0.008 : 0.023));
      if (sign < 0) face.rotation.y = Math.PI;
      face.userData = {
        key: "rubber",
        attachment: "WHEEL_" + (sign === 1 ? "L" : "R") + (rear ? "R" : "F"),
        home: face.position.clone(),
        external: true,
        axis: new T.Vector3(0, 0, sign * 0.76),
      };
      meshes.push(face);
      ring(rim, 0.005, 0.003, steel);
      hub(rim - 0.004, 0.002, 0x252b32);
      for (const r of [0.09, 0.17, rim - 0.018])
        ring(r, 0.002, 0.008, 0x444952);
      // Concentric markings and locking socket on the 2025 rear cover.
      if (!aston) {
        ring(0.189,0.004,0.009,0x575a60);
        ring(0.145,0.005,0.009,0x1596ce);
        ring(0.135,0.004,0.009,0xef5a22);
        ring(0.11,0.009,0.009,0xf2ca20);
        ring(0.083,0.004,0.01,0x4a6027);
        ring(0.06,0.003,0.019,0x1b1c21);
        ring(0.307,0.0014,0.013,0xf8ca14);
        for(let i=0; i<12; i++) {
          const phi = i*Math.PI/6;
          add(new T.BoxGeometry(.009,.008,.006).rotateZ(phi),x+.045*Math.cos(phi),y+.045*Math.sin(phi),z+sign*.026,0x32343a);
        }
      }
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
  // Camera pods, glass and stalks. Illustrative, always tied to the electrical group.
  const roof = aston ? 1.225 : 1.075;
  box(0.067, roof, 0, 0.115, 0.062, 0.27, carbon);
  for (const side of [-1, 1]) {
    box(0.055, roof, side * 0.13, 0.109, 0.058, 0.077, carbon);
    knob(-0.004, roof, side * 0.13, 0.024, steel);
    knob(-0.011, roof, side * 0.13, 0.017, 0x132f46);
    box(-2.24, 0.29 + dy, side * 0.128, 0.11, 0.052, 0.059, carbon);
    knob(-2.296, 0.29 + dy, side * 0.128, 0.021, steel);
    knob(-2.302, 0.29 + dy, side * 0.128, 0.014, 0x133752);
  }
  finish("electronics", [0, 0.46, 0], true);
  const tail = aston ? 2.418 : 2.49;
  box(tail, 0.312, 0, 0.019, 0.134, 0.082, carbon);
  for (let r = 0; r < 6; r++)
    for (let i = -1; i <= 1; i++)
      knob(tail + 0.012, 0.264 + r * 0.019, 0.021 * i, 0.007, 0xff2529);
  finish("electronics", [0.2, 0.11, 0]);
  return meshes;
}

// Original paint masks in an X/Y side projection, mirrored and re-lettered
// on the far bank. No team texture files or UV maps are imported.
export function graphics(geo, mat, aston) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  ctx.scale(0.5, 0.5);
  const ink = "#141820",
    orange = "#ff8000",
    green = "#006d68";
  const tint = ctx.createLinearGradient(0, 15, 0, 1024);
  for (const [u, c] of aston
    ? [
        [0, "#14968b"],
        [0.53, green],
        [0.9, "#004540"],
        [1, "#002d31"],
      ]
    : [
        [0, "#ff9c26"],
        [0.57, orange],
        [0.93, "#ff6900"],
        [1, "#ee5600"],
      ])
    tint.addColorStop(u, c);
  const path = (d, c) => {
    ctx.fillStyle = c;
    ctx.fill(new Path2D(d));
  };
  for (const outside of [false, true])
    for (const s of [1, -1]) {
      ctx.save();
      ctx.translate(0, outside ? 1024 : 0);
      ctx.translate(s === 1 ? 0 : 4096, 0);
      ctx.scale(s, 1);
      ctx.beginPath();
      ctx.rect(0, 0, 2048, 1024);
      ctx.clip();
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, 2048, 1024);
      if (aston) {
        path("M0 774Q454 786 1090 795L1650 728L2048 750V1024H0Z", ink);
        path(
          "M0 764L722 769L1070 779L1586 722L1835 737L1591 733L1080 798L640 776L0 777Z",
          "#cce738",
        );
        path("M0 400H376L82 888H0Z", "#0b2835");
        path("M1760 0H2048V750L1844 550Z", "#101d2b");
      } else {
        path("M0 975L226 812L450 765L0 876Z", ink);
        path(
          "M0 0H2048V268L1565 341L1390 247L1124 295L856 467L676 517L421 577L0 754Z",
          ink,
        );
        path("M844 516Q1023 408 1165 402L1501 483L1242 708L988 710Z", ink);
        path(
          "M0 775L997 734L1273 640L1545 355L1536 464L1278 712L994 769L0 845Z",
          "#12161e",
        );
        path("M0 831L750 767L981 768L1201 728L944 803L0 853Z", "#282e37");
        path("M1381 558L1567 404L1772 451L1633 636L1381 689Z", orange);
        path("M1720 539L1921 245H2048V563L1841 649Z", ink);
        path("M0 863L1070 759L944 1024H0Z", "#151a20");
        path("M0 846L873 772L1079 741L995 762L0 854Z", "#44bad1");
      }
      // Type is laid on both sides in model space. It is never an official logo pack.
      const text = (x, y, t, size, color, italic = false) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, 1.65);
        ctx.fillStyle = color;
        ctx.textAlign = "center";
        ctx.font = (italic ? "italic " : "") + "bold " + size + "px sans-serif";
        ctx.fillText(t, 0, 0);
        ctx.restore();
      };
      if (aston) {
        if (outside) {
          text(1152, 653, "cognizant", 44, "white");
          text(926, 560, "JCB", 32, "#f9db63");
        } else {
          text(1214, 371, "aramco", 53, "white");
          text(1450, 484, "14", 46, "white", true);
          text(649, 607, "BOSS", 30, "white");
        }
      } else {
        path("M914 228L1278 183L1489 287L1288 425L1056 396Z", ink);
        if (outside) {
          text(1073, 650, "OKX", 48, "white");
          text(941, 580, "DELL", 28, ink);
        } else {
          text(1236, 350, "Chrome", 45, "#fff");
          text(1451, 587, "4", 64, ink, true);
          text(693, 612, "McLaren", 21, "white", true);
          text(1200, 459, "DP WORLD", 17, "white");
        }
      }
      ctx.restore();
    }
  // Project the nose from above on its own patch of the atlas. The
  // race number reads from the front without mirroring across the seam.
  ctx.save();
  ctx.fillStyle = aston ? green : orange;
  ctx.fillRect(0, 0, 715, 204);
  ctx.translate(375, 102);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = aston ? "#f6fbfb" : ink;
  ctx.textAlign = "center";
  ctx.font = "italic 900 94px sans-serif";
  ctx.fillText(aston ? "14" : "4", 0, 20, 114);
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(aston ? "BOSS" : "OKX", 0, -104);
  ctx.fillStyle = aston ? "#ccf84c" : "#fff";
  ctx.beginPath();
  ctx.moveTo(-32, 90);
  ctx.lineTo(30, 90);
  ctx.lineTo(15, 99);
  ctx.lineTo(-19, 99);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Each face belongs to one panel. Keep the centerline continuous and mask
  // the inboard surfaces so sidepod lettering never repeats on the engine cover.
  const flat = geo.toNonIndexed();
  geo.dispose();
  geo.setIndex(null);
  geo.setAttribute("position", flat.attributes.position);
  geo.setAttribute("normal", flat.attributes.normal);
  const positions = geo.attributes.position,
    uv = new Float32Array(positions.count * 2);
  for (let i = 0; i < positions.count; i += 3) {
    const z =
      (positions.getZ(i) + positions.getZ(i + 1) + positions.getZ(i + 2)) / 3;
    const ax =
      (positions.getX(i) + positions.getX(i + 1) + positions.getX(i + 2)) / 3;
    const nose =
      ax < -1.09 &&
      ax > -2.64 &&
      Math.abs(z) < 0.2 &&
      geo.attributes.normal.getY(i) +
        geo.attributes.normal.getY(i + 1) +
        geo.attributes.normal.getY(i + 2) >
        1.65;
    const pod = Math.abs(z) > (aston ? 0.55 : 0.59);
    for (let j = i; j < i + 3; j++) {
      const x = positions.getX(j),
        y = positions.getY(j);
      if (nose) {
        uv[2 * j] = T.MathUtils.clamp(375 + (x + 1.94) * 382, 10, 700) / 4096;
        uv[2 * j + 1] =
          1 - T.MathUtils.clamp(102 + positions.getZ(j) * 382, 8, 196) / 2048;
        continue;
      }
      let u = T.MathUtils.clamp((x + 3) / 6, 0.001, 0.999),
        v = T.MathUtils.clamp(y / 1.32, 0.003, 0.997);
      if (x < -1.1 && x > -2.65 && !aston) {
        u = 0.32;
        v = 0.39 + 0.012 * Math.min(1, Math.abs(positions.getZ(j)) * 11);
      }
      uv[j * 2] = z < 0 ? 1 - 0.5 * u : 0.5 * u;
      uv[j * 2 + 1] = (v + (pod ? 0 : 1)) * 0.5;
    }
  }
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  mat.color.set(0xffffff);
  mat.metalness = aston ? 0.44 : 0.22;
  mat.roughness = aston ? 0.24 : 0.34;
  mat.map = new T.CanvasTexture(canvas);
  mat.map.colorSpace = T.SRGBColorSpace;
  mat.map.anisotropy = 4;
}
