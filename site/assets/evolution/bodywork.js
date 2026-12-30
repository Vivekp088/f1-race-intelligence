// Reader specific to the offline-validated, quantized formula.glb. No external buffers.
import * as T from "../three.module.min.js";
import { graphics } from "./detailing.js";
import { assignPart } from "./parts.mjs";
import { surfaces } from "./surfaces.mjs";

// Keep each author's triangle winding, materials and paint UVs. A colour group
// may contain unrelated components. Re-index it into movable surface islands.
function panels(mesh, ranges) {
  const src=mesh.geometry, bins=new Map(), idx=src.index;
  let cursor=0;
  for (const [part,count] of ranges) {
    const list=bins.get(part) ?? [];
    for(let j=0;j<3*count;j++,cursor++) list.push(idx?idx.getX(cursor):cursor);
    bins.set(part,list);
  }
  if (cursor!==(idx?.count??src.attributes.position.count)) throw Error("Surface revision mismatch");
  const result=[];
  for(const [part,indices] of bins) {
    const geo=new T.BufferGeometry(),unique=[...new Set(indices)];
    const order=new Map(unique.map((i,j)=>[i,j]));
    for (const [name,attr] of Object.entries(src.attributes)){
      const d=attr.itemSize,buffer=new Float32Array(unique.length*d);
      for(let i=0;i<unique.length;i++)
        for (let j=0;j<d;j++)buffer[i*d+j]=attr.array[d*unique[i]+j];
      geo.setAttribute(name,new T.BufferAttribute(buffer,d));
    }
    geo.setIndex(indices.map(i=>order.get(i)));
    const material=mesh.material.clone();
    if(part.startsWith('mirror')&&material.name.startsWith("mirror")){
      material.metalness=.88;material.roughness=.15;
    }
    result.push(assignPart(new T.Mesh(geo,material),part,true));
  }
  mesh.material.dispose(); src.dispose();
  return result;
}

function piece(id,node) {
  const wheel=/^WHEEL_([LR][FR])_(RIM|TYRE)$/.exec(node);
  if(wheel)return (wheel[2]+"-"+wheel[1]).toLowerCase();
  const fixed={3:"drs",6:"wheel",8:"wheel",10:"display",12:"paddle-l",14:"paddle-l",16:"paddle-r",18:"paddle-r",20:"dial",22:"dial",25:"display",27:"display",29:"pillar",31:"seat",34:"duct-lf",36:"duct-rf"};
  return fixed[id];
}

// A pair of small repeating material samples. Variation stays in the shader
// texture cache. It adds neither a texture download nor extra draw calls.
function microfinish(slick) {
  const size=128, data=new Uint8Array(size*size*4);
  let seed=245;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    seed=(1664525*seed+1013904223)>>>0;
    const grain=seed/4294967296-.5;
    const thread=((Math.floor(x/8)+Math.floor(y/8))%4<2?x:y)%8;
    const value=slick ? 224+grain*36+7*Math.cos(y*1.62) : 197+37*Math.sin(Math.PI*thread/8)+grain*13;
    const off=(y*size+x)*4;
    data[off]=data[off+1]=data[off+2]=value;
    data[off+3]=255;
  }
  const texture=new T.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}
