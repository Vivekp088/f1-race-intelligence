import { assignPart } from "./parts.mjs";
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
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#fff";
    for (const side of [-1,1]) {
      ctx.save();
      ctx.rotate(side*1.57);
      ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(0,0,231,-2.32,-.82);ctx.stroke();
      ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(0,0,241,-2.06,-1.08);ctx.stroke();
      ctx.font="600 10px sans-serif";
      ctx.fillText("P   Z E R O",0,-209);
      ctx.restore();
    }
    ctx.font = "italic 900 36px sans-serif";
    for (const [text, start] of [
      ["P ZERO", 0],
      ["PIRELLI", Math.PI],
    ]) {
      for (const [i, letter] of [...text].entries()) {
        ctx.save();
        ctx.rotate(start + (i - (text.length - 1) / 2) * 0.135);
        ctx.fillText(letter, 0, -216);
        ctx.restore();
      }
    }
    type = new T.CanvasTexture(canvas);
    type.colorSpace = T.SRGBColorSpace;
    type.anisotropy = 4;
    return type;
  }
  let stripes = [], paint = [];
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
    if (stripes.length) g.userData.stripes = stripes;
    stripes = [];
    if(paint.length) g.userData.paint=paint;
    paint=[];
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
    if(!aston)assignPart(mesh,attachment,true);
    meshes.push(mesh);
    positions = [];
    normals = [];
    colors = [];
  }
  for (const sign of [-1, 1])
    for (const rear of [false, true]) {
      const corner="-"+(sign>0?"l":"r")+(rear?"r":"f");
      const x = (rear ? 1 : -1) * (aston ? 1.782 : 1.784),
        y = aston ? 0.382 : 0.36;
      const z = sign * (aston ? (rear ? 1.048 : 1.032) : 0.965);
      const rim = aston ? 0.238 : 0.222;
      const ring = (r, t, d, c) => {
        // The lightweight view joins the two equators as a flat colored band.
        const start = positions.length / 3;
        const band = new T.TorusGeometry(r, t, 6, 72);
        stripes.push({ start, length: band.index.count, segments: band.parameters.tubularSegments });
        add(band, x, y, z + sign * d, c);
      };
      const hub = (r, d, c, n = 48) =>
        add(
          new T.CylinderGeometry(r, r, 0.01, n).rotateX(Math.PI / 2),
          x,
          y,
          z + sign * d,
          c,
        );
      ring(aston ? 0.317 : 0.302, 0.004, aston ? 0.005 : -0.001, 0xe1bc44);
      if(!aston)paint.push({start:0,end:positions.length/3,slot:-1});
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
      face.position.set(x, y, z + sign * (aston ? 0.008 : 0.002));
      if (sign < 0) face.rotation.y = Math.PI;
      face.userData = {
        key: "rubber",
        attachment: "WHEEL_" + (sign === 1 ? "L" : "R") + (rear ? "R" : "F"),
        home: face.position.clone(),
        external: true,
        axis: new T.Vector3(0, 0, sign * 0.76),
      };
      if(!aston) {
        assignPart(face,"tyre"+corner,true);
        finish("rubber",[],false,"tyre"+corner);
      }
      meshes.push(face);
      ring(rim, 0.005, 0.003, steel);
      hub(rim - 0.004, 0.002, 0x252b32);
      for (const r of [0.09, 0.17, rim - 0.018])
        ring(r, 0.002, 0.008, 0x444952);
      // Quarter panels and the locking socket travel with each wheel cover.
      if (!aston) {
        ring(0.189,0.004,0.009,0x575a60);
        for (const [i, color] of [0xf4bc16,0xe92923,0x237ad8,0x13a44c].entries()) {
          const sector = new T.RingGeometry(.103,.176,24,1,i*Math.PI/2+.56,Math.PI/2-.009);
          if (sign < 0) sector.rotateY(Math.PI);
          const start=positions.length/3;
          add(sector, x, y, z + sign * .014, color);
          paint.push({start,end:positions.length/3,slot:i});
        }
        ring(.097,.0025,.013,0x131419);
        ring(0.06,0.003,0.019,0x1b1c21);

        for(let i=0; i<12; i++) {
          const phi = i*Math.PI/6;
          add(new T.BoxGeometry(.009,.008,.006).rotateZ(phi),x+.045*Math.cos(phi),y+.045*Math.sin(phi),z+sign*.026,0x32343a);
        }
      }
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
      if(!aston)finish("rubber",[],false,"cover"+corner);
      hub(0.071, 0.009, carbon);
      hub(0.053, 0.018, 0xa7b1b9, 12);
      hub(0.036, 0.024, sign === 1 ? 0xcf3b28 : 0x1a69b1, 6);
      hub(0.023, 0.029, carbon);
      finish(
        "rubber",
        [0, 0, sign * 0.76],
        false,
        aston ? "WHEEL_" + (sign === 1 ? "L" : "R") + (rear ? "R" : "F") : "nut"+corner,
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
  finish("electronics", [-0.12, 0.54, 0],false,"display");
  // Camera pods, glass and stalks. Illustrative, always tied to the electrical group.
  // The MCL39 already has a T-cam body. Fit optics on its leading edge.
  if (!aston) {
    for (const s of [-1,1]) {
      knob(.121,1.066,s*.068,.016,steel);
      knob(.115,1.066,s*.068,.012,0x102032);
      knob(.106,1.070,s*.065,.003,0x8fd8ef);
    }
  } else {
  const roof = 1.225;
  box(0.067, roof, 0, 0.115, 0.062, 0.27, carbon);
  for (const side of [-1, 1]) {
    box(0.055, roof, side * 0.13, 0.109, 0.058, 0.077, carbon);
    knob(-0.004, roof, side * 0.13, 0.024, steel);
    knob(-0.011, roof, side * 0.13, 0.017, 0x132f46);
  }
  }
  finish("electronics",[0,.46,0],true,"roof");
  for (const side of [-1,1]) {
    box(-2.24, 0.29 + dy, side * 0.128, 0.11, 0.052, 0.059, carbon);
    knob(-2.296, 0.29 + dy, side * 0.128, 0.021, steel);
    knob(-2.302, 0.29 + dy, side * 0.128, 0.014, 0x133752);
  }
  finish("electronics", [0, 0.46, 0], true,"nose-cam");
  const tail = aston ? 2.418 : 2.49;
  box(tail, 0.312, 0, 0.019, 0.134, 0.082, carbon);
  for (let r = 0; r < 6; r++)
    for (let i = -1; i <= 1; i++)
      knob(tail + 0.012, 0.264 + r * 0.019, 0.021 * i, 0.007, 0xff2529);
  finish("electronics", [0.2, 0.11, 0],false,"lamp");
  return meshes;
}

// Original paint masks in an X/Y side projection, mirrored and re-lettered
// on the far bank. No team texture files or UV maps are imported.
// Keep one atlas for all body panels. Repaint it only on an explicit choice.
const palettes = {
  papaya: ["#ff9c26","#ff8000","#ff6900","#ee5600","#141820","#44bad1"],
  gulf: ["#c1eafa","#83c6e6","#569acd","#40789d","#0b2744","#ff6608"],
  chrome: ["#e3e5e8","#d1d6db","#c4c8cf","#b8bec8","#151921","#ff7700"],
  vodafone: ["#dddfe3","#d5d8df","#bfc4cd","#999eaa","#16191e","#f20515"],
  mp48: ["#fff","#fcfcfa","#f9f9fa","#eee","#13151a","#ff1425"],
  heritage: ["#fefefe","#fbfbf8","#fcfaf6","#f4f3f2","#111419","#004737"],
  stealth: ["#2a303a","#171c23","#101216","#080a10","#101216","#ff7200"],
  senna: ["#fff55a","#ffda01","#ffc200","#ff9c0a","#004d3d","#1147a5"]
};
// The endplates and upper rear flap sit at right angles to the side atlas.
// Use the real panel vertices and share one small texture across these pieces.
const finishes = {
  papaya:   ["#ffc72b", "#ff7d00", "#181b1d", "OKX", "McLaren", "Hilton"],
  stealth:  ["#fc3b38", "#ff7900", "#101114", "OKX", "OKX", "Hilton"],
  heritage: ["#f1f2eb", "#00422e", "#fffdfa", "Gemini", "McLaren", "Hilton"],
  mp48:     ["#f9cf3d", "#fffef9", "#e10012", "Shell", "McLaren", "BOSS"],
  vodafone: ["#f7f7ef", "#e40018", "#fafafa", "vodafone", "vodafone", "Hilton"],
  gulf:     ["#f2ede2", "#ff6612", "#061c35", "Gulf", "McLaren", "Hilton"],
  chrome:   ["#ffc533", "#ff7700", "#13161c", "OKX", "Google", "Hilton"],
  senna:    ["#fed42a", "#00694c", "#ffe543", "SENNA", "SENNA", "Hilton"],
};
function okx(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  for (const [j,row] of ["11101010101","10100100010","11101010101"].entries())
    for (const [i,b] of [...row].entries()) if (b==="1") ctx.fillRect((i-5.5)*10,(j-1.5)*10,10,10);
  ctx.restore();
}
function markWings(parts,key) {
  let map;
  for (const {geometry:g, material:m, userData:{id}} of parts) {
    const flap=id==="drs" && m.name==="ext_paint_primary";
    const tip=id.startsWith("front-tip-") && m.name==="ext_paint_accent";
    const tail=id.startsWith("rear-tip-") && m.name==="ext_carbon";
    if (!flap && !tip && !tail) continue;
    if (!map) {
      map = m.map?.isCanvasTexture ? m.map : new T.CanvasTexture(document.createElement("canvas"));
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=4;
    }
    if (m.map!==map) {
      const pos=g.attributes.position, uv=[];
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        const clamp=T.MathUtils.clamp;
        if(flap) {
          uv.push(.5-z/1.0, .56+.41*clamp((x-2.21+y-.85)/.22,0,1));
        } else {
          const u=tip?(x+2.60)/.32:(x-1.97)/.49;
          const v=tip?(y-.34)/.15:(y-.37)/.28;
          uv.push((tail?.50:0)+.01+.48*clamp(z>0?u:1-u,0,1),.01+.46*clamp(v,0,1));
        }
      }
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      m.map=map;
      m.roughnessMap=null;
      m.needsUpdate=true;
    }
    m.color.set(0xffffff);
    m.roughness=tail?.38:.29;
    m.metalness=.14;
  }
  if(!map) return;
  const c=map.image;
  c.width=1024;c.height=512;
  const ctx=c.getContext("2d");
  const [,base,ink,wing,flap,sponsor]=finishes[key];
  const plate=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  function lettering(x,y,label,size,w,color) {
    if(label==="OKX") return okx(ctx,x,y,w/110,color);
    ctx.font=(label==="McLaren" || label==="SENNA" ? "italic " : "")+"900 "+size+"px Arial,sans-serif";
    ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=color;ctx.fillText(label,x,y,w);
  }
  plate(0,0,1024,256,base);
  plate(0,199,1024,36,ink);
  lettering(512,106,flap,150,786,ink);
  plate(0,256,512,256,base);
  plate(0,468,512,50,ink);
  lettering(265,367,wing,99,370,ink);
  plate(512,256,512,256,"#11141a");
  plate(512,283,512,12,base);
  lettering(767,357,sponsor,77,286,"#f7f7f7");
  lettering(767,430,key==="vodafone"?"SCHÜCO":key==="mp48"?"Goodyear":"FOR THE STAY",30,239,"#eee");
  map.needsUpdate=true;
}
function refinishWheels(hardware,key) {
  const stripe=finishes[key][0];
  const wheels = ["papaya","chrome","stealth","senna","heritage"].includes(key)
    ? [0xffba08,0xe52625,0x1474d8,0x11a34a]
    : Array(4).fill(key==="mp48" ? 0x212329 : key==="gulf" ? 0x1a2c42 : 0x282a2f);
  for(const {geometry:g,material:m,userData:{id}} of hardware) {
    if (id.startsWith("tyre-") && m.map) m.color.set(stripe);
    const zones=g.userData.paint;
    if(!zones) continue;
    const color=g.attributes.color;
    for(const {start,end,slot} of zones){
      const tint=new T.Color(slot===-1?stripe:wheels[slot]);
      for(let i=start;i<end;i++)color.setXYZ(i,tint.r,tint.g,tint.b);
    }
    color.needsUpdate=true;
  }
}


