const blue = "#63e1fb",
  amber = "#ffc368",
  red = "#ff756d",
  gray = "#7790a5",
  ink = "#f5f9ff";
const dot = (x, y, r, c = ink) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const line = (x, y, u, v, c, w = 2) =>
  '<path d="M' +
  x +
  " " +
  y +
  "L" +
  u +
  " " +
  v +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '" stroke-linecap="round"/>';
const panel = (name, content) =>
  '<svg role="img" aria-label="' +
  name +
  '" viewBox="0 0 560 274">' +
  content +
  "</svg>";
const path = (pts) =>
  pts.map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" ");
const bounds = (pts) => {
  const x = pts.map((d) => d[0]),
    y = pts.map((d) => d[1]);
  return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
};
export function scene(id, p, R, i) {
  if (!R.map) return benchScene(id, p, R, i);
  const points = R.map,
    n = points.length;
  if (!R.art) {
    const [x, X, y, Y] = bounds(points),
      scale = Math.min(500 / (X - x), 214 / (Y - y)),
      project = ([a, b]) => [
        280 + (a - (x + X) / 2) * scale,
        137 + (b - (y + Y) / 2) * scale,
      ];
    const pts = points.map(project);
    let s =
      '<polygon points="' +
      path(pts) +
      '" fill="none" stroke="#34465d" stroke-width="15" stroke-linejoin="round"/>';
    if (R.edges) {
      R.edges.forEach(
        (e) =>
          (s +=
            '<polygon points="' +
            path(e.map(project)) +
            '" fill="none" stroke="#95a8ba" stroke-width="1"/>'),
      );
      R.alternatives.forEach(
        (e, j) =>
          (s +=
            '<polygon points="' +
            path(e.map(project)) +
            '" fill="none" stroke="' +
            [ink, amber, "#ae98ff", blue][j] +
            '" stroke-width="' +
            (j === p.line ? 3 : 1.5) +
            '" stroke-dasharray="' +
            (j === 0 ? "4 4" : "none") +
            '"/>'),
      );
    } else
      pts.forEach((a, j) => {
        const row = R.rows[j],
          c =
            id === "PWR-02" && row[5] > 0.01
              ? amber
              : row[2] < -0.07
                ? red
                : row[2] > 0.07
                  ? blue
                  : gray;
        s += line(...a, ...pts[(j + 1) % n], c, 5);
      });
    s += dot(...pts[0], 5, "#0e1a26") + dot(...pts[0], 3, ink);
    Object.defineProperty(R, "art", { value: { s, pts } });
  }
  const xy = R.art.pts[i % n];
  return panel(
    "Track and selected station",
    R.art.s +
      dot(...xy, 10, "#0e1a26") +
      dot(...xy, 7) +
      dot(...xy, 4, "#125371"),
  );
}
export function scatter(R) {
  if (!R.scatter) return "";
  const [x, X, y, Y] = bounds(R.scatter);
  const tx = (v) => 55 + (465 * (v - x)) / (X - x || 1),
    ty = (v) => 214 - (170 * (v - y)) / (Y - y || 1);
  const label = (u, v, s) =>
    '<text x="' +
    u +
    '" y="' +
    v +
    '" fill="' +
    ink +
    '" font-size="15" text-anchor="middle">' +
    s +
    "</text>";
  let s =
    line(55, 34, 55, 214, gray) +
    line(55, 214, 522, 214, gray) +
    label(270, 19, R.axes[1] + " ↑") +
    label(285, 259, R.axes[0] + " →");
  for (let i = 0; i < 3; i++) {
    const f = i / 2;
    s +=
      label(55 + 465 * f, 235, +(x + f * (X - x)).toFixed(2)) +
      label(26, 219 - 170 * f, +(y + f * (Y - y)).toFixed(2));
  }
  const sorted = R.scatter.filter((r) => r[2]).sort((a, b) => a[0] - b[0]);
  s +=
    '<polyline points="' +
    path(sorted.map((r) => [tx(r[0]), ty(r[1])])) +
    '" fill="none" stroke="' +
    amber +
    '" stroke-width="2"/>';
  for (const [a, b, on] of R.scatter)
    s += dot(tx(a), ty(b), on ? 6 : 4, on ? amber : blue);
  return panel("Candidate trade-offs. Gold marks the frontier.", s);
}
export function report(root, R) {
  root.replaceChildren();
  if (!R) return;
  const text = document.createElement("p");
  text.textContent = R.detail;
  root.append(text);
  if (R.scatter) {
    const graph = document.createElement("div");
    graph.className = "frontPlot";
    graph.innerHTML = scatter(R);
    root.append(graph);
  }
  if (R.table) {
    const box = document.createElement("div");
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "Comparison data");
    box.tabIndex = 0;
    const t = document.createElement("table"),
      head = t.createTHead().insertRow(),
      body = t.createTBody();
    for (const name of R.table.labels) {
      const th = document.createElement("th");
      th.textContent = name;
      th.scope = "col";
      head.append(th);
    }
    for (const r of R.table.data) {
      const row = body.insertRow();
      for (const v of r)
        row.insertCell().textContent =
          typeof v === "number" ? +v.toFixed(4) : v;
    }
    box.append(t);
    root.append(box);
  }
}
const txt = (x, y, t, c = ink, size = 16) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" fill="' +
  c +
  '" font-size="' +
  size +
  '" font-weight="600">' +
  t +
  "</text>";
