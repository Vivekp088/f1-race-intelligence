// Licensed exterior and independent illustrative internal systems.
import { controls as powerControls } from "./driveline.mjs";
import { gearbox } from "./drive.mjs";
import { engineStudy } from "./crank.mjs";
import { details } from "./detailing.js?v=paint7";
import { tunnel } from "./tunnel.js?v=rig2";
import { bodywork, annotate } from "./bodywork.js?v=paint6";
import * as T from "../three.module.min.js";

// Broad reflection cards and a contact shadow. No network textures.
function lightStage(scene, year) {
  const paint = (w, h, draw) => {
    const sheet = document.createElement("canvas");
    sheet.width=w; sheet.height=h;
    draw(sheet.getContext("2d"));
    return new T.CanvasTexture(sheet);
  };
  const env = paint(512,256, ctx => {
    const sky=ctx.createLinearGradient(0,0,0,256);
    for (const [y, color] of [[0,"#202c40"],[.29,"#435676"],[.44,"#1c2532"],[.52,"#131822"],[1,"#080b11"]])
      sky.addColorStop(y,color);
    ctx.fillStyle=sky; ctx.fillRect(0,0,512,256);
    ctx.fillStyle="#ffe4c8";ctx.fillRect(270,86,88,5);
    ctx.fillStyle="#d2ebff";ctx.fillRect(86,68,58,13);
    for (const x of [20,182,390]) {
      ctx.fillStyle="#fff"; ctx.fillRect(x,46,92,36);
      ctx.fillStyle="#97b6dd"; ctx.fillRect(x+25,96,75,8);
    }
  });
  env.mapping=T.EquirectangularReflectionMapping;
  scene.environment=env;
  const contact=paint(512,256,ctx=>{
    ctx.scale(2,2);
    const shade=(x,y,w,h) => {
      ctx.save(); ctx.translate(x,y); ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,.12,0,0,1);
      g.addColorStop(0,"rgba(0,0,0,.86)");
      g.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    };
    shade(128,64,127,52);
    // Soft chassis falloff and short contact patches, in texture space.
    const axle=year===2016 ? 68 : year===2026 ? 67 : 72;
    shade(132,64,103,31);
    for(const x of [128-axle,128+axle]) for(const y of [36,92]) {
      shade(x,y,21,13);
      shade(x,y,10,7);
    }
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

function build(root,year) {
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
  for(let j=0;j<10;j++)box("energy",[0,-.19,0],graphite,-.205+j*.055,.195,0,.013,.113,.355);

// Cutaway study, independent of each team's casing and gear ratios.
  const silver=0xc1c9d4, steel=0x606b7b, harness=0xe27533;
  function pipe(key, axis, tone, radius, points) {
    const backbone = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    add(key,axis,new T.TubeGeometry(backbone,18,radius,8,false),tone,0,0,0);
  }
  const shaft=(key,axis,c,x,y,z,len,r)=>
    link(key,axis,c,[x-len/2,y,z],[x+len/2,y,z],r);

  // Plenum and paired exhaust manifolds leading to the turbine.
  box("engine",power,graphite,.842,.565,0,.446,.10,.161);
  for (const sign of [-1,1]) {
    for(const x of [.67,.84,1.01]) {
      pipe("engine",power,steel,.036,[[x,.54,.18*sign],[x,.62,.135*sign],[x,.6,.067*sign]]);
      pipe("engine",power,0xb78664,.026,[[x,.46,.21*sign],[x+.032,.38,.303*sign],
        [1.15,.39,.263*sign],[1.25,.48,.093*sign]]);
    }
    // Coolant manifold and return tube on each heat exchanger.
    const lift=[0,.15,sign*.34];
    for(const h of [.222,.49]) {
      shaft("cooling",lift,steel,.14,h,sign*(h>.35?.51:.4),.68,.026);
      pipe("cooling",lift,0x398483,.018,[[.476,h,sign*.46],[.54,h,sign*.41],[.58,h*.8+.071,sign*.31]]);
    }
  }
  // Illustrative turbo shaft. The 2026 study drops the electric machine on it.
  shaft("engine",power,silver,1.233,.51,0,.28,.031);
  for (const [x,c] of [[1.154,silver],[1.32,0xa97555]]) {
    ring("engine",power,c,x,.51,0,.091,.037).rotation.y=Math.PI/2;
    shaft("engine",power,steel,x,.51,0,.046,.068);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      const blade=box("engine",power,silver,x,.51+Math.cos(a)*.045,Math.sin(a)*.045,.068,.044,.008);
      blade.rotation.set(a,.32,0);
    }
  }
  const pack=[0,-.19,0];
  if(year!==2026) shaft("energy",power,copper,1.235,.51,0,.075,.06);
  shaft("energy",power,steel,.449,.31,0,.185,.097);
  for(let i=0;i<5;i++)ring("energy",power,harness,.38+.032*i,.31,0,.092,.01).rotation.y=Math.PI/2;
  for(const s of [-1,1]){
    pipe("energy",pack,harness,.012,[[.21,.23,.13*s],[.28,.25,.16*s],[.33,.32,.135*s],[.42,.34,.087*s]]);
    box("energy",pack,silver,.05,.25,.15*s,.59,.016,.032);
  }

  // Two shafts with eight opposing pairs. Each pair has the same pitch-center distance.
  shaft("drive",transmission,steel,1.592,.33,0,.56,.026);
  shaft("drive",transmission,steel,1.592,.462,0,.56,.022);
  for(let i=0;i<8;i++) {
    const x=1.385+i*.053, r=.082-i*.0044;
    for(const [y,radius] of [[.33,r],[.462,.132-r]]){
      shaft("drive",transmission,i%2?silver:alloy,x,y,0,.036,radius-.004);
      ring("drive",transmission,graphite,x+.018,y,0,.029,.004).rotation.y=Math.PI/2;
      const count=Math.round(radius*250);
      for(let j=0;j<count;j++){
        const t=2*Math.PI*(j+(y>.4?.5:0))/count;
        box("drive",transmission,steel,x,y+radius*Math.cos(t),radius*Math.sin(t),.036,.009,.011).rotation.x=t;
      }
    }
  }
  const diff=add("drive",transmission,new T.SphereGeometry(.1,24,14),graphite,1.848,.325,0);
  diff.scale.z=1.4;
  ring("drive",transmission,silver,1.848,.325,0,.101,.012);
  for(const s of [-1,1]){
    for (const x of [-1.784,1.784]) {
      const axis=[0,0,s*.31], z=s*(x<0?.639:.606);
      // Radial ventilation and a hub face. Counts are schematic.
      for(let j=0;j<40;j++){
        const t=j*Math.PI/20;
        box("brakes",axis,graphite,x+.155*Math.cos(t),.36+.155*Math.sin(t),z,.012,.011,.022).rotation.z=t;
      }
      ring("brakes",axis,steel,x,.36,z+.031*s,.149,.006);
      ring("brakes",axis,silver,x,.36,z+.036*s,.056,.012);
      for(const y of [.327,.411]) {
        link("brakes",axis,0xb04e30,[x+.112,y,z-.058],[x+.112,y,z+.058],.029);
      }
    }
  }
  // Batch repeated ribs, teeth and fasteners. Only join identical material,
  // system and motion groups so hit testing and assembly travel stay intact.
  const batches=new Map();
  for(const m of chunks) {
    const id=m.material.uuid+"|"+m.userData.axis.toArray();
    if(!batches.has(id)) batches.set(id,[]);
    batches.get(id).push(m);
  }
  const result=[];
  for(const group of batches.values()) {
    if(group.length<3){result.push(...group);continue}
    const first=group[0],vertices=[],normals=[],indices=[];
    for(const part of group) {
      part.updateMatrix();
      const g=part.geometry.applyMatrix4(part.matrix);
      const base=vertices.length/3;
      for(const n of g.attributes.position.array)vertices.push(n);
      for(const n of g.attributes.normal.array)normals.push(n);
      if(g.index)for(const i of g.index.array)indices.push(base+i);
      else for(let i=0;i<g.attributes.position.count;i++)indices.push(base+i);
      root.remove(part);g.dispose();
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    geometry.setIndex(indices);
    const combined=new T.Mesh(geometry,first.material);
    combined.userData={...first.userData,home:new T.Vector3()};
    root.add(combined);result.push(combined);
  }
  return result;

}

export async function mount() {
  const year = 2025;
  const aston = false;
  const outer = await bodywork(false);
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
  const studio = lightStage(scene, year);
  const flow = tunnel();
  flow.visible = false;
  scene.add(flow);
  const hardware=year===2025||aston?details(aston):[];
  root.add(...outer, ...hardware);
  const inner = build(root,year);
  if(year!==2025 && !aston) {
    const axle={2016:1.71,2020:1.84,2023:1.79,2026:1.69}[year];
    for (const m of inner) {
      const scale=new T.Vector3(axle/1.784217,year<=2020?.92:1,year===2016?.90:year===2026?.95:1);
      m.updateMatrix();
      m.geometry.applyMatrix4(m.matrix).scale(...scale.toArray());
      m.position.set(0,0,0);
      m.quaternion.identity();
      m.scale.setScalar(1);
      m.userData.home.set(0,0,0);
      if(m.userData.key==="arms") {root.remove(m);m.geometry.dispose();m.material.dispose()}
    }
  }
  if (aston) {
    for (const part of inner.filter(item => item.userData.key==="arms")) {
      root.remove(part); part.geometry.dispose(); part.material.dispose();
    }
  }
  const parts = [...outer,...hardware, ...inner.filter(m=>m.parent)],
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

  for (const item of el("assembly").querySelectorAll("details[id]"))
    select.add(new Option(item.querySelector("summary").textContent, item.id));
  const pilot = new T.PerspectiveCamera(68,1,.012,30);
  const inCar = () => mode.value==="driver" || mode.value==="onboard";
  const windRun=el("windRun"),flowSpeed=el("flowSpeed");
  const yaw=el("windYaw"),slice=el("flowSlice"),survey=el("surveyX"),
    rake=el("probeRake"),openRig=el("openRig"),rolling=el("beltRoll");
  let moving=false, travel=0, flapMove=0;
  const explanations={
    all:"The inlet screen straightens the air. The overhead balance measures loads through the support. A moving belt reproduces the road passing beneath the car.",
    body:"The cyan streaks show the center flow lifting above the nose, cockpit and rear wing. Change yaw and use Overhead to see a crosswind displace the wake.",
    floor:"The amber streaks pass under the floor and rise at the diffuser. A stationary belt allows a thicker slow boundary layer to build up. A real test would measure that change with pressure taps.",
    wake:"The rear rake samples pressure at many points. Move it downstream, repeat at the same speed and compare the pressure deficit to see how quickly the wake recovers."
  };
  function readRig() {
    el("tunnelLesson").textContent=explanations[slice.value];
    redraw();
  }
  for (const control of [yaw,slice,rake,survey,openRig,rolling]) control.oninput=()=>{
    if(control===slice) {
      rake.checked=slice.value==="wake";
      if(slice.value==="floor")pointTo(1.52,.035);
      if(slice.value==="wake")pointTo(2.2,.22);
    }
    readRig();
  };
  function airflow(run) {
    moving=run;
    windRun.textContent=run?"Pause airflow":"Run airflow";
    windRun.setAttribute("aria-pressed",String(run));
    readRig();
  }
  windRun.onclick=()=>airflow(!moving);
  flowSpeed.onchange=()=>airflow(moving);
  function leaveCar() {
    if(inCar()) {mode.value="showroom";zoom.value=100;update()}
  }
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  function redraw() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
  }
  // Illustration-space anchors. They refer to areas, never measured team coordinates.
  const pick=el("probePick"),tag=el("pointerTag");
  const mounts={
    C1:[-.85,.65,0],C2:[-2.24,.29,.13],C3:[-.02,.84,.173],C4:[.067,1.075,0],
    C5:[-1.12,.59,0],C6:[2.42,.36,0],H:[-.36,.78,0],
    "01":[-1.68,.65,0],"02":[-1.78,.36,.8],"03":[-1.78,.48,-.87],"04":[-1.45,.25,.39],
    "05":[-1.15,.33,0],"06":[-.36,.17,.09],"07":[-.31,.74,.09],"08":[.06,.32,0],
    "09":[.53,.42,.58],"10":[.74,.58,0],"11":[1.45,.35,0],"12":[1.17,.54,.7],
    "13":[2.13,.82,.19],"14":[-.84,.69,.08]
  };
  const requested=new URLSearchParams(location.search).get('station')
  pick.value=Object.hasOwn(mounts,requested)?requested:"C4";
  const anchor=new T.Vector3();
  function locate(){
    const c = Object.keys(mounts).find(key => key === pick.value);
    if (!c) return;
    const [x,y,z]=mounts[c];
    const roof=c==="C4",rear=c==="C6";
    anchor.set(rear&&year===2025?2.49:x, y+(aston&&y>.27&&!rear?(roof?.15:.072):0),z);
    el("probeCaption").textContent=pick.selectedOptions[0].dataset.lesson;
    el("instrumentMore").href="cockpit/#station-"+encodeURIComponent(c);
    el("probeCount").textContent=(pick.selectedIndex+1)+" / "+pick.length;
    tag.textContent=pick.selectedOptions[0].textContent;
    pointTo(z<0?-1.16:(x>1.7?1.95:1.16),.32);
  }
  pick.onchange=locate;
  for(const [id,dir] of [["prevProbe",-1],["nextProbe",1]])el(id).onclick=()=>{
    pick.selectedIndex=(pick.selectedIndex+dir+pick.length)%pick.length;locate()
  }
  let lastFrame=0, machine, play=false, degrees=30;
  let gearboxRig, power;
  const drivePanel=el("driveControls");
  const spot=el("driveMarker"),projected=new T.Vector3();
  const canvasName=canvas.getAttribute("aria-label");
  const hand=el("crankPhase"),run=el("crankRun");
  function runCycle(on){
    play=on;
    run.textContent=on?"Pause cycle":"Play cycle";
    run.setAttribute("aria-pressed",String(on));
    // Controls remain usable when scrolling has suspended the 3D canvas.
    readStroke();
    redraw();
  }
  run.onclick=()=>runCycle(!play);
  hand.oninput=()=>{degrees=hand.valueAsNumber;runCycle(false)};
  el("crankNext").onclick=()=>{degrees=((Math.floor(degrees/180)+1)*180)%720;runCycle(false)};
  el("crankJump").onclick=()=>{
    mode.value="crank";mode.dispatchEvent(new Event("input",{bubbles:true}));
  };
  el("driveV6").onclick=el("crankJump").onclick;
  for (const button of panel.querySelectorAll("[data-power]")) button.onclick=()=>{
    mode.value="drive";mode.dispatchEvent(new Event("input",{bubbles:true}));
    el("driveBrake").focus({preventScroll:true});
    canvas.scrollIntoView({block:"nearest"});
  };
  function readStroke(){
    const d=Math.floor(degrees);
    hand.value=d;
    const angle=el("crankAngle");
    if(angle.textContent!==d+"°")angle.textContent=d+"°";
    const text=[
      "Intake · The cyan valve opens as the gold piston moves down.",
      "Compression · Both valves close. The rising piston compresses the charge.",
      "Power · Expanding gas pushes the piston down, turning the crank.",
      "Exhaust · The red valve opens for the return stroke."
    ][Math.floor(d/180)];
    if(el("strokeText").textContent!==text)el("strokeText").textContent=text;
  }
  function rotateEngine(elapsed){
    if(!machine){machine=engineStudy();scene.add(machine.rig)}
    if(play) {
      degrees=(degrees+elapsed*.085)%720;
      readStroke();
      redraw();
    }
    machine.update(degrees,el("cylinderCut").checked,el("oneBank").checked);
  }
  function draw(now) {
    // Match the easing duration across devices, including slow mobile GPUs.
    const elapsed = lastFrame ? Math.min(180, now-lastFrame) : 16;
    const ease = 1 - Math.exp(-elapsed/84);
    lastFrame=now;
    raf = 0;
    if (!visible || document.hidden || panel.hidden || !canvas.clientWidth || !canvas.clientHeight) return;
    flow.visible=mode.value==="tunnel" && !isolate.checked;
    if (flow.visible) {
      if(moving && Number(flowSpeed.value)>0) {
        travel += elapsed * Number(flowSpeed.value) * .000075;
        redraw();
      }
      flow.userData.update(travel, yaw.valueAsNumber, slice.value, survey.valueAsNumber,
        rake.checked, openRig.checked, rolling.checked, el("windNote").state);
    }
    const rigState=el("windNote").state;
    const aim=flow.visible && rigState?.p.straight?1:0;
    flapMove=reduced.matches || Math.abs(aim-flapMove)<.003 ? aim : flapMove+(aim-flapMove)*ease;
    if(flapMove!==aim)redraw();
    const motor=mode.value==="crank",instrument=mode.value==="sensors";
    const drive=mode.value==="drive";
    root.visible=!motor && !drive;
    if(gearboxRig)gearboxRig.rig.visible=drive;
    let driving=false;
    if(drive){
      const state=power.frame(elapsed/1000);
      gearboxRig.update(state);
      if(state.playing){driving=true;redraw()}
    }
    if(motor) rotateEngine(elapsed);
    if(machine)machine.rig.visible=motor;
    const blue = mode.value === "blueprint";
    const anatomy = mode.value === "anatomy";
    const systems = mode.value === "systems";
    if (destination) {
      const [a, e] = destination;
      const da = Math.atan2(Math.sin(a - az), Math.cos(a - az));
      // Project a blueprint directly in its final pose. Rendering every
      // intermediate wireframe stalls software WebGL on dense exteriors.
      if (blue || reduced.matches || Math.abs(da) + Math.abs(e - elevation) < 0.003) {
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
      blue || reduced.matches || Math.abs(target - spread) < 0.002
        ? target
        : spread + (target - spread) * ease;
    const a = canvas.clientWidth / canvas.clientHeight;
    const radius = ((3.1 + spread * 0.9) / zoom.valueAsNumber) * 100;
    const h = Math.max(
      radius * (0.32 + Math.abs(Math.sin(elevation)) * 0.77),
      radius / a,
    );
    const field = drive ? Math.max(1.95+1.52*Math.abs(Math.cos(az))*Math.abs(Math.sin(elevation)),3.15/a)*100/zoom.valueAsNumber : motor ? Math.max(1.62,2.35/a)*100/zoom.valueAsNumber : flow.visible ? Math.max(2.04 + Math.abs(Math.sin(elevation))*.34,4.91/a)*100/zoom.valueAsNumber : blue || (anatomy && !isolate.checked)
      ? Math.max(1.35, 3.05 / a) * (canvas.clientWidth < 550 ? (blue?1.58:1.1) : (blue?1.22:1.07)) * (100/zoom.valueAsNumber) * (1+spread*.35)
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
        ? (picker.value ? pieces.get(picker.value) === m || m.userData.attachment===picker.value : key === select.value)
        : internal
          ? cut.checked ||
            systems ||
            spread > 0.01 ||
            key === select.value ||
            blue
          : !cut.checked || !cover;
      m.material.wireframe = blue;
      m.material.transparent = !isolate.checked && (systems && key !== select.value ||
        anatomy && key !== select.value && (cover || key === "rubber"));
      m.material.opacity = m.material.transparent ? (anatomy ? .29 : .14) : 1;
      m.material.depthWrite = !m.material.transparent;
      m.position.copy(home).addScaledVector(axis, spread);
      if(m.userData.flap){
        const {front,x,y}=m.userData.flap;
        const angle=-(front?.22:.43)*flapMove;
        m.rotation.z=angle;
        m.position.x+=x*(1-Math.cos(angle))+y*Math.sin(angle);
        m.position.y+=y*(1-Math.cos(angle))-x*Math.sin(angle);
      }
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
    studio.shadow.visible = !inCar() && !motor && !drive && !anatomy && !blue && !isolate.checked && !flow.visible && !systems && elevation > .03;
    if (inCar()) {
      const driver=mode.value==="driver";
      pilot.position.set(driver?-.40:.06,driver?(aston?.865:.765):(aston?1.29:1.15),0);
      pilot.lookAt(-1.65,driver?(aston?.51:.42):.48,0);
      pilot.aspect=a;
      pilot.fov=driver?66:76;
      pilot.zoom=zoom.valueAsNumber/100*Math.min(1,a*1.25);
      pilot.updateProjectionMatrix();
    }
    renderer.render(scene, inCar()?pilot:camera);
    if(drive){
      projected.copy(gearboxRig.marker).project(camera);
      const x=(projected.x+1)*.5*canvas.clientWidth, y=(1-projected.y)*.5*canvas.clientHeight;
      spot.hidden=x<0 || x>canvas.clientWidth || y<0 || y>canvas.clientHeight;
      const left=Math.max(48,Math.min(x,canvas.clientWidth-48));
      spot.style.left=left+"px";
      spot.style.top=y+"px";
      spot.style.setProperty("--dx",(x-left)+"px");
      spot.classList.toggle("dr-below",y<112);
    }
    tag.hidden=!instrument;
    if(instrument){
      const at=anchor.clone().project(camera);
      const x=(at.x+1)*50,y=(1-at.y)*50;
      tag.hidden=x<0||x>100||y<0||y>100;
      tag.style.left=x+"%";tag.style.top=y+"%";
      tag.classList.toggle("reverseTag",x>50);
    }
    overlay.toggleAttribute("hidden", !(blue || anatomy && !isolate.checked));
    el("dimension").hidden = !blue || year!==2025;
    if (blue || anatomy && !isolate.checked) annotate(overlay, parts, camera, select.value, anatomy);
    if (spread !== target || destination) redraw();
    else if ((!flow.visible || !moving) && !(play && motor) && !driving) lastFrame=0;
  }

  const signal = new AbortController(),
    opts = { signal: signal.signal };
  el("windNote").addEventListener("rigchange",redraw,opts);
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
    if (link) {
      el(link.slice(1)).open = true;
      if(displayCase.open) {
        displayCase.close();
        requestAnimationFrame(()=>el(link.slice(1)).scrollIntoView());
      }
    }
  }, opts);
  const route = [
    ["aero",1.03,.43,"Start at the front wing. Air leaving it passes around the front wheels and toward the floor."],
    ["rubber",.83,.27,"The patch of rubber touching the road must handle braking and turning at once. Lift the wheel away to see what fits inside."],
    ["brakes",1.33,.29,"Follow the disc to the caliper. Pads squeeze the spinning disc and turn motion into heat."],
    ["arms",.49,.6,"Follow the wishbones from the upright to the chassis. Their angles control how the tire tilts as the wheel rises."],
    ["cell",1.89,.88,"The survival cell surrounds the driver. Suspension loads enter it through reinforced mounting points."],
    ["safety",1.19,.55,year===2016 ? "This cockpit predates the mandatory halo. Compare the space above the helmet with the 2020 car." : "Find the halo above the cockpit. Its mounts transfer impact forces into the survival cell."],
    ["electronics",2.1,.57,"Sensors send readings to the control electronics. The team compares traces against the driver’s report."],
    ["cooling",1.27,.77,"Air passes through fins in the sidepods. Hot fluid circulates through separate passages inside the heat exchangers."],
    ["engine",2.32,.58,"Follow the three exhaust pipes on each bank toward the turbo. The turbine drives a compressor that feeds air back to the V6."],
    ["energy",1.16,-.17,year===2026 ? "The MGU-K works on the drivetrain. The 2026 regulations removed the electrical machine on the turbo shaft." : "Look for the energy store low in the car. The MGU-K connects to the drivetrain and the MGU-H sits on the turbo shaft."],
    ["drive",2.29,.69,"Two shafts carry eight pairs of gears. Power passes through the differential and half-shafts to the rear wheels."],
  ].filter(([key])=>parts.some(m=>m.userData.key===key));
  route.forEach(([key],i)=>{
    const b=document.createElement("button");
    const name=el(key).querySelector("summary").textContent;
    b.textContent=["Wings","Wheels","Brakes","Arms","Chassis","Safety","Sensors","Cooling","V6","Hybrid","Gears"][i];
    b.setAttribute("aria-label", b.textContent + " · " + name);
    b.title=name;
    b.onclick=()=>{select.value=key;step(0)};
    el("tourKeys").append(b);
  })
  function step(delta) {
    const i=route.findIndex(r=>r[0]===select.value);
    const [key,a,e]=route[(i+route.length+delta)%route.length];
    select.value=key;picker.value="";zoom.value=100;
    pointTo(a,e);update();
  }
  el("backPart").addEventListener("click",()=>step(-1),opts);
  el("nextPart").addEventListener("click",()=>step(1),opts);

  // Native modal focus containment and Escape also work without Fullscreen API.
  const displayCase=el("displayCase"), full=el("fullCar");
  function restore(){
    displayCase.after(panel);full.textContent="Expand";
    resize();full.focus({preventScroll:true});
  }
  displayCase.addEventListener("close",restore,opts);
  full.addEventListener("click",()=>{
    if(displayCase.open){displayCase.close();return}
    displayCase.append(panel);displayCase.showModal();
    full.textContent="Collapse";full.focus();resize();
  },opts);
  const lens=el("partLens"), lensToggle=el("lensToggle");
  lensToggle.onclick = () => isolate.click();
  function update() {
    const current=route.findIndex(r=>r[0]===select.value);
    el("probeControls").hidden=mode.value!=="sensors";
    const drive=mode.value==="drive";
    drivePanel.hidden=el("driveHud").hidden=!drive;
    if(!drive)power?.leave();
    canvas.setAttribute("aria-label",drive?"Drivetrain. Use the arrow keys to orbit and plus or minus to zoom. The selected gear pair is gold.":canvasName);
    el("crankControls").hidden=mode.value!=="crank";
    if(el("crankControls").hidden && play)runCycle(false);
    Array.from(el("tourKeys").children).forEach((b,i)=>b.setAttribute("aria-pressed",String(current===i)))
    el("tourPanel").hidden = mode.value!=="anatomy" || current<0;
    if (!el("tourPanel").hidden) {
      el("tourTitle").textContent=(current+1)+" / "+route.length+" · "+select.selectedOptions[0].textContent;
      el("tourCopy").textContent=route[current][3];
    }
    const link = guideLinks.get(select.value);
    study.hidden = !link;
    if (link) study.href = link;
    else study.removeAttribute("href");
    el("dimension").hidden=year!==2025||mode.value!=="blueprint";
    if (!select.value) isolate.checked = false;
    // The controls must also switch while the canvas is outside the viewport.
    el("windNote").hidden = mode.value !== "tunnel" || isolate.checked;
    lens.hidden = !select.value || !["showroom","systems","anatomy"].includes(mode.value);
    if (!lens.hidden) {
      el("lensTitle").textContent=select.selectedOptions[0].textContent;
      lensToggle.textContent=isolate.checked ? "Show car" : "Isolate";
    }
    help.textContent = drive ? "Drag to orbit. Follow the gold gears to the rear axle. Cyan marks the battery and motor-generator. Switch between Open layout and Stacked shafts to see how the gearbox fits." : mode.value==="sensors" ? "Locations mark representative zones. This guide uses the 2026 camera rules across different reference models. It does not identify the equipment installed on a particular race weekend." : mode.value==="crank" ? "The gold crown marks cylinder one. The camshafts turn once per two crank revolutions. Drag to rotate, then step through the strokes. Generic slider-crank geometry, simplified valve motion and phasing. No team dimensions or firing order." : inCar() ? "Illustrative camera angle. Zoom to inspect the cockpit. Drag to return to orbit." : select.value
      ? el(select.value).querySelector("p").textContent
      : "Drag or use the arrow keys to rotate the car. Select a part on the model or use the Component menu.";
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
      if ([select,isolate,amount].includes(e.target)) leaveCar();
      if (e.target===cut) isolate.checked=false;
      if (e.target === isolate && isolate.checked && !select.value) select.value="engine";
      if (e.target === mode) {
        if(!["crank","sensors","tunnel","anatomy"].includes(mode.value))isolate.checked=false;
        if(mode.value==="sensors"){
          select.value="";zoom.value=100;isolate.checked=false;locate()
        }
        if(mode.value==="drive"){
          if(!gearboxRig){
            gearboxRig=gearbox();
            scene.add(gearboxRig.rig);
            power=powerControls(drivePanel,redraw,true);
          }
          select.value="";zoom.value=100;isolate.checked=false;
          pointTo(1.32,el("driveStack").getAttribute("aria-pressed")==="true"?.25:.84);power.enter();
        }
        if(mode.value==="crank"){
          select.value="";zoom.value=100;isolate.checked=false;
          pointTo(.98,.36);runCycle(!reduced.matches);
        }
        if(mode.value==="anatomy") {
          select.value=route[0][0];amount.value=82;cut.checked=false;isolate.checked=false;
          step(0);return;
        }
        if(inCar()) {
          select.value="";zoom.value=100;
        }
        if(mode.value==="tunnel"){
          isolate.checked=false;
          airflow(!reduced.matches);
          select.value = "";
          zoom.value = 95;
          if(slice.value==="wake"){rake.checked=true;pointTo(2.31,.21)}else pointTo(1.28, 0.29);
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
      if (e.target === amount && !["blueprint","anatomy"].includes(mode.value))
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
      if (e.target === select || e.target === isolate || e.target === cut || e.target === amount) update();
      else redraw();
    },
    opts,
  );
  panel.addEventListener(
    "click",
    (e) => {
      if(e.target.id==="driveStack" || e.target.id==="driveSpread"){
        zoom.value=100;
        pointTo(1.32,e.target.id==="driveStack"?.25:.84);
        return;
      }
      const angle = e.target.dataset.angle;
      if (angle) {
        leaveCar();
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
    if(e.key.startsWith("Arrow")) leaveCar();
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
    leaveCar();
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
    if (["crank","sensors","drive"].includes(mode.value) || Math.hypot(e.clientX - x, e.clientY - y) > 5) return;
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
      if(displayCase.open) displayCase.close();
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
      for (const mat of new Set(parts.map((m) => m.material))) {mat.map?.dispose();mat.dispose();}
      flow.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});
      machine?.dispose();
      gearboxRig?.dispose();
      studio.dispose();
      renderer.dispose();
    },
    opts,
  );
}
