// Orthographic graticule readings use the visible point under each tick.
(() => {
  const angle = (v, axis, digits = 1) =>
    Math.abs(v).toFixed(digits) + "°" + axis[Number(v < 0)];
  function instrument(canvas, projection) {
    const ctx = canvas.getContext("2d"),
      mid = canvas.width / 2,
      radius = projection.scale();
    const format = (p) => angle(p[1], "NS", 3) + " · " + angle(p[0], "EW", 3);
    const controls = document.createElement("div");
    controls.style.cssText =
      "padding:10px 12px;color:#f5f5f7;background:#15151e;display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;font:500 14px/1.55 system-ui;font-variant-numeric:tabular-nums";
    const readout = document.createElement("span"),
      label = document.createElement("label"),
      routes = document.createElement("input");
    routes.type = "checkbox";
    routes.checked = true;
    label.append(routes, " Routes");
    label.style.cssText =
      "display:flex;align-items:center;min-height:44px;gap:6px";
    controls.append(readout, label);
    canvas.after(controls);
    controls.style.maxWidth = "100%";
    controls.style.boxSizing = "border-box";
    canvas.tabIndex = 0;
    canvas.style.touchAction = "none";
    canvas.style.outlineOffset = "-4px";
    canvas.setAttribute(
      "aria-label",
      canvas.getAttribute("aria-label") +
        " Orbit with arrow keys. Plus and minus zoom. Home recenters.",
    );
    function render(center) {
      readout.textContent = "View center · " + format(center);
      ctx.save();
      ctx.translate(mid, mid);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "600 " + mid * 0.055 + "px monospace";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 24,
          x = Math.cos(a),
          y = Math.sin(a);
        const major = i % 12 === 0;

        ctx.moveTo(x * radius, y * radius);
        ctx.lineTo(
          x * (radius + mid * (major ? 0.03 : 0.014)),
          y * (radius + mid * (major ? 0.03 : 0.014)),
        );
        ctx.strokeStyle = "#b6c3d4";
        ctx.lineWidth = major ? 2 : 1;

        if (!major) continue;
        const coord = projection.invert([
          mid + x * (radius - 0.1),
          mid + y * (radius - 0.1),
        ]);
        const text =
          i % 24 === 0 ? angle(coord[0], "EW") : angle(coord[1], "NS");
        ctx.save();
        ctx.translate(x * (radius + mid * 0.045), y * (radius + mid * 0.045));
        ctx.rotate(i === 0 ? Math.PI / 2 : i === 24 ? -Math.PI / 2 : 0);
        ctx.strokeStyle = "#15151e";
        ctx.lineWidth = mid * 0.02;
        ctx.strokeText(text, 0, 0);
        ctx.fillStyle = "#fff";
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
      ctx.stroke();
      ctx.restore();
    }
    const shift = ([lon, lat], dx, dy) => [
      ((((lon + dx + 180) % 360) + 360) % 360) - 180,
      Math.max(-90, Math.min(90, lat + dy)),
    ];
    function wire(pan, scale, reset, redraw) {
      routes.onchange = redraw;
      canvas.onkeydown = (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const keys = {
          ArrowRight: [5, 0],
          ArrowLeft: [-5, 0],
          ArrowDown: [0, -5],
          ArrowUp: [0, 5],
        };
        if (Object.hasOwn(keys, e.key)) pan(...keys[e.key]);
        else if (e.key === "Home") reset();
        else if (["+", "=", "-"].includes(e.key)) scale(e.key === "-" ? -1 : 1);
        else return;
        e.preventDefault();
      };
    }
    return { render, wire, routes, shift, controls, format };
  }
  window.RaceInstrument = instrument;
})();
