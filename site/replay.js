const telemetryView=location.hash==="#pace";
const $ = (id) => document.getElementById(id);
const races = {
  Bahrain: ["PIA", "RUS", "bahrain-1"],
  Japan: ["VER", "NOR", "suzuka-2"],
  Australia: ["NOR", "VER", "melbourne-2"],
  China: ["PIA", "NOR", "shanghai-1"],
  "Saudi Arabia": ["PIA", "VER", "jeddah-1"],
};
const cars = {
  VER: 1,
  NOR: 4,
  PIA: 81,
  RUS: 63,
  LEC: 16,
  HAM: 44,
  ANT: 12,
  ALO: 14,
  SAI: 55,
  ALB: 23,
  GAS: 10,
  STR: 18,
  TSU: 22,
  HUL: 27,
  OCO: 31,
  BEA: 87,
  HAD: 6,
  LAW: 30,
  BOR: 5,
  DOO: 7,
};
for (const name in races) $("race").add(new Option("2025 · " + name, name));
for (const id of ["a", "b"])
  for (const code in cars) $(id).add(new Option(code, code));
const q = new URLSearchParams(location.search),
  colors = ["#7eeeda", "#ff826b"];
let data, frame, worker, span, markers, trace, started, elapsed;
function stop() {
  cancelAnimationFrame(frame);
  frame = null;
  $("play").textContent = "Play";
}
function change(reset) {
  stop();
  worker?.terminate();
  $("load").disabled = false;
  const race = $("race").value,
    vals = races[race];
  if (reset) {
    $("a").value = vals[0];
    $("b").value = vals[1];
  }
  $("outline").src = "assets/tracks/" + vals[2] + ".svg";
  $("broadcast").hidden = true;
  $("intro").hidden = false;
  $("note").textContent = "Load published OpenF1 data for this selection.";
  $("more").href =
    "app/?" +
    new URLSearchParams({
      race: "2025|" + race,
      drivers: [$("a").value, $("b").value].join(","),
      lap: $("lap").value,
      open: "1",
    }) +
    "#moment-heading";
}
if (Object.hasOwn(races, q.get("race"))) $("race").value = q.get("race");
change(true);
for (const k of ["a", "b"])
  if (Object.hasOwn(cars, q.get(k))) $(k).value = q.get(k);
if (+q.get("lap") >= 1 && +q.get("lap") <= 100) $("lap").value = q.get("lap");
change(false);
$("line").oninput = (e) => change(e.target.id === "race");
$("line").onsubmit = (e) => {
  e.preventDefault();
  change(false);
  if ($("a").value === $("b").value) {
    $("note").textContent = "Select different drivers.";
    return;
  }
  const args = {
    race: $("race").value,
    lap: +$("lap").value,
    a: $("a").value,
    b: $("b").value,
  };
  history.replaceState(null, "", "?" + new URLSearchParams(args));
  $("load").disabled = true;
  $("note").textContent = "Loading both laps…";
  worker = new Worker("telemetry.js");
  function finish(msg) {
    $("load").disabled = false;
    $("note").textContent = msg;
    worker.terminate();
  }
  worker.onerror = () => finish("Replay worker unavailable.");
  worker.onmessage = ({ data: d }) => {
    if (d.error) return finish(d.error);
    data = d.result;
    span = Math.max(...data.map((x) => x.duration));
    $("cursor").max = span;
    $("intro").hidden = true;
    $("broadcast").hidden = false;
    finish(
      "2025 " +
        args.race +
        " · Lap " +
        args.lap +
        " · " +
        (data.every((x) => x.locations.length > 1)
          ? "Recorded telemetry"
          : "Incomplete location coverage"),
    );
    prepare();
    paint(0);
    if(telemetryView)$("pace").scrollIntoView({block:"center"});
  };
  worker.postMessage({
    ...args,
    cars: [args.a, args.b].map((code) => [code, cars[code]]),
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
  markers = colors.map((fill) =>
    add("circle", { r: 10, fill, stroke: "#151922", "stroke-width": 3 }),
  );
  $("drivers").replaceChildren(
    ...data.map((d, i) => {
      const n = document.createElement("section");
      n.style.color = colors[i];
      n.append(
        d.code + " / " + d.duration.toFixed(3) + " s",
        document.createElement("strong"),
        document.createElement("span"),
      );
      return n;
    }),
  );
  const diff = data[0].duration - data[1].duration;
  $("delta").textContent =
    diff === 0
      ? "Identical lap times"
      : data[diff < 0 ? 0 : 1].code +
        " was " +
        Math.abs(diff).toFixed(3) +
        " s faster on this lap.";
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
    panel.querySelector("span").textContent = p
      ? "Gear " +
        (p.n_gear ?? "—") +
        " · Throttle " +
        (p.throttle == null ? "—" : p.throttle + "%") +
        " · Brake " +
        (p.brake == null ? "—" : p.brake ? "on" : "off")
      : "No sample";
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
if (telemetryView) $("load").click();
