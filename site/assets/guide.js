// No image or remote data requests. The timing cuts and label anchors are bundled.
(() => {
  const $ = (id) => document.getElementById(id);
  const node = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const svg = (parent, tag, attrs, text) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text != null) n.textContent = text;
    parent.append(n);
    return n;
  };
  function marker(group, text, [x, y, a, b], width, color, ink = "#fff") {
    svg(group, "line", {
      x1: x,
      y1: y,
      x2: a,
      y2: b,
      stroke: color,
      "stroke-width": 1.6,
    });
    svg(group, "circle", {
      cx: x,
      cy: y,
      r: 3,
      fill: color,
      stroke: "#111",
      "stroke-width": 1,
    });
    svg(group, "rect", {
      x: a - width / 2,
      y: b - 14,
      width,
      height: 28,
      rx: width === 30 ? 14 : 5,
      fill: "#101012",
      stroke: color,
      "stroke-width": 1.5,
    });
    svg(
      group,
      "text",
      {
        x: a,
        y: b + 5.6,
        "text-anchor": "middle",
        fill: ink,
        "font-size": 16,
        "font-weight": 750,
      },
      text,
    );
  }
  function drawing(art, d) {
    const root = svg(art, "svg", {
      viewBox: "0 0 1000 620",
      "aria-hidden": true,
      class: "racingLine",
    });
    const colors = ["#ff4942", "#fff", "#ffbf46"];
    const track = svg(root, "g", {
      fill: "none",
      "stroke-width": 11,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    });
    for (const path of d.s)
      svg(track, "path", { d: path, stroke: "#090909", "stroke-width": 20 });
    d.s.forEach((path, i) =>
      svg(track, "path", { d: path, stroke: colors[i], "data-sector": i+1 }),
    );
    const timing = svg(root, "g", { class: "timing" });
    d.tags.forEach((tag, i) => {
      marker(timing, "S" + (i + 1), tag, 40, colors[i], colors[i]);
      if (i) {
        const [x, y] = d.s[i].slice(1).split(" ")[0].split(",");
        svg(timing, "circle", {
          cx: x,
          cy: y,
          r: 7,
          fill: colors[i],
          stroke: "#090909",
          "stroke-width": 3,
        });
      }
    });
    const pit = svg(root, "g", { class: "pitLayer" });
    svg(pit, "path", {
      d: d.pit,
      fill: "none",
      stroke: "#080808",
      "stroke-width": 7,
    });
    svg(pit, "path", {
      d: d.pit,
      fill: "none",
      stroke: "#83e2da",
      "stroke-width": 4,
      "stroke-dasharray": "6 3",
    });
    d.pins.forEach((pin, i) =>
      marker(pit, i ? "PIT OUT" : "PIT IN", pin, 78, "#83e2da", "#b7fffa"),
    );
    const [x, y, angle] = d.start;
    const line = svg(root, "g", {
      transform: "translate(" + x + " " + y + ") rotate(" + angle + ")",
      class: "startLine",
    });
    svg(line, "rect", {
      x: -10,
      y: -20,
      width: 20,
      height: 40,
      fill: "#fff",
      stroke: "#000",
      "stroke-width": 2,
    });
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 8; j++)
        if ((i + j) % 2 === 0)
          svg(line, "rect", {
            x: i * 5 - 10,
            y: j * 5 - 20,
            width: 5,
            height: 5,
            fill: "#090909",
          });
    const turns = svg(root, "g", { class: "turnLayer" });
    for (const [label, ...anchor] of d.turns)
      marker(turns, label, anchor, 30, "#dedee1");
  }
  window.drawRacingLine = drawing;
  window.drawGuide = (art, round, help, trigger) => {
    const [, , km, turns, height, first, laps, distance, wins, record, slug] =
      venues[round - 1];
    const calendar = $("calendar-data");
    const race = calendar
      ? JSON.parse(calendar.textContent).races.find((r) => r.round === round)
      : null;
    const d = window.lapLayouts?.[round - 1];
    const kicker = $("track-zoom-dialog").querySelector(".track-zoom-kicker");
    kicker.textContent = "CIRCUIT VIEWER";
    if (race?.sprint || trigger?.dataset.sprint === "true")
      kicker.append("  ", node("span", "sprintTag", "SPRINT"));
    if (round === 19)
      $("track-zoom-title").textContent =
        "Austin, Texas · Circuit of the Americas";
    const stage = art.parentElement;
    $("mapLayers")?.remove();
    stage.parentElement.querySelector(".splitLegend")?.remove();
    art.replaceChildren();
    art.classList.remove("annotated");
    help.replaceChildren();
    if (!d) {
      help.textContent = "Map data failed to load. Reload this page to retry.";
      return;
    }
    art.classList.add("annotated");
    art.setAttribute(
      "aria-label",
      d.year + " reference lap. " + turns + " turns. " + km.toFixed(3) + " km.",
    );
    drawing(art, d);
    const controls = node("div", "mapLayers");
    controls.id = "mapLayers";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Map layers");
    const group = node("div", "layerModes");
    for (const mode of ["Turns", "Sectors", "Both"]) {
      const btn = node("button", "", mode);
      btn.type = "button";
      btn.onclick = () => {
        for (const el of group.children)
          el.setAttribute("aria-pressed", String(el === btn));
        art.dataset.mode = mode;
      };
      group.append(btn);
    }
    controls.append(group);
    group.lastElementChild.click();
    for (const [text, key] of [
      ["Start / finish", "start"],
      ["Pit in / out", "pits"],
    ]) {
      const label = node("label", "layerCheck"),
        input = node("input");
      input.type = "checkbox";
      input.checked = true;
      input.onchange = () => (art.dataset[key] = String(input.checked));
      input.onchange();
      label.append(input, text);
      controls.append(label);
    }
    const ref = node(
      "span",
      "lapRef",
      d.year + " layout",
    );
    controls.append(ref);
    stage.before(controls);
    const header = node("div", "mapstats");
    for (const [label, val] of [
      ["Lap", km.toFixed(3) + " km / " + (km / 1.609344).toFixed(2) + " mi"],
      ["Turns", turns],
      ["Race", laps + " laps · " + distance],
      ["Elevation change", height == null ? "Unlisted" : height + " m"],
      ["First GP", first],
      ["Most wins", wins],
      ["Lap record", record],
    ]) {
      const cell = node("div", "", label);
      cell.append(node("strong", "", val));
      header.append(cell);
    }
    const legend = node("div", "splitLegend");
    window.raceBoard(legend,round-1);
    stage.after(legend);
    const link = node("a", "", "Track guide ↗");
    link.href = "https://f1-circuits.com/circuits/" + slug;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const source = node("a", "", "Timing data ↗");
    source.href = "https://github.com/TracingInsights/" + d.year;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    help.append(
      header,
      d.year +
        " map reference · Pit timing from laps " +
        d.stop +
        "–" +
        (d.stop + 1) +
        " · ",
      link,
      " · ",
      source,
    );
  };
  document.addEventListener("click", (e) => {
    const art = e.target.closest(".circuit-art");
    if (art && !art.closest("dialog"))
      (
        art.closest(".hero-intelligence,.passport-visual") ||
        art.closest(".race-card")
      )
        ?.querySelector(".track-zoom-launch")
        ?.click();
  });
})();

