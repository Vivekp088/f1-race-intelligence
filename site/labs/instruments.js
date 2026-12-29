import {
  $,
  controls,
  local,
  select,
  range,
  guide,
  stats,
  draw,
  feedback,
  publish,
  transport,
  clickTime,
  svg,
  textAt as label,
  rect,
  line,
  dot,
  trace,
  num,
  esc,
  ink,
  aqua,
  gold,
  red,
  grid,
  link,
} from "./investigate.js";
const rev = new URL(import.meta.url).search,
  params = new URL(location.href).searchParams;
const archive = "https://openf1.org/docs/";
export async function start(id, m) {
  if (id === "PWR-04") return engines(await local("./engines.json", m.engines));
  if (id === "TEL-07") return sound();
  const [source, report, code] = await Promise.all([
    local(
      "../assets/" + m.suzuka.file,
      m.suzuka.manifest.input_sha256[m.suzuka.file],
    ),
    local("./scores.json", m.scoreFile),
    import("./incident.mjs" + rev),
  ]);
  if (report.source !== m.suzuka.manifest.input_sha256[m.suzuka.file])
    throw Error("Wrong input");
  return incidents(source, report, code.incident, m.scoreFile);
}
const feed = {
  NATURALLY_ASPIRATED: "Natural intake",
  TURBOCHARGED_HYBRID: "Turbo hybrid",
  TURBOCHARGED: "Turbo",
  SUPERCHARGED: "Supercharger",
};
function engines(catalog) {
  const year = +params.get("year"),
    initial = () => ({
      year:
        year >= 1950 && year <= 2026 && Number.isInteger(year) ? year : 2025,
      compare: 2004,
      rpm: 10000,
    });
  let p = initial(),
    phase = 0,
    timer;
  const pick = (y) => catalog.rows[y - 1950],
    years = catalog.rows.map((r) => [r.year, r.year + " · " + r.car]);
  const anatomy = (row) => {
    const vals = (k) => [...new Set(row.units.map((v) => v[k]))];
    const only = (k) => (vals(k).length === 1 ? vals(k)[0] : null);
    const type = only(2),
      n = type ? Number(type.slice(1)) : null;
    return {
      n,
      type,
      liters: only(1),
      air: feed[only(3)],
      hz: n ? (p.rpm * n) / 120 : null,
    };
  };
  const deck = () => [pick(p.compare), pick(p.year)];
  function card(row) {
    const [y, , name, desc, , ref] = catalog.notes
      .filter((n) => n[0] <= row.year)
      .at(-1);
    const photo = row.credit;
    return (
      '<article><img loading="lazy" src="../assets/car-history/' +
      row.photo +
      '.jpg" alt="' +
      esc(row.car) +
      '"><small>' +
      link(photo.file, photo.author) +
      " · " +
      link(photo.url, photo.license) +
      (row.year !== row.photo ? " · photo from " + row.photo : "") +
      "</small><h3>" +
      row.year +
      " · " +
      esc(row.car) +
      "</h3><p>" +
      row.wins +
      " constructor wins in " +
      row.races +
      " races. " +
      (row.multiple ? "Multiple chassis were entered." : "") +
      "</p><p><b>Entry list</b> · " +
      (row.units.map((u) => esc(u[0])).join(" / ") ||
        "No matching engine record") +
      "</p><p><b>" +
      y +
      " · " +
      esc(name) +
      "</b><br>" +
      esc(desc) +
      "</p><p>" +
      link(ref, "Read the source") +
      " · " +
      link("../car/history/?year=" + row.year, "See the season") +
      "</p></article>"
    );
  }
  function picture() {
    let s = "";
    deck().forEach((row, i) => {
      const { n, type, liters, air, hz } = anatomy(row),
        x = 13 + i * 316,
        col = i ? aqua : gold;
      s +=
        label(x, 25, row.year + "  /  " + (type || "Unresolved"), col, 22) +
        label(
          x,
          53,
          (liters ? num(+liters, 2) + " L" : "—") +
            "  ·  " +
            (air || "Unknown intake"),
          ink,
          17,
        );
      const center = x + 132;
      if (n) {
        const banks = type[0] === "L" ? 1 : 2,
          per = n / banks;
        const len = Math.min(43, 246 / per),
          w = len * per;
        s +=
          rect(center - w / 2 - 9, 91, w + 18, 108, "#31435a", 10) +
          line(center - w / 2, 145, center + w / 2, 145, ink, 3);
        for (let j = 0; j < n; j++) {
          const cyl = j % per,
            b = Math.floor(j / per),
            cx = center - w / 2 + len * (cyl + 0.5),
            cy = banks === 1 ? 145 : 115 + b * 60,
            hot = phase % n === j;
          s +=
            dot(cx, cy, "#0c1623", len * 0.43) +
            dot(cx, cy, hot ? col : "#62758e", len * 0.32);
          if (hot) s += dot(cx, cy, "#fff", len * 0.14);
        }
        s +=
          label(x, 234, "Firing rate · " + num(hz) + " Hz", col, 19) +
          rect(x, 247, 265, 8, grid) +
          rect(x, 247, (265 * hz) / 1500, 8, col);
      } else
        s += label(
          x,
          135,
          row.units.length ? "Multiple layouts" : "No match in archive",
          ink,
          18,
        );
    });
    s +=
      line(308, 6, 308, 266, grid) +
      label(15, 304, "1950", ink, 16) +
      label(607, 304, "2026", ink, 16, "end");
    const yearX = (y) => 75 + (470 * (y - 1950)) / 76;
    s += line(75, 298, 545, 298, grid, 4);
    for (const r of catalog.notes)
      s += line(yearX(r[0]), 291, yearX(r[0]), 305, "#849bb2", 2);
    s += dot(yearX(p.compare), 298, gold, 7) + dot(yearX(p.year), 298, aqua, 6);
    draw(
      "Cylinder banks, modeled firing rate and season timeline",
      svg(s, 320),
    );
    $("diagramX").onclick = (e) => {
      const b = e.currentTarget.getBoundingClientRect();
      if ((e.clientY - b.top) / b.height < 0.83) return;
      p.year = Math.max(
        1950,
        Math.min(
          2026,
          1950 +
            Math.round(
              ((((e.clientX - b.left) * 620) / b.width - 75) * 76) / 470,
            ),
        ),
      );
      sync();
    };
  }
  function stop() {
    clearInterval(timer);
    timer = 0;
    $("animX").textContent = "Animate cycle";
  }
  $("directX").innerHTML =
    '<button id="animX">Animate cycle</button><button id="earlierX">Previous year</button><button id="laterX">Next year</button>';
  $("animX").onclick = () => {
    if (timer) return stop();
    timer = setInterval(() => {
      phase++;
      picture();
    }, 240);
    $("animX").textContent = "Pause cycle";
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  $("earlierX").onclick = () => {
    p.year--;
    sync();
  };
  $("laterX").onclick = () => {
    p.year++;
    sync();
  };
  function render(photos = true) {
    $("earlierX").disabled = p.year <= 1950;
    $("laterX").disabled = p.year >= 2026;
    const [a, b] = deck().map(anatomy);
    stats([
      ["Reference", p.compare],
      ["Your pick", p.year],
      ["At " + num(p.rpm, 0) + " RPM", b.hz ? num(b.hz) + " Hz" : "Unknown"],
    ]);
    picture();
    feedback(
      "One dot per cylinder. The pulse order is illustrative and slowed down. Tap the timeline to select a season.",
      a.hz && b.hz
        ? "At equal RPM the " +
            (a.n === b.n
              ? "two layouts have the same firing rate."
              : (a.n > b.n ? p.compare : p.year) +
                " example has " +
                num(Math.abs(a.hz - b.hz)) +
                " more firing pulses per second.") +
            " A higher rate alone cannot tell you which car is faster."
        : "The archive cannot narrow one of these entries to a single layout. Try another season.",
    );
    $("readX").textContent = deck().some((r) => r.units.length > 1)
      ? "Several engines are listed. Only shared specifications appear in the diagram."
      : "";
    if (photos)
      $("extraX").innerHTML =
        '<div class="pairX">' + deck().map(card).join("") + "</div>";
    $("nextX").innerHTML =
      link("../car/history/?year=" + p.year, "Browse car history") +
      " " +
      link("?lab=TEL-07&cylinders=" + (b.n || 6), "Read a firing signal");
    publish({
      id: "PWR-04",
      kind: "Recorded entries and simulated firing frequency",
      inputs: p,
      source: catalog.url,
      credit: catalog.credit,
      digest: catalog.digest,
      columns: [
        "Season",
        "Car",
        "Entered engines",
        "Layout",
        "Capacity L",
        "Intake",
        "Example Hz",
      ],
      rows: deck().map((r) => {
        const t = anatomy(r);
        return [
          r.year,
          r.car,
          r.units.map((v) => v[0]).join(" / "),
          t.type,
          t.liters,
          t.air || null,
          t.hz,
        ];
      }),
    });
  }
  function sync() {
    controls(
      select("compare", "Reference season", years, p.compare) +
        select("year", "Compare with", years, p.year) +
        range("rpm", "Example crank speed", 3000, 15000, 250, p.rpm, " RPM"),
      (k, v) => {
        p[k] = +v;
        render(k !== "rpm");
      },
    );
    render();
  }
  guide({
    trial:
      "Compare the 2004 Ferrari with the 2025 McLaren. At the same engine speed, which one fires more often?",
    button: "Try 1988 vs 1989",
    action: () => {
      p.compare = 1988;
      p.year = 1989;
      sync();
    },
    reset: () => {
      stop();
      phase = 0;
      p = initial();
      sync();
    },
    book: "instruments",
    next: "",
    method:
      "RPM means revolutions per minute. In a four-stroke engine each cylinder fires once in two revolutions. Multiply RPM by the cylinder count and divide by 120 to get events per second (Hz). The shared speed is hypothetical. Bank angles, firing order and timing are schematic. Each season uses the car history catalog’s representative chassis for the leading constructor by wins. Engine options match year, constructor, entrant and engine maker. They cannot identify an individual race fitment. The captions date the latest selected rule milestone, which may precede the season.",
    refs:
      link(catalog.url, catalog.credit) +
      " · " +
      link("https://creativecommons.org/licenses/by/4.0/", "License"),
  });
  sync();
}
async function sound() {
  const n = +params.get("cylinders");
  const initial = () => ({
    scene: 0,
    rpm: 12000,
    cylinders: [4, 6, 8, 10, 12].includes(n) ? n : 6,
    order: 1,
  });
  let p = initial(),
    clip,
    worker,
    generation = 0,
    run,
    playing,
    graph;
  const { LIMIT, wav, pulses } = await import("./frequency.mjs" + rev);
  const scenes = [
    "Accelerate and shift",
    "Steady tone",
    "Two strong harmonics",
    "Silence",
    "My local WAV",
  ];
  const player = transport((i) => {
    const [t, hz, rpm, why] = run.rows[i];
    const x = 10 + (600 * i) / (run.rows.length - 1);
    $("cursorX").setAttribute("x1", x);
    $("cursorX").setAttribute("x2", x);
    stats([
      ["Peak", hz ? num(hz) + " Hz" : "—"],
      ["Estimated RPM", rpm ? num(rpm, 0) : "—"],
      ["Peak quality", why || "No peak"],
    ]);
    $("readX").textContent =
      why === "Ambiguous"
        ? "Two peaks compete. RPM is hidden."
        : !hz
          ? "No distinct engine tone."
          : p.scene === 4
            ? "Check the engine layout and harmonic before trusting this estimate."
            : "At " +
              num(hz) +
              " Hz the strongest tone repeats " +
              num(hz, 0) +
              " times per second.";
  });
  function quiet() {
    if (playing) {
      playing.close().catch(() => {});
      playing = null;
    }
  }
  function cancel() {
    generation++;
    worker?.terminate();
    quiet();
    player.pause();
    $("transportX").hidden = true;
    $("xCsv").disabled = $("xJson").disabled = true;
    $("directX").replaceChildren();
    $("readX").textContent = "";
  }
  function show() {
    const { rows, image, ceiling, n: windowSize, rate, df } = run;
    const shifts = rows.filter((r) => r[4]);
    const cv = document.createElement("canvas");
    cv.width = image.length;
    cv.height = image[0].length;
    const ctx = cv.getContext("2d"),
      px = ctx.createImageData(cv.width, cv.height);
    image.forEach((column, j) =>
      column.forEach((a, k) => {
        const i = 4 * ((cv.height - 1 - k) * cv.width + j);
        px.data.set(
          [8 + 245 * a ** 3, 21 + 209 * a, 39 + 193 * a * (2 - a), 255],
          i,
        );
      }),
    );
    ctx.putImageData(px, 0, 0);
    const x = (j) => 10 + (600 * j) / (rows.length - 1),
      y = (f) => 243 - (207 * f) / ceiling;
    let art =
      label(10, 21, "2,400 Hz", ink, 17) +
      label(610, 21, "Peak frequency", gold, 17, "end");
    for (let j = 0; j < rows.length; j++)
      if (rows[j][4])
        art +=
          line(x(j), 37, x(j), 243, red, 3) +
          label(x(j), 56, "↓", red, 18, "middle");
    art +=
      trace(
        rows.map((r, j) => (r[1] ? [x(j), y(r[1])] : null)),
        gold,
        2,
      ) +
      label(10, 270, num(rows[0][0], 2) + " s") +
      label(610, 270, num(rows.at(-1)[0], 2) + " s", ink, 16, "end") +
      '<line id="cursorX" x1="10" y1="36" x2="10" y2="243" stroke="white" stroke-width="2"/>';
    draw(
      "Time versus frequency. Bright bands show stronger tones.",
      '<div class="spectrumX">' + svg(art, 280) + "</div>",
    );
    graph = $("diagramX").firstChild;
    graph.prepend(cv);
    clickTime(
      graph,
      rows.map((r) => r[0]),
      player.jump,
      10 / 620,
      610 / 620,
    );
    $("directX").innerHTML =
      '<button id="soundX">Listen to clip</button><button id="shiftX" ' +
      (!shifts.length ? "disabled" : "") +
      ">Next possible shift</button>";
    $("shiftX").onclick = () =>
      player.jump(
        rows.indexOf(
          shifts.find((k) => k[0] > rows[player.index()][0]) || shifts[0],
        ),
      );
    $("soundX").onclick = async () => {
      if (playing) {
        quiet();
        $("soundX").textContent = "Listen to clip";
        return;
      }
      try {
        const data = clip ? wav(clip) : pulses(p),
          audio = new AudioContext(),
          src = audio.createBufferSource(),
          gain = audio.createGain();
        playing = audio;
        src.buffer = audio.createBuffer(1, data.signal.length, data.rate);
        src.buffer.copyToChannel(data.signal, 0);
        gain.gain.value = 0.12;
        src.connect(gain).connect(audio.destination);
        src.onended = () => {
          if (playing === audio) {
            quiet();
            $("soundX").textContent = "Listen to clip";
          }
        };
        $("soundX").textContent = "Stop sound";
        await audio.resume();
        if (playing === audio) src.start();
      } catch {
        quiet();
        $("readX").textContent =
          "Sound playback is unavailable here. You can still inspect the graph.";
      }
    };
    feedback(
      "Read left to right. Higher bands are higher pitches. Gold follows the strongest tone. Red marks a possible upshift.",
      p.scene === 2
        ? "A loud harmonic can fool the detector. The two peaks are too close in strength to choose confidently."
        : p.scene === 3
          ? "Silence has no engine speed to measure."
          : (shifts.length
              ? shifts.length +
                " possible shift" +
                (shifts.length === 1 ? "" : "s") +
                ". Look for a sudden drop in pitch."
              : "No sustained downward step found.") +
            " A harmonic is a multiple of the firing frequency. Changing the order changes the estimate, even with the same sound.",
    );
    player.set(
      rows.map((r) => r[0]),
      Math.floor(rows.length * 0.32),
    );
    publish({
      id: "TEL-07",
      kind: clip
        ? "Derived from local WAV · estimated RPM"
        : "Simulated pulse train · estimated RPM",
      inputs: { ...p, rpm: clip ? null : p.rpm },
      rate,
      windowSize,
      df,
      hop: run.hop,
      columns: [
        "Time s",
        "Peak Hz",
        "Estimated RPM",
        "Peak quality",
        "Possible shift",
      ],
      rows,
    });
  }
  function error(message) {
    cancel();
    draw("Audio status", "");
    stats([
      ["Signal", "—"],
      ["Peak", "—"],
      ["RPM", "—"],
    ]);
    feedback("No audio has been uploaded.", message);
    $("xTable").replaceChildren();
  }
  function compute() {
    cancel();
    $("xTable").replaceChildren();
    if (p.scene === 4 && !clip)
      return error(
        "Select an authorized WAV clip to begin. Your file stays in this tab.",
      );
    $("diagramX").textContent = "Analyzing frequency…";
    const key = generation;
    worker = new Worker(new URL("./frequency.mjs" + rev, import.meta.url), {
      type: "module",
    });
    worker.onmessage = ({ data }) => {
      if (key !== generation) return;
      worker.terminate();
      if (data.error) return error(data.error);
      run = data;
      show();
    };
    worker.onerror = () => {
      if (key === generation) error("The local analyzer could not start.");
    };
    worker.postMessage({ settings: p, bytes: clip });
  }
  function settings() {
    controls(
      select("scene", "Signal source", scenes, p.scene) +
        (p.scene === 4
          ? '<label>Authorized local file · 16-bit PCM WAV<input id="pickX" type="file" accept=".wav,audio/wav" data-clarity-mask="true"></label><small>0.35–8 seconds · 2 MiB maximum · mono or stereo · 8–48 kHz. No uploads.</small>'
          : range("rpm", "Example RPM", 4000, 15000, 250, p.rpm)) +
        '<div class="xPair">' +
        select(
          "cylinders",
          "Cylinders",
          [4, 6, 8, 10, 12].map((v) => [v, v]),
          p.cylinders,
        ) +
        select(
          "order",
          "Harmonic",
          [
            [1, "1st"],
            [2, "2nd"],
            [3, "3rd"],
          ],
          p.order,
        ) +
        "</div>",
      (k, v) => {
        p[k] = +v;
        if (k === "scene") {
          clip = null;
          settings();
        }
        compute();
      },
    );
    if ($("pickX"))
      $("pickX").onchange = async (e) => {
        const file = e.target.files[0];
        clip = null;
        cancel();
        const key = generation;
        if (!file || file.size > LIMIT)
          return error("Choose a PCM WAV no larger than 2 MiB.");
        try {
          const buffer = await file.arrayBuffer();
          if (generation === key) {
            clip = buffer;
            compute();
          }
        } catch {
          if (generation === key) error("The file could not be read.");
        }
      };
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      quiet();
      if ($("soundX")) $("soundX").textContent = "Listen to clip";
    }
  });
  guide({
    trial:
      "Find where the rising pitch drops. Then try a constant tone. Does the engine speed hold steady?",
    button: "Try a steady tone",
    action: () => {
      clip = null;
      p = initial();
      p.scene = 1;
      settings();
      compute();
    },
    reset: () => {
      clip = null;
      p = initial();
      settings();
      compute();
    },
    book: "instruments",
    next:
      link("?lab=PWR-04", "Compare engine eras") +
      link("?lab=OBS-01", "Inspect recorded RPM"),
    method:
      "The synthetic test signal imitates firing pulses. It is not an onboard recording. A Hann window and short-time Fourier transform split the waveform into frames roughly 0.16 seconds wide, spaced by 32 ms. The peak between 60 and 2,400 Hz is refined by fitting three log-power bins. RPM ≈ 120 × frequency / (cylinders × harmonic order), assuming even four-stroke firing. Peak quality describes spectral concentration, not accuracy. A strong rival peak hides the estimate. A sustained drop of over 15% in about 0.1 s suggests a possible shift. Doppler, wheel slip, aliasing, unrelated noises and a single dominant harmonic can mislead the estimate. Playback of the clip starts at the beginning. The chart can be scrubbed independently.",
    refs:
      link(
        "https://pmc.ncbi.nlm.nih.gov/articles/PMC7038416/",
        "Engine frequency study",
      ) +
      " · " +
      link(
        "https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.ShortTimeFFT.html",
        "Time and frequency",
      ),
  });
  settings();
  compute();
}
function incidents(source, report, simulate, hash) {
  const initial = () => ({
    mode: 7,
    detector: 0,
    cut: 98,
    loss: 12,
    jitter: 120,
    buffer: 80,
    hold: 0,
    stride: 1,
    seed: 47,
  });
  let p = initial(),
    rows,
    events;
  const player = transport((i) => {
    const r = rows[i],
      x = 18 + (580 * r.t) / rows.at(-1).t;
    $("packetX").setAttribute("x1", x);
    $("packetX").setAttribute("x2", x);
    $("readX").textContent =
      r.status +
      " · " +
      (r.lost ? "No arrival" : r.ms + " ms delay") +
      " · " +
      r.reasonText +
      (r.estimated ? " · Last speed held for display" : "") +
      " · Test label · " +
      report.names[r.label];
    $("packetPick").value = events.includes(i) ? i : "";
  });
  function render() {
    const { run, reference } = simulate(source, report, p);
    rows = run.rows;
    stats([
      ["Unknown", run.unknown + " / " + rows.length],
      ["True alerts", run.hits],
      ["False alerts", run.alerts],
    ]);
    const x = (i) => 18 + (580 * rows[i].t) / rows.at(-1).t;
    let s =
      label(18, 22, "Speed · km/h", aqua, 18) +
      label(598, 22, "Engine speed · RPM", gold, 18, "end");
    for (let j = 0; j < 3; j++) s += line(18, 44 + 56 * j, 598, 44 + 56 * j);
    s +=
      trace(
        rows.map((r, j) =>
          r.available ? [x(j), 155 - (112 * r.speed) / 600] : null,
        ),
        aqua,
        2,
      ) +
      trace(
        rows.map((r, j) =>
          r.available ? [x(j), 155 - (112 * r.rpm) / 15000] : null,
        ),
        gold,
        2,
      );
    for (const [i, r] of rows.entries()) {
      if (r.available || r.estimated)
        s += dot(
          x(i),
          155 - (112 * r.shown) / 600,
          r.estimated ? ink : aqua,
          2.3,
        );
      if (r.available) s += dot(x(i), 155 - (112 * r.rpm) / 15000, gold, 1.7);
      if (!r.available) s += rect(x(i) - 1.7, 180, 3.4, 14, ink);
      if (r.label) s += rect(x(i) - 1.7, 218, 3.4, 14, gold);
      if (r.flagged) s += rect(x(i) - 1.7, 256, 3.4, 14, red);
    }
    s +=
      label(18, 175, "Unknown", ink, 14) +
      label(18, 213, "Injected", gold, 14) +
      label(18, 251, "Alert", red, 14) +
      label(18, 298, "0 s") +
      label(598, 298, num(rows.at(-1).t) + " s", ink, 16, "end") +
      '<line id="packetX" y1="32" y2="273" stroke="white" stroke-dasharray="4 3" stroke-width="2"/>';
    draw(
      "Synchronized speed, engine RPM, missing packets, injected faults and detector alerts",
      svg(s, 310),
    );
    clickTime(
      $("diagramX"),
      rows.map((r) => r.t),
      player.jump,
      18 / 620,
      598 / 620,
    );
    events = rows
      .map((r, i) => (!r.available || r.label || r.flagged ? i : -1))
      .filter((x) => x >= 0);
    $("directX").innerHTML =
      '<button id="nextEventX" ' +
      (!events.length ? "disabled" : "") +
      ">Next event</button>" +
      select(
        "packetPick",
        "Inspect",
        [
          ["", "Select a time"],
          ...events.map((i) => [
            i,
            num(rows[i].t, 2) + " s · " + rows[i].status,
          ]),
        ],
        "",
      );
    $("nextEventX").onclick = () =>
      player.jump(events.find((j) => j > player.index()) ?? events[0]);
    $("packetPick").onchange = (e) => {
      if (e.target.value !== "") player.jump(+e.target.value);
    };
    feedback(
      "Archived Suzuka 2025 · Norris, lap 24. Blue is speed (0–600), gold is RPM (0–15,000). A white speed dot repeats an earlier value. Lines break where data is unknown.",
      "At 80 ms, " +
        reference.unknown +
        " samples are unknown. Your receiver has " +
        run.unknown +
        ". " +
        run.masked +
        " injected samples are hidden and " +
        run.misses +
        " reached the receiver without an alert. Holding a value helps the display only.",
    );
    $("extraX").innerHTML =
      '<div class="pairX"><article><h3>Do speed and RPM move together?</h3><p>Correlation · <b>' +
      num(run.correlation, 2) +
      "</b> on " +
      (rows.length - run.unknown) +
      " valid pairs. A value near +1 means they tend to rise together. Gear changes can break that pattern. A dash means too few pairs or no variation.</p></article><article><h3>What would you report?</h3><p>" +
      run.retained +
      " unavailable samples show a previous speed. Compare the white, gold and red rows. Which injected events arrived too late for the detector?</p></article></div>";
    player.set(rows.map((r) => r.t));
    publish({
      id: "OBS-03",
      kind: "Archived clock and simulated delivery · computed alarms",
      inputs: p,
      source: report.source,
      scores: hash,
      referenceUnknown: reference.unknown,
      totals: {
        tp: run.hits,
        fp: run.alerts,
        unknown: run.unknown,
        held: run.retained,
        unseen: run.masked,
        missed: run.misses,
        correlation: run.correlation,
      },
      columns: [
        "Elapsed s",
        "Packet",
        "Simulated delay ms",
        "Status",
        "Rule context or gap",
        "Injected event",
        "Held",
        "Score if received",
      ],
      rows: rows.map((r) => [
        r.t,
        r.i,
        r.lost ? null : r.ms,
        r.status,
        r.reasonText,
        report.names[r.label],
        r.estimated,
        r.available ? r.score : null,
      ]),
    });
  }
  function setup() {
    controls(
      select("mode", "Fault on a copy", report.names, p.mode) +
        range("buffer", "Wait before giving up", 20, 320, 10, p.buffer, " ms") +
        range("loss", "Packet loss", 0, 50, 1, p.loss, "%") +
        range("jitter", "Extra delay up to", 0, 300, 5, p.jitter, " ms") +
        select(
          "hold",
          "When speed is missing",
          ["Show a gap", "Hold for up to 1 s"],
          p.hold,
        ) +
        select(
          "stride",
          "Sampling",
          [
            [1, "Every packet"],
            [2, "Every second packet"],
            [3, "Every third packet"],
            [4, "Every fourth packet"],
          ],
          p.stride,
        ) +
        select(
          "detector",
          "Score to inspect",
          ["Rolling rules", "Isolation Forest"],
          p.detector,
        ) +
        range("cut", "Alert threshold", 75, 100, 1, p.cut) +
        range("seed", "Repeatable network pattern", 1, 100, 1, p.seed),
      (k, v) => {
        p[k] = +v;
        render();
      },
    );
    render();
  }
  guide({
    trial:
      "Imagine you have 80 milliseconds to hear from the car. Give the receiver more time. Can it recover every packet?",
    button: "Wait 160 ms",
    action: () => {
      p.buffer = 160;
      setup();
    },
    reset: () => {
      p = initial();
      setup();
    },
    book: "instruments",
    method:
      "The original sample clock drives playback. For each packet, a seeded random draw chooses loss. A second adds uniform extra delay to 18 ms. Drop arrivals after your wait limit. Sampling keeps every nth original packet. A missing speed, archive gap, lost or late packet stays unknown. A display hold never counts as a measurement. The earlier sensor lab’s detector scores are computed before transmission. This tests what the receiver can observe without retraining. True and false alerts count received samples at or above the cutoff with and without a synthetic label. The chart uses the same fault edits on a separate copy. Pearson correlation uses synchronized received speed and RPM pairs only. Rule context is not a forest explanation. No mechanical failure is inferred.",
    refs:
      link(archive, "OpenF1 channels") +
      " · " +
      link("?lab=OBS-02", "Detector training and scores"),
    next:
      link("?lab=OBS-02", "Compare detector accuracy") +
      link("?lab=OBS-01", "View original signal"),
  });
  setup();
}
