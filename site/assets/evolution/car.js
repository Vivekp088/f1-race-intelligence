// Licensed exterior and independent illustrative internal systems.
import { heritage, tunnel } from "./heritage.js";
import { bodywork, annotate } from "./bodywork.js";
import * as T from "../three.module.min.js";

// Broad reflection cards and a contact shadow. No network textures.
function lightStage(scene) {
  const paint = (w, h, draw) => {
    const sheet = document.createElement("canvas");
    sheet.width=w; sheet.height=h;
    draw(sheet.getContext("2d"));
    return new T.CanvasTexture(sheet);
  };
  const env = paint(512,256, ctx => {
    ctx.fillStyle="#151922"; ctx.fillRect(0,0,512,256);
    ctx.fillStyle="#374659"; ctx.fillRect(0,0,512,108);
    for (const x of [20,182,390]) {
      ctx.fillStyle="#fff"; ctx.fillRect(x,46,92,36);
      ctx.fillStyle="#97b6dd"; ctx.fillRect(x+25,96,75,8);
    }
  });
  env.mapping=T.EquirectangularReflectionMapping;
  scene.environment=env;
  const contact=paint(256,128,ctx=>{
    const shade=(x,y,w,h) => {
      ctx.save(); ctx.translate(x,y); ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,.12,0,0,1);
      g.addColorStop(0,"rgba(0,0,0,.86)");
      g.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    };
    shade(128,64,127,52);
    for(const x of [56,200]) for(const y of [36,92])shade(x,y,21,13);
  });
  const shadow=new T.Mesh(new T.PlaneGeometry(6.4,3.6),
    new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=-.022;
  scene.add(shadow);
  return {shadow,dispose(){
    scene.environment=null;
    shadow.geometry.dispose(); shadow.material.dispose(); contact.dispose(); env.dispose();
  }};
}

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
  for (const s of [-1, 1]) {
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
      [1.8, 0.32, 0],
      [1.8, 0.36, s * 0.8],
      0.027,
    );
    for (const x of [-1.784217, 1.784217]) {
      const front = x < 0,
        w = front ? 0.3 : 0.39,
        z = s * (front ? 0.789105 : 0.80055),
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
  }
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
// Teaching details use the same local axes as their parent assemblies.
  const power=[0,.26,0], transmission=[.38,.02,0];
  function ring(key,axis,tone,x,y,z,r,t) {
    return add(key,axis,new T.TorusGeometry(r,t,8,48),tone,x,y,z);
  }
  for (const s of [-1,1]) {
    // Three bores per bank, cam covers, exhaust collectors and plumbing.
    for (const x of [.67,.84,1.01]) {
      link("engine",power,graphite,[x,.39,s*.12],[x,.56,s*.20],.068);
      link("engine",power,alloy,[x,.54,s*.19],[x,.59,s*.215],.058);
      link("engine",power,copper,[x,.59,s*.215],[x,.61,s*.215],.021);
    }
    link("engine",power,alloy,[.55,.53,s*.234],[1.12,.53,s*.234],.022);
    for (const x of [.54,.62,.7,.78,.86,.94,1.02,1.1]) {
      link("engine",power,graphite,[x,.351,s*.19],[x,.495,s*.265],.009);
    }
    link("cooling",[0,.15,s*.34],0x56888f,[.39,.454,s*.49],[.61,.39,s*.25],.029);
    for(let i=0;i<19;i++)box("cooling",[0,.15,s*.34],0x43515c,-.16+i*.033,.356,s*.505,.008,.31,.007).rotation.x=s*.39;
    for(const x of [-1.784,1.784]){
      const axis=[0,0,s*.31], z=s*(x<0?.639:.606);
      ring("brakes",axis,graphite,x,.36,z+.028*s,.119,.029);
      ring("brakes",axis,copper,x,.36,z+.034*s,.072,.009);
      for (let i=0;i<10;i++) {
        const t=i*Math.PI/5;
        link("brakes",axis,alloy,[x+.072*Math.cos(t),.36+.072*Math.sin(t),z],[x+.072*Math.cos(t),.36+.072*Math.sin(t),z+.048*s],.008);
      }
    }
  }
  for(const x of [1.37,1.47,1.57,1.67,1.77]){
    ring("drive",transmission,alloy,x,.333,0,.158,.011).rotation.y=Math.PI/2;
  }
  for(let j=0;j<10;j++)box("energy",[0,-.19,0],graphite,-.205+j*.055,.195,0,.013,.113,.355);

  return chunks;
}

