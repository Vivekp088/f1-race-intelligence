(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    H = window.RaceHistory;
  const years = JSON.parse("@@INDEX@@");
  const loader = H.loader(async (path, signal) => {
    const response = await fetch("data/@@FOLDER@@/" + path, { signal });
    if (!response.ok) throw new Error("Race file unavailable. Check the connection and try again.");
    return new Uint8Array(await response.arrayBuffer());
  }, years);
  let state,
    pack = null,
    fileGeneration = 0;
  const text = (id, t) => {
    $(id).textContent = t;
  };
  function add(el, tag, caption, cls) {
    const n = document.createElement(tag);
    n.textContent = caption;
    if (cls) n.className = cls;
    el.append(n);
    return n;
  }
  const seconds = (ms) => (ms / 1000).toFixed(3);
  const lapTime = (ms) => (ms ? Math.floor(ms / 60000) + ":" + seconds(ms % 60000).padStart(6, "0") : "—");
  const signed = (n) => (n === null ? "—" : (n > 0 ? "+" : "") + seconds(n));
  const route = (y, r) => "history.html?year=" + y + "&round=" + r + "&type=race";
  const initialURL = new URLSearchParams(location.search);
  const selector = (id, list) => $(id).replaceChildren(...list.map(([key, name]) => new Option(name, key)));
  selector(
    "season",
    Object.keys(years)
      .reverse()
      .map((y) => [y, y]),
  );
  function drawChart(result, a, b) {
    $("plot").replaceChildren();
    const peak = Math.max(1, ...result.pairs.map((p) => Math.abs(p.delta || 0)));
    const width = 500,
      step = width / result.pairs.length;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 500 172");
    svg.setAttribute("aria-hidden", "true");
    function rect(x, y, w, h, color, title) {
      const bar = document.createElementNS(svg.namespaceURI, "rect");
      for (const [k, v] of Object.entries({
        x,
        y,
        width: w,
        height: h,
        fill: color,
        rx: Math.min(2, w * 0.1),
      }))
        bar.setAttribute(k, v);
      if (title) {
        const label = document.createElementNS(svg.namespaceURI, "title");
        label.textContent = title;
        bar.append(label);
      }
      svg.append(bar);
    }
    rect(0, 85.5, 500, 1, "var(--dim)");
    result.pairs.forEach(({ n, delta }, i) => {
      const h = delta === null ? 7 : Math.max(1, (Math.abs(delta) * 79) / peak);
      rect(
        (i + 0.1) * step,
        delta === null ? 82.5 : delta >= 0 ? 86 - h : 86,
        0.8 * step,
        h,
        delta === null ? "var(--dim)" : delta >= 0 ? "var(--telemetry)" : "var(--strategy)",
        "Lap " + n + " · " + signed(delta),
      );
    });
    $("plot").append(svg);
    text(
      "legend",
      "Laps " +
        result.pairs[0].n +
        "–" +
        result.pairs.at(-1).n +
        " · Above the line favors " +
        a +
        ". Below favors " +
        b +
        ". Each bar shows one lap, up to " +
        seconds(peak) +
        " s." +
        (result.missing ? " Gray marks missing times." : ""),
    );
  }
  function compare() {
    const reviewed = $("use-review").getAttribute("aria-pressed") === "true";
    const rows = reviewed ? state.rows.map((r) => ({ ...r, times: r.reviewed || r.times })) : state.rows;
    const a = rows[+$("left").value],
      b = rows[+$("right").value];
    const first = $("first").valueAsNumber,
      last = $("last").valueAsNumber;
    $("finding").replaceChildren();
    $("pairs").replaceChildren();
    $("figure").hidden = true;
    $("analysis").querySelector("details").hidden = true;
    $("first").max = $("last").max = Math.max(a.times.length, b.times.length);
    let result;
    try {
      result = H.compare(a.times, b.times, first, last);
    } catch (e) {
      text("finding", e.message);
      return;
    }
    const winner = result.gain >= 0 ? a : b;
    const faster = result.pairs.filter(
      (p) => p.delta !== null && (winner === a ? p.delta > 0 : p.delta < 0),
    ).length;
    if (result.missing)
      text(
        "finding",
        result.missing +
          (result.missing === 1 ? " lap has" : " laps have") +
          " incomplete timing. The total is withheld.",
      );
    else {
      add(
        $("finding"),
        "strong",
        result.gain === 0 ? "Equal time" : winner.name + " gained " + seconds(Math.abs(result.gain)) + " s",
      );
      add(
        $("finding"),
        "p",
        result.gain === 0
          ? "Both drivers recorded the same total."
          : winner.name +
              " was quicker on " +
              faster +
              " of " +
              result.pairs.length +
              " laps. The finish is shown separately.",
      );
    }
    drawChart(result, a.name, b.name);
    $("figure").hidden = false;
    $("analysis").querySelector("details").hidden = false;
    text("a", a.name);
    text("b", b.name);
    for (const pair of result.pairs) {
      const row = add($("pairs"), "tr", "");
      add(row, "td", pair.n);
      add(row, "td", lapTime(pair.left));
      add(row, "td", lapTime(pair.right));
      add(row, "td", signed(pair.delta), pair.delta > 0 ? "pos" : pair.delta < 0 ? "neg" : "");
    }
  }
  function render() {
    const { race, events, rows, local } = state;
    const { year, round, session } = race;
    try {
      window.RaceContext?.render(race, state.garage, state.firstDriver);
    } catch {
      window.RaceContext?.clear();
    }
    const imola = year === 2024 && round === 7;
    selector(
      "event",
      events.map(([n, name]) => [n, "R" + String(n).padStart(2, "0") + " · " + name]),
    );
    $("season").value = year;
    $("event").value = round;
    text("meta", year + " / Round " + String(round).padStart(2, "0"));
    text("event-name", race.name);
    document.title = race.name + " " + year + " · Race history · F1 Race Intelligence";
    const day = new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(race.date));
    text(
      "venue",
      race.place +
        " · " +
        day +
        (race.layout === "las-vegas-1" ? " UTC" : "") +
        " · " +
        race.laps +
        " laps · " +
        race.km +
        " km",
    );
    text("coverage", rows.length + " entries");
    $("director").hidden = !session;
    if (session) $("director").href = "studio.html?session=" + session + "&view=director";
    else $("director").removeAttribute("href");
    text("source", local ? "Local archive" : "F1DB");
    text(
      "entry-note",
      local && race.rows.length !== rows.length
        ? "This file lists " +
            rows.length +
            " entries. F1DB lists " +
            race.rows.length +
            ". Each source keeps its own classification."
        : "",
    );
    const dq = rows.filter((r) => r.place === "DSQ");
    text(
      "result-note",
      dq
        .map(
          (r) =>
            "Car " +
            r.no +
            " was disqualified. " +
            (r.times.length ? "Recorded timing extends to lap " + r.times.length + ". " : "") +
            (r.laps == null ? "No lap count is supplied in this result." : r.laps + " result laps."),
        )
        .join(" "),
    );
    $("standings").replaceChildren();
    for (const r of rows) {
      const tr = add($("standings"), "tr", "");
      add(tr, "td", r.place);
      const who = add(tr, "td", r.name);
      add(who, "small", r.team + " · #" + r.no + (r.shared ? " · Shared" : ""));
      add(tr, "td", r.laps ?? "—");
      add(tr, "td", r.result || "—");
    }
    const choices = rows.flatMap((r, i) => (r.times.some(Boolean) ? [[i, r.name + " · " + r.no]] : []));
    const timed = choices.length >= 2;
    $("analysis").hidden = !timed;
    text("timing", !timed ? "Results only" : local ? "Local timing" : "Saved timing");
    let note = local
      ? "The local clock includes lap 1. Gaps and disputed laps remain blank."
      : "Comparisons start at lap 2. The opening times differ from FIA charts. Open the local archive to include lap 1.";
    if (!timed)
      note =
        local || year < 1982
          ? "These records have no paired lap times. Classification is available."
          : "This race has no saved replay. Open the local archive to check for timed laps.";
    if (!local && [9157, 9496, 11353, 11428].includes(session))
      note +=
        " Some adjacent laps are withheld because their timing labels disagree. The local archive uses the FIA-reviewed split.";
    if (local?.assigned)
      note += " Car 51 is linked to Rafael Câmara for this event after an FIA cross-check.";
    $("review").hidden = !local?.conflicts;
    if (local?.conflicts) {
      note += " " + local.conflicts + " disputed laps are excluded.";
      const accepted = local.disputes.filter((d) => d.reviewed).length;
      $("finish-source").href =
        "https://www.formula1.com/en/results/" +
        year +
        "/races/" +
        (year === 1988 ? 527 : 543) +
        "/brazil/race-result";
      $("best-source").href = $("finish-source").href.replace("race-result", "fastest-laps");
      $("position-source").hidden = year !== 1988;
      $("use-review").hidden = !accepted;
      text(
        "evidence-summary",
        accepted +
          " of " +
          local.conflicts +
          " times can be included in a separate comparison. " +
          (year === 1988 ? "The official Piquet gap is +1:08.581. The local result is 0.010 s higher." : ""),
      );
      $("use-review").onclick = () => {
        const on = $("use-review").getAttribute("aria-pressed") !== "true";
        $("use-review").setAttribute("aria-pressed", String(on));
        text("use-review", on ? "Return to original timing" : "Include reviewed times in comparison");
        text("timing", on ? "Reviewed comparison" : "Local timing");
        text(
          "limits",
          on
            ? "Includes derived durations. Unresolved laps remain blank. Original results are unchanged."
            : note,
        );
        compare();
      };
      for (const item of local.disputes) {
        const tr = add($("variants"), "tr", "");
        add(tr, "td", item.name);
        add(tr, "td", item.lap);
        for (const v of item.variants) add(tr, "td", v.time + " · P" + v.position);
        add(
          tr,
          "td",
          (item.reviewed ? item.resolution + " " + lapTime(item.reviewed) : "Time unresolved") +
            (item.position ? " · P" + item.position : ""),
        );
      }
    }
    if (!session && timed) note += " This race has no saved replay.";
    text("limits", note);
    $("local-source").hidden = !local;
    $("local-info").hidden = Boolean(local);
    if (timed) {
      selector("left", choices);
      selector("right", choices);
      $("left").value = choices[Number(imola)][0];
      $("right").value = choices[Number(!imola)][0];
      $("first").min = local ? 1 : 2;
      const end = Math.min(rows[choices[0][0]].times.length, rows[choices[1][0]].times.length);
      $("first").value = Math.max(local ? 1 : 2, end - 14);
      $("last").value = end;
      compare();
    }
    for (const link of document.querySelectorAll(".shortcuts a")) {
      const url = new URL(link.href);
      if (+url.searchParams.get("year") === year && +url.searchParams.get("round") === round)
        link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    $("event-body").hidden = false;
  }
  let nonce = 0;
  async function display(params, mode) {
    const generation = ++nonce;
    window.RaceContext?.clear();
    $("use-review").setAttribute("aria-pressed", "false");
    text("use-review", "Include reviewed times in comparison");
    loader.cancel();
    state = null;
    $("failed").hidden = true;
    $("event-body").hidden = true;
    for (const id of [
      "standings",
      "finding",
      "plot",
      "legend",
      "pairs",
      "variants",
      "left",
      "right",
      "a",
      "b",
      "limits",
      "source",
      "timing",
      "result-note",
      "entry-note",
    ])
      $(id).replaceChildren();
    $("local-source").hidden = true;
    $("review").open = false;
    $("analysis").querySelector("details").open = false;
    $("first").value = $("last").value = "";
    document.title = "Race history · F1 Race Intelligence";
    $("share").disabled = true;
    $("event").disabled = true;
    text("progress", "Opening the race…");
    try {
      const { year, round } = H.request(params);
      $("season").value = year;
      if (mode === "push") history.pushState(null, "", route(year, round));
      const result = await loader.load(year, round, pack);
      if (!result || generation !== nonce) return;
      state = result;
      render();
      if (mode === "replace") history.replaceState(null, "", route(year, round));
      text("progress", "");
      $("event").disabled = false;
      $("share").disabled = false;
    } catch (e) {
      if (generation !== nonce) return;
      state = null;
      $("event").replaceChildren();
      text(
        "progress",
        e.message.includes("round") || e.message.includes("season") || e.message.includes("Grand Prix")
          ? e.message
          : "The race could not be verified. Retry or choose another season.",
      );
      $("failed").hidden = false;
    }
  }
  function select(y, r) {
    return display(new URLSearchParams({ year: y, round: r }), "push");
  }
  $("season").onchange = () => select($("season").value, 1);
  $("event").onchange = () => select($("season").value, $("event").value);
  document.querySelectorAll(".shortcuts a").forEach(
    (a) =>
      (a.onclick = (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        display(new URL(a.href).searchParams, "push");
      }),
  );
  $("retry").onclick = () => display(new URLSearchParams(location.search), "replace");
  window.addEventListener("popstate", () => display(new URLSearchParams(location.search)));
  for (const id of ["left", "right", "first", "last"])
    $(id).oninput = () => {
      if (!state) return;
      if (id === "left" || id === "right") {
        const end = Math.min(...["left", "right"].map((k) => state.rows[+$(k).value].times.length));
        if ($("last").valueAsNumber > end) {
          $("last").value = end;
          $("first").value = Math.max(state.local ? 1 : 2, end - 14);
        }
      }
      compare();
    };
  window.addEventListener("pagehide", () => {
    fileGeneration++;
    if (!pack) return;
    pack = null;
    window.RaceContext?.clear();
    $("use-review").setAttribute("aria-pressed", "false");
    text("use-review", "Include reviewed times in comparison");
    loader.cancel();
    state = null;
    $("event-body").hidden = true;
    $("zip").value = "";
    text("file-status", "");
    text("choose", "Open local data");
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) display(new URLSearchParams(location.search));
  });
  $("share").onclick = async () => {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      text("progress", "Race link copied. The local file stays private.");
    } catch {
      text("progress", url);
    }
  };
  $("choose").onclick = $("local-button").onclick = () => {
    if (!pack) return $("zip").click();
    fileGeneration++;
    pack = null;
    text("file-status", "");
    text("choose", "Open local data");
    display(new URLSearchParams(location.search));
  };
  $("zip").onchange = async () => {
    const file = $("zip").files[0];
    if (!file) return;
    $("zip").value = "";
    const generation = ++fileGeneration;
    text("file-status", "Verifying the local archive…");
    try {
      const data = await H.openPack(file);
      if (generation !== fileGeneration) return;
      pack = data;
      text("choose", "Close local data");
      text("file-status", "Local archive open · Only this tab can use the file.");
      display(new URLSearchParams(location.search));
    } catch (e) {
      if (generation === fileGeneration) text("file-status", e.message);
    }
  };
  display(initialURL, "replace");
})();
