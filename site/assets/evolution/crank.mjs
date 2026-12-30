// Independent geometry in arbitrary model units. The crank runs along X.
// The first near cylinder is at TDC at zero. There is no combustion solver.
import * as T from "../three.module.min.js";
// 1,600 cm³ over six 80 mm bores. The rod length and valve timing
// are teaching choices. Three shared journals per 2025 §5.2.10 give 90°/150° intervals.
export const strokeMM = 1600000 / (6 * Math.PI * 40 ** 2);
const rad = Math.PI / 180, turn = Math.PI*2;
const indexPhase = (i,side) => (i*120 + (side<0 ? 90 : 0) + (i===1 ? 360 : 0))*rad;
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
  let combusting=true, section=true;
  const crank = group(rig),
    R = .303 * strokeMM / 80,
    L = 1.33 - R;
  crank.name = "Crankshaft";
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
      shaft.name = direction < 0 ? "Intake camshaft" : "Exhaust camshaft";
      for (let i = 0; i < 3; i++) {
        // Point each eccentric downwards at the centre of its valve event.
        const peak = direction < 0 ? Math.PI/2 : 7*Math.PI/2;
        const lobe = Math.PI - (peak - indexPhase(i,side))/2;
        for (const dx of [-.108,.108]) {
          drum(shaft, steel, (i-1)*.96+side*.096+dx,
            .042*Math.cos(lobe), .042*Math.sin(lobe), .085,.089,true,22).name="Cam lobe";
        }
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    const offset = (i - 1) * .96;
    const throwArm = group(crank,offset);
    throwArm.rotation.x=indexPhase(i,1)+Math.PI/4;
    drum(throwArm,gold,0,R,0,.144,.40,true).name="Shared crankpin";
    for (const side of [-1, 1]) {
      const phase=indexPhase(i,side);
      block(throwArm, dark, side * 0.224, 0, 0, 0.09, 0.61, 0.2);
      drum(throwArm, steel, side * 0.224, -0.161, 0, 0.184, 0.091, true);
      drum(throwArm, steel, side * 0.224, R, 0, 0.158, 0.103, true);
      drum(throwArm, steel, side * 0.377, 0, 0, 0.167, 0.235, true);
      const x = offset + side * 0.096,
        bank = group(rig, x);
      if (side < 0) bankFar.push(bank);
      bank.rotation.x = (side * Math.PI) / 4;
      const piston = group(bank),
        rod = group(bank);
      piston.name = "Piston";
      rod.name = "Connecting rod";
      drum(piston, steel, 0, 0.028, 0, 0.292, 0.294);
      drum(piston, gold, 0, 0, 0, 0.066, 0.573, true);
      for (const y of [0.072, 0.106, 0.14])
        drum(piston, dark, 0, y, 0, 0.299, 0.014);
      drum(
        piston,
        i === 0 && side === 1 ? gold : steel,
        0,
        0.171,
        0,
        0.296,
        0.028,
      );
      block(rod, steel, 0, L / 2, 0, 0.092, L, 0.102);
      for (const z of [-0.05, 0.05])
        block(rod, dark, 0, L / 2, z, 0.105, L - 0.16, 0.018);
      for (const y of [0, L]) {
        drum(rod, steel, 0, y, 0, y ? 0.09 : 0.168, 0.15, true);
        drum(rod, gold, 0, y, 0, y ? 0.051 : 0.144, 0.158, true);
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
      // Paired poppets, pneumatic return housings, bucket followers,
      // central plug and offset injector. Four strokes share one crank.
      drum(bank, steel,0,1.71,0,.035,.26,false,10).name="Spark plug";
      drum(bank, dark,0,1.84,0,.046,.10,false,10);
      drum(bank, gold,.199,1.68,0,.030,.255,false,12).name="Injector";
      const valves = [-1, 1].map((dir) => {
        const pair = group(bank, 0, 0, dir * .116);
        for (const dx of [-.108,.108]) {
          drum(pair, steel,dx,.16,0,.019,.32,false,12);
          drum(pair,dir<0?teal:hot,dx,0,0,.091,.023,false,20).name=dir<0?"Inlet valve":"Exhaust valve";
          drum(bank,dark,dx,1.734,dir*.116,.057,.126,false,14);
          drum(bank,steel,dx,1.788,dir*.116,.061,.015,false,14);
          drum(pair,steel,dx,.327,0,.062,.077,false,14);
        }
        return pair;
      });
      const gas = new T.MeshBasicMaterial({color:teal,transparent:true,opacity:.2,depthWrite:false});
      paint.set(gas,gas);
      const charge = new T.Mesh(new T.CylinderGeometry(.293,.293,1,28),gas);
      charge.name="Cylinder charge";
      bank.add(charge);
      mechanics.push((t) => {
        const u = t + phase,
          y = R * Math.cos(u),
          z = R * Math.sin(u);
        rod.position.set(0, y, z);
        rod.rotation.x = -Math.asin(z / L);
        piston.position.y = y + Math.sqrt(L * L - z * z);
        const cycle = ((u % (turn*2)) + turn*2) % (turn*2);
        const lift = (start) => {
          const t=cycle-start;
          return t>=0 && t<=Math.PI ? .085*Math.sin(t)**2 : 0;
        };
        valves[0].position.y=1.564-lift(0);
        valves[1].position.y=1.564-lift(3*Math.PI);
        const crown=piston.position.y+.185;
        charge.position.y=(1.545+crown)/2;
        charge.scale.y=1.545-crown;
        charge.visible=combusting&&section;
        gas.color.set(cycle<turn ? teal : cycle<3*Math.PI ? 0xff8b35 : hot);
        gas.opacity=cycle<turn ? .16+.12*(1-charge.scale.y/.44) :
          cycle<3*Math.PI ? .39-.20*(cycle-turn)/Math.PI : .16;
      });
    }
  }
  return {
    rig,
    update(deg, cut, single, firing=true) {
      combusting=firing; section=cut;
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
