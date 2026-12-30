import { orbitQuality } from "./motion.mjs";
import { assignPart, catalogue, mechanical } from "./parts.mjs";
// Licensed exterior and independent illustrative internal systems.
import { controls as powerControls } from "./driveline.mjs";
import { gearbox } from "./drive.mjs";
import { engineSound } from "./engine-audio.mjs";
import { engineStudy } from "./crank.mjs";
import { details, repaint } from "./detailing.js";
import { tunnel } from "./tunnel.js";
import { bodywork, annotate } from "./bodywork.js";
import * as T from "../three.module.min.js";

// Broad reflection cards and a contact shadow. No network textures.
function lightStage(scene, year) {
  const paint = (w, h, draw) => {
    const sheet = document.createElement("canvas");
    sheet.width=w; sheet.height=h;
    draw(sheet.getContext("2d"));
    return new T.CanvasTexture(sheet);
  };
  const env = paint(1024,512, ctx => {
    ctx.scale(2,2);
    const sky=ctx.createLinearGradient(0,0,0,256);
    for (const [y, color] of [[0,"#262c33"],[.28,"#48536b"],[.38,"#151b25"],[.47,"#080b10"],
        [.49,"#252d39"],[.505,"#a6afbb"],[.517,"#778896"],[.6,"#1b1f26"],[1,"#16191e"]])
      sky.addColorStop(y,color);
    ctx.fillStyle=sky; ctx.fillRect(0,0,512,256);
    // Long white softboxes and a dark horizon create moving bands in polished metal.
    ctx.fillStyle="#dfe9f8";ctx.fillRect(3,72,248,5);ctx.fillRect(321,65,154,8);
    ctx.fillStyle="#d1d9df";ctx.fillRect(0,120,127,4);ctx.fillRect(296,113,180,5);
    ctx.fillStyle="#25282c";ctx.fillRect(0,122,490,4);
    ctx.fillStyle="#ffe4c8";ctx.fillRect(270,86,88,5);
    ctx.fillStyle="#fbf6eb";ctx.fillRect(85,138,102,3);ctx.fillRect(385,139,72,2);
    ctx.fillStyle="#11151e";ctx.fillRect(0,141,512,4);
    ctx.fillStyle="#d2ebff";ctx.fillRect(86,68,58,13);
    for (const x of [20,182,390]) {
      ctx.fillStyle="#fff"; ctx.fillRect(x,46,92,36);
      ctx.fillStyle="#97b6dd"; ctx.fillRect(x+25,96,75,8);
    }
  });
  env.mapping=T.EquirectangularReflectionMapping;
  scene.environment=env;
  scene.environmentIntensity=.93;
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

export function build(root,year) {
  let id;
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
    if (id) assignPart(m,id);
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
    id=s>0?"cooler-l":"cooler-r";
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
    id=s>0?"bank-l":"bank-r";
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
  }
  id="battery";
  box("energy", [0, -0.19, 0], copper, 0.047, 0.195, 0, 0.59, 0.108, 0.351);
  id="bus";
  link(
    "energy",
    [0, -0.19, 0],
    copper,
    [0.35, 0.205, 0],
    [0.6, 0.33, 0],
    0.031,
  );
  id="ecu";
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
  id="block";
  box("engine", [0, 0.26, 0], carbon, 0.896, 0.275, 0, 0.728, 0.263, 0.351);
  id="tailpipe";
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
    const side=s>0?"-l":"-r";
    id="head"+side;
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
    id="lines"+side;
    link("cooling",[0,.15,s*.34],0x56888f,[.39,.454,s*.49],[.61,.39,s*.25],.029);
    id="cooler"+side;
    for(let i=0;i<19;i++)box("cooling",[0,.15,s*.34],0x43515c,-.16+i*.033,.356,s*.505,.008,.31,.007).rotation.x=s*.39;
  }
  id="battery";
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
  id="plenum";
  box("engine",power,graphite,.842,.565,0,.446,.10,.161);
  for (const sign of [-1,1]) {
    for(const x of [.67,.84,1.01]) {
      id=sign>0?"intake-l":"intake-r";
      pipe("engine",power,steel,.036,[[x,.54,.18*sign],[x,.62,.135*sign],[x,.6,.067*sign]]);
      id=sign>0?"exhaust-l":"exhaust-r";
      pipe("engine",power,0xb78664,.026,[[x,.46,.21*sign],[x+.032,.38,.303*sign],
        [1.15,.39,.263*sign],[1.25,.48,.093*sign]]);
    }
    // Coolant manifold and return tube on each heat exchanger.
    id=sign>0?"lines-l":"lines-r";
    const lift=[0,.15,sign*.34];
    for(const h of [.222,.49]) {
      shaft("cooling",lift,steel,.14,h,sign*(h>.35?.51:.4),.68,.026);
      pipe("cooling",lift,0x398483,.018,[[.476,h,sign*.46],[.54,h,sign*.41],[.58,h*.8+.071,sign*.31]]);
    }
  }
  // Illustrative turbo shaft. The 2026 study drops the electric machine on it.
  id="turbo-shaft";
  shaft("engine",power,silver,1.233,.51,0,.28,.031);
  for (const [x,c] of [[1.154,silver],[1.32,0xa97555]]) {
    id=x<1.2?"compressor":"turbine";
    ring("engine",power,c,x,.51,0,.091,.037).rotation.y=Math.PI/2;
    shaft("engine",power,steel,x,.51,0,.046,.068);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      const blade=box("engine",power,silver,x,.51+Math.cos(a)*.045,Math.sin(a)*.045,.068,.044,.008);
      blade.rotation.set(a,.32,0);
    }
  }
  const pack=[0,-.19,0];
  id="mgu-h";
  if(year!==2026) shaft("energy",power,copper,1.235,.51,0,.075,.06);
  id="mgu-k";
  shaft("energy",power,steel,.449,.31,0,.185,.097);
  for(let i=0;i<5;i++)ring("energy",power,harness,.38+.032*i,.31,0,.092,.01).rotation.y=Math.PI/2;
  for(const s of [-1,1]){
    id="bus";
    pipe("energy",pack,harness,.012,[[.21,.23,.13*s],[.28,.25,.16*s],[.33,.32,.135*s],[.42,.34,.087*s]]);
    box("energy",pack,silver,.05,.25,.15*s,.59,.016,.032);
  }

  // Two shafts with eight opposing pairs. Each pair has the same pitch-center distance.
  id="primary";
  shaft("drive",transmission,steel,1.592,.33,0,.56,.026);
  id="secondary";
  shaft("drive",transmission,steel,1.592,.462,0,.56,.022);
  for(let i=0;i<8;i++) {
    id="gear-"+(i+1);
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
  id="diff";
  const diff=add("drive",transmission,new T.SphereGeometry(.1,24,14),graphite,1.848,.325,0);
  diff.scale.z=1.4;
  ring("drive",transmission,silver,1.848,.325,0,.101,.012);
  id=null;
  mechanical(add);
  // Batch repeated ribs, teeth and fasteners. Only join identical material,
  // system and motion groups so hit testing and assembly travel stay intact.
  const batches=new Map();
  for(const m of chunks) {
    const id=m.userData.id;
    if(!batches.has(id)) batches.set(id,[]);
    batches.get(id).push(m);
  }
  const result=[];
  for(const group of batches.values()) {
    const first=group[0],vertices=[],normals=[],indices=[],colors=[];
    for(const part of group) {
      part.updateMatrix();
      const g=part.geometry.applyMatrix4(part.matrix);
      const base=vertices.length/3;
      for(const n of g.attributes.position.array)vertices.push(n);
      for(const n of g.attributes.normal.array)normals.push(n);
      const rgb=part.material.color;
      for(let i=0;i<g.attributes.position.count;i++)colors.push(rgb.r,rgb.g,rgb.b);
      if(g.index)for(const i of g.index.array)indices.push(base+i);
      else for(let i=0;i<g.attributes.position.count;i++)indices.push(base+i);
      root.remove(part);g.dispose();
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    geometry.setIndex(indices);
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    const dark=first.userData.key==="energy";
    const combined=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,metalness:dark?.28:.53,roughness:dark?.44:.34,side:T.DoubleSide}));
    combined.userData={...first.userData,home:new T.Vector3()};
    root.add(combined);result.push(combined);
  }
  for(const mat of materials.values())mat.dispose();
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
  scene.add(root, new T.HemisphereLight(0xffffff, 0x8a91a4, 1.36));
  const sun = new T.DirectionalLight(0xfff8ef, 2.02);
  sun.position.set(-4, 6, 4);
  scene.add(sun);
  const rim = new T.DirectionalLight(0x9ecfff, 1.72);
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
  const speed=el("crankSpeed"), motorSound=engineSound(el("crankSound"));
  const driveSound=engineSound(el("driveSound"));
  const silent=()=>{motorSound.stop();driveSound.stop()};
  el("crankSound").onclick=()=>{
    if(!play)runCycle(true);
    motorSound.toggle(speed.valueAsNumber);
  };
  speed.oninput=()=>{
    el("crankRpm").textContent=speed.valueAsNumber.toLocaleString("en-US")+" rpm";
    motorSound.follow(speed.valueAsNumber);
  };
  function runCycle(on){
    if(!on)motorSound.stop();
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
      "Intake · Two cyan valves open as the gold piston moves down.",
      "Compression · All four valves close. The rising piston compresses the charge.",
      "Power · Expanding gas pushes the piston down, turning the crank.",
      "Exhaust · Two red valves open for the return stroke."
    ][Math.floor(d/180)];
    if(el("strokeText").textContent!==text)el("strokeText").textContent=text;
  }
  function rotateEngine(elapsed){
    if(!machine){machine=engineStudy();scene.add(machine.rig)}
    if(play) {
      degrees=(degrees+elapsed*speed.valueAsNumber/120000)%720;
      readStroke();
      redraw();
    }
    machine.update(degrees,el("cylinderCut").checked,el("oneBank").checked);
  }
  const orbit = orbitQuality(parts, redraw);
  let fullRatio = 1;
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

    const anatomy = mode.value === "anatomy";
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
    const radius = ((3.08 + spread * 1.24) / zoom.valueAsNumber) * 100;
    const h = Math.max(
      radius * (0.32 + Math.abs(Math.sin(elevation)) * 0.77),
      radius / a,
    );
    const field = motor ? Math.max(1.62,2.35/a)*100/zoom.valueAsNumber : flow.visible ? Math.max(2.04 + Math.abs(Math.sin(elevation))*.34,4.91/a)*100/zoom.valueAsNumber : (anatomy && !isolate.checked)
      ? Math.max(1.74, 3.24 / a) * (canvas.clientWidth < 550 ? 1.12 : 1.08) * (100/zoom.valueAsNumber) * (1+spread*.35)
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
    if(drive)gearboxRig.fit(camera,a,zoom.valueAsNumber/100);
    const focusId=picker.value;
    for (const m of parts) {
      const { key, cover, home, axis } = m.userData;
      const internal = !m.userData.external;
      const selected=focusId?m.userData.id===focusId:key===select.value;
      m.visible=isolate.checked?selected:internal
        ? cut.checked || systems || spread>.01 || selected
        : !cut.checked || !cover;
      m.position.copy(home).addScaledVector(axis,spread);
      if (!m.visible) continue;
      const dim=!isolate.checked && !selected && (systems||anatomy&&(cover||key==="rubber"));
      m.material.transparent=dim||!!m.material.alphaTest;
      m.material.opacity=dim?(anatomy?.25:.12):1;
      m.material.depthWrite=!dim;

      if(m.userData.flap){
        const {front,x,y}=m.userData.flap;
        const angle=-(front?.22:.43)*flapMove;
        m.rotation.z=angle;
        m.position.x+=x*(1-Math.cos(angle))+y*Math.sin(angle);
        m.position.y+=y*(1-Math.cos(angle))-x*Math.sin(angle);
      }
      m.material.emissive.set(selected&&!isolate.checked?0x7c3101:m.userData.id==="lamp"?0x330603:0);
    }
    // Fit an isolated assembly in world space, including exploded offsets.
    if (isolate.checked) {
      const bounds=new T.Box3();
      for(const mesh of parts) if(mesh.visible)bounds.expandByObject(mesh);
      if (!bounds.isEmpty()) {
        const sphere=bounds.getBoundingSphere(new T.Sphere());
        const limit=Math.max(.018,sphere.radius)*1.12/Math.min(1,a)*100/zoom.valueAsNumber;
        camera.position.add(sphere.center).sub(new T.Vector3(0,.4,0));
        camera.lookAt(sphere.center);
        Object.assign(camera,{left:-limit*a,right:limit*a,top:limit,bottom:-limit});
        camera.updateProjectionMatrix();
      }
    }
    // Reuse the rim light below the floor without adding a shadow pass.
    rim.position.y=3+Math.min(0,elevation)*5;
    studio.shadow.visible = !inCar() && !motor && !drive && !anatomy && spread<.04 && !isolate.checked && !flow.visible && !systems && elevation > .03;
    if (inCar()) {
      const driver=mode.value==="driver";
      pilot.position.set(driver?-.40:-.166,driver?(aston?.865:.765):(aston?1.29:1.135),0);
      pilot.lookAt(-1.65,driver?(aston?.51:.42):.165,0);
      pilot.aspect=a;
      pilot.fov=driver?66:69;
      pilot.zoom=zoom.valueAsNumber/100*Math.min(1,a*1.25);
      pilot.updateProjectionMatrix();
    }
    const quick = orbit.moving(now, root.visible && !inCar() && !isolate.checked);
    const hd = !quick && polished && mode.value === "showroom";
    for (const m of finishes) {
      m.clearcoat = hd ? (m.userData.reflective ? .29 : .49) : .07;
      m.clearcoatRoughness = hd ? .14 : .26;
      m.envMapIntensity = hd ? (m.userData.reflective ? 1.19 : 1.26) : 1;
    }
    const ratio = quick ? Math.min(fullRatio, Math.sqrt(310000 / (canvas.clientWidth * canvas.clientHeight))) : fullRatio;
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    const render = () => renderer.render(scene, inCar() ? pilot : camera);
    if (quick) orbit.paint(render);
    else render();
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
    overlay.toggleAttribute("hidden", !(anatomy && !isolate.checked));
    if (anatomy && !isolate.checked) annotate(overlay,parts,camera,select.value);
    if (spread !== target || destination) redraw();
    else if ((!flow.visible || !moving) && !(play && motor) && !driving) lastFrame=0;
  }

  const signal = new AbortController(),
    opts = { signal: signal.signal };
  el("windNote").addEventListener("rigchange",redraw,opts);
  // Keep the eleven broad systems. Each named part may span several materials.
  const finishes=outer.map(m=>m.material).filter(m=>m.isMeshPhysicalMaterial);
  const colors=el("carColors"), studioLight=el("studioLight");
  let polished = innerWidth >= 760 && !navigator.connection?.saveData && !reduced.matches &&
    !(navigator.deviceMemory > 0 && navigator.deviceMemory <= 2);
  studioLight.setAttribute("aria-pressed", String(polished));
  studioLight.onclick = () => {
    polished = !polished;
    studioLight.setAttribute("aria-pressed", String(polished));
    resize();
  };
  colors.onchange=()=>{
    const choice=colors.selectedOptions[0];
    repaint(outer,choice.value,hardware);
    el("paintChip").dataset.scheme=choice.value;
    el("paintLink").href=choice.dataset.source;
    redraw();
  };
  const picker=el("assemblyPiece");
  const used=new Set(parts.map(m=>m.userData.id));
  // Freeze assembled bounding dimensions. Exploding or isolating the part
  // must never change its reading. Ignore the printed sidewall overlays.
  const sizes = new Map();
  for (const m of parts) {
    const {id}=m.userData;
    if(id.startsWith("tyre-") && m.material.name!=="ext_tyre") continue;
    if(!sizes.has(id)) sizes.set(id,new T.Box3());
    sizes.get(id).expandByObject(m,true);
  }
  for (const option of select.options) {
    if (!option.value) continue;
    const group=document.createElement("optgroup");
    group.label=option.textContent;
    for(const info of catalogue.values()) if(info.key===option.value && used.has(info.id))
      group.append(new Option(info.name,info.id));
    if(group.children.length)picker.append(group);
  }
  picker.options[0].textContent="All "+used.size+" parts";
  function choose(id) {
    const spec=catalogue.get(id);
    picker.value=spec?.id||"";
    select.value=spec?.key||"";
    isolate.checked=!!spec;
    cut.checked=false;zoom.value=100;amount.value=0;
    mode.value=spec?"systems":"showroom";
    const angle=spec?.key==="brakes"?1.12:.84;
    if(id==="plank"||id==="skids") pointTo(Math.PI/2,-1.24);
    else pointTo(spec?.axis.z<0?-angle:angle,.36);
    update();
  }
  picker.addEventListener("change",()=>choose(picker.value),opts);
  const sheet=el("readPlate");
  const indexFor={aero:"front",rubber:"slick",brakes:"brake",arms:"suspension",safety:"halo",cell:"tub",engine:"engine",cooling:"cooling",drive:"gearbox",energy:"hybrid",electronics:"controls"};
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
    const showStudio=mode.value==="showroom";
    const transition=studioLight.hidden===showStudio;
    studioLight.hidden=!showStudio;
    el("paintTools").hidden=drive||["crank","sensors","tunnel"].includes(mode.value);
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
    const spec=catalogue.get(picker.value);
    const zone=spec?.id||"";
    const dim=sizes.get(zone)?.getSize(new T.Vector3());
    const reading=el("pieceSize");
    reading.hidden=!dim||!["showroom","systems","anatomy","exploded","cutaway"].includes(mode.value);
    if(!dim) reading.textContent="";
    if(dim) {
      const mm=[dim.x,dim.z,dim.y].map(n=>Math.round(1000*n));
      reading.textContent="Model bounds · "+mm.join(" × ")+" mm (length × width × height). "+
        (/^(plank|skids)$/.test(zone) ? "10 mm thick along the sloped floor." :
        "Estimated from the model.");
    }
    const figure=/^(rear-|beam|drs|pylon)/.test(zone)?"rear":/^(floor|plank|skids|fence|sill)/.test(zone)?null:indexFor[select.value];
    sheet.href="blueprint/"+(figure?"#"+figure:"");
    picker.closest("label").hidden=inCar()||["tunnel","drive","crank","sensors"].includes(mode.value);
    el("spread").disabled=!!spec && isolate.checked;
    if (!select.value) isolate.checked = false;
    // The controls must also switch while the canvas is outside the viewport.
    el("windNote").hidden = mode.value !== "tunnel" || isolate.checked;
    lens.hidden = !select.value || !["showroom","systems","anatomy","exploded","cutaway"].includes(mode.value);
    if (!lens.hidden) {
      el("lensTitle").textContent=spec?.name||select.selectedOptions[0].textContent;
      lensToggle.textContent=isolate.checked ? "Show car" : "Isolate";
    }
    if (transition) resize();
    help.textContent = drive ? "Drag to orbit. Follow the gold gears to the rear axle. Cyan marks the battery and motor-generator. Switch between Open layout and Stacked shafts to see how the gearbox fits." : mode.value==="sensors" ? "Locations mark representative zones. This guide uses the 2026 camera rules across different reference models. It does not identify the equipment installed on a particular race weekend." : mode.value==="crank" ? "The gold crown marks cylinder one. The camshafts turn once per two crank revolutions. Drag to rotate, then step through the strokes. Six cylinders, 24 valves and an 80 mm bore. The illustrated 1.6 L engine has a 53.1 mm stroke. Color shows charge and combustion. Timing and firing order are illustrative." : inCar() ? "Illustrative camera angle. Zoom to inspect the cockpit. Drag to return to orbit." : spec ? spec.name+" · "+(isolate.checked?"Drag to rotate the part. Use Show car to see where it fits.":"Use Isolate for a close-up or choose another part.") : select.value
      ? el(select.value).querySelector("p").textContent
      : "Drag or use the arrow keys to rotate the car. Select a part on the model or use the Component menu.";
    redraw();
  }
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const hd = polished && mode.value === "showroom";
    fullRatio = Math.min(hd ? Math.max(1.4,devicePixelRatio) : devicePixelRatio,
      hd ? 2 : innerWidth < 700 ? 1.25 : 1.65,
      Math.sqrt((hd ? 2350000 : 1800000) / (canvas.clientWidth * canvas.clientHeight)));
    renderer.setPixelRatio(fullRatio);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    redraw();
  }
  const ro = new ResizeObserver(resize),
    io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) silent();
      redraw();
    });
  panel.addEventListener("change", e => {
    if (e.target === amount) orbit.full();
    if (e.target === mode || e.target === select) e.target.dispatchEvent(new Event("input", {bubbles:true}));
  }, opts);
  panel.addEventListener(
    "input",
    (e) => {
      if (e.target === amount) orbit.queue();
      if ([mode,select,cut].includes(e.target)) picker.value="";
      if(e.target===isolate && picker.value && isolate.checked) zoom.value=100;
      if ([select,isolate,amount].includes(e.target)) leaveCar();
      if (e.target===cut) isolate.checked=false;
      if(e.target===select && !e.target.value){isolate.checked=false;cut.checked=false;mode.value="showroom";amount.value=0}
      if(e.target===isolate && picker.value && !isolate.checked)mode.value="systems";
      if(e.target===select && ["aero","rubber","arms","safety"].includes(select.value))cut.checked=false;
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
            power=powerControls(drivePanel,redraw,true,driveSound);
          }
          select.value="";zoom.value=100;isolate.checked=false;
          pointTo(1.06,el("driveStack").getAttribute("aria-pressed")==="true"?.56:1.12);power.enter();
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

        if (mode.value === "showroom") pointTo(0.935, 0.44);
        update();
        return;
      }
      if (e.target === amount && mode.value!=="anatomy")
        mode.value = "exploded";
      if (e.target === cut) mode.value = cut.checked ? "cutaway" : "showroom";
      if (
        e.target === select &&
        mode.value !== "systems" &&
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
        pointTo(1.06,e.target.id==="driveStack"?.56:1.12);
        return;
      }
      const angle = e.target.dataset.angle;
      if (angle) {
        leaveCar();
        pointTo(
          ["top","bottom"].includes(angle) ? Math.PI / 2 : (Number(angle) * Math.PI) / 180,
          angle === "top" ? Math.PI / 2 : angle === "bottom" ? -1.56 : 0,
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
    orbit.queue();
    elevation = T.MathUtils.clamp(elevation, -1.56, 1.57);
    redraw();
  };
  canvas.addEventListener("keyup", orbit.full, opts);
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
    orbit.queue();
    az = drag[2] + (e.clientX - drag[0]) * 0.011;
    elevation = T.MathUtils.clamp(
      drag[3] + (e.clientY - drag[1]) * 0.01,
      -1.56,
      1.57,
    );
    redraw();
  };
  canvas.onpointercancel = () => {
    orbit.full();
    drag = null;
  };
  canvas.onpointerup = (e) => {
    if (!drag || !e.isPrimary) return;
    orbit.full();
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
      picker.value=hit.object.userData.id;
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
  const scheme=new URLSearchParams(location.search).get("livery");
  if (scheme && Array.from(colors.options).some(o=>o.value===scheme)) colors.value=scheme;
  colors.onchange();
  const deep=new URLSearchParams(location.search).get("piece");
  if(deep && used.has(deep))choose(deep);
  resize();
  document.addEventListener("visibilitychange",()=>{if(document.hidden)silent();redraw()},opts);
  canvas.addEventListener("webglcontextlost",silent,opts);
  window.addEventListener("pagehide",silent,opts);
  window.addEventListener(
    "pagehide",
    (e) => {
      if (e.persisted) return;
      ro.disconnect();
      io.disconnect();
      signal.abort();
      cancelAnimationFrame(raf);
      orbit.dispose();
      for (const m of parts) m.geometry.dispose();
      const materials=new Set(parts.map(m=>m.material));
      for(const texture of new Set([...materials].map(m=>m.map)))texture?.dispose();
      for(const mat of materials)mat.dispose();
      flow.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});
      machine?.dispose();
      gearboxRig?.dispose();
      studio.dispose();
      renderer.dispose();
    },
    opts,
  );
}