export async function mount(year = 2025) {
  const aston = year === "amr23";
  const outer = year === 2025 || aston ? await bodywork(aston) : heritage(year);
  const el = (id) => document.getElementById(id);
  const canvas = el("machine"),
    panel = el("benchCar"),
    select = el("pickPart"),
    zoom = el("sizeCar"),
    amount = el("spread"),
    isolate = el("isolate"),
    cut = el("openCar");
  const poster = el("posterCar").closest(".turntable");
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
  const studio = lightStage(scene);
  const flow = tunnel();
  flow.visible = false;
  scene.add(flow);
  root.add(...outer);
  const inner = build(root);
  if(year!==2025 && !aston) {
    const axle={2016:1.71,2020:1.84,2023:1.79,2026:1.69}[year];
    for (const m of inner) {
      const scale=new T.Vector3(axle/1.784217,year<=2020?.92:1,year===2016?.90:year===2026?.95:1);
      m.userData.home.multiply(scale);
      if(m.userData.key==="arms") {root.remove(m);m.geometry.dispose();m.material.dispose()}
    }
  }
  if (aston) {
    for (const part of inner.filter(item => item.userData.key==="arms")) {
      root.remove(part); part.geometry.dispose(); part.material.dispose();
    }
  }
  const parts = [...outer, ...inner.filter(m=>m.parent)],
    ray = new T.Raycaster();
  let az = 0.935,
    elevation = 0.44,
    spread = 0,
    raf = 0,
    visible = true,
    drag = null;
  const help = el("inspectPart"),
    mode = el("carView"),
    overlay = el("drawing");
  let destination;
  const pointTo = (a, e) => {
    destination = [a, e];
    redraw();
  };

  for (const item of el("assembly").querySelectorAll("details"))
    select.add(new Option(item.querySelector("summary").textContent, item.id));
  let windEnd = 0;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  function redraw() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }
  let lastFrame=0;
  function draw(now) {
    // Match the easing duration across devices, including slow mobile GPUs.
    const elapsed = lastFrame ? Math.min(180, now-lastFrame) : 16;
    const ease = 1 - Math.exp(-elapsed/84);
    lastFrame=now;
    raf = 0;
    if (!visible || document.hidden || panel.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
    flow.visible=mode.value==="tunnel" && !isolate.checked;
    el("windNote").hidden = !flow.visible;
    const remaining = windEnd - performance.now();
    if (flow.visible && !reduced.matches && remaining > 0) {
      for (const line of flow.children) {
        if (!line.isLine) continue;
        const distances = line.geometry.getAttribute("lineDistance");
        for (let i = 0; i < distances.count; i++)
          distances.array[i] = line.userData.base[i] + remaining * 0.0008;
        distances.needsUpdate = true;
      }
      redraw();
    }
    const blue = mode.value === "blueprint";
    const systems = mode.value === "systems";
    if (destination) {
      const [a, e] = destination;
      const da = Math.atan2(Math.sin(a - az), Math.cos(a - az));
      if (reduced.matches || Math.abs(da) + Math.abs(e - elevation) < 0.003) {
        az = a;
        elevation = e;
        destination = null;
      } else {
        az += da * ease;
        elevation += (e - elevation) * ease;
      }
    }
    const target = amount.valueAsNumber / 100;
    spread =
      reduced.matches || Math.abs(target - spread) < 0.002
        ? target
        : spread + (target - spread) * ease;
    const a = canvas.clientWidth / canvas.clientHeight;
    const radius = ((3.1 + spread * 0.9) / zoom.valueAsNumber) * 100;
    const h = Math.max(
      radius * (0.32 + Math.abs(Math.sin(elevation)) * 0.77),
      radius / a,
    );
    const field = blue
      ? Math.max(1.35, 3.05 / a) * (canvas.clientWidth < 550 ? 1.58 : 1.22) * (100/zoom.valueAsNumber) * (1+spread*.35)
      : h;
    Object.assign(camera, {
      left: -field * a,
      right: field * a,
      top: field,
      bottom: -field,
    });
    camera.position.set(
      -10 * Math.cos(az) * Math.cos(elevation),
      0.4 + 10 * Math.sin(elevation),
      10 * Math.sin(az) * Math.cos(elevation),
    );
    camera.lookAt(0, 0.4, 0);
    camera.updateProjectionMatrix();
    for (const m of parts) {
      const { key, cover, home, axis } = m.userData;
      const internal = !m.userData.external;
      m.visible = isolate.checked
        ? (picker.value ? pieces.get(picker.value) === m : key === select.value)
        : internal
          ? cut.checked ||
            systems ||
            spread > 0.01 ||
            key === select.value ||
            blue
          : !cut.checked || !cover;
      m.material.wireframe = blue;
      m.material.transparent = systems && key !== select.value;
      m.material.opacity = m.material.transparent ? 0.14 : 1;
      m.material.depthWrite = !m.material.transparent;
      m.position.copy(home).addScaledVector(axis, spread);
      m.material.emissive.set(
        key === select.value && !isolate.checked ? 0x964504 : blue ? 0x315570 : 0,
      );
      if (blue) m.material.emissiveIntensity = 1.6;
      else m.material.emissiveIntensity = 1;
    }
    // Fit an isolated assembly in world space, including exploded offsets.
    if (isolate.checked) {
      const bounds=new T.Box3();
      for(const mesh of parts) if(mesh.visible)bounds.expandByObject(mesh);
      if (!bounds.isEmpty()) {
        const sphere=bounds.getBoundingSphere(new T.Sphere());
        const limit=Math.max(.19,sphere.radius)*1.12/Math.min(1,a)*100/zoom.valueAsNumber;
        camera.position.add(sphere.center).sub(new T.Vector3(0,.4,0));
        camera.lookAt(sphere.center);
        Object.assign(camera,{left:-limit*a,right:limit*a,top:limit,bottom:-limit});
        camera.updateProjectionMatrix();
      }
    }
    studio.shadow.visible = !blue && !isolate.checked && !flow.visible && !systems && elevation > .03;
    renderer.render(scene, camera);
    overlay.toggleAttribute("hidden", !blue);
    el("dimension").hidden = !blue || year!==2025;
    if (blue) annotate(overlay, parts, camera, select.value);
    if (spread !== target || destination) redraw();
    else lastFrame=0;
  }

  const signal = new AbortController(),
    opts = { signal: signal.signal };
// The separately modeled AMR23 groups can also be examined one at a time.
  const pieces = new Map();
  const picker = document.createElement("select");
  if (aston) {
    picker.id = "assemblyPiece";
    picker.add(new Option("All parts", ""));
    const names = {
      WHEEL_LF:"Left front wheel", WHEEL_LR:"Left rear wheel",
      WHEEL_RF:"Right front wheel", WHEEL_RR:"Right rear wheel",
      Duct_L:"Left brake ducts", Duct_R:"Right brake ducts",
      Suspension_L:"Left suspension", Suspension_R:"Right suspension",
      Outlet:"Exhaust outlet"
    };
    for (const m of outer) {
      const name = m.name.split(" / ")[0];
      pieces.set(name,m);
      picker.add(new Option(names[name] || name,name));
    }
    const label = document.createElement("label");
    label.className = "part-detail";
    label.append("Inspect",picker);
    select.closest("label").after(label);
    picker.addEventListener("change",()=>{
      const part=pieces.get(picker.value);
      select.value=part?.userData.key || "";
      isolate.checked=!!part;
      cut.checked=false;
      zoom.value=100;
      if(!part) mode.value="showroom";
      amount.value=0;
      if (part && mode.value!=="blueprint") mode.value="systems";
      update();
    },opts);
  }
  const study = el("study");
  const guideLinks = new Map([
    ["aero", "#aero"], ["engine", "#engine"], ["arms", "#arms"],
    ["brakes", "#brakes"], ["rubber", "#rubber"], ["energy", "#energy"],
    ["cell", "#cell"], ["electronics", "#electronics"], ["cooling", "#cooling"],
    ["drive", "#drive"], ["safety", "#safety"],
  ]);
  study.addEventListener("click", () => {
    const link = guideLinks.get(select.value);
    if (link) el(link.slice(1)).open = true;
  }, opts);
  function update() {
    const link = guideLinks.get(select.value);
    study.hidden = !link;
    if (link) study.href = link;
    else study.removeAttribute("href");
    el("dimension").hidden=year!==2025||mode.value!=="blueprint";
    if (!select.value) isolate.checked = false;
    help.textContent = select.value
      ? el(select.value).querySelector("p").textContent
      : "Drag to orbit or use the arrow keys. Select a part on the car or choose a component.";
    redraw();
  }
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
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
  panel.addEventListener("change", e => {
    if (e.target === mode || e.target === select) e.target.dispatchEvent(new Event("input", {bubbles:true}));
  }, opts);
  panel.addEventListener(
    "input",
    (e) => {
      if ([mode,select,isolate,cut].includes(e.target)) picker.value="";
      if (e.target===cut) isolate.checked=false;
      if (e.target === isolate && isolate.checked && !select.value) select.value="engine";
      if (e.target === mode) {
        if(mode.value==="tunnel"){
          windEnd = performance.now() + 3800;
          select.value = "";
          zoom.value = 95;
          pointTo(1.28, 0.2);
        }
        amount.value = mode.value === "exploded" ? 90 : 0;
        cut.checked = mode.value === "cutaway";
        isolate.checked = false;
        if (mode.value === "systems" && !select.value) select.value = "engine";
        if (mode.value === "showroom") select.value = "";
        if (mode.value === "blueprint") pointTo(Math.PI / 2, 1.57);
        if (mode.value === "showroom") pointTo(0.935, 0.44);
        update();
        return;
      }
      if (e.target === amount && mode.value !== "blueprint")
        mode.value = "exploded";
      if (e.target === cut) mode.value = cut.checked ? "cutaway" : "showroom";
      if (
        e.target === select &&
        mode.value !== "systems" &&
        mode.value !== "blueprint" &&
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
        pointTo(
          angle === "top" ? Math.PI / 2 : (Number(angle) * Math.PI) / 180,
          angle === "top" ? Math.PI / 2 : 0,
        );
      } else if (e.target.id === "homeCar") {
        pointTo(0.935, 0.44);
        mode.value = "showroom";
        picker.value="";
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
    destination = null;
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
      destination = null;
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
      if (aston && hit.object.userData.external && isolate.checked)
        picker.value=hit.object.name.split(" / ")[0];
      update();
    }
  };
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      poster.hidden = false;
      el("posterCar").hidden = false;
      visible = false;
      cancelAnimationFrame(raf);
      raf = 0;
      panel.hidden = true;
      document.querySelectorAll("[data-inspect]").forEach(b=>b.hidden=true);
      el("carMessage").textContent =
        "The renderer paused. The component guides remain available below.";
    },
    opts,
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      poster.hidden = true;
      visible = true;
      panel.hidden = false;
      el("posterCar").hidden = true;
      document.querySelectorAll("[data-inspect]").forEach(b=>b.hidden=false);
      el("carMessage").textContent = "";
      resize();
    },
    opts,
  );
  for(const button of document.querySelectorAll("[data-inspect]")){
    button.hidden=false;
    button.addEventListener("click",()=>{
      mode.value="systems";
      picker.value="";
      select.value=button.dataset.inspect;
      cut.checked=false;isolate.checked=true;amount.value=0;zoom.value=100;
      pointTo(.935,.44);update();
      canvas.focus({preventScroll:true});canvas.scrollIntoView({block:"center"});
    },opts)
  }
  poster.hidden = true;
  panel.hidden = false;
  el("posterCar").hidden = true;
  ro.observe(canvas);
  io.observe(canvas);
  mode.dispatchEvent(new Event("input", {bubbles:true}));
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
      flow.children.forEach(m=>{m.geometry.dispose();m.material.dispose()});
      studio.dispose();
      renderer.dispose();
    },
    opts,
  );
}
