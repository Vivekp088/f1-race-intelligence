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
  if (!R.map) return R.graphic?.(i) || "";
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
