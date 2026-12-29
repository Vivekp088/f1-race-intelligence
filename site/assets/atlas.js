(() => {
  const $ = (id) => document.getElementById(id),
    canvas = $("earth"),
    ctx = canvas.getContext("2d");
  const {
    geoOrthographic,
    geoPath,
    geoGraticule10,
    geoDistance,
    geoInterpolate,
    land,
  } = window.RaceGeo;
  const calendar = $("calendar-data");
  if (!calendar) return;
  const races = JSON.parse(calendar.textContent).races.map(r=>r.track_id==="austin-1"?{...r,name:"Austin, Texas",venue:"Austin, Texas"}:r),
    places = JSON.parse($("locations").textContent).map((a) => a.slice(0, 2));
  const globe = geoOrthographic().scale(249).translate([270, 270]),
    path = geoPath(globe, ctx),
    grid = geoGraticule10();
  const instrument=RaceInstrument(canvas,globe);
  const route = { type: "LineString", coordinates: places };
  let center = places[0],
    index = -1,
    frame,
    timer,
    follow = true,
    visible = [];
  function draw(flight, progress=1) {
    globe.rotate([-center[0], -center[1]]);
    ctx.clearRect(0, 0, 540, 540);
    function layer(shape, fill, stroke, width) {
      ctx.beginPath();
      path(shape);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.lineWidth = width;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
    }
    const ocean = ctx.createRadialGradient(200, 174, 20, 270, 270, 253);
    ocean.addColorStop(0, "#203b5c");
    ocean.addColorStop(1, "#09090b");
    layer({ type: "Sphere" }, ocean, "#68686c", 1);
    layer(land, "#607889", "#aac3d0", 0.7);
    instrument.rim();
    layer(grid, null, "#ffffff20", 0.6);
    if(instrument.routes.checked) layer(route, null, "#ff5855", 1.6);
    if (instrument.routes.checked && index > 0)
      layer(
        { type: "LineString", coordinates: places.slice(index - 1, index + 1) },
        null,
        "white",
        2,
      );
    visible = [];
    places.forEach((point, i) => {
      if (geoDistance(center, point) > Math.PI / 2) return;
      const [x, y] = globe(point);
      visible.push({ x, y, i });
      ctx.beginPath();
      ctx.arc(x, y, i === index ? 7 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = i === index ? "#ff2018" : "white";
      ctx.fill();
      ctx.strokeStyle = i === index ? "white" : "#191919";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (i === index) {
        ctx.beginPath();
        ctx.arc(x, y, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
    instrument.render(center);
    if(index>=0) instrument.journey(center,places[index],races[index].venue,flight,progress);
  }
  const codes = JSON.parse($("locations").textContent);
  const flag = document.createElement("img");
  flag.alt="";flag.width=32;flag.height=24;flag.style.cssText="vertical-align:middle;margin-right:10px";
  let flags;
  function setFlag(){
    const url=flags?.[codes[index]?.[2]];
    if(url){flag.src=url;$("place").prepend(flag)}
  }
  fetch("assets/flags.json").then(r=>r.json()).then(data=>{flags=data;setFlag()}).catch(()=>{});
  const pick = $("stop");
  races.forEach((race, i) =>
    pick.add(
      new Option(String(i + 1).padStart(2, "0") + "  /  " + race.venue + (race.sprint?" · Sprint":""), i),
    ),
  );

  function circuitGeography(node, point) {
    const [lon, lat] = point;
    const format = (v, positive, negative) => Math.abs(v).toFixed(4) + "° " + (v < 0 ? negative : positive);
    node.style.cssText = "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 16px;margin:12px 0;font-size:.85rem;line-height:1.5";
    node.replaceChildren();
    function field(label, value) {
      const box = document.createElement("div"), caption = document.createElement("small"), data = document.createElement("strong");
      caption.textContent = label; caption.style.display = "block"; data.textContent = value; box.append(caption,data); node.append(box); return data;
    }
    field("Latitude", format(lat,"N","S")); field("Longitude",format(lon,"E","W"));

  }
  function show(i) {
    index = (i + races.length) % races.length;
    const r = races[index],
      [, , km, turns, height, first] = venues[index];
    pick.value = index;
    $("flight").textContent = index
      ? "From " +
        races[index - 1].venue +
        " · " +
        Math.round(
          6371 * geoDistance(places[index - 1], places[index]),
        ).toLocaleString() +
        " km great-circle distance"
      : "Season opener";
    $("place").textContent = r.venue; setFlag();
    if ($("worldTour")) $("worldTour").href="studio.html?view=globe&seasonTour=2027&stopTour="+index;
    let geography = $("atlasGeography");
    if (!geography) { geography = document.createElement("div"); geography.id = "atlasGeography"; $("country").parentElement.after(geography); }
    circuitGeography(geography, places[index]);
    $("country").textContent =
      r.name +
      " GP  /  " +
      new Date(r.race_start_utc).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: r.venue_timezone,
      });
    if(r.sprint){
      const badge=document.createElement("span")
      badge.className="sprintTag"
      badge.textContent="SPRINT"
      $("country").append("  ",badge)
    }
    $("distance").textContent =
      km.toFixed(3) + " km · " + (km / 1.609344).toFixed(2) + " mi";
    $("bends").textContent = turns;
    $("relief").textContent = height === null ? "Unlisted" : height + " m";
    $("debut").textContent = first;
    const peers = races.filter((_, j) => j !== index && venues[j][5] === first);
    const previous = races.filter((_, j) => venues[j][5] < first).length;
    $("heritage").textContent = peers.length
      ? "Shared its " +
        first +
        " championship debut year with " +
        peers.map((v) => v.venue).join(" and ") +
        "."
      : previous === 23
        ? "The newest venue on this calendar, first raced in " + first + "."
        : "Joined the championship in " +
          first +
          ", " +
          (first - 1950) +
          " years after the inaugural season.";
    if (!$("atlasBests")) {
      const sheet=document.createElement("div");
      sheet.id="atlasBests";
      $("atlasMap").after(sheet);
    }
    window.raceBoard($("atlasBests"),index);
    $("atlasMap").dataset.round = r.round;
    $("atlasMap").dataset.trackName = r.venue;
    $("atlasMap").querySelector("img").src =
      "assets/tracks/" + encodeURIComponent(r.track_id) + ".svg";
    if ($("orbitLink")) $("orbitLink").href = "studio.html?view=map&venue=" + index;
    if ($("profileLink")) $("profileLink").href = "labs/?lab=SIM-04&round=" + Number(r.round);
    $("passportLink").href = "circuits/?round=" + Number(r.round);
    cancelAnimationFrame(frame);
    const travel = geoInterpolate(center, places[index]),
      start = performance.now();
    function move(now) {
      let t = matchMedia("(prefers-reduced-motion:reduce)").matches
        ? 1
        : Math.min(1, Math.max(0, (now - start) / Number(motion.value)));
      center = travel(t * t * (3 - 2 * t));
      draw(travel,t*t*(3-2*t));
      if (t < 1) frame = requestAnimationFrame(move);
    }
    move(start);
  }
  const motion = document.createElement("select");
  const label = document.createElement("label");
  label.textContent="Camera speed ";
  for(const [name,ms] of [["Normal",1050],["Gentle",2100],["Fast",550]])motion.add(new Option(name,ms));
  label.append(motion);
  // Both globe views keep camera tools below the drawing, outside the drag surface.
  const deck = instrument.controls;
  const playback = document.createElement("div");
  playback.className = "switches";
  playback.append($("tour"), label, $("sync"));
  deck.setAttribute("role", "group");
  deck.setAttribute("aria-label", "Globe controls");
  deck.append($("focusEarth").parentElement, pick.parentElement, playback);
  function manual(i) {
    follow = false;
    clearInterval(timer);
    timer = null;
    $("tour").textContent = "Play tour";
    $("sync").textContent = "Follow season";
    show(i);
  }
  pick.onchange = () => manual(+pick.value);
  $("backStop").onclick = () => manual(index - 1);
  $("nextStop").onclick = () => manual(index + 1);
  $("tour").onclick = () => {
    if (timer) {
      manual(index);
      return;
    }
    manual(index + 1);
    $("tour").textContent = "Pause tour";
    timer = setInterval(() => show(index + 1), 4100);
  };
  let startDrag,
    dragged = false;
  function scale(delta) {
    globe.scale(Math.max(249, Math.min(900, globe.scale() + delta)));
    $("zoomIn").disabled = globe.scale() >= 900;
    $("zoomOut").disabled = globe.scale() <= 249;
    draw();
  }
  $("zoomOut").disabled = true;
  $("zoomIn").onclick = () => scale(150);
  $("zoomOut").onclick = () => scale(-150);
  $("focusEarth").onclick = () => {
    scale(-900);
    show(index);
  };
  const tourLink=document.querySelector('.brief a[href*="view=globe"]');
  if(tourLink)tourLink.id="worldTour";
  instrument.wire((x,y)=>{
    const before=center;
    manual(index);cancelAnimationFrame(frame);
    center=instrument.shift(before,x,y);draw();
  }, d=>scale(d*150),()=>$("focusEarth").click(),draw);
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    startDrag = [e.clientX, e.clientY, ...center, e.pointerId];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!startDrag || e.pointerId !== startDrag[4]) return;
    const [x, y, lon, lat] = startDrag,
      dx = e.clientX - x,
      dy = e.clientY - y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    if (!dragged) {
      manual(index);
      cancelAnimationFrame(frame);
      dragged = true;
    }
    const speed = ((540 / canvas.clientWidth / globe.scale()) * 180) / Math.PI;
    center = [
      ((((lon - dx * speed + 540) % 360) + 360) % 360) - 180,
      Math.min(89, Math.max(-89, lat + dy * speed)),
    ];
    draw();
  };
  canvas.onlostpointercapture = () => {
    startDrag = null;
  };
  canvas.onclick = (e) => {
    if (dragged) return;
    const scale = 540 / canvas.clientWidth;
    const hit = visible
      .map((p) => [
        Math.hypot(p.x - e.offsetX * scale, p.y - e.offsetY * scale),
        p.i,
      ])
      .sort((a, b) => a[0] - b[0])[0];
    if (hit && hit[0] < 15) {
      manual(hit[1]);
      if (hit[0] < 8 && geoDistance(center, places[index]) < 0.001)
        $("atlasMap").click();
    }
  };
  $("atlasMap").addEventListener("click", () => manual(index));
  const ends = new Map();
  function clock() {
    if (!follow) return;
    const next = races.findIndex(
      (r) =>
        Date.now() <
        (ends.get(r.round) || Date.parse(r.race_start_utc) + 10800000),
    );
    $("sync").textContent = next < 0 ? "Season complete" : "Following season";
    const n = next < 0 ? races.length - 1 : next;
    if (index !== n) show(n);
  }
  async function refresh() {
    clock();
    const recent = races.find((r) => {
      const age = Date.now() - Date.parse(r.race_start_utc);
      return age >= 0 && age < 21600000;
    });
    if (!recent || !follow || document.hidden) return;
    try {
      const res = await fetch(
        "https://api.openf1.org/v1/sessions?year=2027&session_name=Race",
        { credentials: "omit", signal: AbortSignal.timeout(8000) },
      );
      if (!res.ok) return;
      const race = (await res.json()).find(
        (row) =>
          Math.abs(
            Date.parse(row.date_start) - Date.parse(recent.race_start_utc),
          ) < 21600000,
      );
      if (race && Date.parse(race.date_end) > Date.parse(race.date_start))
        ends.set(recent.round, Date.parse(race.date_end));
      clock();
    } catch {
      /* Keep the displayed three-hour estimate. */
    }
  }
  $("sync").onclick = () => {
    manual(index);
    follow = true;
    refresh();
  };
  refresh();
  setInterval(refresh, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
})();
