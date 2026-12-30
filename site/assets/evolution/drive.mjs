// Independent teaching geometry. Shafts run along X and the rear axle along Z.
// World space is metres. A 135 mm illustrative shaft spacing fixes the gear
// module. Cylinder bore and the rear wheels use the same scale as the car.
import * as T from "../three.module.min.js";
import { teeth, ratio, finalDrive } from "./driveline.mjs";
import { engineStudy } from "./crank.mjs";

const TAU = 2 * Math.PI;
function gearGeometry(n) {
  // Constant tooth pitch, matching pitch circles. Simplified flanks.
  const path = new T.Shape(),
    r = 0.012 * n;
  for (let i = 0; i < n; i++) {
    for (const [u, h] of [
      [-0.49, -0.021],
      [-0.32, -0.021],
      [-0.16, 0.019],
      [0.16, 0.019],
      [0.32, -0.021],
    ]) {
      const a = ((i + u) * TAU) / n;
      path[i === 0 && u === -0.49 ? "moveTo" : "lineTo"]((r + h) * Math.cos(a), (r + h) * Math.sin(a));
    }
  }
  path.closePath();
  const hole = new T.Path();
  hole.absarc(0, 0, 0.076, 0, TAU, true);
  path.holes.push(hole);
  for (let i = 0; i < 7; i++) {
    const cut = new T.Path(),
      a = (i * TAU) / 7,
      d = (r + 0.05) / 2;
    cut.absarc(d * Math.cos(a), d * Math.sin(a), Math.max(0.011, (r - 0.134) * 0.27), 0, TAU, true);
    path.holes.push(cut);
  }
  return new T.ExtrudeGeometry(path, { depth: 0.097, bevelEnabled: false, curveSegments: 5 }).center();
}

