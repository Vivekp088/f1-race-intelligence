// Generated from Circuit 3D's reference laps at build time. The globe never
// downloads the full telemetry or starts a 3D renderer for this chart.
(() => {
  "use strict";
  const profiles = /*ATLAS_PROFILES*/[];
  const chart = document.getElementById("atlasProfile");
  if (!chart || !profiles.length) return;

  const relief = document.getElementById("relief");
  const note = document.createElement("p");
  document.querySelector("#atlas .atlas-notes")?.append(note);
  chart.setAttribute("role", "img");
  chart.innerHTML = `
    <div class="ridge-heading"><strong>Estimated elevation</strong><span></span></div>
    <div class="ridge-plot">
      <svg viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="atlasSlope" x2="0" y2="1">
          <stop stop-color="currentColor" stop-opacity=".34"/>
          <stop offset="1" stop-color="currentColor" stop-opacity=".03"/>
        </linearGradient></defs>
        <path d="M40 0V120 M80 0V120" stroke="#8799b6" stroke-opacity=".45" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>
        <polygon fill="url(#atlasSlope)"/>
        <polyline stroke="currentColor" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none"/>
      </svg>
      <i></i>
    </div>
    <div class="ridge-sectors"><span>S1</span><span>S2</span><span>S3</span></div>`;

  const plot = chart.querySelector(".ridge-plot");
  let current;
  const format = metres => window.RaceUnits?.speedLabel?.() === "mph"
    ? Number((metres * 3.28084).toFixed(1)) + " ft" : metres + " m";

  function describe(index) {
    const [range, peak] = profiles[index];
    const sector = Math.floor(peak / 200) + 1;
    if (relief) relief.textContent = "≈ " + format(range);
    chart.querySelector(".ridge-heading span").textContent = "Peak in S" + sector;
    chart.setAttribute("aria-label", "Estimated elevation over three sectors. About " +
      format(range) + " from lowest to highest point. Peak in sector " + sector + ".");
  }

  function show(index) {
    if (!profiles[index]) {
      current = undefined;
      chart.hidden = true;
      note.hidden = true;
      return;
    }
    chart.hidden = note.hidden = false;
    describe(index);
    if (current === index) return;
    current = index;
    const [, peak, year, points] = profiles[index];
    const summit = Math.round(peak / 5) % points.length;
    const line = [...points, points[0]].map((h, x) => x + "," + (110 - h)).join(" ");
    plot.querySelector("polyline").setAttribute("points", line);
    plot.querySelector("polygon").setAttribute("points", "0,120 " + line + " 120,120");
    plot.style.setProperty("--peak-x", 100 * summit / points.length + "%");
    plot.style.setProperty("--peak-y", 100 * (110 - points[summit]) / 120 + "%");
    if (plot.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      plot.getAnimations().forEach(a => a.cancel());
      plot.animate([{clipPath:"inset(0 100% 0 0)"}, {clipPath:"inset(0)"}],
        {duration:520, easing:"cubic-bezier(.2,.65,.3,1)"});
    }
    const source = index === 11 ? "Spa’s circuit plan" :
      index === 14 ? "the 2026 lap and Madrid’s published heights at turns 2 and 7" :
      "a saved " + year + " lap";
    note.textContent = "The elevation preview uses " + source +
      ". Each third shows one sector. The scale changes for each track.";
  }

  show.range = index => profiles[index]?.[0] ?? null;
  show.format = format;
  window.atlasProfile = show;
  window.addEventListener("unitschange", () => {
    if (current !== undefined) describe(current);
  });
})();