const box = (x, y, w, h, c, r = 3) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  c +
  '" rx="' +
  r +
  '"/>';
function benchScene(id, p, R, i) {
  const row = R.rows[i];
  let s = "";
  if (id === "SIM-03") {
    const colors = { S: red, M: amber, H: ink };
    s += txt(20, 26, "Dry plans · stop laps", ink, 18);
    const x = (lap) => 96 + lap * 7.66;
    for (const [j, plan] of R.plans.entries()) {
      const y = 48 + j * 40;
      s += txt(
        18,
        y + 17,
        j === 0 ? "Yours" : j === 1 ? "Base" : "Plan " + (j + 1),
        j === 0 ? blue : ink,
        15,
      );
      plan.tires.forEach((t, k) => {
        const a = x(k ? plan.stops[k - 1] : 0),
          b = x(plan.stops[k] ?? 57);
        s +=
          box(a, y, b - a - 3, 24, colors[t]) +
          (b - a >= 22 ? txt(a + 6, y + 17, t, "#111c25", 14) : "");
        if (k < plan.stops.length && b - a >= 41)
          s += txt(b - 23, y + 17, plan.stops[k], "#111c25", 12);
      });
    }
    s += txt(
      18,
      264,
      "Selected percentile " +
        row[0].toFixed(1) +
        "%     ·     Δ " +
        row[1].toFixed(2) +
        " s",
      blue,
    );
    return panel("Dry tire stints for your plan and comparison plans", s);
  }
  if (id === "TEL-06") {
    const x = (t) => 62 + (468 * t) / (p.remaining + 88),
      bar = (t, d, y, c) => box(x(t), y, x(t + d) - x(t), 12, c);
    s +=
      txt(14, 21, "Modeled flying laps", ink, 16) +
      txt(274, 21, "Flag at " + p.remaining + " s", amber, 15);
    R.rivals.forEach((v, j) => {
      const y = 39 + 18 * j;
      s +=
        txt(10, y + 11, "R" + (j + 1), ink, 13) +
        bar(
          v.start,
          v.lap,
          y,
          Math.abs(v.start - row[3]) < p.guard ? red : gray,
        );
    });
    s +=
      txt(8, 219, "You", blue) +
      bar(row[0], p.out, 207, "#22647d") +
      bar(row[3], R.pace[0], 207, blue);
    s += line(x(p.remaining), 25, x(p.remaining), 230, amber, 2);
    s += txt(
      15,
      253,
      "Wait " +
        row[0] +
        " s   ·   Start " +
        row[3] +
        " s   ·   Conflict " +
        row[1].toFixed(1) +
        "%",
      blue,
    );
    return panel("Modeled session clock. Bright blue is your flying lap.", s);
  }
  if (id === "THM-02") {
    const [d, Q, dp, w, t] = row,
      h = d * 1.9,
      y = 135 - h / 2;
    s +=
      '<defs><linearGradient id="air46"><stop stop-color="#287ea1"/><stop offset="1" stop-color="#bc6340"/></linearGradient></defs>';
    s +=
      box(72, y - 10, 413, h + 20, "#8297aa", 10) +
      box(72, y, 413, h, "url(#air46)");
    for (let j = 0; j < 3; j++) {
      const l = y + (h * (j + 0.5)) / 3;
      s +=
        line(32, l, 513, l, "#edffff", 2) +
        line(503, l - 5, 513, l, ink) +
        line(503, l + 5, 513, l, ink);
    }
    s +=
      txt(76, 40, "25 °C in", blue, 18) +
      txt(353, 40, t.toFixed(1) + " °C out", amber, 18) +
      txt(
        120,
        243,
        "Bore " +
          d +
          " mm  ·  " +
          Q.toFixed(0) +
          " W  ·  " +
          dp.toFixed(0) +
          " Pa",
        ink,
        18,
      );
    return panel("Cross section of a heated air duct", s);
  }
  if (id === "STR-02") {
    const h = row[0] * 2.1,
      y = 157 - h / 2,
      bend = Math.min(60, row[1] * 12);
    s +=
      txt(
        15,
        24,
        "Center load " + p.load + " N · exaggerated displacement",
        ink,
        17,
      ) +
      line(280, 38, 280, 76, red, 5) +
      line(263, 61, 280, 76, red, 4) +
      line(297, 61, 280, 76, red, 4);
    const curve = (a) => "M50 " + a + " Q280 " + (a + bend * 2) + " 510 " + a;
    s +=
      '<path d="' +
      curve(y) +
      " L510 " +
      (y + h) +
      " Q280 " +
      (y + h + bend * 2) +
      " 50 " +
      (y + h) +
      ' Z" fill="#684724"/>';
    for (let j = 0; j <= 40; j++) {
      const f = j / 40,
        top = y + 4 * bend * f * (1 - f);
      s += line(50 + j * 11.5, top, 50 + j * 11.5, top + h, amber, 2);
    }
    for (const a of [y, y + h])
      s +=
        '<path d="' +
        curve(a) +
        '" stroke="' +
        blue +
        '" stroke-width="7" fill="none"/>';
    for (const x of [50, 510]) s += dot(x, y + h + 13, 9, gray);
    s += txt(
      115,
      264,
      "Core " + row[0] + " mm   ·   Sag " + row[1].toFixed(3) + " mm",
      ink,
      16,
    );
    return panel("Two mirrored composite skins and a core in bending", s);
  }
  if (id === "OBS-02") {
    const x = (j) => 28 + (R.rows[j][0] * 502) / R.rows.at(-1)[0];
    s +=
      txt(26, 24, "Rules", blue, 17) +
      txt(185, 24, "Isolation Forest", ink, 17) +
      txt(395, 24, "Injected", amber, 17);
    for (let k = 1; k <= 2; k++) {
      const baseline = k === 1 ? 130 : 239;
      for (const [j, t] of R.rows.entries())
        if (t[3]) {
          const left = j ? (x(j - 1) + x(j)) / 2 : x(j);
          const end = j + 1 < R.rows.length ? (x(j + 1) + x(j)) / 2 : x(j);
          s += box(left, baseline - 86, end - left, 87, "#704c25", 0);
        }
      s +=
        line(28, baseline, 530, baseline, gray, 1) +
        line(28, baseline - 0.85 * p.cut, 530, baseline - 0.85 * p.cut, red, 1);
      s +=
        '<path d="' +
        R.rows
          .map(
            (t, j) =>
              (!j || R.gaps[j] ? "M" : "L") +
              x(j).toFixed(2) +
              " " +
              (baseline - 0.85 * t[k]).toFixed(2),
          )
          .join(" ") +
        '" fill="none" stroke="' +
        (k === 1 ? blue : ink) +
        '" stroke-width="2"/>';
      s += dot(x(i), baseline - 0.85 * row[k], 5, row[k] >= p.cut ? red : ink);
    }
    s +=
      line(x(i), 32, x(i), 241, ink, 1) +
      txt(20, 265, "0 s", ink, 14) +
      txt(204, 265, "Threshold " + p.cut, red, 15) +
      txt(464, 265, R.rows.at(-1)[0].toFixed(1) + " s", ink, 14);
    return panel("Rule and forest scores against known fault windows", s);
  }
  return "";
}
