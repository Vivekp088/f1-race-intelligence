// Orthographic graticule readings use the visible point under each tick.
(() => {
  const angle = (v, axis, digits = 1) =>
    Math.abs(v).toFixed(digits) + "°" + axis[Number(v < 0)];
  function instrument(canvas, projection) {
    const ctx = canvas.getContext("2d"),
      mid = projection.translate()[0],
      radius = projection.scale();
    const format = (p) => angle(p[1], "NS", 3) + " · " + angle(p[0], "EW", 3);
    const controls = document.createElement("div");
    controls.className = "earth-controls";
    const readout = document.createElement("span"),
      label = document.createElement("label"),
      routes = document.createElement("input");
    routes.type = "checkbox";
    routes.checked = true;
    label.append(routes, " Routes");
    label.style.cssText =
      "display:flex;align-items:center;min-height:44px;gap:6px";
    const daylight = document.createElement("input");
    daylight.type="checkbox";
    daylight.checked=canvas.id==="globe";
    const sun=document.createElement("label");
    sun.title="Show an approximate day and night boundary for the current time";
    sun.append(daylight," Daylight now");
    controls.append(readout, label, sun);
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
    // Both globes share the same edge falloff. Render it beneath the routes
    // and labels, independently of Studio’s time-of-day shading.
    function rim() {
      const [x,y]=projection.translate(), r=projection.scale();
      const light=ctx.createRadialGradient(x-.31*r,y-.44*r,0,x,y,r);
      light.addColorStop(0,"rgba(178,218,255,.19)");
      light.addColorStop(.56,"rgba(17,44,86,.04)");
      light.addColorStop(.95,"rgba(5,11,24,.48)");
      light.addColorStop(.994,"rgba(100,172,246,.19)");
      light.addColorStop(1,"rgba(195,223,255,.64)");
      ctx.save();
      ctx.beginPath();
      ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fillStyle=light;
      ctx.fill();
      ctx.restore();
    }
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
    function shade(center) {
      if (!daylight.checked) return;
      // Project the solar vector onto the visible hemisphere. Its z component distinguishes noon from midnight.
      const now = Date.now(),
        d = Math.PI / 180,
        lat = center[1] * d,
        dl = (180 - (now % 86400000) / 240000 - center[0]) * d,
        dec =
          -23.44 *
          d *
          Math.cos(
            (2 *
              Math.PI *
              ((now - Date.UTC(new Date(now).getUTCFullYear(), 0, 1)) /
                86400000 +
                10)) /
              365.25,
          );
      const sx = Math.cos(dec) * Math.sin(dl),
        sy =
          Math.cos(lat) * Math.sin(dec) -
          Math.sin(lat) * Math.cos(dec) * Math.cos(dl),
        sz =
          Math.sin(lat) * Math.sin(dec) +
          Math.cos(lat) * Math.cos(dec) * Math.cos(dl);
      const angle = Math.atan2(-sy, sx);
      ctx.save();
      ctx.translate(mid, mid);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.arc(0, 0, projection.scale(), Math.PI / 2, Math.PI * 1.5);
      for (let k = -90; k <= 90; k++)
        ctx.lineTo(-projection.scale() * sz * Math.cos(k * d), projection.scale() * Math.sin(k * d));
      ctx.closePath();
      ctx.fillStyle = "#01051291";
      ctx.fill();
      ctx.restore();
    }
    function wire(pan, scale, reset, redraw) {
      daylight.onchange=redraw;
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
    // Draw only on transition frames. The projected tangent supplies the car heading.
    function journey(center, point, name, interpolate, t) {
      const {geoDistance} = window.RaceGeo;
      const side=2*mid;
      ctx.save();
      if (routes.checked && t>0 && t<1 && interpolate && geoDistance(interpolate(0),point)>.002) {
        const at=interpolate(t);
        if(geoDistance(center,at)<Math.PI/2){
          const [x,y]=projection(at),[nx,ny]=projection(interpolate(Math.min(1,t+.005)));
          ctx.save();
          ctx.translate(x,y); ctx.rotate(Math.atan2(ny-y,nx-x)); ctx.scale(side/440,side/440);
          ctx.shadowColor="#000"; ctx.shadowBlur=3;
          ctx.fillStyle="#07111a";
          for(const xx of [-10,4]) for(const yy of [-7,3]) ctx.fillRect(xx,yy,6,4);
          ctx.fillStyle="#fff";ctx.fillRect(-11,-6,2,12);ctx.fillRect(10,-6,2,12);
          ctx.fillStyle="#ff5545";ctx.beginPath();ctx.moveTo(-9,-4);ctx.lineTo(2,-4);
          ctx.lineTo(11,-1);ctx.lineTo(11,1);ctx.lineTo(2,4);ctx.lineTo(-9,4);ctx.fill();
          ctx.fillStyle="#121c2a";ctx.fillRect(-2,-2,5,4);ctx.restore();
        }
      }
      if(t===1 && geoDistance(center,point)<Math.PI/2){
        const [x,y]=projection(point), unit=side/420;
        if (x>0 && x<side && y>0 && y<side) {
          ctx.font="600 "+(13*unit)+"px system-ui";
          const w=ctx.measureText(name).width+20*unit,h=24*unit;
          const px=Math.max(4,Math.min(side-w-4,x-w/2)),py=y<58*unit?y+18*unit:y-43*unit;
          ctx.beginPath();
          if(ctx.roundRect)ctx.roundRect(px,py,w,h,8*unit);
          else ctx.rect(px,py,w,h);
          ctx.fillStyle="#0b1322f2";
          ctx.fill();
          ctx.lineWidth=unit;
          ctx.strokeStyle="#ffffff55";
          ctx.stroke();
          ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
          ctx.fillText(name,px+w/2,py+h/2);
        }
      }
      ctx.restore();
    }
    return { journey, render, rim, shade, wire, routes, shift, controls, format };
  }
  window.RaceInstrument = instrument;
})();
