(() => {
  const base = new URL(".", document.currentScript.src);
  const ns = "http://www.w3.org/2000/svg";
  function item(tag, attrs) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs))
      node.setAttribute(key, value);
    return node;
  }
  let revision = 0;
  window.drawGuide = async (art, round, help) => {
    const version = ++revision;
    art.replaceChildren();
    art.classList.remove("annotated");
    const [, , km, turns, height, first, origin, dir, b, c, labels] =
      venues[round - 1];
    const stats =
      km.toFixed(3) +
      " km / " +
      (km / 1.609344).toFixed(2) +
      " mi · " +
      turns +
      " turns · " +
      (height == null ? "Elevation unlisted" : height + " m elevation change") +
      " · First GP " +
      first;
    help.textContent = stats + " · Drag after zooming. Esc closes.";
    const url =
      getComputedStyle(art).backgroundImage.match(/url\(["']?([^"')]+)/)?.[1];
    if (!url || !url.startsWith(base.href + "tracks/")) return;
    try {
      const reply = await fetch(url);
      if (!reply.ok) return;
      const data = new DOMParser()
        .parseFromString(await reply.text(), "image/svg+xml")
        .querySelector("path")
        ?.getAttribute("d");
      if (!data || version !== revision) return;
      const svg = item("svg", {
        viewBox: "-14 -14 528 528",
        width: "100%",
        height: "100%",
      });
      const line = item("path", {
        d: data,
        fill: "none",
        stroke: "#080809",
        "stroke-width": 15,
        "stroke-linejoin": "round",
      });
      svg.append(line);
      art.append(svg);
      art.classList.add("annotated");
      const len = line.getTotalLength(),
        at = (n) => line.getPointAtLength((((n + 100) % 100) * len) / 100);
      const bounds = [origin, b, c, origin];
      for (let k = 0; k < 3; k++) {
        const a = bounds[k],
          z = bounds[k + 1],
          span = ((z - a) * dir + 100) % 100;
        const part = line.cloneNode();
        part.setAttribute("stroke", ["#ff3028", "#f5f5f5", "#ffb640"][k]);
        part.setAttribute("stroke-width", 8);
        part.setAttribute(
          "stroke-dasharray",
          (span * len) / 100 + " " + ((100 - span) * len) / 100,
        );
        part.setAttribute(
          "stroke-dashoffset",
          (-(dir === 1 ? a : z) * len) / 100,
        );
        svg.append(part);
      }
      for (const [turn, n] of Object.entries(labels)) {
        const { x, y } = at(n);
        svg.append(
          item("circle", {
            cx: x,
            cy: y,
            r: 13,
            fill: "#131315",
            stroke: "white",
            "stroke-width": 1.5,
          }),
        );
        const text = item("text", {
          x,
          y: y + 5,
          fill: "white",
          "font-size": 14,
          "font-weight": 800,
          "text-anchor": "middle",
        });
        text.textContent = turn;
        svg.append(text);
      }
      const { x, y } = at(origin),
        p = at(origin + 0.2);
      const mark = item("g", {
        transform:
          "translate(" +
          x +
          " " +
          y +
          ") rotate(" +
          (Math.atan2(p.y - y, p.x - x) * 180) / Math.PI +
          ")",
      });
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 6; j++)
          mark.append(
            item("rect", {
              x: i * 6 - 9,
              y: j * 6 - 18,
              width: 6,
              height: 6,
              fill: (i + j) % 2 ? "white" : "black",
            }),
          );
      svg.append(mark);
      help.textContent =
        stats +
        " • Approximate guide · S1 red / S2 white / S3 gold · Chequered start" +
        (Object.keys(labels).length ? " · Selected turns numbered" : "") +
        " · Drag after zooming. Esc closes.";
    } catch {
      /* Original artwork remains available offline. */
    }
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
