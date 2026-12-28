// Effective coefficients describe a whole illustrative setup. Positive load is down.
export const base = {
  speed: 30,
  density: 1.2,
  area: 1.5,
  cd: 0.88,
  cl: 3.3,
  front: 45,
  rear: 50,
  gap: 40,
  yaw: 0,
  station: 3.05,
  straight: false,
  belt: true,
};
export function force(p) {
  for (const [key, min, max] of [
    ["speed", 0, 125],
    ["density", 0.7, 1.5],
    ["area", 0.5, 3],
    ["cd", 0, 2],
    ["cl", 0, 6],
    ["front", 0, 100],
    ["rear", 0, 100],
    ["gap", 10, 100],
    ["yaw", -8, 8],
    ["station", 2.75, 3.8],
  ]) {
    if (!Number.isFinite(p[key]) || p[key] < min || p[key] > max)
      throw RangeError(key);
  }
  const q = 0.5 * p.density * p.speed ** 2;
  const f = (p.front / 100) * (p.straight ? 0.62 : 1),
    r = (p.rear / 100) * (p.straight ? 0.32 : 1);
  const floor =
    (0.68 + 0.32 * Math.exp(-(((p.gap - 35) / 27) ** 2))) * (p.belt ? 1 : 0.88);
  const scale = q * p.area * Math.cos((p.yaw * Math.PI) / 180) ** 2;
  const front = scale * p.cl * (0.38 * f + 0.22 * floor),
    rear = scale * p.cl * (0.5 * r + 0.28 * floor);
  const drag =
    scale * p.cd * (0.68 + 0.22 * f * f + 0.42 * r * r + 0.08 * floor);
  return {
    front,
    rear,
    drag,
    load: front + rear,
    balance: front + rear > 0 ? (100 * front) / (front + rear) : null,
    power: (drag * p.speed) / 1000,
    q,
    f,
    r,
    floor,
  };
}
// Schematic normalized speed deficit in the wake plane. Coordinates in model meters.
export function section(p, F = force(p)) {
  const x = p.station - 2.5,
    spread = 0.31 + 0.15 * x,
    drift = Math.tan((p.yaw * Math.PI) / 180) * p.station;
  const peak = 1 / (1 + 0.62 * x);
  return (z, h) => {
    if (!p.speed) return 0;
    const y = z - drift,
      lobe = (u, v, w, d) =>
        Math.exp(-(((y - u) / w) ** 2 + ((h - v) / d) ** 2));
    return (
      peak *
      ((0.22 + 0.36 * F.r) *
        lobe(0, 1 + 0.11 * x, spread + 0.27, spread * 0.54) +
        0.43 *
          (lobe(0.76, 0.4, spread, 0.32) + lobe(-0.76, 0.4, spread, 0.32)) +
        0.27 * F.floor * lobe(0, 0.26 + 0.14 * x, spread + 0.24, 0.27))
    );
  };
}
export const FIA =
  "https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_c_technical_-_iss_19_-_2026-06-25.pdf";