function coordinates(geo,wheel) {
  const p=geo.attributes.position,n=geo.attributes.normal,st=new Float32Array(p.count*2);
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
    const u=ax>ay&&ax>az?y:x, v=az>=ax&&az>=ay?y:z;
    if(wheel){st[i*2]=(x+y)*6;st[i*2+1]=z*4;}
    else {st[i*2]=(u+v)*11;st[i*2+1]=(u-v)*11;}
  }
  geo.setAttribute("uv",new T.BufferAttribute(st,2));
}
export async function bodywork(aston = false) {
  // A gzip member is served as an ordinary static asset, not Content-Encoding.
  // Preserve the exact mesh and fall back to the original if unsupported or unavailable.
  const url = new URL(aston ? "amr23.glb" : "formula.glb", import.meta.url);
  url.search = new URL(import.meta.url).search;
  let bytes;
  if (!aston && typeof DecompressionStream === "function") {
    try {
      const compressed = new URL(url);
      compressed.pathname += ".gz";
      const response = await fetch(compressed);
      if (response.ok && response.body) {
        const decoded = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        const header = new DataView(decoded);
        if (decoded.byteLength >= 20 && header.getUint32(0, true) === 0x46546c67 &&
            header.getUint32(8, true) === decoded.byteLength) bytes = decoded;
      }
    } catch { /* Old browsers and unavailable preview assets use the original. */ }
  }
  if (!bytes) {
    const response = await fetch(url);
    if (!response.ok) throw Error("Missing assembly");
    bytes = await response.arrayBuffer();
  }
  const view = new DataView(bytes);
  if (
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(8, true) !== bytes.byteLength
  )
    throw Error("Invalid assembly");
  const length = view.getUint32(12, true),
    offset = 28 + length;
  const g = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 20, length)),
  );
  const parts = [], weave=microfinish(false), rubber=microfinish(true);
  function attribute(index) {
    const a = g.accessors[index],
      v = g.bufferViews[a.bufferView],
      start = offset + v.byteOffset + (a.byteOffset || 0);
    if (a.type === "SCALAR")
      return new T.BufferAttribute(new Uint16Array(bytes, start, a.count), 1);
    const width = a.componentType === 5122 ? 2 : 1;
    const vector = new Float32Array(3 * a.count);
    for (let i = 0; i < a.count; i++)
      for (let j = 0; j < 3; j++) {
        const pos = start + i * v.byteStride + j * width;
        vector[i * 3 + j] = Math.max(
          -1,
          width === 2
            ? view.getInt16(pos, true) / 32767
            : view.getInt8(pos) / 127,
        );
      }
    return new T.BufferAttribute(vector, 3);
  }
  function walk(id, parent) {
    const n = g.nodes[id],
      matrix = parent
        .clone()
        .multiply(
          new T.Matrix4().compose(
            new T.Vector3(...(n.translation || [0, 0, 0])),
            new T.Quaternion(...(n.rotation || [0, 0, 0, 1])),
            new T.Vector3(...(n.scale || [1, 1, 1])),
          ),
        );
    for (const child of n.children || []) walk(child, matrix);
    if (n.mesh == null) return;
    for (const p of g.meshes[n.mesh].primitives) {
      const src = g.materials[p.material],
        name = src.name;
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", attribute(p.attributes.POSITION));
      geo.setAttribute("normal", attribute(p.attributes.NORMAL));
      geo.setIndex(attribute(p.indices));
      geo.applyMatrix4(matrix);
      const color = new T.Color().fromArray(
        src.pbrMetallicRoughness.baseColorFactor || [1, 1, 1],
      );

      const Material = name === "ext_paint_primary" ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
      const mat = new Material({
        color,
        side: T.DoubleSide,
        metalness: /rim|titanium|exhaust/.test(name) ? 0.65 : /paint/.test(name) ? 0.32 : 0.06,
        roughness: /paint|visor/.test(name) ? 0.26 : 0.6,
      });
      if ((!aston && n.name === "BODY" && name === "ext_paint_primary") ||
          (aston && n.name==="Bodywork")) graphics(geo,mat,aston);
      if (!aston && name === "indicator_lights") mat.emissive.set(0x27bd7e);
      if (!aston && name==="ext_paint_accent")mat.color.set(0x1b2028);
      if (aston && ["Front wing","Rear wing"].includes(n.name)){
        const pos=geo.attributes.position,tones=[]
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),z=Math.abs(pos.getZ(i))
          const hue=x<0?(z>.89?0x073f42:0x202731):(z>.455?0x112532:0x103734)
          const tint=new T.Color(hue);tones.push(tint.r,tint.g,tint.b)
        }
        geo.setAttribute("color",new T.Float32BufferAttribute(tones,3))
        mat.vertexColors=true;mat.color.set(0xffffff)
      }
      const m = new T.Mesh(geo, mat);
      m.name = n.name + " / " + name;
      mat.name=name;
      if(!aston) {
        if(name==="ext_tyre"){mat.color.set(0x24272b);mat.roughness=.81;mat.metalness=.02}
        if(name==="ext_carbon"){mat.color.set(0x1b2027);mat.roughness=.39;mat.metalness=.24}
        if(name==="ext_tyre"||name==="ext_carbon"){
          const slick=name==="ext_tyre";
          coordinates(geo,slick);
          mat.roughnessMap=mat.map=slick?rubber:weave;
          mat.roughness=slick?.91:.5;
        }
        if(name==="ext_rim"){mat.roughness=.3;mat.metalness=.73}
        if(n.name==="BODY") parts.push(...panels(m,surfaces[name]));
        else parts.push(assignPart(m,piece(id,n.name),true));
        continue;
      }
      let key = "cell",
        axis = [0, 0, 0],
        cover = false;
      const wheel = /^WHEEL_([LR])[FR](?:_|$)/.exec(n.name);
      if (wheel) {
        key = "rubber";
        axis = [0, 0, wheel[1] === "L" ? 0.76 : -0.76];
      } else if (aston) {
        const side = n.name.endsWith("_L") ? 1 : -1;
        if (n.name.startsWith("Suspension_")) {
          key = "arms"; axis = [0, 0, 0.23 * side];
        } else if (n.name.startsWith("Duct_")) {
          key = "brakes"; axis = [0, 0, 0.38 * side];
        } else {
          const [group, travel, remove] = {
            "Halo": ["safety", [0, 1.16, 0], true],
            "Bodywork": ["cell", [0, .68, 0], true],
            "Mirrors": ["cell", [0, .91, 0], true],
            "Front wing": ["aero", [-.48, .06, 0]],
            "Rear wing": ["aero", [.5, .75, 0]],
            "Beam wing": ["aero", [.46, .22, 0]],
            "Sensors": ["electronics", [0, .87, 0], true],
            "Floor vanes": ["aero", [0, -.37, 0]],
            "Cooling outlets": ["cooling", [0, .86, 0], true],
            "Outlet": ["engine", [.25, .09, 0]],
          }[n.name];
          key = group; axis = travel; cover = Boolean(remove);
        }
      }
      m.userData = {
        key,
        home: new T.Vector3(),
        axis: new T.Vector3(...axis),
        cover,
        external: true,
      };
      parts.push(m);
    }
  }
  walk(g.scenes[g.scene].nodes[0], new T.Matrix4().makeRotationY(-Math.PI / 2));
  if (!aston) calibrate(parts);
  return parts;
}

