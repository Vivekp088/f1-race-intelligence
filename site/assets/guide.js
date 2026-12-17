// Each labelled drawing comes from the circuit publisher, with no inferred marker positions.
(() => {
  const $ = (id) => document.getElementById(id);
  window.drawGuide = (art, round, help) => {
    const [, , km, turns, height, first, laps, distance, wins, record, slug] =
      venues[round - 1];
    const old = { 9: "Portugal", 17: "Turkey" }[round];
    const source = old
      ? "https://www.formula1.com/en/racing/2021/" + old.toLowerCase()
      : "https://f1-circuits.com/circuits/" + slug;
    art.setAttribute(
      "aria-label",
      (old ? "2021 " : "") + turns + "-turn layout. " + km.toFixed(3) + " km.",
    );
    const img = new Image();
    img.draggable = false;
    img.alt = "Numbered " + turns + "-turn circuit layout";
    img.referrerPolicy = "no-referrer";
    const status = document.createElement("span"),
      link = document.createElement("a");
    link.href = source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = old
      ? "Formula 1 · 2021 layout ↗"
      : "F1 Circuits · track guide ↗";
    const header = document.createElement("div");
    header.className = "mapstats";
    for (const [label, val] of [
      ["Lap", km.toFixed(3) + " km / " + (km / 1.609344).toFixed(2) + " mi"],
      ["Turns", turns],
      ["Race", laps + " laps · " + distance],
      ["Elevation change", height == null ? "Unlisted" : height + " m"],
      ["First GP", first],
      ["Most wins", wins],
      ["Lap record", record],
    ]) {
      const cell = document.createElement("div"),
        strong = document.createElement("strong");
      strong.textContent = val;
      cell.append(label, strong);
      header.append(cell);
    }
    status.textContent = "Loading numbered map…";
    help.replaceChildren(header, status, " · ", link);
    art.replaceChildren(img);
    art.classList.remove("annotated");
    img.hidden = true;
    img.onload = () => {
      if (img.parentNode !== art) return;
      img.hidden = false;
      art.classList.add("annotated");
      status.textContent = "Zoom with + or − and drag to pan. Esc closes.";
    };
    img.onerror = () => {
      if (img.parentNode !== art) return;
      img.remove();
      status.textContent =
        "Numbered map unavailable. Showing the saved outline.";
    };
    img.src = old
      ? "https://media.formula1.com/content/dam/fom-website/2018-redesign-assets/Circuit%20maps%2016x9/" +
        old +
        "_Circuit.png"
      : "https://f1-circuits.com/images/tracks/hero/" + slug + "-hero.webp";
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
