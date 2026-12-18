// Worked example from the saved OpenF1 session. Values are in milliseconds.
(() => {
  const $ = (id) => document.getElementById(id);
  const sample = {
    VER: [18351, 37667, 33651],
    PIA: [18350, 37869, 34045],
    ANT: [18267, 37365, 33862],
    RUS: [18298, 37417, 34606],
    NOR: [18408, 37717, 34051],
  };
  const map = $("labMap");
  if (!map || !window.drawRacingLine || !window.lapLayouts) return;
  window.drawRacingLine(map, window.lapLayouts[23]);
  const lines = map.querySelectorAll(
    "g:first-child > path:not([stroke-width])",
  );
  let driver = "VER",
    active = -1;
  function update() {
    const splits = sample[driver],
      ms = splits.reduce((a, b) => a + b, 0);
    $("labName").textContent = window.driverNames[driver];
    $("labTime").textContent = "1:" + ((ms - 60000) / 1000).toFixed(3);
    for (const b of $("labCars").children)
      b.setAttribute("aria-pressed", b.textContent === driver);
    for (const [i, t] of splits.entries()) {
      const b = $("labCuts").children[i];
      b.setAttribute("aria-pressed", active === i);
      b.lastChild.textContent = (t / 1000).toFixed(3) + " s";
      $("lapStrip").children[i].style.flex = t;
      lines[i].style.opacity = active < 0 || i === active ? 1 : 0.16;
    }
    const best = Math.min(...Object.values(sample).map((row) => row[active]));
    $("labText").textContent =
      active < 0
        ? "Bar widths show time spent in each sector."
        : "S" +
          (active + 1) +
          " · " +
          (best === splits[active]
            ? "Fastest of the five drivers."
            : ((splits[active] - best) / 1000).toFixed(3) +
              " s off the fastest of these five.");
    $("labReplay").href =
      "replay.html?session=11436&drivers=" +
      encodeURIComponent(driver) +
      "," +
      (driver === "VER" ? "PIA" : "VER") +
      "&lap=24";
  }
  for (const b of $("labCars").children)
    b.onclick = () => {
      const code = b.textContent.trim();
      if (!Object.hasOwn(sample, code)) return;
      driver = code;
      update();
    };
  for (let i = 0; i < 3; i++) {
    const b = document.createElement("button");
    b.append("S" + (i + 1), document.createElement("strong"));
    b.onclick = () => {
      active = active === i ? -1 : i;
      update();
    };
    $("labCuts").append(b);
    $("lapStrip").append(document.createElement("span"));
  }
  update();
})();

// Keep the full homepage visible and preserve native anchor navigation.
(() => {
  document.querySelectorAll("#main > section").forEach(section => {
    section.hidden = false;
  });
  addEventListener("hashchange", () => {
    document.querySelectorAll(".site-nav-more").forEach(menu => {
      menu.open = false;
    });
  });
})();