// Race leaders are independent observations. Never splice them into replay telemetry.
(() => {
  const create = (tag, text) => {
    const element = document.createElement(tag);
    if (text) element.textContent=text;
    return element;
  };
  window.raceBoard = (container,index,seek,ride=false) => {
    const event = window.raceSectorBests?.[index];
    if (!container || !event) return;
    container.replaceChildren();
    container.classList.add("race-bests");
    const heading = create("strong", event.year+" · Fastest race sectors");
    const row=create("div");
    row.className="race-bests-row";
    const compact = container.id==="sectorTimes";
    event.best.forEach((item,i)=>{
      const entry=create(ride ? "a" : seek ? "button":"span");
      const names=item ? Object.entries(item.drivers).map(([code,lap])=>code+(lap && !compact?" L"+lap:"")).join(" / ") : "–";
      entry.append(create("b","S"+(i+1)+" · "+names),create("small",item?(item.ms/1000).toFixed(3)+" s":"No split"));
      if (seek) {
        entry.type="button";
        entry.title="Jump to sector "+(i+1)+" on the loaded lap";
        entry.setAttribute("aria-label",entry.textContent+". "+entry.title);
        entry.onclick=()=>seek(i);
      }
      if (ride) {
        const root=container.id==="passportBests"?"../":"";
        entry.href=root+"studio.html?view=map&camera=chase&venue="+index+"&sector="+(i+1);
        entry.title="Ride sector "+(i+1)+" on the reference lap in Circuit 3D";
        entry.setAttribute("aria-description",entry.title);
      }
      row.append(entry);
    });
    if (!compact) container.append(heading);
    container.append(row);
    if (compact) return;
    const note=create("small", (ride?"Choose a sector to ride the 3D reference lap. ":seek?"Select a sector to seek on the loaded lap. ":"") +
      (event.id?"Derived from complete race laps in the archive. ":"Recorded race timing. ")+"Splits may come from different laps. ");
    const link=create("a",event.id?"OpenF1":"FIA timing");
    link.href=event.source || "https://api.openf1.org/v1/laps?session_key="+event.id;
    note.append(link);
    container.append(note);
  };
  if ($("passportBests")) {
    window.drawAtlasCard=(index)=>{
      const layout=window.lapLayouts?.[index], art=$("passport-track");
      if (!layout || !art) return;
      art.replaceChildren();
      art.classList.add("annotated");
      window.drawRacingLine(art,layout);
      art.setAttribute("aria-label",$("passport-venue").textContent+" · "+layout.year+" reference with three timing sectors");
      document.querySelector(".passport-track-caption").textContent=layout.year+" reference · Select a sector below to ride in 3D.";
      window.raceBoard($("passportBests"),index,null,true);
    };
    window.drawAtlasCard(Number($("passport-race")?.value)-1);
  }
  function $(id){return document.getElementById(id)}
})();