export function gearbox() {
  const rig = new T.Group(),
    pairs = [],
    cells = [],
    leads = [];
  const material = (color, metalness = 0.68, roughness = 0.33) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const steel = material(0xa6b7c9),
    gunmetal = material(0x445467),
    black = material(0x192231),
    rotor = material(0xcd7143),
    rubber = material(0x1a1e26, 0.02, 0.78),
    gold = material(0xffaf32, 0.45),
    charged = material(0x22d4da, 0.25),
    silver = material(0xe9f1ff, 0.46);
  const cyan = new T.MeshBasicMaterial({ color: 0x64f9ff }),
    amber = new T.MeshBasicMaterial({ color: 0xffc258 });
  const group = (base, x = 0, y = 0, z = 0) => {
    const item = new T.Group();
    item.position.set(x, y, z);
    base.add(item);
    return item;
  };
  function mesh(base, g, m, x, y, z) {
    const item = new T.Mesh(g, m);
    item.position.set(x, y, z);
    base.add(item);
    return item;
  }
  const box = (b, m, x, y, z, w, h, d) => mesh(b, new T.BoxGeometry(w, h, d), m, x, y, z);
  function cyl(b, m, x, y, z, r, len, axis = "x", segments = 36) {
    const item = mesh(b, new T.CylinderGeometry(r, r, len, segments), m, x, y, z);
    if (axis === "x") item.rotation.z = Math.PI / 2;
    if (axis === "z") item.rotation.x = Math.PI / 2;
    return item;
  }
  function ring(b, m, x, y, z, r, w, axis = "x") {
    const item = mesh(b, new T.TorusGeometry(r, w, 8, 64), m, x, y, z);
    if (axis === "x") item.rotation.y = Math.PI / 2;
    return item;
  }
  const unit = .135 / .6, halfTrack = (.965 - .455 / 2) / unit;
  const frame = group(rig, .25, .36 - .92 * unit, 0);
  frame.scale.setScalar(unit);
  const rack = group(frame);
  const engine = engineStudy();
  // Put the flywheel face on the K coupling. Bore in the engine study is .606.
  const engineScale = .080 / (.606 * unit);
  engine.rig.name = "V6 block";
  engine.rig.scale.setScalar(engineScale);
  const engineX = -1.203 - 1.685 * engineScale;
  engine.rig.position.set(engineX, .32, -.3);
  rack.add(engine.rig);
  const cradle = group(rack, 0, .32, -.3);
  const input = group(rack, 0, .32, -.3),
    output = group(cradle, 0, 0, .6);
  input.name="Input shaft";
  output.name="Output shaft";
  // Pan, machined rails and ribs leave the rods visible above the sump.
  box(rack, gunmetal, engineX, .023, -.3, 1.84, .14, .66);
  for (const sign of [-1,1]) {
    box(rack, steel, engineX, .1, -.3+sign*.34, 1.91,.053,.056);
    for(let i=0;i<8;i++) {
      const x=engineX-.84+i*.24;
      box(rack, black, x,.028,-.3+sign*.34,.046,.12,.047);
      cyl(rack, silver, x,.14,-.3+sign*.34,.021,.037,"y",6);
    }
  }
  cyl(input, steel, 0.06, 0, 0, 0.073, 2.56);
  cyl(output, gunmetal, 0.612, 0, 0, 0.074, 2.35);
  // Cutaway representation of the K and its crank coupling.
  cyl(input, gunmetal, -1.015, 0, 0, 0.173, 0.34);
  for (let i = 0; i < 12; i++) {
    const stator = group(rack, -1.015, 0.32, -0.3);
    stator.rotation.x = (TAU * i) / 12;
    box(stator, rotor, 0, 0.225, 0, 0.259, 0.084, 0.088);
    for (const x of [-0.102, 0, 0.102]) box(stator, charged, x, 0.228, 0, 0.024, 0.094, 0.093);
  }
  for (const x of [-1.183, -0.848]) ring(rack, steel, x, 0.32, -0.3, 0.241, 0.027);
  // Alternating plates of the engaged multi-plate clutch.
  for (let j = 0; j < 7; j++) cyl(input, j % 2 ? black : steel, -0.786 + 0.037 * j, 0, 0, 0.208, 0.031);
  for (let j = 0; j < 6; j++) {
    const a = (TAU * j) / 6;
    cyl(input, rotor, -0.675, 0.203 * Math.cos(a), 0.203 * Math.sin(a), 0.016, 0.269);
  }
  // The free gears mesh continuously. Only the selected dog sleeve transmits torque.
  const xFor = (i) => -0.426 + i * 0.234;
  for (let i = 0; i < 8; i++) {
    const x = xFor(i),
      n = teeth[i],
      free = group(cradle, x, 0, 0.6);
    const a = mesh(input, gearGeometry(n), steel, x, 0, 0);
    const b = mesh(free, gearGeometry(50 - n), gunmetal, 0, 0, 0);
    a.rotation.y = b.rotation.y = Math.PI / 2;
    cyl(input, gunmetal, x, 0, 0, 0.095, 0.131);
    cyl(free, steel, 0, 0, 0, 0.095, 0.125);
    const collar = cyl(output, steel, x + 0.097, 0, 0, 0.117, 0.054);
    pairs.push({ a, b, free, collar });
  }
  // The non-rotating fork travels to the selected dog clutch. Its rail
  // moves with the cutaway cradle when the shafts return to the stack.
  cyl(cradle,steel,.43,.402,.60,.021,2.21);
  const fork=group(cradle,0,0,.6);
  fork.name="Selector fork";
  cyl(fork,gold,0,.402,0,.044,.08);
  box(fork,rotor,0,.27,0,.035,.24,.041);
  const saddle=mesh(fork,new T.TorusGeometry(.135,.018,8,24,Math.PI),gold,0,0,0);
  saddle.rotation.y=Math.PI/2;
  // Schematic final drive and open differential. Both shafts turn equally on the stand.
  // A 36:8 reduction is consistent with the stand’s 4.5 final drive.
  cyl(output, rotor, 1.491, 0, 0, .094, .154, "x", 8);
  const rear = group(frame, 1.83, .92, 0);
  rear.name="Rear axle";
  cyl(rear, steel, 0, 0, 0, .061, 2 * (halfTrack - .51), "z");
  cyl(rear, gunmetal, 0, 0, 0, .19, .51, "z", 10);
  const crown = group(rear);
  cyl(crown, steel, 0, 0, .131, .34, .076, "z");
  for (let i = 0; i < 36; i++) {
    const tooth = group(crown, 0, 0, .115);
    tooth.rotation.z = (i * TAU) / 36;
    box(tooth, rotor, 0, .335, 0, .039, .056, .081);
  }
  for (const s of [-1, 1]) {
    cyl(rear, black, 0, 0, 0.34 * s, 0.15, 0.105, "z");
    for (let i = 0; i < 5; i++)
      cyl(rear, gunmetal, 0, 0, s * (0.44 + i * 0.033), 0.126 - 0.008 * i, 0.026, "z");
    // Outboard CV bell with a six-bolt flange and protective gaiter.
    const joint=group(rear,0,0,(halfTrack-1.15)*s);
    cyl(joint,steel,0,0,0,.154,.064,"z",24).name="CV flange";
    for(let i=0;i<6;i++){
      const a=TAU*i/6;
      cyl(joint,rotor,.113*Math.cos(a),.113*Math.sin(a),-.039*s,.019,.018,"z",6);
      cyl(joint,i%2?black:gunmetal,0,0,(-.183+.025*i)*s,.082+i*.009,.023,"z",20);
    }
    cyl(joint,gunmetal,0,0,.216*s,.162,.41,"z");
    // The inboard face of the wheel carries the hub and vented carbon disc.
    cyl(joint,black,0,0,.136*s,.140/unit,.105,"z",52);
    ring(joint,steel,0,0,.074*s,.34,.027,"z");
    for(let i=0;i<12;i++){
      const angle=i*TAU/12;
      cyl(joint,steel,.255*Math.cos(angle),.255*Math.sin(angle),.062*s,.028,.055,"z",6);
    }
    const wheel = group(rear, 0, 0, halfTrack * s);
    wheel.name = s>0 ? "Left rear" : "Right rear";
    const d=.720/(unit*1.122);
    wheel.scale.set(d,d,.455/(unit*.472));
    const profile = [
      [0.34, -0.231],
      [0.418, -0.236],
      [0.5, -0.223],
      [0.548, -0.196],
      [0.559, -0.148],
      [0.561, 0],
      [0.559, 0.148],
      [0.548, 0.196],
      [0.5, 0.223],
      [0.418, 0.236],
      [0.34, 0.231],
      [0.34, -0.231],
    ];
    mesh(
      wheel,
      new T.LatheGeometry(
        profile.map(([r, v]) => new T.Vector2(r, v)),
        72,
      ),
      rubber,
      0,
      0,
      0,
    ).rotation.x = Math.PI / 2;
    cyl(wheel, black, 0, 0, 0, 0.358, 0.312, "z");
    cyl(wheel, gunmetal, 0, 0, s * 0.17, 0.292, 0.039, "z");
    for (let i = 0; i < 10; i++) {
      const spoke = group(wheel);
      spoke.rotation.z = (i * TAU) / 10;
      box(spoke, steel, 0, 0.201, 0.201 * s, 0.031, 0.255, 0.043);
    }
    for (const face of [-1, 1]) {
      ring(wheel, steel, 0, 0, 0.226 * face, 0.347, 0.014, "z");
      ring(wheel, gold, 0, 0, 0.24 * face, 0.445, 0.006, "z");
      for (const start of [0.28, 3.42])
        mesh(
          wheel,
          new T.TorusGeometry(0.48, 0.011, 5, 32, 1.02),
          gold,
          0,
          0,
          0.241 * face,
        ).rotation.z = start;
    }
    cyl(wheel, black, 0, 0, 0.215 * s, 0.12, 0.057, "z");
    cyl(wheel, rotor, 0, 0, 0.251 * s, 0.079, 0.043, "z", 6);
  }
  // Place the energy store ahead of the engine and route both conductors
  // round its side. The ten cells represent increments of available charge.
  const store=group(rack,-4.73,.03,-.3);
  store.name="Energy store";
  box(store,black,0,0,0,1.94,.15,1.62);
  for (const s of [-1,1]) {
    box(store,gunmetal,0,.204,s*.784,1.94,.372,.07);
    box(store,steel,0,.4,s*.784,1.94,.037,.077);
    box(store,gunmetal,s*.932,.204,0,.076,.372,1.51);
  }
  for (let i=0;i<10;i++) {
    const x=-.79+i*.176;
    box(store,gunmetal,x,.2,0,.168,.32,1.49);
    cells.push(box(store,charged,x,.37,0,.146,.042,1.16));
    for (const z of [-.65,.65]) cyl(store,steel,x,.37,z,.031,.04,"y",8);
  }
  for (const side of [-1,1]) {
    box(store,rotor,0,.39,.65*side,1.59,.018,.031);
    box(store,steel,.966,.17,.65*side,.426,.038,.08);
  }
  const inverter=group(rack,-3.484,.244,-.3);
  box(inverter,gunmetal,0,0,0,.485,.378,1.39);
  for (let i=0;i<8;i++) box(inverter,steel,-.203+i*.058,.208,0,.027,.07,1.29);
  const insulation=material(0xff6925,.22,.43);
  function conductor(offset) {
    const cable = new T.CatmullRomCurve3([
      [-3.53+offset,.25,.371],[-3.513+offset,.274,.643+offset],
      [-3.18,.29,.78+offset],[-1.64,.294,.78+offset],
      [-1.118+offset,.31,.58],[-1.014+offset,.32,-.063],
    ].map((v) => new T.Vector3(...v)));
    mesh(rack,new T.TubeGeometry(cable,40,.032,8,false),insulation,0,0,0);
    cyl(rack, black, -3.53+offset,.25,.417,.055,.098,"z");
    cyl(rack, black, -1.014+offset,.32,-.009,.051,.094,"z");
    return cable;
  }
  const cable=conductor(0);
  conductor(.096);
  for (let i=0;i<6;i++) leads.push(mesh(rack,new T.SphereGeometry(.052,12,8),cyan,0,0,0));
  const path=[];
  for(let i=0;i<17;i++) path.push(mesh(frame,new T.ConeGeometry(.049,.12,9),amber,0,0,0));
  const waypoints = [
    [engineX, .98, -.3], [-1.02, .32, -.3], [-4.73,.42,-.3],
    [-.67,.32,-.3], [0,.92,0], [1.83,.92,0], [1.83,.92,1.36]
  ];
  // Fit the projected assembly, including both wheel shoulders. Use a fixed
  // envelope so shifts and individual moving parts cannot move the camera.
  const hull=[];
  const anchor=(x,y,z)=>new T.Vector3(x,y,z).multiplyScalar(unit).add(frame.position);
  for (const s of [-1,1]) {
    for (const face of [-1,1]) for (let i=0;i<24;i++) {
      const t=i*TAU/24;
      hull.push(anchor(1.83+1.6*Math.cos(t),.92+1.6*Math.sin(t),s*halfTrack+face*.2275/unit));
    }
    for (const x of [-5.70,-3.23]) for (const y of [-.05,1.06])
      hull.push(anchor(x,y,-.3+s*1.12));
    for (const x of [-3.18,-1.2]) for (const y of [-.05,1.91])
      hull.push(anchor(x,y,-.3+s*1.33));
  }
  const extent=new T.Box3(), vertex=new T.Vector3();
  function fit(camera, aspect, zoom) {
    camera.updateMatrixWorld();
    extent.makeEmpty();
    for (const v of hull) extent.expandByPoint(vertex.copy(v).applyMatrix4(camera.matrixWorldInverse));
    const c=extent.getCenter(vertex);
    const h=Math.max((extent.max.x-extent.min.x)*.55/aspect,(extent.max.y-extent.min.y)*.645)/zoom;
    const y=c.y-.02*h;
    camera.left=c.x-h*aspect;
    camera.right=c.x+h*aspect;
    camera.bottom=y-h;
    camera.top=y+h;
    camera.updateProjectionMatrix();
  }
  const marker = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3();
  let line, lineId;
  function update({ p, turns, axle, chargeFlow, station, stacked }) {
    const index = p.gear - 1;
    // The regulation layout places the secondary shaft above the primary.
    // In the open cutaway, swing it toward the viewer to expose the mesh.
    const tilt = stacked ? Math.PI / 2 : 0;
    cradle.rotation.x = -tilt;
    // Swing about the output axis. The crown, differential and both tires
    // stay on the axle centreline in either layout.
    rack.position.set(0,stacked ? 0 : .6,stacked ? .3 : -.3);
    engine.update((turns * 360) / TAU, true, false, p.mode!=="brake");
    fork.position.x=xFor(index)+.073;
    input.rotation.x = turns;
    output.rotation.x = -axle * finalDrive + tilt;
    rear.rotation.z = axle;
    pairs.forEach(({ a, b, free, collar }, i) => {
      const active = i === index;
      a.material = active ? gold : steel;
      b.material = active ? gold : gunmetal;
      free.rotation.x = -(turns + tilt) / ratio(i + 1) + Math.PI / (50 - teeth[i]);
      collar.material = active ? gold : steel;
      collar.position.x = xFor(i) + (active ? 0.073 : 0.111);
    });
    for (let i = 0; i < cells.length; i++)
      cells[i].material = i < Math.round(p.stored / 100) ? charged : black;
    leads.forEach((d, i) => {
      d.visible = !!p.k;
      cable.getPointAt((((chargeFlow + i / leads.length) % 1) + 1) % 1, d.position);
    });
    const reverse = p.power < 0,
      x = xFor(index),
      start = reverse ? -1.03 : engineX - .27;
    marker.set(...waypoints[station]);
    if (station<4) marker.add(rack.position);
    if (station===4) marker.x=x;
    marker.multiplyScalar(unit).add(frame.position);
    const nextLine = index + 8*Number(reverse) + 16*Number(stacked);
    if (lineId !== nextLine) {
      lineId = nextLine;
      const marks = stacked
        ? [[start,.32,.51],[x,.32,.51],[x,.92,.51],[1.83,.92,.51],[1.83,.92,0]]
        : [[start,1.49,-.6],[x,1.49,-.6],[x,1.49,0],[1.83,1.49,0],[1.83,1.24,0]];
      line = new T.CurvePath();
      for (let i = 1; i < marks.length; i++)
        line.add(new T.LineCurve3(new T.Vector3(...marks[i - 1]), new T.Vector3(...marks[i])));
    }
    path.forEach((d, i) => {
      d.visible = p.power !== 0;
      d.material = reverse ? cyan : amber;
      if (i < 11) {
        const t = (axle * 0.39 + i / 11) % 1,
          u = reverse ? 1 - t : t;
        line.getPoint(u, d.position);
        line.getTangent(u, dir);
      } else {
        const s = i < 14 ? 1 : -1,
          t = (axle * 1.2 + ((i - 11) % 3) / 3) % 1;
        d.position.set(
          1.83,
          rear.position.y + 0.36,
          rear.position.z + s * (0.34 + (reverse ? 1 - t : t) * (halfTrack-1.51)),
        );
        dir.set(0, 0, s);
      }
      d.quaternion.setFromUnitVectors(up, reverse ? dir.negate() : dir);
    });
  }
  return {
    rig,
    update,
    marker,
    fit,
    dispose() {
      rack.remove(engine.rig);
      engine.dispose();
      const materials = new Set([charged, cyan, amber, black, gold, rotor, silver]);
      rig.traverse((m) => {
        if (m.geometry) {
          m.geometry.dispose();
          materials.add(m.material);
        }
      });
      for (const m of materials) m.dispose();
    },
  };
}
