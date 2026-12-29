// Independent geometry in arbitrary model units. The crank runs along X.
// The first near cylinder is at TDC at zero. There is no combustion solver.
import * as T from "../three.module.min.js";
export function engineStudy() {
  const rig = new T.Group(),
    mechanics = [],
    wraps = [],
    bankFar = [],
    shafts = [];
  const steel = 0x96a4b2,
    dark = 0x26394e,
    gold = 0xffab33,
    teal = 0x16ced6,
    hot = 0xfe6353;
  const paint = new Map();
  function group(parent, x = 0, y = 0, z = 0) {
    const o = new T.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function solid(target, g, c, x, y, z) {
    if (!paint.has(c))
      paint.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          metalness: 0.47,
          roughness: 0.29,
          side: T.DoubleSide,
        }),
      );
    const m = new T.Mesh(g, paint.get(c));
    m.position.set(x, y, z);
    target.add(m);
    return m;
  }
  function drum(target, c, x, y, z, r, length, axis = false, n = 32) {
    const m = solid(
      target,
      new T.CylinderGeometry(r, r, length, n),
      c,
      x,
      y,
      z,
    );
    if (axis) m.rotation.z = Math.PI / 2;
    return m;
  }
  function block(target, c, x, y, z, w, h, d) {
    return solid(target, new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  const crank = group(rig),
    R = 0.29,
    L = 1.04;
  rig.position.y = -0.29;
  for (const end of [-1, 1]) {
    drum(crank, steel, end * 1.46, 0, 0, 0.116, 0.36, true);
    drum(
      crank,
      dark,
      end * 1.59,
      0,
      0,
      end === 1 ? 0.44 : 0.26,
      0.12,
      true,
      56,
    );
    drum(crank, steel, end * 1.66, 0, 0, 0.21, 0.05, true);
    for (let n = 0; n < 8; n++)
      drum(
        crank,
        gold,
        end * 1.695,
        0.158 * Math.sin((n * Math.PI) / 4),
        0.158 * Math.cos((n * Math.PI) / 4),
        0.026,
        0.036,
        true,
        6,
      );
  }
  for (const side of [-1, 1]) {
    const bank = group(rig);
    if (side < 0) bankFar.push(bank);
    bank.rotation.x = (side * Math.PI) / 4;
    for (const direction of [-1, 1]) {
      const shaft = group(bank, 0, 1.99, direction * 0.116);
      shafts.push(shaft);
      drum(shaft, steel, 0, 0, 0, 0.049, 2.91, true);
      drum(shaft, dark, -1.5, 0, 0, 0.112, 0.08, true, 28);
      for (let i = 0; i < 3; i++)
        drum(
          shaft,
          steel,
          (i - 1) * 0.96 + side * 0.053,
          0.028 * Math.sin(i * 2.1),
          0.028 * Math.cos(i * 2.1),
          0.082,
          0.108,
          true,
          24,
        );
    }
  }
  for (let i = 0; i < 3; i++) {
    const offset = (i - 1) * 0.96,
      angle = (i * 2 * Math.PI) / 3;
    const throwArm = group(crank, offset);
    throwArm.rotation.x = angle + Math.PI / 4;
    drum(throwArm, gold, 0, R, 0, 0.073, 0.47, true);
    for (const side of [-1, 1]) {
      block(throwArm, dark, side * 0.224, 0, 0, 0.09, 0.72, 0.2);
      drum(throwArm, steel, side * 0.224, -0.181, 0, 0.195, 0.091, true);
      drum(throwArm, steel, side * 0.224, R, 0, 0.111, 0.103, true);
      drum(throwArm, steel, side * 0.377, 0, 0, 0.111, 0.235, true);
      const x = offset + side * 0.096,
        bank = group(rig, x);
      if (side < 0) bankFar.push(bank);
      bank.rotation.x = (side * Math.PI) / 4;
      const piston = group(bank),
        rod = group(bank);
      drum(piston, steel, 0, 0.028, 0, 0.264, 0.294);
      drum(piston, gold, 0, 0, 0, 0.066, 0.573, true);
      for (const y of [0.072, 0.106, 0.14])
        drum(piston, dark, 0, y, 0, 0.269, 0.017);
      drum(
        piston,
        i === 0 && side === 1 ? gold : steel,
        0,
        0.171,
        0,
        0.26,
        0.028,
      );
      block(rod, steel, 0, L / 2, 0, 0.092, L, 0.102);
      for (const z of [-0.05, 0.05])
        block(rod, dark, 0, L / 2, z, 0.105, L - 0.16, 0.018);
      for (const y of [0, L]) {
        drum(rod, steel, 0, y, 0, y ? 0.09 : 0.145, 0.15, true);
        drum(rod, gold, 0, y, 0, y ? 0.051 : 0.095, 0.158, true);
      }
      for (const [start, length, show] of [
        [Math.PI / 2, Math.PI, true],
        [-Math.PI / 2, Math.PI, false],
      ]) {
        const part = group(bank);
        for (const [y, r, h, c] of [
          [1.08, 0.303, 0.94, dark],
          [0.61, 0.316, 0.054, steel],
          [1.548, 0.315, 0.055, steel],
          [1.49, 0.305, 0.014, teal],
        ]) {
          solid(
            part,
            new T.CylinderGeometry(r, r, h, 36, 1, true, start, length),
            c,
            0,
            y,
            0,
          );
        }
        if (!show) wraps.push(part);
      }
      const valves = [-1, 1].map((dir) => {
        const stem = group(bank, 0, 0, dir * 0.116);
        drum(stem, steel, 0, 0.158, 0, 0.024, 0.314);
        drum(stem, dir < 0 ? teal : hot, 0, 0, 0, 0.094, 0.034);
        for (let n = 0; n < 5; n++)
          drum(stem, dark, 0, 0.11 + 0.03 * n, 0, 0.059, 0.014);
        return stem;
      });
      const phase =
        angle + (side < 0 ? Math.PI / 2 : 0) + (i === 1 ? 2 * Math.PI : 0);
      mechanics.push((t) => {
        const u = t + phase,
          y = R * Math.cos(u),
          z = R * Math.sin(u);
        rod.position.set(0, y, z);
        rod.rotation.x = -Math.asin(z / L);
        piston.position.y = y + Math.sqrt(L * L - z * z);
        const cycle = (u / Math.PI) % 4;
        valves[0].position.y =
          1.58 - (cycle < 1 ? 0.128 * Math.sin(cycle * Math.PI) : 0);
        valves[1].position.y =
          1.58 - (cycle > 3 ? 0.128 * Math.sin((cycle - 3) * Math.PI) : 0);
      });
    }
  }
  return {
    rig,
    update(deg, cut, single) {
      const t = (deg * Math.PI) / 180;
      crank.rotation.x = t;
      for (const shaft of shafts) shaft.rotation.x = t / 2;
      for (const part of wraps) part.visible = !cut;
      for (const part of bankFar) part.visible = !single;
      for (const update of mechanics) update(t);
    },
    dispose() {
      rig.traverse((m) => m.geometry?.dispose());
      for (const m of paint.values()) m.dispose();
    },
  };
}