// The original GLB stays immutable. Work in metres on the decoded mesh
// islands before generating any labels, motion LODs or orthographic plates.
// 2025 FIA 10.7–10.8. Fitted widths and camera are illustrative choices.
function calibrate(parts) {
  const extent = new T.Vector3(), center = new T.Vector3();
  for (const mesh of parts) {
    const {id} = mesh.userData, g = mesh.geometry;
    if (id.startsWith("front-")) {
      g.scale(1, 1, 1 / 1.0495);
    } else if (id === "roof") {
      if (mesh.material.name === "ext_carbon") {
        mesh.material.color.set(0xb8fa03);
        mesh.material.roughness=.31;
        mesh.material.metalness=.08;
      }
      g.translate(0,-1.03458,0).scale(.82,.72,.94).translate(.035,1.03458,0);
    } else if (/^(rim|tyre)-/.test(id)) {
      const tire = id.startsWith("tyre"), rear = id.endsWith("r");
      const section = rear ? .455 : .365;
      const width = tire ? section : rear ? .4293 : .3353;
      const diameter = tire ? .720 : .4906;
      g.computeBoundingBox();
      g.boundingBox.getCenter(center);
      g.boundingBox.getSize(extent);
      g.translate(-center.x, -center.y, -center.z)
        .scale(diameter / extent.x, diameter / extent.y, width / extent.z)
        .translate(rear ? 1.784 : -1.784, .360, Math.sign(center.z) * (.965 - section/2));
    }
  }
}

// Anchor each leader on a real projected mesh vertex. Sort along each margin
// and assign disjoint rows, even when the projected geometry overlaps.
export function annotate(svg, parts, camera, selected) {
  const w = svg.clientWidth,
    h = svg.clientHeight;
  svg.replaceChildren();
  function add(tag, props) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
    svg.append(el);
    return el;
  }
  const points = new Map(),
    p = new T.Vector3();
  // In the guided view, prefer an internal assembly over a duct or outlet.
  const candidates = [...parts].sort((a,b)=>Number(!!a.userData.external)-Number(!!b.userData.external));
  for (const m of candidates) {
    const k = m.userData.key;
    if (!m.visible || points.has(k) || k!==selected) continue;
    const a = m.geometry.getAttribute("position");
    p.fromBufferAttribute(a, Math.floor(a.count / 2))
      .applyMatrix4(m.matrixWorld)
      .project(camera);
    const x = (w * (1 + p.x)) / 2,
      y = (h * (1 - p.y)) / 2;
    if (x > 0 && x < w && y > 0 && y < h) points.set(k, { x, y, k });
  }
  const names = {
    rubber: "Tire",
    arms: "Arms",
    brakes: "Brake",
    safety: "Safety",
    drive: "Drive",
    energy: "ERS",
    aero: "Aero",
    cell: "Cell",
    cooling: "Cooling",
    engine: "Engine",
    electronics: "Control",
  };
  const font = Math.max(12,Math.min(17,w*.013));
  const margin=font*4.7;
  for (const left of [true, false]) {
    const items = [...points.values()]
      .filter((p) => p.x < w / 2 === left)
      .sort((a, b) => a.y - b.y);
    items.forEach(({ x, y, k }, i) => {
      const color = k === selected ? "#ffb547" : "#cbebff";
      const line = ((i + 1) * h) / (items.length + 1),
        tx = left ? 5 : w - 5,
        ex = left ? margin : w - margin;
      add("polyline", {
        points: [x, y, ex, line, tx, line].join(" "),
        stroke: color, "stroke-width": selected===k ? 2 : 1,
        fill: "none",
      });
      add("circle", { cx: x, cy: y, r: selected===k ? 5 : 2.6, fill: color });
      add("text", {
        x: tx,
        y: line - 4,
        fill: color,
        "text-anchor": left ? "start" : "end",
        "font-size": font, "font-weight": selected===k ? "700" : "500",
        "paint-order":"stroke",stroke:"#101720","stroke-width":3,
        "font-family": "monospace",
      }).textContent = names[k];
    });
  }
}
