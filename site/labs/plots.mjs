// The cursor, lap drawing, chart and numerical alternative share the same row.
const cyan = "#66dcf4",
  amber = "#ffbc55",
  ink = "#d5dfeb",
  grid = "#364455";
function svg(parent, tag, attrs = {}, value) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, v] of Object.entries(attrs)) e.setAttribute(key, v);
  if (value != null) e.textContent = value;
  parent.append(e);
  return e;
}
function label(g, x, y, value, anchor = "middle", fill = ink, size = 13) {
  svg(
    g,
    "text",
    {
      x,
      y,
      fill,
      "text-anchor": anchor,
      "font-size": size,
      "font-family": "Plex, monospace",
    },
    value,
  );
}
function canvas(el, width, height, name) {
  el.replaceChildren();
  return svg(el, "svg", {
    viewBox: "0 0 " + width + " " + height,
    role: "img",
    "aria-label": name,
  });
}
export function plot(
  box,
  { rows, names, title, axis, regions = [], digits = 1 },
  pick,
) {
  const w = Math.min(1060, Math.max(305, box.clientWidth)),
    h = w < 470 ? 245 : 282;
  const root = canvas(box, w, h, title + " · " + axis);
  const left = digits === 3 ? 61 : 51,
    right = w - 20,
    top = 18,
    floor = h - 46;
  const values = rows.flatMap((p) => p.y).filter(Number.isFinite);
  const lo = Math.min(...values),
    hi = Math.max(...values),
    pad = (hi - lo || 1) * 0.12;
  const X = (x) =>
    left + ((x - rows[0].x) / (rows.at(-1).x - rows[0].x)) * (right - left);
  const Y = (y) => top + ((hi + pad - y) / (hi - lo + 2 * pad)) * (floor - top);
  for (let i = 0; i <= 4; i++) {
    const v = lo - pad + (i * (hi - lo + 2 * pad)) / 4,
      y = Y(v);
    svg(root, "line", { x1: left, x2: right, y1: y, y2: y, stroke: grid });
    label(root, left - 8, y + 4, v.toFixed(digits), "end");
  }
  if (hi > 0 && lo < 0)
    svg(root, "line", {
      x1: left,
      x2: right,
      y1: Y(0),
      y2: Y(0),
      stroke: ink,
      "stroke-dasharray": "3 4",
    });
  for (const r of regions)
    svg(root, "rect", {
      x: X(r.start),
      width: Math.max(2, X(r.end) - X(r.start)),
      y: top,
      height: floor - top,
      fill: amber,
      opacity: 0.23,
    });
  const sectors = axis === "Sector distance";
  const count = sectors ? 3 : w < 480 ? 3 : 5;
  for (let i = 0; i <= count; i++) {
    const n = rows[0].x + (i * (rows.at(-1).x - rows[0].x)) / count;
    const x = X(n);
    svg(root, "line", {
      x1: x,
      x2: x,
      y1: top,
      y2: floor,
      stroke: grid,
      "stroke-dasharray": "3 5",
    });
    if (sectors && i < count)
      label(root, (x + X(n + 1)) / 2, floor + 20, "S" + (i + 1));
    if (!sectors)
      label(root, x, floor + 20, n.toFixed(axis.startsWith("Time") ? 2 : 0));
  }
  label(root, (left + right) / 2, h - 2, axis);
  for (let i = 0; i < names.length; i++) {
    let d = "",
      pen = false;
    for (const row of rows) {
      if (!Number.isFinite(row.y[i])) {
        pen = false;
        continue;
      }
      d +=
        (pen && !row.break ? "L" : "M") +
        X(row.x).toFixed(2) +
        " " +
        Y(row.y[i]).toFixed(2);
      pen = true;
      if (rows.length <= 50 || (!i && row.break))
        svg(root, "circle", {
          cx: X(row.x),
          cy: Y(row.y[i]),
          r: i ? 2.4 : 3.4,
          fill: i ? amber : cyan,
        });
    }
    svg(root, "path", {
      d,
      stroke: i ? amber : cyan,
      "stroke-width": 2.6,
      "stroke-dasharray": i ? "7 4" : "none",
      fill: "none",
      "stroke-linejoin": "round",
    });
  }
  const cursor = svg(root, "line", {
    stroke: "#fff",
    "stroke-width": 1.5,
    y1: top,
    y2: floor,
  });
  // Show each channel's own intersection. A gap must not look like zero.
  const markers = names.map((_, i) =>
    svg(root, "circle", {
      r: i ? 4 : 6,
      stroke: "#10161f",
      "stroke-width": 2,
      fill: i ? amber : cyan,
    }),
  );
  const xs = rows.map((row) => X(row.x));
  const ordered = xs.every((x, i) => !i || x >= xs[i - 1]);
  let last = -1;
  function move(e) {
    const transform = root.getScreenCTM();
    if (!transform) return;
    const { x } = new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
    let k = 0;
    if (ordered) {
      let hi = xs.length - 1;
      while (k < hi) {
        const mid = Math.floor((k + hi) / 2);
        if (xs[mid] < x) k = mid + 1;
        else hi = mid;
      }
      if (k && Math.abs(x - xs[k - 1]) <= Math.abs(xs[k] - x)) k--;
      while (k && xs[k] === xs[k - 1]) k--;
    } else {
      for (let j = 1; j < xs.length; j++)
        if (Math.abs(xs[j] - x) < Math.abs(xs[k] - x)) k = j;
    }
    if (last !== k) pick(k);
  }
  root.onclick = move;
  root.onpointermove = (e) => {
    if (e.pointerType === "mouse") move(e);
  };
  return (i) => {
    last = i;
    cursor.setAttribute("x1", xs[i]);
    cursor.setAttribute("x2", xs[i]);
    markers.forEach((marker, channel) => {
      const y = rows[i].y[channel];
      marker.setAttribute("visibility", Number.isFinite(y) ? "visible" : "hidden");
      if (!Number.isFinite(y)) return;
      marker.setAttribute("cx", xs[i]);
      marker.setAttribute("cy", Y(y));
    });
  };
}
export function circuit(el, layout, marks, rows) {
  const fig = canvas(
    el,
    1000,
    620,
    "Sector reference with the selected lap position",
  );
  const paths = layout.s.map((d, i) => {
    const path = svg(fig, "path", {
      d,
      stroke: "#526072",
      "stroke-width": 17,
      fill: "none",
      "stroke-linejoin": "round",
    });
    const length = path.getTotalLength();
    for (const m of marks) {
      const a = Math.max(i, m.start),
        b = Math.min(i + 1, m.end);
      if (b <= a) continue;
      svg(fig, "path", {
        d,
        stroke: m.color || amber,
        "stroke-width": 14,
        fill: "none",
        "stroke-dasharray":
          "0 " + (a - i) * length + " " + (b - a) * length + " " + length,
      });
    }
    const [x, y, tx, ty] = layout.tags[i];
    svg(fig, "line", {
      stroke: ink,
      x1: x,
      y1: y,
      x2: tx,
      y2: ty,
      "stroke-width": 2,
    });
    svg(fig, "rect", {
      x: tx - 34,
      y: ty - 24,
      width: 68,
      height: 47,
      rx: 8,
      fill: "#253343",
    });
    label(fig, tx, ty + 11, "S" + (i + 1), "middle", ink, 33);
    return path;
  });
  const start = paths[0].getPointAtLength(0);
  svg(fig, "rect", {
    x: start.x - 12,
    y: start.y - 12,
    width: 24,
    height: 24,
    fill: "#fff",
  });
  const dot = svg(fig, "circle", {
    r: 19,
    stroke: "white",
    "stroke-width": 6,
    fill: "#de2926",
  });
  return (i) => {
    const u = rows[i].x,
      k = Math.min(2, Math.floor(u)),
      p = paths[k].getPointAtLength(paths[k].getTotalLength() * (u - k));
    dot.setAttribute("cx", p.x);
    dot.setAttribute("cy", p.y);
  };
}
export function comparison(el, data, name) {
  const fig = canvas(el, 390, 215, name),
    scale = 152 / Math.max(0.001, ...data.map((r) => Math.abs(r[1])));
  const x0 = data.some((r) => r[1] < 0) ? 178 : 25;
  svg(fig, "line", { x1: x0, x2: x0, y1: 9, y2: 201, stroke: grid });
  data.forEach(([title, v, txt], i) => {
    const y = 25 + i * 65,
      x = v * scale * (x0 === 25 ? 2 : 1);
    label(fig, 20, y, title, "start", ink, 15);
    label(fig, 370, y, txt, "end", i === 1 ? cyan : ink, 15);
    svg(fig, "rect", {
      x: x0 + Math.min(0, x),
      y: y + 10,
      width: Math.abs(x),
      height: 12,
      rx: 3,
      fill: i === 1 ? cyan : "#93a9c5",
    });
  });
  return () => {};
}