export function repaint(parts, key, hardware=[]) {
  if (!Object.hasOwn(palettes,key)) return;
  const maps = new Set();
  const chrome = key==="chrome" || key==="vodafone";
  const [,tone,,,ink,trim]=palettes[key];
  refinishWheels(hardware,key);
  for (const {material:m, userData:{id}} of parts) {
    if (id==="drs") continue;
    if (m.name==="ext_paint_accent")
      m.color.set(id==="nose" ? (key==="papaya" ? "#16a6d6" : key==="vodafone" ? "#df1021" : trim)
        : key==="papaya" ? "#171b22" : ["gulf","senna","stealth"].includes(key) ? trim : ink);
    if (m.name==="ext_paint_secondary") {
      const wing=/^(rear-main|front-main|front-upper|front-lower)/.test(id);
      m.color.set(wing && (key==="mp48" || chrome) ? tone : "#151a22");
      if (wing && id==="front-upper" && ["vodafone","chrome","stealth"].includes(key)) m.color.set(trim);
      if (wing && id==="front-main" && key==="heritage") m.color.set(tone);
      m.metalness=chrome && wing && id!=="front-upper" ? .86 : .25;
      m.roughness=chrome && wing ? .17 : .34;
    }
    if (m.name!=="ext_paint_primary" || !m.map) continue;
    if (!maps.has(m.map)) {
      paintAtlas(m.map.image,false,key);
      m.map.needsUpdate=true;
      maps.add(m.map);
    }
    m.metalness=chrome ? .96 : .12;
    m.roughness=chrome ? .115 : .285;
    // Unpainted silver and coloured lacquers share one atlas. Use the neutral
    // base coat as the metal mask, preserving readable printed ink and decals.
    if (m.userData.reflective !== chrome) {
      m.userData.reflective=chrome;
      m.customProgramCacheKey=()=>chrome ? "masked-silver" : "painted";
      m.onBeforeCompile=shader=>{
        if (chrome) shader.fragmentShader=shader.fragmentShader.replace(
          "#include <metalnessmap_fragment>",
          `#include <metalnessmap_fragment>
           float silver = smoothstep(0.17,0.36,min(diffuseColor.g, diffuseColor.b))
                        * (1.0-smoothstep(0.83,0.99,diffuseColor.r));
           metalnessFactor=mix(0.12,metalnessFactor,silver);
           roughnessFactor=mix(0.30,roughnessFactor,silver);`);
      };
      m.needsUpdate=true;
    }
  }
  markWings(parts,key);
}
function paintAtlas(canvas, aston, key="papaya") {
  const size = typeof window !== "undefined" && window.innerWidth > 1000 ? 3072 : 2048;
  canvas.width=size;
  canvas.height=size/2;
  const ctx = canvas.getContext("2d");
  ctx.scale(size/4096,size/4096);
  const [light,orange,base,deep,ink,trim]=palettes[key],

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
        [0, light],
        [0.57, orange],
        [0.93, base],
        [1, deep],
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
        if (key==="vodafone" || key==="chrome") {
          // Swept ribbons leave the metal visible over the shoulder of the car.
          path("M0 779Q770 608 1035 571Q1150 549 1624 423Q1370 598 1281 662Q1100 803 872 699L0 833Z",ink);
          path("M0 787Q789 623 1035 580Q1211 538 1560 454Q1299 642 1246 674Q1104 770 891 687L0 826Z",trim);
          path("M845 375L1278 172L1669 350L1287 222L937 409Z",trim);
          path("M1651 415L2050 272V563L1820 488Z",key==="chrome" ? ink : trim);
          if (key==="chrome") path("M0 722Q729 491 1148 153L960 409L568 601L0 755Z",trim);
        } else if (key==="mp48") {
          path("M0 255H761L894 486L1059 643L1302 759L830 710L367 570L204 735H0Z",trim);
          path("M1095 217L1245 299L1525 0H2048V586L1637 429L1451 654L1261 302Z",trim);
          path("M1587 445L2048 458V785H1587Z","#fff");
        } else if (key==="heritage") {
          path("M0 798L841 759Q1403 742 1747 363L1806 635L1352 726L0 826Z",trim);
          path("M0 0H2048V251L1703 320L1351 222L1027 287L0 411Z",trim);
          path("M1663 532L1998 435V685H1663Z",ink);
        } else if (key==="stealth") {
          path("M0 551L716 471L971 568L645 607L0 779Z",trim);
          path("M1013 269L1707 166L1333 256L1031 324Z",trim);
          path("M0 785Q1116 811 1689 398L1331 627L861 776L0 804Z",trim);
          path("M1614 318L2048 208V451L1821 462Z",trim);
        } else {
          path("M0 0H2048V268L1565 341L1390 247L1124 295L856 467L676 517L421 577L0 754Z",ink);
          path("M844 516Q1023 408 1165 402L1501 483L1242 708L988 710Z",ink);
          path("M0 775L997 734L1273 640L1545 355L1536 464L1278 712L994 769L0 845Z","#11151b");
          path("M0 831L750 767L981 768L1201 728L944 803L0 853Z","#252933");
          path("M1364 557L1554 383L1772 451L1633 636L1341 693Z",orange);
          path("M1720 539L1921 245H2048V563L1841 649Z", ink);
          if (key==="gulf") {
            path("M0 703L829 619L1218 501L1554 279L1731 303L1290 622L929 674L0 743Z",ink);
            path("M0 711L850 622L1214 512L1554 288L1710 306L1286 610L923 665L0 736Z",trim);
          } else if(key==="senna") {
            path("M0 810L888 690Q1345 638 1636 79L1760 324L1415 689L1011 765L0 841Z","#048755");
            path("M0 807L950 716Q1354 644 1690 161L1668 325L1396 635L991 752Z",trim);
          }
          path("M914 228L1278 183L1489 287L1288 425L1056 396Z", ink);
        }
        path("M0 867L811 788L1283 733L1710 784L2048 811V1024H0Z", "#11151b");
        if(key==="papaya"){
          path("M0 846L873 772L1079 741L995 762L0 854Z",trim);
          path("M1012 458Q1231 411 1467 399L1423 409Q1185 440 1012 458Z",orange);
          path("M1478 458L1599 393L1540 457L1413 581Z",ink);
        }
      }
      // Type is laid on both sides in model space. It is never an official logo pack.
      const text = (x, y, t, size, color, italic = false) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, 1.92);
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
        // Place small marks in the physical coordinates of the panel.
        const light = ["heritage","chrome","mp48","vodafone"].includes(key);
        const label = light ? ink : "#fff";
        const circle = (x,y,r,c) => {
          ctx.fillStyle=c;
          ctx.beginPath();
          ctx.ellipse(x,y,r,r*1.75,0,0,2*Math.PI);
          ctx.fill();
        };
        const blocks = (x,y,k,c) => {
          ctx.save();ctx.translate(x,y);ctx.scale(k*s,k*1.7);
          okx(ctx,0,0,1,c);
          ctx.restore();
        };
        if (outside) {
          if (key==="mp48") {
            circle(1091,617,33,"#fff");
            circle(1091,617,30,"#153a75");
            text(1090,632,"Ford",23,"#fff",true);
          }
          else if (key==="vodafone") {
            ctx.save();
            ctx.translate(1096,620);
            ctx.rotate(-.20);
            ctx.scale(s,1);
            circle(-106,0,22,"white");
            circle(-105,3,15,trim);
            circle(-99,-10,7,"white");
            ctx.scale(s,1);
            text(18*s,28,"vodafone",43,"white");
            ctx.restore();
          } else if (key==="heritage") {
            circle(1042,619,29,"#ee1425");
            circle(1081,619,29,"#ff9d06");
            text(1161,633,"mastercard",18,ink);
          } else if (key==="gulf") {
            circle(1091,610,35,"#fff");circle(1091,610,31,trim);
            text(1091,630,"Gulf",28,ink);
          } else blocks(1086,623,1.56,key==="stealth" ? trim : "#fff");
          if (["papaya","stealth","chrome","senna"].includes(key)) {
            text(980,566,"Richard Mille".toUpperCase(),10,"#fafbf9");
            text(1227,589,"Hilton",15,"#fafbf9");
            text(1226,614,"FOR THE STAY",6,"#fafbf9");
          }
        } else {
          if (key==="vodafone") {
            text(1236,333,"Mobil 1",40,ink);
            text(1236,387,"Mercedes-Benz",19,ink);
            text(1191,478,"Santander",22,ink);
          } else if (key==="mp48") {
            text(1194,355,"McLaren",38,ink,true);
            text(1185,469,"S H E L L",21,ink);
          } else if (key==="heritage") {
            text(1231,353,"Gemini",46,ink);
            text(1196,467,"DARKTRACE",18,ink);
          } else if (key==="senna") {
            text(1227,352,"SENNA",42,"#ffeb28",true);
            text(1196,462,"DP WORLD",20,"#fff");
          } else if(key==="gulf") {
            text(1232,353,"McLaren",37,"white",true);
            text(1191,467,"DARKTRACE",17,"white");
          } else {
            text(1228,354,"Chrome",44,label);
            const x = 1228 + 6*s, y=331;
            for(const [j,c] of ["#ffcb23","#18ab58","#f33932"].entries()){
              ctx.beginPath();ctx.moveTo(x,y);
              ctx.ellipse(x,y,13,21,0,(j-.25)*Math.PI*2/3,(j+.76)*Math.PI*2/3);
              ctx.fillStyle=c;ctx.fill();
            }
            circle(x,y,7,"#1685f6");
            text(1201,463,"DP WORLD",20,label);
          }
          // Partner marks are confined to the shell, away from the duct edge.
          if (["papaya","stealth","senna","chrome"].includes(key)) {
            text(1033,491,"ARROW",14,label,true);
            text(1130,514,"alteryx",12,label);
            text(1305,501,"Deloitte.",10,label);
            text(1092,381,"RICHARD MILLE",7,label);
          }
          if (key==="vodafone") text(1779,410,"vodafone",21,"white");
          else if (key==="mp48") text(1793,404,"McLaren",19,"white",true);
          else if (key==="heritage") text(1793,404,"Gemini",19,ink);
          else blocks(1793,399,.69,key==="stealth" ? ink : "#fff");
          text(1430,566,"4",58,key==="stealth" ? trim : ink,true);
          if (key!=="mp48") text(1434,590,"NORRIS",10,key==="stealth"?trim:ink);
          text(737,608,key==="vodafone"?"aigo":key==="mp48"?"BOSS":"McLaren",22,key==="papaya"?ink:label,true);
          text(728,642,key==="vodafone"?"HUGO BOSS":key==="mp48"?"GOODYEAR":"RICHARD MILLE",10,label);
          text(1107,396,key==="vodafone"?"BOSS":key==="mp48"?"FORD":"Dell Technologies",12,label);
          text(1310,469,key==="mp48"?"BOSS":key==="vodafone"?"SAP":"cisco",17,label);
          if(key==="stealth") blocks(1366,524,.59,"#1495fd");
        }
      }
      ctx.restore();
    }
  // Separate orthographic projection for the curved upper nose.
  ctx.save();
  ctx.fillStyle = aston ? green : key==="stealth" ? "#fe7904" : orange;
  ctx.fillRect(0, 0, 715, 204);
  if(!aston && key==="mp48") path("M309 0H715V204H309L491 102Z",trim);
  if(!aston && key==="heritage"){
    ctx.fillStyle=trim;ctx.fillRect(0,76,715,52);
  }
  if(!aston && ["vodafone","chrome","senna","gulf"].includes(key)){
    for (const top of [20,163]){
      ctx.fillStyle=ink;ctx.fillRect(0,top,715,21);
      ctx.fillStyle=trim;ctx.fillRect(0,top+3,715,15);
    }
  }
  if (!aston) {
    // Inspection seams, paired fasteners and nose markings along the centerline.
    for (const x of [167, 295, 452, 582]) {
      ctx.fillStyle="rgba(30,32,38,.34)";
      ctx.fillRect(x,25,1.3,154);
      for (const y of [57,147]){
        ctx.fillStyle="#282a30";ctx.beginPath();ctx.arc(x+6,y,2.2,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#c1c4c7";ctx.fillRect(x+5,y-.5,2,1);
      }
    }
    if(key==="vodafone")path("M0 102L363 55L334 102L363 149Z",trim);
    if(key==="papaya" || key==="chrome"){
      ctx.fillStyle="#ee3027";ctx.beginPath();ctx.arc(211,102,14,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#ffaf02";ctx.beginPath();ctx.arc(226,102,14,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.translate(375, 102);
  ctx.rotate(-Math.PI / 2);
  const noseType=(t,c,size,y,w=94)=>{
    ctx.fillStyle=c;
    ctx.textAlign="center";
    ctx.font="italic 900 "+size+"px sans-serif";
    ctx.fillText(t,0,y,w);
  };
  const front=key==="heritage" ? "#fff" : key==="mp48" ? trim : ink;
  noseType(aston?"14":"4",aston?"white":front,89,36);
  noseType(key==="vodafone"?"vodafone":key==="mp48"?"Shell":"OKX",front,22,99,65);
  noseType("McLaren",key==="mp48"?"#fff":front,20,-66,95);
  noseType(key==="mp48"?"FORD":key==="vodafone"?"Mobil 1":"DELL",front,20,-131,78);
  noseType(key==="mp48"?"BOSS":key==="vodafone"?"SAP":"DP WORLD",front,14,-173,91);
  if(key!=="papaya" && key!=="chrome") noseType("PIRELLI",front,12,160,54);
  ctx.restore();
}
export function graphics(geo, mat, aston) {
  const canvas = document.createElement("canvas");
  paintAtlas(canvas,aston);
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
        u = 0.263;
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
