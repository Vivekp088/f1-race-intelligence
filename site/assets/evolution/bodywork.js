// Reader specific to the offline-validated, quantized formula.glb. No external buffers.
import * as T from "../three.module.min.js";
import { graphics } from "./detailing.js";
export async function bodywork(aston = false) {
  const response = await fetch(new URL(aston ? "amr23.glb" : "formula.glb", import.meta.url));
  if (!response.ok) throw Error("Missing assembly");
  const bytes = await response.arrayBuffer(),
    view = new DataView(bytes);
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
  const parts = [];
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

      const mat = new T.MeshStandardMaterial({
        color,
        side: T.DoubleSide,
        metalness: /rim|titanium|exhaust/.test(name) ? 0.65 : /paint/.test(name) ? 0.32 : 0.06,
        roughness: /paint|visor/.test(name) ? 0.26 : 0.6,
      });
      if (!aston && n.name === "BODY" && name === "ext_paint_primary") {
        // Papaya shoulder above a carbon sweep, applied to the mesh in model space.
        const pos=geo.attributes.position;
        const tones=new Float32Array(pos.count*3);
        const carbon=new T.Color(0x171a21), papaya=new T.Color(0xff7800);
        const tint=new T.Color();
        for(let i=0;i<pos.count;i++) {
          const x=pos.getX(i), y=pos.getY(i), z=Math.abs(pos.getZ(i));
          const sweep=y-.25-.095*Math.max(0,x+.45);
          const black=(z>.20 && x>-.98 && sweep<0) || (x>-.24 && y>.84) || (x< -1.38 && z<.05);
          tint.copy(black?carbon:papaya).toArray(tones,i*3);
        }
        geo.setAttribute("color",new T.BufferAttribute(tones,3));
        mat.vertexColors=true;
        mat.color.set(0xffffff);
      }
      if (!aston && name === "indicator_lights") mat.emissive.set(0x27bd7e);
      if (aston && n.name==="Bodywork") {
        // Distinguish the exposed carbon floor from the upper shell.
        const pos=geo.attributes.position;
        const tones=[];
        for(let i=0;i<pos.count;i++) {
          const y=pos.getY(i),x=pos.getX(i),z=Math.abs(pos.getZ(i));
          const factor=Math.max(0,Math.min(1,(y-.251)/.067));
          const tint=new T.Color(0x202731).lerp(color,factor);
          if (z>.29 && x>-.85 && x<1.6){
            const seam=y-.302-.028*(x+.25);
            if(Math.abs(seam)<.018)tint.lerp(new T.Color(0xc9eb39),1-Math.abs(seam)/.018);
          }
          tones.push(tint.r,tint.g,tint.b);
        }
        geo.setAttribute("color",new T.Float32BufferAttribute(tones,3));
        mat.vertexColors=true;
        mat.color.set(0xffffff);
      }
      if (mat.vertexColors) graphics(geo,mat,aston);
      const m = new T.Mesh(geo, mat);
      m.name = n.name + " / " + name;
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
      } else if (n.name.startsWith("SUSP_")) {
        key = "arms";
        axis = [0, 0, n.name.endsWith("LF") ? 0.32 : -0.32];
      } else if (n.name === "WING_REAR_DRS") {
        key = "aero";
        axis = [0.58, 0.78, 0];
      } else if (n.name === "HALO_PILLAR") {
        key = "safety";
        axis = [0, 0.66, 0];
      } else if (n.name === "COCKPIT_DETAIL" || name === "int_cockpit") {
        axis = [0, 0.12, 0];
      } else if (n.name !== "BODY" || name === "ext_clearled_security") {
        key = "electronics";
        axis = [-0.12, 0.54, 0];
      } else if (name.includes("exhaust")) {
        key = "engine";
        axis = [0, 0.26, 0];
      } else if (name.includes("carbon")) {
        cover = true;
        axis = [0, -0.41, 0];
      } else {
        key = "aero";
        cover = true;
        axis = [0, 0.95, 0];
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
  return parts;
}

// Anchor each leader on a real projected mesh vertex. Sort along each margin
// and assign disjoint rows, even when the projected geometry overlaps.
export function annotate(svg, parts, camera, selected, anatomy = false) {
  const w = svg.clientWidth,
    h = svg.clientHeight;
  svg.replaceChildren();
  function add(tag, props) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
    svg.append(el);
    return el;
  }
  if (!anatomy) add("path", {
    d: "M0 " + h / 2 + "h" + w + " M" + w / 2 + " 0v" + h,
    stroke: "#7399b7",
    "stroke-dasharray": "8 5",
  });
  const points = new Map(),
    p = new T.Vector3();
  // In the guided view, prefer an internal assembly over a duct or outlet.
  const candidates = anatomy ? [...parts].sort((a,b)=>Number(!!a.userData.external)-Number(!!b.userData.external)) : parts;
  for (const m of candidates) {
    const k = m.userData.key;
    if (!m.visible || points.has(k) || anatomy && w<610 && k!==selected) continue;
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
