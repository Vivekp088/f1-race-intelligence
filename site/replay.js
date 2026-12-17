const $ = (id) => document.getElementById(id),
  q = new URLSearchParams(location.search);
const colors = ["#ff4a42", "#ffffff", "#55d6ff", "#ffce55", "#c793ff"];
let data,
  frame,
  worker,
  span,
  markers,
  trace,
  started,
  elapsed,
  race,
  revision = 0;
const picks = ["a", "b", "c", "d", "e"].map($);
function stop() {
  cancelAnimationFrame(frame);
  frame = null;
  $("play").textContent = "Play";
}
const initial =
  Archive.races.find((r) => r.id === +q.get("session")) ||
  Archive.races.find((r) => r.year === 2025 && r.country === q.get("race")) ||
  Archive.races.at(-1);
const requested = q.get("drivers")?.split(",") || [q.get("a"), q.get("b")];
function chosen() {
  return picks.map((s) => s.value).filter(Boolean);
}
function change() {
  revision++;
  stop();
  worker?.terminate();
  $("load").disabled = false;
  $("intro").hidden = false;
  $("broadcast").hidden = true;
  $("note").textContent =
    "Choose up to five drivers. Recorded telemetry loads from OpenF1.";
  $("more").href = Archive.link(
    race,
    chosen().slice(0, 2),
    "moment-heading",
    +$("lap").value,
  );
}
Archive.bind(
  $("year"),
  $("race"),
  (r) => {
    const first = !race;
    race = r;
    for (const [i, s] of picks.entries()) {
      s.replaceChildren();
      if (i) s.add(new Option("—", ""));
      for (const [code] of r.drivers) s.add(new Option(code, code));
      s.value =
        first && r.drivers.some((x) => x[0] === requested[i])
          ? requested[i]
          : i === 0 || (i === 1 && !(first && q.has("drivers")))
            ? r.drivers[i][0]
            : "";
    }
    $("lap").max = r.laps;
    $("lap").value = Math.max(
      1,
      Math.min(
        r.laps,
        first && Number.isInteger(+q.get("lap")) && +q.get("lap") > 0
          ? +q.get("lap")
          : Math.min(24, r.laps),
      ),
    );
    $("outline").textContent = r.city;
    $("length").textContent =
      r.year + "  /  ROUND " + r.round + "  /  " + r.laps + " LAPS";
    change();
  },
  initial,
);
picks.concat($("lap")).forEach((el) => (el.oninput = change));
$("line").onsubmit = async (e) => {
  e.preventDefault();
  change();
  const codes = chosen(),
    lap = +$("lap").value,
    token = revision;
  if (!codes.length || new Set(codes).size !== codes.length) {
    $("note").textContent = "Select different drivers.";
    return;
  }
  const hash = location.hash;
  history.replaceState(
    null,
    "",
    "?" +
      new URLSearchParams({ session: race.id, lap, drivers: codes.join(",") }) +
      hash,
  );
  $("load").disabled = true;
  $("note").textContent = "Reading lap times…";
  const pack = await Archive.snapshot(race);
  if (token !== revision) return;
  let w;
  try {
    w = worker = new Worker("telemetry.js");
  } catch {
    $("load").disabled = false;
    $("note").textContent = "Replay needs Web Workers enabled.";
    return;
  }
  function finish(msg) {
    if (token !== revision) return;
    $("load").disabled = false;
    $("note").textContent = msg;
    w.terminate();
  }
  w.onerror = () =>
    finish("Replay worker unavailable. Reload this page to retry.");
  w.onmessage = ({ data: d }) => {
    if (token !== revision) return;
    if (d.progress) {
      $("note").textContent = d.progress;
      return;
    }
    if (d.error) return finish(d.error);
    data = d.result;
    span = Math.max(...data.map((x) => x.duration));
    $("cursor").max = span;
    $("intro").hidden = true;
    $("broadcast").hidden = false;
    finish(
      Archive.label(race) +
        " · Lap " +
        lap +
        " · " +
        data.length +
        " of " +
        codes.length +
        " traces" +
        (data.some((x) => !x.locations.length)
          ? " · Some positions unavailable"
          : "") +
        (d.warnings.length ? " · " + d.warnings.join(" · ") : ""),
    );
    prepare();
    paint(Math.min(span, Math.max(...data.map((d) => d.samples[0].t))));
    $("rubber").replaceChildren();
    for (const [code, num] of race.drivers.filter((v) =>
      codes.includes(v[0]),
    )) {
      const row = document.createElement("div"),
        title = document.createElement("b");
      title.textContent = code;
      row.append(title);
      const runs = d.stints
        .filter((s) => +s.driver_number === num && s.lap_start && s.lap_end)
        .sort((a, b) => a.lap_start - b.lap_start);
      if (!runs.length) row.append("Stints unavailable");
      for (const s of runs) {
        const el = document.createElement("span");
        el.textContent =
          (s.compound || "Unknown") + " · L" + s.lap_start + "–" + s.lap_end;
        el.style.flexGrow = Math.max(1, s.lap_end - s.lap_start + 1);
        el.classList.toggle("active", lap >= s.lap_start && lap <= s.lap_end);
        row.append(el);
      }
      $("rubber").append(row);
    }
    if (hash === "#pace") $("pace").scrollIntoView({ block: "center" });
  };
  w.postMessage({
    session_key: race.id,
    lap,
    cars: codes.map((c) => race.drivers.find((v) => v[0] === c).slice(0, 2)),
    laps: pack?.laps.filter((x) => x.lap_number === lap),
    stints: pack?.stints,
  });
};
function prepare() {
  const svg = $("track"),
    points = data.flatMap((x) => x.locations);
  svg.replaceChildren();
  const add = (tag, attrs) => {
    const n = document.createElementNS(svg.namespaceURI, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    svg.append(n);
    return n;
  };
  const bounds = (k) => [
    Math.min(...points.map((p) => p[k])),
    Math.max(...points.map((p) => p[k])),
  ];
  const [x0, x1] = bounds("x"),
    [y0, y1] = bounds("y"),
    s = Math.min(490 / Math.max(1, x1 - x0), 360 / Math.max(1, y1 - y0));
  for (const d of data) {
    d.locations.forEach((p) => {
      p.u = 280 + (p.x - (x0 + x1) / 2) * s;
      p.v = 210 - (p.y - (y0 + y1) / 2) * s;
    });
    add("path", {
      d: d.locations
        .map(
          (p, i) =>
            (!i || p.t - d.locations[i - 1].t > 1 ? "M" : "L") +
            p.u +
            " " +
            p.v,
        )
        .join(" "),
      fill: "none",
      stroke: "#8795ab",
      "stroke-width": 5,
    });
  }
  if (!points.length)
    add("text", {
      x: 280,
      y: 210,
      fill: "white",
      "text-anchor": "middle",
    }).textContent = "No recorded positions";
  markers = colors
    .slice(0, data.length)
    .map((fill) =>
      add("circle", { r: 10, fill, stroke: "#151922", "stroke-width": 3 }),
    );
  $("drivers").replaceChildren(
    ...data.map((d, i) => {
      const n = document.createElement("section");
      n.style.setProperty("--car", colors[i]);
      n.innerHTML =
        '<b></b><strong></strong><meter aria-label="Speed" min="0" max="400"></meter><label>Throttle <output></output><meter aria-label="Throttle" min="0" max="100"></meter></label><span></span><small></small>';
      n.querySelector("b").textContent =
        d.code + "  /  " + d.duration.toFixed(3) + " s";
      return n;
    }),
  );
  const sorted = [...data].sort((a, b) => a.duration - b.duration);
  $("delta").textContent = sorted
    .map(
      (d, i) =>
        d.code +
        " " +
        (i
          ? "+" + (d.duration - sorted[0].duration).toFixed(3)
          : d.duration.toFixed(3)) +
        " s",
    )
    .join("  ·  ");
  trace = document.createElement("canvas");
  trace.width = 1000;
  trace.height = 370;
  const ctx = trace.getContext("2d");
  ctx.font = "22px monospace";
  for (let n = 0; n <= 400; n += 100) {
    ctx.fillStyle = "#394456";
    ctx.fillRect(60, 325 - n * 0.75, 920, 1);
    ctx.fillStyle = "#b9c4d8";
    ctx.fillText(n, 4, 332 - n * 0.75);
  }
  for (let i = 0; i <= 4; i++)
    ctx.fillText(((span * i) / 4).toFixed(1), 60 + i * 214, 360);
  data.forEach((d, i) => {
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = 4;
    ctx.beginPath();
    d.samples.forEach((p, j) =>
      ctx[!j || p.t - d.samples[j - 1].t > 1 ? "moveTo" : "lineTo"](
        60 + (920 * p.t) / span,
        325 - 0.75 * p.speed,
      ),
    );
    ctx.stroke();
  });
}
function paint(t) {
  $("cursor").value = t;
  $("clock").textContent = t.toFixed(2) + " s";
  const ctx = $("pace").getContext("2d");
  ctx.clearRect(0, 0, 1000, 370);
  ctx.drawImage(trace, 0, 0);
  ctx.fillStyle = "white";
  ctx.fillRect(60 + (920 * t) / span, 15, 3, 310);
  data.forEach((d, i) => {
    const at = (rows) => {
      const p = rows.findLast((x) => x.t <= t);
      return p && t <= d.duration && t - p.t <= 1 ? p : null;
    };
    const p = at(d.samples),
      loc = at(d.locations),
      panel = $("drivers").children[i];
    panel.querySelector("strong").textContent = p
      ? p.speed + " km/h"
      : t > d.duration
        ? "Finish"
        : "—";
    const [speed, pedal] = panel.querySelectorAll("meter");
    speed.value = p?.speed ?? 0;
    pedal.value = p?.throttle ?? 0;
    panel.querySelector("output").textContent =
      p?.throttle == null ? "—" : p.throttle + "%";
    panel.querySelector("span").textContent =
      "G " +
      (p?.n_gear ?? "—") +
      " · Brake " +
      (p?.brake == null ? "—" : p.brake ? "ON" : "off");
    panel.classList.toggle("braking", !!p?.brake);
    panel.querySelector("small").textContent =
      (p?.rpm ?? "—") +
      " rpm · " +
      (race.year < 2026 && p?.drs != null
        ? "DRS " + ([10, 12, 14].includes(p.drs) ? "on" : "off")
        : "Boost N/A");
    markers[i].setAttribute("visibility", loc ? "visible" : "hidden");
    if (loc) {
      markers[i].setAttribute("cx", loc.u);
      markers[i].setAttribute("cy", loc.v);
    }
  });
}
function tick(now) {
  elapsed = Math.min(
    span,
    elapsed + ((now - started) / 1000) * Number($("speed").value),
  );
  started = now;
  paint(elapsed);
  if (elapsed < span) frame = requestAnimationFrame(tick);
  else stop();
}
$("play").onclick = () => {
  if (frame) return stop();
  elapsed = +$("cursor").value;
  if (elapsed >= span - 0.05) elapsed = 0;
  started = performance.now();
  $("play").textContent = "Pause";
  frame = requestAnimationFrame(tick);
};
$("cursor").oninput = () => {
  stop();
  paint(+$("cursor").value);
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $("note").textContent = "Lap link copied.";
  } catch {
    $("note").textContent = location.href;
  }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
if (location.hash === "#pace" || (q.has("drivers") && q.has("session")))
  $("line").requestSubmit();
