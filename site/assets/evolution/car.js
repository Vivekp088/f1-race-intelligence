// Original illustrative geometry. X runs from nose to tail. Y is up, Z across the axles.
import * as T from "../three.module.min.js";

function build(root) {
  const chunks = [],
    materials = new Map();
  const carbon = 0x313742,
    wing = 0x485462,
    paint = 0xd62825,
    pearl = 0xe3e6eb,
    alloy = 0xa6afb9,
    graphite = 0x191c21,
    copper = 0xd88247;
  function add(key, axis, shape, tone, x, y, z, cover = false) {
    const materialKey = key + tone;
    if (!materials.has(materialKey))
      materials.set(
        materialKey,
        new T.MeshStandardMaterial({
          color: tone,
          metalness: 0.25,
          roughness: 0.48,
          side: T.DoubleSide,
        }),
      );
    const m = new T.Mesh(shape, materials.get(materialKey));
    m.position.set(x, y, z);
    m.userData = {
      key,
      home: m.position.clone(),
      axis: new T.Vector3(...axis),
      cover,
    };
    root.add(m);
    chunks.push(m);
    return m;
  }
  const box = (k, a, c, x, y, z, l, h, w, cover) =>
    add(k, a, new T.BoxGeometry(l, h, w), c, x, y, z, cover);
  function link(k, a, c, p, q, r = 0.018) {
    const start = new T.Vector3(...p),
      end = new T.Vector3(...q),
      d = end.clone().sub(start);
    const m = add(
      k,
      a,
      new T.CylinderGeometry(r, r, d.length(), 10),
      c,
      ...start.lerp(end, 0.5).toArray(),
    );
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  }
  // Elliptical cross sections preserve the taper and undercut of each body volume.
  function shell(k, a, c, sections, z = 0, cover = false) {
    const v = [],
      indices = [],
      N = 24;
    sections.forEach(([x, y, h, w], i) => {
      for (let j = 0; j < N; j++) {
        const t = (j * Math.PI * 2) / N;
        v.push(x, y + Math.sin(t) * h, Math.cos(t) * w);
        const n = i * N + j,
          l = i * N + ((j + 1) % N);
        if (i) indices.push(n - N, l - N, n, l - N, l, n);
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(k, a, g, c, 0, 0, z, cover);
  }
  const floor = [0, -0.38, 0],
    nose = [-0.7, 0, 0],
    tail = [0.7, 0.25, 0],
    up = [0, 0.7, 0];
  box("aero", floor, carbon, 0.4, 0.1, 0, 3.08, 0.045, 1.54);
  for (const s of [-1, 1]) {
    box(
      "aero",
      floor,
      wing,
      1.86,
      0.166,
      s * 0.41,
      0.84,
      0.038,
      0.56,
    ).rotation.z = 0.19;
    for (let j = 0; j < 4; j++)
      box(
        "aero",
        floor,
        carbon,
        1.91,
        0.15,
        s * (0.22 + 0.15 * j),
        0.79,
        0.14,
        0.016,
      ).rotation.z = 0.17;
    for (let i = 0; i < 4; i++)
      box(
        "aero",
        nose,
        i === 3 ? paint : wing,
        -2.53 + 0.107 * i,
        0.135 + 0.045 * i,
        s * 0.536,
        0.16,
        0.024,
        0.861,
      ).rotation.z = 0.12 + i * 0.09;
    box("aero", nose, paint, -2.365, 0.223, 0.96 * s, 0.48, 0.255, 0.024);
    box("aero", tail, paint, 2.27, 0.717, 0.52 * s, 0.45, 0.44, 0.034);
    link(
      "aero",
      tail,
      carbon,
      [1.98, 0.27, s * 0.12],
      [2.28, 0.798, s * 0.12],
      0.024,
    );
    const out = [0, 0.3, s * 0.55];
    // Raised floor edges and tunnel fences sit below the sidepod undercut.
    link(
      "aero",
      floor,
      wing,
      [-1.12, 0.132, s * 0.746],
      [1.34, 0.132, s * 0.746],
      0.033,
    );
    for (let j = 0; j < 3; j++)
      box(
        "aero",
        floor,
        carbon,
        -0.91,
        0.15,
        s * (0.52 + 0.106 * j),
        0.49,
        0.105,
        0.016,
      ).rotation.y = s * 0.16;
    link(
      "aero",
      out,
      carbon,
      [-0.43, 0.22, s * 0.571],
      [1.36, 0.16, s * 0.461],
      0.04,
    );
    link(
      "aero",
      nose,
      carbon,
      [-2.54, 0.24, s * 0.069],
      [-2.52, 0.142, s * 0.069],
    );
    link(
      "arms",
      [0, 0, s * 0.21],
      graphite,
      [-1.69, 0.478, 0.67 * s],
      [-1.14, 0.482, s * 0.173],
      0.018,
    );
    link(
      "safety",
      up,
      graphite,
      [0.117, 0.63, 0.134 * s],
      [0.167, 0.943, s * 0.061],
      0.038,
    );
    link(
      "safety",
      up,
      graphite,
      [0.167, 0.943, s * 0.061],
      [0.167, 0.943, 0],
      0.038,
    );
    shell(
      "aero",
      out,
      paint,
      [
        [-0.63, 0.43, 0.075, 0.14],
        [-0.43, 0.398, 0.168, 0.23],
        [0.11, 0.386, 0.193, 0.244],
        [0.89, 0.31, 0.128, 0.18],
        [1.53, 0.25, 0.011, 0.029],
      ],
      s * 0.477,
      true,
    );
    box(
      "cooling",
      [0, 0.15, 0.34 * s],
      graphite,
      -0.635,
      0.428,
      0.478 * s,
      0.024,
      0.112,
      0.253,
    );
    box(
      "cooling",
      [0, 0.15, s * 0.34],
      alloy,
      0.14,
      0.356,
      s * 0.456,
      0.67,
      0.31,
      0.086,
    ).rotation.x = s * 0.39;
    for (let i = 0; i < 5; i++)
      box(
        "cooling",
        [0, 0.15, s * 0.34],
        carbon,
        0.11 + i * 0.1,
        0.363,
        s * 0.506,
        0.017,
        0.3,
        0.015,
      ).rotation.x = s * 0.39;
    box(
      "engine",
      [0, 0.26, 0],
      alloy,
      0.834,
      0.421,
      s * 0.129,
      0.59,
      0.211,
      0.171,
    ).rotation.x = s * 0.45;
    for (let i = 0; i < 3; i++)
      link(
        "engine",
        [0, 0.26, 0],
        copper,
        [0.67 + i * 0.17, 0.435, s * 0.221],
        [1.26, 0.38, s * 0.089],
        0.031,
      );
    link(
      "drive",
      [0.38, 0.02, 0],
      alloy,
      [1.76, 0.32, 0],
      [1.76, 0.36, s * 0.8],
      0.027,
    );
    for (const x of [-1.68, 1.76]) {
      const front = x < 0,
        w = front ? 0.3 : 0.39,
        z = s * (1 - w / 2),
        axle = [0, 0, s * 0.56],
        mount = [0, 0, s * 0.21],
        brakes = [0, 0, s * 0.31];
      function disc(k, axis, c, r, width, d) {
        add(
          k,
          axis,
          new T.CylinderGeometry(r, r, width, 48),
          c,
          x,
          0.36,
          z + d * s,
        ).rotation.x = Math.PI / 2;
      }
      disc("rubber", axle, graphite, 0.36, w, 0);
      disc("rubber", axle, carbon, 0.24, 0.016, w / 2);
      disc("rubber", axle, alloy, 0.071, 0.028, w / 2);
      disc("rubber", axle, paint, 0.042, 0.04, w / 2);
      for (const edge of [-1, 1])
        add(
          "rubber",
          axle,
          new T.TorusGeometry(0.298, 0.008, 6, 48),
          pearl,
          x,
          0.36,
          z + (w * edge) / 2,
        );
      disc("brakes", brakes, alloy, 0.16, 0.055, -w / 2);
      box(
        "brakes",
        brakes,
        copper,
        x + 0.119,
        0.367,
        z - s * w * 0.49,
        0.079,
        0.184,
        0.092,
      );
      for (const y of [0.228, 0.483])
        for (const sign of [-1, 1])
          link(
            "arms",
            mount,
            carbon,
            [x + 0.31 * sign, y, s * 0.154],
            [x, y - 0.017, s * 0.689],
            0.022,
          );
      link(
        "arms",
        mount,
        alloy,
        [x, 0.211, s * 0.639],
        [x + 0.16, 0.553, s * 0.15],
        0.016,
      );
      if (front)
        link(
          "arms",
          mount,
          carbon,
          [x - 0.14, 0.372, 0],
          [x - 0.112, 0.369, s * 0.675],
        );
    }
    link(
      "safety",
      up,
      graphite,
      [-0.61, 0.737, 0],
      [-0.48, 0.764, s * 0.243],
      0.029,
    );
    link(
      "safety",
      up,
      graphite,
      [-0.48, 0.764, s * 0.243],
      [0.033, 0.756, s * 0.258],
      0.029,
    );
    link(
      "safety",
      up,
      graphite,
      [0.033, 0.756, s * 0.258],
      [0.11, 0.577, s * 0.277],
      0.033,
    );
    link(
      "cell",
      [0, 0, 0],
      paint,
      [-0.26, 0.546, s * 0.269],
      [-0.4, 0.608, s * 0.596],
      0.013,
    );
    box("cell", [0, 0, 0], pearl, -0.4, 0.647, s * 0.604, 0.059, 0.058, 0.145);
  }
  box("aero", tail, wing, 2.22, 0.746, 0, 0.33, 0.055, 1.02).rotation.z = 0.19;
  box("aero", tail, pearl, 2.326, 0.866, 0, 0.18, 0.044, 1.03).rotation.z =
    0.44;
  shell("safety", nose, paint, [
    [-2.57, 0.185, 0.021, 0.065],
    [-2.33, 0.246, 0.07, 0.105],
    [-1.78, 0.393, 0.102, 0.165],
    [-1.19, 0.43, 0.159, 0.216],
  ]);
  shell(
    "cell",
    [0, 0, 0],
    pearl,
    [
      [-1.51, 0.41, 0.136, 0.18],
      [-0.64, 0.392, 0.206, 0.263],
      [0.03, 0.37, 0.244, 0.3],
      [0.496, 0.355, 0.19, 0.265],
    ],
    0,
    true,
  );
  shell("cell", [0, 0, 0], graphite, [
    [-0.599, 0.571, 0.013, 0.073],
    [-0.31, 0.581, 0.041, 0.192],
    [0.061, 0.561, 0.088, 0.186],
  ]);
  link("safety", up, carbon, [-0.63, 0.54, 0], [-0.61, 0.737, 0], 0.026);
  shell(
    "aero",
    up,
    paint,
    [
      [0.071, 0.617, 0.289, 0.173],
      [0.259, 0.608, 0.331, 0.211],
      [0.63, 0.53, 0.304, 0.192],
      [1.69, 0.39, 0.125, 0.087],
      [2.02, 0.36, 0.025, 0.034],
    ],
    0,
    true,
  );
  box("aero", up, graphite, 0.063, 0.788, 0, 0.029, 0.14, 0.18, true);
  box("energy", [0, -0.19, 0], copper, 0.047, 0.195, 0, 0.59, 0.108, 0.351);
  link(
    "energy",
    [0, -0.19, 0],
    copper,
    [0.35, 0.205, 0],
    [0.6, 0.33, 0],
    0.031,
  );
  box(
    "electronics",
    [-0.17, 0.34, 0],
    0x328894,
    -0.76,
    0.429,
    0,
    0.278,
    0.134,
    0.264,
  );
  box(
    "aero",
    up,
    paint,
    0.685,
    0.745,
    0,
    0.884,
    0.116,
    0.033,
    true,
  ).rotation.z = -0.34;
  box("cell", [0, 0, 0], graphite, -0.46, 0.592, 0, 0.038, 0.128, 0.268);
  for (let j = 0; j < 4; j++)
    box(
      "electronics",
      [-0.17, 0.34, 0],
      alloy,
      -0.442,
      0.61,
      -0.085 + j * 0.053,
      0.017,
      0.022,
      0.029,
    );
  box("engine", [0, 0.26, 0], carbon, 0.896, 0.275, 0, 0.728, 0.263, 0.351);
  link(
    "engine",
    [0, 0.26, 0],
    alloy,
    [1.29, 0.393, 0],
    [2.05, 0.435, 0],
    0.064,
  );
  box("drive", [0.38, 0.02, 0], carbon, 1.61, 0.31, 0, 0.646, 0.258, 0.251);
  return chunks;
}

export function mount() {
  const el = (id) => document.getElementById(id);
  const canvas = el("machine"),
    panel = el("benchCar"),
    select = el("pickPart"),
    zoom = el("sizeCar"),
    amount = el("spread"),
    isolate = el("isolate"),
    cut = el("openCar");
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  const scene = new T.Scene(),
    root = new T.Group(),
    camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.05, 50);
  scene.add(root, new T.HemisphereLight(0xffffff, 0x9798aa, 1.85));
  const sun = new T.DirectionalLight(0xfff6f1, 2.27);
  sun.position.set(-4, 6, 4);
  scene.add(sun);
  const rim = new T.DirectionalLight(0x85c4ff, 2);
  rim.position.set(4, 3, -4);
  scene.add(rim);
  const parts = build(root),
    ray = new T.Raycaster();
  let az = 0.935,
    elevation = 0.44,
    spread = 0,
    raf = 0,
    visible = true,
    drag = null;
  const help = el("inspectPart");
  for (const item of el("assembly").querySelectorAll("details"))
    select.add(new Option(item.querySelector("summary").textContent, item.id));
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  function redraw() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function draw() {
    raf = 0;
    if (!visible || document.hidden) return;
    const target = amount.valueAsNumber / 100;
    spread =
      reduced.matches || Math.abs(target - spread) < 0.002
        ? target
        : spread + (target - spread) * 0.18;
    const a = canvas.clientWidth / canvas.clientHeight;
    const radius = ((3.1 + spread * 0.9) / zoom.valueAsNumber) * 100;
    const h = Math.max(
      radius * (0.32 + Math.abs(Math.sin(elevation)) * 0.77),
      radius / a,
    );
    Object.assign(camera, { left: -h * a, right: h * a, top: h, bottom: -h });
    camera.position.set(
      -10 * Math.cos(az) * Math.cos(elevation),
      0.4 + 10 * Math.sin(elevation),
      10 * Math.sin(az) * Math.cos(elevation),
    );
    camera.lookAt(0, 0.4, 0);
    camera.updateProjectionMatrix();
    for (const m of parts) {
      const { key, cover, home, axis } = m.userData;
      m.visible = isolate.checked
        ? key === select.value
        : !cut.checked || !cover;
      m.position.copy(home).addScaledVector(axis, spread);
      m.material.emissive.set(key === select.value ? 0x753800 : 0);
    }
    renderer.render(scene, camera);
    if (spread !== target) redraw();
  }

  function update() {
    isolate.disabled = !select.value;
    if (!select.value) isolate.checked = false;
    help.textContent = select.value
      ? el(select.value).querySelector("p").textContent
      : "Drag to orbit or use the arrow keys. Select a part on the car or choose a component.";
    redraw();
  }
  function resize() {
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, innerWidth < 700 ? 1.25 : 1.75),
    );
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    redraw();
  }
  const ro = new ResizeObserver(resize),
    io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      redraw();
    });
  const signal = new AbortController(),
    opts = { signal: signal.signal };
  panel.addEventListener(
    "input",
    (e) => {
      if (
        e.target === select &&
        [
          "energy",
          "engine",
          "electronics",
          "cooling",
          "drive",
          "cell",
        ].includes(select.value)
      )
        cut.checked = true;
      if (e.target === select || e.target === isolate) update();
      else redraw();
    },
    opts,
  );
  panel.addEventListener(
    "click",
    (e) => {
      const angle = e.target.dataset.angle;
      if (angle) {
        az = angle === "top" ? Math.PI / 2 : (Number(angle) * Math.PI) / 180;
        elevation = angle === "top" ? 1.57 : 0.015;
      } else if (e.target.id === "homeCar") {
        az = 0.935;
        elevation = 0.44;
        amount.value = 0;
        zoom.value = 100;
        select.value = "";
        cut.checked = false;
        isolate.checked = false;
      } else return;
      update();
    },
    opts,
  );
  canvas.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case "ArrowLeft":
        az -= 0.16;
        break;
      case "ArrowRight":
        az += 0.16;
        break;
      case "ArrowUp":
        elevation += 0.12;
        break;
      case "ArrowDown":
        elevation -= 0.12;
        break;
      case "+":
      case "=":
        zoom.stepUp(10);
        break;
      case "-":
        zoom.stepDown(10);
        break;
      default:
        return;
    }
    e.preventDefault();
    elevation = T.MathUtils.clamp(elevation, -0.29, 1.57);
    redraw();
  };
  canvas.onpointerdown = (e) => {
    if (e.isPrimary) {
      drag = [e.clientX, e.clientY, az, elevation];
      canvas.setPointerCapture(e.pointerId);
    }
  };
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    az = drag[2] + (e.clientX - drag[0]) * 0.011;
    elevation = T.MathUtils.clamp(
      drag[3] + (e.clientY - drag[1]) * 0.01,
      -0.29,
      1.57,
    );
    redraw();
  };
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerup = (e) => {
    if (!drag || !e.isPrimary) return;
    const [x, y] = drag;
    drag = null;
    if (Math.hypot(e.clientX - x, e.clientY - y) > 5) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((x - r.left) * 2) / r.width - 1,
        1 - ((y - r.top) * 2) / r.height,
      ),
      camera,
    );
    const hit = ray.intersectObjects(
      parts.filter((m) => m.visible),
      false,
    )[0];
    if (hit) {
      select.value = hit.object.userData.key;
      update();
    }
  };
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      el("carMessage").textContent =
        "The renderer paused. The component guides remain available below.";
    },
    opts,
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      el("carMessage").textContent = "";
      resize();
    },
    opts,
  );
  panel.hidden = false;
  ro.observe(canvas);
  io.observe(canvas);
  update();
  resize();
  document.addEventListener("visibilitychange", redraw, opts);
  window.addEventListener(
    "pagehide",
    (e) => {
      if (e.persisted) return;
      ro.disconnect();
      io.disconnect();
      signal.abort();
      cancelAnimationFrame(raf);
      for (const m of parts) m.geometry.dispose();
      for (const mat of new Set(parts.map((m) => m.material))) mat.dispose();
      renderer.dispose();
    },
    opts,
  );
}
