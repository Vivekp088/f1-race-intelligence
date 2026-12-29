import { fingerprint } from "./adapter.mjs";
export const rev = new URL(import.meta.url).search;
export const $ = (id) => document.getElementById(id);
export const esc = (v) =>
  String(v ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const num = (v, n = 1) =>
  Number.isFinite(v)
    ? Number(v.toFixed(n)).toLocaleString("en-US", { maximumFractionDigits: n })
    : "—";
const download = (file, text, type) => {
  const u = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement("a");
  a.href = u;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
};
export function csv(cell) {
  let s = String(cell ?? "");
  if (typeof cell === "string" && /^\s*[=+@-]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export async function local(path, digest) {
  const response = await fetch(path + rev, {
    signal: AbortSignal.timeout(18000),
  });
  if (!response.ok) throw Error("Missing archive.");
  const t = await response.text();
  if ((await fingerprint(t)) !== digest) throw Error("Archive changed.");
  return JSON.parse(t);
}
export function link(dest, text) {
  const localData = /^\.\/(weekends|conditions)\.json$/.test(dest);
  return (
    "<a " +
    (localData ? "download " : "") +
    'href="' +
    esc(dest) +
    '">' +
    esc(text) +
    (localData ? " ↓" : " ↗") +
    "</a>"
  );
}
export function select(key, title, items, value) {
  return (
    "<label>" +
    esc(title) +
    '<select id="' +
    key +
    '">' +
    items
      .map((a, i) => {
        const [v, name] = Array.isArray(a) ? a : [i, a];
        return (
          '<option value="' +
          esc(v) +
          '" ' +
          (String(v) === String(value) ? "selected" : "") +
          ">" +
          esc(name) +
          "</option>"
        );
      })
      .join("") +
    "</select></label>"
  );
}
export function range(key, title, lo, hi, step, value, unit = "") {
  return (
    '<label class="expRange"><span>' +
    esc(title) +
    ' <output for="' +
    key +
    '">' +
    value +
    esc(unit) +
    '</output></span><input type="range" id="' +
    key +
    '" min="' +
    lo +
    '" max="' +
    hi +
    '" step="' +
    step +
    '" value="' +
    value +
    '" data-unit="' +
    esc(unit) +
    '"></label>'
  );
}
export function controls(markup, fn) {
  $("controlsX").innerHTML = markup;
  for (const el of $("controlsX").querySelectorAll(
    "select,input[type=range],input[type=checkbox]",
  )) {
    el.addEventListener("input", () => {
      if (el.type === "range")
        el.parentElement.querySelector("output").textContent =
          el.value + el.dataset.unit;
      fn(el.id, el.type === "checkbox" ? el.checked : el.value);
    });
  }
}
export function stats(items) {
  $("miniX").textContent = items.map(([k, v]) => k + " " + v).join(" · ");
  $("statsV").innerHTML = items
    .map(
      ([k, v]) => "<div><span>" + esc(k) + "</span><b>" + esc(v) + "</b></div>",
    )
    .join("");
}
export function draw(hint, markup) {
  $("diagramX").setAttribute("aria-label", hint);
  $("diagramX").innerHTML = markup;
}
export function feedback(caption, takeaway) {
  $("explainX").textContent = caption;
  $("answerX").textContent = takeaway;
}
export function table(head, rows) {
  return (
    "<table><thead><tr>" +
    head.map((t) => '<th scope="col">' + esc(t) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (r) =>
          "<tr>" +
          r
            .map((v, j) =>
              j
                ? "<td>" + esc(v) + "</td>"
                : '<th scope="row">' + esc(v) + "</th>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>"
  );
}
export function publish(report, visible = report.rows) {
  const credit =
    report.credit || (report.id.startsWith("DS-") ? report.source : null);
  const attribution = Array.isArray(credit) ? credit.join(" · ") : credit;
  // Some reports contain thousands of cells. Only materialize them when
  // the results are open. CSV and JSON always use the full run.
  const box = $("xTable");
  const details = box.closest("details");
  const refresh = () => {
    if (details.open) box.innerHTML = table(report.columns, visible);
    else box.replaceChildren();
  };
  details.ontoggle = refresh;
  refresh();
  $("xJson").disabled = $("xCsv").disabled = false;
  $("xJson").onclick = () =>
    download(
      report.id + ".json",
      JSON.stringify({ version: 1, ...report }, null, 2),
      "application/json",
    );
  $("xCsv").onclick = () =>
    download(
      report.id + ".csv",
      [report.columns, ...report.rows]
        .map((row, i) =>
          (attribution ? [...row, i ? attribution : "Source"] : row)
            .map(csv)
            .join(","),
        )
        .join("\r\n"),
      "text/csv",
    );
}
export function guide({
  trial,
  reset,
  method,
  refs,
  next,
  button,
  action,
  book,
}) {
  $("howX").textContent = method;
  $("refsX").innerHTML = refs;
  $("nextX").innerHTML = next;
  $("tryX").textContent = trial;
  $("presetX").textContent = button;
  $("presetX").onclick = action;
  $("resetX").onclick = reset;
  $("bookX").href = book + ".ipynb";
}
export function transport(onFrame) {
  const slider = $("seekX"),
    play = $("playX");
  let request = 0,
    idx = 0,
    times = [];
  function pause() {
    cancelAnimationFrame(request);
    request = 0;
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
  }
  function show(i) {
    idx = i;
    slider.value = i;
    $("timeX").textContent = num(times[i], 2) + " s";
    slider.setAttribute("aria-valuetext", $("timeX").textContent);
    onFrame(i);
  }
  function jump(i) {
    pause();
    show(Math.min(times.length - 1, Math.max(0, i)));
  }
  slider.oninput = () => jump(slider.valueAsNumber);
  play.onclick = () => {
    if (request) {
      pause();
      return;
    }
    if (idx === times.length - 1) show(0);
    const origin = performance.now(),
      first = times[idx];
    play.textContent = "Pause";
    play.setAttribute("aria-pressed", "true");
    function tick(now) {
      let i = idx;
      while (
        i + 1 < times.length &&
        times[i + 1] - first <= (now - origin) / 1000
      )
        i++;
      if (i !== idx) show(i);
      if (i === times.length - 1) pause();
      else request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  return {
    pause,
    jump,
    index: () => idx,
    set(t, i = 0) {
      times = t;
      slider.max = times.length - 1;
      $("transportX").hidden = false;
      jump(i);
    },
  };
}
export const svg = (body, h = 300, w = 620) =>
  '<svg viewBox="0 0 ' +
  w +
  " " +
  h +
  '" aria-hidden="true" fill="none" font-family="Manrope, sans-serif">' +
  body +
  "</svg>";
export const ink = "#e1ecfb",
  aqua = "#6ae2ff",
  gold = "#ffbe61",
  red = "#ff8582",
  grid = "#40516a";
export const textAt = (x, y, s, c = ink, n = 16, anchor = "start") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" fill="' +
  c +
  '" font-size="' +
  n +
  '" font-weight="700" text-anchor="' +
  anchor +
  '">' +
  esc(s) +
  "</text>";
export const rect = (x, y, w, h, c, r = 3) =>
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
export const line = (x, y, X, Y, c = grid, w = 1) =>
  '<line x1="' +
  x +
  '" y1="' +
  y +
  '" x2="' +
  X +
  '" y2="' +
  Y +
  '" stroke="' +
  c +
  '" stroke-width="' +
  w +
  '"/>';
export const dot = (x, y, c = aqua, r = 4) =>
  '<circle cx="' + x + '" cy="' + y + '" fill="' + c + '" r="' + r + '"/>';
export function trace(points, c, w = 2) {
  let d = "",
    move = true;
  for (const a of points) {
    if (!a || !a.every(Number.isFinite)) {
      move = true;
      continue;
    }
    d += (move ? "M" : "L") + a[0].toFixed(2) + " " + a[1].toFixed(2);
    move = false;
  }
  return (
    '<path d="' +
    d +
    '" stroke="' +
    c +
    '" stroke-width="' +
    w +
    '" stroke-linejoin="round"/>'
  );
}
export function clickTime(el, times, move, left = 0, right = 1) {
  el.onclick = (e) => {
    const b = el.getBoundingClientRect(),
      z = ((e.clientX - b.left) / b.width - left) / (right - left);
    const target = times[0] + z * (times.at(-1) - times[0]);
    let j = 0;
    for (let i = 1; i < times.length; i++)
      if (Math.abs(target - times[i]) < Math.abs(target - times[j])) j = i;
    move(j);
  };
}
export async function investigate(root, item) {
  const [id, category, name, intro, , kind] = item;
  root.className = "vehicleBench xLab";
  document.title = name + " · Engineering Labs · F1 Race Intelligence";
  root.innerHTML =
    "<header><small>" +
    esc(category + "  /  " + id + "  ·  " + kind) +
    "</small><h1>" +
    esc(name) +
    "</h1><p>" +
    esc(intro) +
    "</p></header>" +
    '<div class="xGrid"><section class="vScene" id="chartX" tabindex="-1" aria-label="Experiment results"><div id="statsV"></div><div id="diagramX" role="img">Loading experiment…</div><div id="transportX" class="vTransport" hidden><button id="playX" aria-pressed="false">Play</button><input id="seekX" type="range" aria-label="Time cursor" min="0" step="1"><output id="timeX"></output></div><div id="directX" class="vButtons"></div><p id="explainX"></p><div id="readX"></div></section>' +
    '<section class="vSetup"><button id="miniButtonX"><span id="miniX"></span><b>Chart ↑</b></button><h2>Try it yourself</h2><p id="tryX"></p><div class="vButtons"><button id="presetX"></button><button id="resetX">Reset</button></div><div id="controlsX"></div><div id="answerX" role="status"></div></section></div>' +
    '<div id="extraX"></div><div class="exportX"><div class="vButtons"><button id="xJson" disabled>Save run · JSON</button><button id="xCsv" disabled>Results · CSV</button></div><a id="bookX" download>Student notebook ↓</a></div>' +
    '<div class="labNotes"><details class="vehicleDocs"><summary>Method and data sources</summary><p id="howX"></p><p id="refsX"></p></details>' +
    '<details class="vehicleDocs"><summary>Results table</summary><div id="xTable" class="xScroll" role="region" aria-label="Results table" tabindex="0"></div></details></div><div class="returnLab" id="nextX"></div>';
  $("miniButtonX").onclick = () => {
    $("chartX").focus({ preventScroll: true });
    $("chartX").scrollIntoView({ block: "start" });
  };
  try {
    const module = await import(
      (id.startsWith("DS-") ? "./science.js" : "./instruments.js") + rev
    );
    const manifest = await (
      await fetch("./sessions.json" + rev, {
        signal: AbortSignal.timeout(15000),
      })
    ).json();
    await module.start(id, manifest);
  } catch (e) {
    console.warn("Experiment input unavailable", e.message);
    root.innerHTML =
      '<p role="alert">We could not verify the experiment files. Please reload the page.</p><a href="./">All experiments</a>';
  }
}
