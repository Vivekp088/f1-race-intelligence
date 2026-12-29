import * as T from "../three.module.min.js";

// Sectioned tunnel. Hardware uses car model coordinates, never the real test
// section dimensions. The tracer paths are hand-authored, not a CFD result.
export function tunnel() {
  const rig = new T.Group(),
    fan = new T.Group(),
    rake = new T.Group(),
    belt = new T.Group(),
    shroud = new T.Group();
  rig.add(fan, rake, belt, shroud);
  const steel = 0x53667a,
    edge = 0x9faebe,
    dark = 0x17202d,
    cyan = 0x72eeff,
    amber = 0xffb44f;
  const materials = new Map();
  function mesh(parent, g, color, x, y, z) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          metalness: 0.36,
          roughness: 0.48,
          side: T.DoubleSide,
        }),
      );
    const item = new T.Mesh(g, materials.get(color));
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  }
  function box(parent, x, y, z, w, h, d, c) {
    return mesh(parent, new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  function bars(parent, segments, color) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(segments, 3));
    parent.add(new T.LineSegments(g, new T.LineBasicMaterial({ color })));
  }
  // Return plenum, moving road, end drums and inspection rails.
  box(rig, 0, -0.25, 0, 8.8, 0.21, 3.35, dark);
  box(rig, 0, -0.084, 0, 6.8, 0.15, 2.42, 0x303c4c);
  for (const s of [-1, 1]) {
    mesh(
      rig,
      new T.CylinderGeometry(0.109, 0.109, 2.5, 24).rotateX(Math.PI / 2),
      steel,
      3.36 * s,
      -0.116,
      0,
    );
    box(rig, 0, -0.075, s * 1.44, 8.8, 0.125, 0.38, steel);
    box(rig, 0, -0.01, s * 1.29, 8.76, 0.017, 0.022, cyan);
    box(shroud, 0, 1.93, s * 1.47, 8.65, 0.075, 0.09, steel);
    box(shroud, 0, 1.881, s * 1.47, 8.52, 0.025, 0.028, 0xe1f4ff);
    for (const side of [-1, 1])
      box(shroud, s * 3.52, 0.96, side * 1.47, 0.095, 2, 0.095, steel);
  }
  const marks = [];
  for (let k = -18; k < 18; k++)
    for (const s of [-1, 1])
      marks.push(
        k * 0.18,
        -0.004,
        s * 1.09,
        k * 0.18 + 0.087,
        -0.004,
        s * 1.09,
      );
  bars(belt, marks, 0xc3d8f3);
  // Contraction with upstream flow straightener and downstream extractor.
  for (let s of [-1, 1]) {
    box(shroud, s * 3.96, 1.92, 0, 0.91, 0.095, 3.05, steel);
    box(shroud, s * 3.96, 0.958, -1.46, 0.91, 1.9, 0.1, dark);
    box(shroud, s * 4.39, 0.94, 0, 0.05, 1.9, 3.02, dark);
    box(shroud, s * 3.55, 1.92, 0, 0.035, 0.108, 3.06, cyan);
  }
  const honey = [];
  for (let row = 0; row < 18; row++)
    for (let col = 0; col < 28; col++)
      for (let j = 0; j < 3; j++) {
        for (const angle of [j, j + 1])
          honey.push(
            -4.32,
            0.067 + row * 0.1 + 0.055 * Math.cos((angle * Math.PI) / 3),
            -1.32 +
              col * 0.098 +
              0.049 * (row % 2) +
              0.055 * Math.sin((angle * Math.PI) / 3),
          );
      }
  bars(shroud, honey, 0x69879e);
  fan.position.set(4.14, 0.94, 0);
  mesh(
    shroud,
    new T.TorusGeometry(0.87, 0.055, 8, 64).rotateY(Math.PI / 2),
    edge,
    4.13,
    0.94,
    0,
  );
  mesh(
    fan,
    new T.CylinderGeometry(0.2, 0.2, 0.19, 24).rotateZ(Math.PI / 2),
    steel,
    0,
    0,
    0,
  );
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5;
    const g = new T.BoxGeometry(0.04, 0.64, 0.145)
      .rotateY(0.55)
      .translate(0, 0.5, 0)
      .rotateX(a);
    mesh(fan, g, edge, 0, 0, 0);
  }
  // External balance sting, traverse carriage and pressure probe array.
  box(shroud, 0.08, 1.93, 0, 0.14, 0.1, 3, edge);
  box(shroud, 0.08, 1.485, 0, 0.039, 0.81, 0.039, steel);
  box(shroud, 0.08, 1.84, 0, 0.31, 0.17, 0.28, amber);
  box(rake, 0, 1.89, 0, 0.06, 0.05, 2.92, amber);
  for (const s of [-1, 1]) {
    box(rake, 0, 0.964, s * 1.2, 0.03, 1.84, 0.03, edge);
    box(rake, 0, 1.19, s * 1.2, 0.12, 0.23, 0.095, amber);
  }
  const grid = [],
    tubes = [];
  for (let j = 0; j < 9; j++) {
    const y = 0.09 + j * 0.115;
    grid.push(0, y, -1.21, 0, y, 1.21);
    for (let k = -10; k <= 10; k++)
      tubes.push(-0.118, y, 0.11 * k, 0, y, 0.11 * k);
  }
  for (let k = -10; k <= 10; k++)
    grid.push(0, 0.09, k * 0.11, 0, 1.01, k * 0.11);
  bars(rake, grid, edge);
  bars(rake, tubes, amber);

  // Animate one buffer of short streaks. Traces accelerate through the throat
  // and widen above the wheels. Selecting a single plane removes clutter.
  const paths = [];
  for (let side = -5; side <= 5; side++)
    for (let level = 0; level < 6; level++) paths.push([side * 0.221, level]);
  const count = paths.length * 108,
    positions = new Float32Array(count * 6),
    colors = new Float32Array(count * 6);
  const geometry = new T.BufferGeometry();
  for (const [key, arr] of [
    ["position", positions],
    ["color", colors],
  ])
    geometry.setAttribute(
      key,
      new T.BufferAttribute(arr, 3).setUsage(T.DynamicDrawUsage),
    );
  const streaks = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  streaks.frustumCulled = false;
  rig.add(streaks);
  const palette = [amber, cyan, 0x84adff].map((c) => new T.Color(c));
  const hump = (x, center, width) => Math.exp(-(((x - center) / width) ** 2));
  const wakeTexture=new T.CanvasTexture(document.createElement('canvas'));
  wakeTexture.colorSpace=T.SRGBColorSpace;
  const plane=new T.Mesh(new T.PlaneGeometry(2.7,1.6),new T.MeshBasicMaterial({
    map:wakeTexture,side:T.DoubleSide,transparent:true,opacity:.80,depthWrite:false,toneMapped:false
  }));
  plane.material.addEventListener("dispose",()=>wakeTexture.dispose());
  plane.rotation.y=-Math.PI/2;
  rig.add(plane);
  let revision;
  rig.userData.update = (
    time,
    yaw,
    layer,
    distance,
    showRake,
    open,
    rolling,
    state,
  ) => {
    const {p,F,sheet}=state;
    plane.visible=showRake && layer==="wake" && !!sheet;
    plane.position.set(distance+.08,.8,0);
    if(plane.visible && sheet.revision!==revision){
      wakeTexture.image=sheet; wakeTexture.needsUpdate=true;revision=sheet.revision;
    }
    streaks.visible=p.speed>0;
    shroud.visible = !open;
    fan.visible = !open;
    fan.rotation.x = -time * 3;
    belt.position.x = rolling ? time % 0.18 : 0;
    rake.visible = showRake;
    rake.position.x = distance;
    let n = 0;
    const cross = Math.tan((yaw * Math.PI) / 180);
    for (let j = 0; j < paths.length; j++) {
      const [start, l] = paths[j],
        floor = l === 0,
        wake = layer === "wake";
      if (
        (layer==="all" && (j%2===0 || Math.abs(start)>.90) && !floor) ||
        (layer === "floor" && !floor) ||
        (layer === "body" && (floor || Math.abs(start) > 0.66)) ||
        (floor && Math.abs(start) > 0.69)
      )
        continue;
      const tint = palette[floor ? 0 : wake ? 2 : 1];
      const speed = floor ? (1+.31*F.floor) : 1 + l * 0.022;
      for (let i = 0; i < 108; i++) {
        const x = i * 8 / 108 - 4;
        if (wake && x < 1.66) continue;
        for (let k = 0; k < 2; k++) {
          const u = x + (8/108) * k;
          const tail = Math.max(0, u - 1.93);
          const r = Math.abs(start),
            center = hump(r, 0, 0.48),
            wheel = hump(r, 0.83, 0.26);
          const deflect = hump(u, -1.78, 0.67) + hump(u, 1.78, 0.8);
          const z =
            start +
            cross * u * 0.72 +
            start * (0.16 * hump(u, 0, 1.74) + 0.25 * wheel * deflect) +
            0.058 * tail * Math.sin(u * 9 + j * 16 - time * 1.9);
          const rise =
            0.39 * hump(u, -1.52, 1.02) +
            0.85 * hump(u, 0.08, 1.38) +
            (.56+.48*F.r) * hump(u, 2.43, 0.78);
          const y = floor
            ? (.012+p.gap*.0005) + 0.02 * hump(u, -2.65, 0.34) + 0.17 * tail
            : 0.08 +
              0.213 * l +
              (1.16 - 0.146 * l) *
                (rise * (0.47 + 0.62 * center) + wheel * 0.43 * deflect) +
              tail * (0.15 + 0.064 * Math.cos(j * 2 + u * 7 - time * 3));
          positions[n] = u;
          positions[n + 1] = y;
          positions[n + 2] = z;
          const intensity = (floor?.32:.14)+1.4*Math.pow(.5+.5*Math.cos(7*(u-time*speed)+j*3),7);
          colors[n++] = tint.r * intensity;
          colors[n++] = tint.g * intensity;
          colors[n++] = tint.b * intensity;
        }
      }
    }
    geometry.setDrawRange(0, n / 3);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
  };
  return rig;
}
