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
  // Keep hit testing in projection units while drawing a sharper globe on HiDPI displays.
  const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = canvas.height = Math.round(540 * ratio);
  ctx.scale(canvas.width / 540, canvas.height / 540);
  const instrument=RaceInstrument(canvas,globe);
  // Keep the current globe in view until the browser commits the real player.
  // Never hold navigation for an animation or intercept modified link clicks.
  // One small, low-priority document hint, only after explicit intent.
  // Dragging the globe or playing the calendar never loads a 3D scene.
  const launch = $("orbitLink");
  let hint;
  function primeDestination() {
    const connection = navigator.connection;
    if (!launch || connection?.saveData || /2g/.test(connection?.effectiveType) ||
        document.hidden || !launch.hash || hint?.href === launch.href) return;
    hint?.remove();
    hint = document.createElement("link");
    hint.rel = "prefetch";
    hint.as = "document";
    hint.fetchPriority = "low";
    hint.href = launch.href;
    document.head.append(hint);
  }
  for (const type of ["pointerenter", "focus", "pointerdown"])
    launch?.addEventListener(type, primeDestination);
  let departure;
  window.addEventListener("pageshow", () => departure?.cancel());
  $("orbitLink")?.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || !canvas.animate ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    departure?.cancel();
    departure = canvas.animate([
      { transform: "scale(1)", opacity: 1 },
      { transform: "scale(1.04)", opacity: .76 }
    ], { duration: 220, easing: "ease-out", fill: "forwards" });
  });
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
    instrument.shade(center);
    if(instrument.routes.checked) layer(route, null, "#ff5855", 1.6);
    if (instrument.routes.checked && index > 0)
      layer(
        { type: "LineString", coordinates: places.slice(index - 1, index + 1) },
        null,
        "white",
        2,
      );
    visible = [];
    // Draw the active stop last so a nearby white marker cannot cover it.
    function pin(point, i) {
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
    }
    places.forEach((point,i)=>{if(i!==index)pin(point,i)});
    if(index>=0)pin(places[index],index);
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
  // Use the same sector paths and start direction as the Studio reference lap.
  const rail = document.querySelector("#atlas .circuit-rail");
  const picks = document.createElement("div");
  picks.className = "tour-picks";
  picks.setAttribute("role","group");
  picks.setAttribute("aria-label","Explore circuit characteristics");
  for (const [key,sign,title,unit] of [[2,-1,"Shortest lap"," km"],[3,1,"Most turns"," turns"],[4,1,"Elevation range"," m"]]) {
    const value = id => key === 4 ? window.atlasProfile.range(id) : venues[id][key];
    const order = races.map((_,id)=>id).filter(id=>Number.isFinite(value(id)));
    const winner = order.sort((a,b)=>sign*(value(b)-value(a)))[0];
    if (winner === undefined) continue;
    const button=document.createElement("button");
    button.type="button";
    button.dataset.index=winner;
    const name=document.createElement("strong"), label=document.createElement("span");
    label.textContent=title;
    const metric = key === 4 ? window.atlasProfile.format(value(winner)) : value(winner)+unit;
    name.textContent=(races[winner].venue==="Spa-Francorchamps"?"Spa":races[winner].venue)+" · "+metric;
    button.append(label,name);
    button.onclick=()=>manual(winner);
    picks.append(button);
  }
  document.querySelector("#atlas .planet")?.after(picks);
  const outline = document.createElementNS("http://www.w3.org/2000/svg","svg");
  outline.setAttribute("viewBox","0 0 1000 620");
  outline.setAttribute("aria-hidden","true");
  $("atlasMap").prepend(outline);
  function trackPicture(i) {
    const reference=window.lapLayouts?.[i], map=$("atlasMap");
    const img=map.querySelector("img");
    if(!reference) {
      img.hidden=false;
      outline.replaceChildren();
      return;
    }
    img.hidden=true;
    outline.replaceChildren(...reference.s.map((d,k)=>{
      const path=document.createElementNS("http://www.w3.org/2000/svg","path");
      path.setAttribute("d",d);
      path.setAttribute("stroke",["#ff675b","#f0f5ff","#ffc55f"][k]);
      return path;
    }));
    map.querySelector("span").textContent=reference.year+" layout · Enlarge";
    map.setAttribute("aria-label",map.querySelector("span").textContent+", "+races[i].venue+" circuit");
  }
  function show(i) {
    index = (i + races.length) % races.length;
    const r = races[index],
      [, , km, turns, height, first] = venues[index];
    pick.value = index;
    bookmarks.syncSelection();
    $("roundNow").textContent = "Round " + String(r.round).padStart(2,"0") + " / " + races.length;
    for (const b of picks.children) b.setAttribute("aria-pressed",String(+b.dataset.index===index));
    if (rail) {
      rail.querySelector('a[href^="circuits/"]').href="circuits/?round="+Number(r.round);
      rail.querySelector('a[href*="view=map"]').href="studio.html?view=map&venue="+index;
      const here = new URL(location.href);
      if(follow) here.searchParams.delete("round");
      else here.searchParams.set("round",r.round);
      if(here.href!==location.href) history.replaceState(null,"",here);
    }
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
      $("atlasProfile").after(sheet);
    }
    trackPicture(index);
    window.atlasProfile(index);
    window.raceBoard($("atlasBests"),index,null,true);
    $("atlasMap").dataset.round = r.round;
    $("atlasMap").dataset.trackName = r.venue;
    if (!window.lapLayouts?.[index]) $("atlasMap").querySelector("img").src =
      "assets/tracks/" + encodeURIComponent(r.track_id) + ".svg";
    if(launch){
      launch.href="studio.html?view=map&camera=fly&venue="+index+"#tour";
      launch.setAttribute("aria-label","Fly the circuit · "+r.venue+" in 3D");
    }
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
  // Keep the primary action next to the circuit selector on narrow screens.
  const actions = document.querySelector("#atlas .atlas-actions");
  const narrow = matchMedia("(max-width:960px)");
  function placeActions() {
    if (narrow.matches) playback.before(actions);
    else $("atlasMap").before(actions);
  }
  narrow.addEventListener("change", placeActions);
  placeActions();
  const controls = {races, selected:()=>index, choose:manual, pause:pauseTour};
  const nearby = window.AtlasNearby({canvas, places, ...controls});
  const bookmarks = window.AtlasSaves(controls);
  function pauseTour() {
    follow = false;
    clearInterval(timer);
    timer = null;
    $("tour").textContent = "Play tour";
    $("sync").textContent = "Follow season";
  }
  function manual(i) {
    pauseTour();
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
  instrument.wire((x,y)=>{
    const before=center;
    manual(index);cancelAnimationFrame(frame);
    center=instrument.shift(before,x,y);draw();
  }, d=>scale(d*150),()=>$("focusEarth").click(),()=>draw());
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    startDrag = [e.clientX, e.clientY, ...center, e.pointerId];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if(!startDrag && e.pointerType==="mouse"){
      const hit=markerAt(e,14);
      const label=hit ? "Round "+races[hit.i].round+" · "+races[hit.i].venue : "";
      if(canvas.title!==label){
        canvas.title=label;
        canvas.style.cursor=hit?"pointer":"";
      }
      return;
    }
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
  // Hit-test in CSS pixels so phone users get the same usable targets.
  // The closest dot wins when target areas overlap. No redraw on hover.
  function markerAt(e,radius){
    const factor=canvas.clientWidth/540;
    let closest;
    for(const pin of visible){
      const d=Math.hypot(pin.x*factor-e.offsetX,pin.y*factor-e.offsetY);
      if(d<radius){closest={i:pin.i,d};radius=d;}
    }
    return closest;
  }
  canvas.onclick = e => {
    if(dragged)return;
    const hit=markerAt(e,e.pointerType==="touch" || matchMedia("(pointer: coarse)").matches?22:15);
    if(!hit || nearby.openCluster(e, visible, hit.i))return;
    const selected=hit.i===index;
    manual(hit.i);
    if(selected && hit.d<8 && geoDistance(center,places[index])<.001)$("atlasMap").click();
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
    if (index !== n || new URLSearchParams(location.search).has("round")) show(n);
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
  const requested = Number(new URLSearchParams(location.search).get("round"));
  const startAt = races.findIndex(r=>r.round===requested);
  if (startAt >= 0) manual(startAt);
  else refresh();
  setInterval(refresh, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
})();
