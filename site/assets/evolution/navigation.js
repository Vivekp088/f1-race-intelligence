(() => {
  const by = (id) => document.getElementById(id);
  const demo = document.querySelector(".lap-demo");
  if (demo) {
    const times = JSON.parse(demo.dataset.times);
    const [prev, next] = demo.querySelectorAll("button");
    const slider = by("tour-lap");
    const show = () => {
      const i = slider.valueAsNumber - 1;
      const lap = times.map(t => t[i]);
      demo.querySelector("output").value = String(i+1);
      prev.disabled = i === 0;
      next.disabled = i === times[0].length-1;
      demo.querySelectorAll(".pair-clock").forEach((row,k) => {
        const [ms,tire] = lap[k];
        row.querySelector("span").textContent = tire[0]+tire.slice(1).toLowerCase();
        const clock = row.querySelector("strong");
        clock.textContent = Math.floor(ms/60000)+":"+((ms%60000)/1000).toFixed(3).padStart(6,"0");
        clock.classList.add("flash");
        clock.onanimationend = () => clock.classList.remove("flash");
      });
      const delta = lap[0][0] - lap[1][0];
      demo.querySelector(".lap-verdict").textContent = delta === 0 ? "Both drivers set the same lap time." :
        (delta < 0 ? "Verstappen" : "Norris") + " was " + (Math.abs(delta)/1000).toFixed(3) + " s faster on lap " + (i+1) + ".";
      const link = demo.querySelector("a");
      link.href = "../../replay.html?session=10006&lap="+(i+1)+"&drivers=VER,NOR";
      link.textContent = "Watch lap "+(i+1)+" in Replay";
    };
    slider.oninput = show;
    prev.onclick = () => { slider.stepDown(); show(); };
    next.onclick = () => { slider.stepUp(); show(); };
    demo.querySelector(".lap-knob").hidden = false;
    show();
  }
  if (location.pathname.endsWith("/resources.html")) {
    const resolve = () => {
      const key = location.hash.slice(1);
      if (/^(architecture(-title)?|help-title|lab(Cars|Name|Time|Cuts|Text|Replay|Map)|lapStrip)$/.test(key)) {
        const target = new URL("walkthrough.html", location.href);
        target.search = location.search;
        target.hash = key;
        location.replace(target.href);
        return;
      }
      const el = by(key);
      if (el?.closest("details.rest")) {
        el.closest("details.rest").open = true;
        el.scrollIntoView();
      }
    };
    resolve();
    window.addEventListener("hashchange", resolve);
  }
  const search = by("find");
  if (search) {
    const articles = [...document.querySelectorAll(".catalogue a[data-find], .k-hits a[data-find]")];
    search.oninput = () => {
      const words = search.value.trim().toLowerCase().replace(/\btyre/g, "tire").split(/\s+/);
      const extra = document.querySelector(".k-hits");
      if (extra) extra.hidden = !search.value.trim();
      let found = 0;
      for (const item of articles) {
        item.hidden = !words.every((w) => item.dataset.find.includes(w));
        if (!item.hidden) found++;
      }
      for (const group of document.querySelectorAll(".catalogue section, .k-hits section"))
        group.hidden = !group.querySelector("a[data-find]:not([hidden])");
      by("matches").textContent = found
        ? search.value.trim() ? found + (found === 1 ? " match" : " matches") : ""
        : "No matches. Try tire, engine or gap.";
    };
  }
  if (by("assembly") && !by("bootCar")) {
    // Retain shared links to the former inline assembly and individual systems.
    const forwardModel = () => {
      if (!/^#(assembly|aero|engine|arms|brakes|rubber|energy|cell|electronics|cooling|drive|safety)$/.test(location.hash)) return;
      const target = new URL("../../car/", location.href);
      target.search = location.search;
      target.hash = location.hash;
      location.replace(target.href);
    };
    forwardModel();
    window.addEventListener("hashchange", forwardModel);
  }
  const choices = document.querySelector(".tyre-choices");
  if (choices) {
    choices.hidden = false;
    const buttons = [...choices.querySelectorAll("button")];
    const roles = ["Hard", "Medium", "Soft"];
    function nominate(selected) {
      const start = Number(selected.dataset.start);
      for (const button of buttons) button.setAttribute("aria-pressed", String(button === selected));
      document.querySelectorAll(".tyres li").forEach((item, i) => {
        const role = roles[i + 1 - start];
        item.dataset.role = role || "none";
        const detail = document.createElement("small");
        detail.textContent = role || "—";
        if (!role) detail.setAttribute("aria-label", "Not nominated");
        item.replaceChildren("C" + (i + 1), detail);
      });
      by("nomination").textContent = selected.textContent + " 2026 · C3 was the " +
        roles[3 - start].toLowerCase() + " tire. The three compounds were C" + start +
        ", C" + (start + 1) + " and C" + (start + 2) + ".";
    }
    for (const button of buttons) button.onclick = () => nominate(button);
    nominate(buttons[0]);
  }
  if (!by("stops")) return;
  const fragments = JSON.parse(by("bookmarks").textContent);
  function forward() {
    const hash = location.hash.slice(1),
      params = new URLSearchParams(location.search);
    let route =
      Object.hasOwn(fragments, hash) && hash !== "hero-title"
        ? fragments[hash]
        : null;
    if (
      !route &&
      !hash &&
      ["round", "city", "zone", "q", "month", "sprint"].some((k) =>
        params.has(k),
      )
    )
      route = "calendar.html";
    // The fragment map can choose a known page. It never supplies a URL.
    for (const page of [
      "calendar.html",
      "explore.html",
      "analyze.html",
      "resources.html",
      "standings/",
    ]) {
      if (page !== route) continue;
      const target = new URL(page, location.href);
      target.search = location.search;
      target.hash = location.hash;
      location.replace(target.href);
      return;
    }
  }
  forward();
  window.addEventListener("hashchange", forward);
  const races = JSON.parse(by("stops").textContent);
  const zone = by("city");
  F1Season.CITIES.forEach((c) => zone.add(new Option(c.city, c.id)));
  function display() {
    const r = F1Season.upcomingRace(races);
    if (!r) {
      by("grandPrix").textContent = "Season complete";
      by("lights").textContent = "";
      by("venue").textContent = "";
      by("trace").textContent = "Season opener · " + races[0].venue;
      return;
    }
    const city = F1Season.CITIES.find((c) => c.id === zone.value);
    const tz =
      city?.tz ||
      (zone.value === "venue"
        ? r.venue_timezone
        : Intl.DateTimeFormat().resolvedOptions().timeZone);
    by("grandPrix").textContent =
      (r.track_id === "austin-1" ? "Austin, Texas" : r.name) + " Grand Prix";
    by("trace").textContent = by("venue").textContent =
      r.venue + (r.sprint ? " · Sprint weekend" : "");
    const track = String(r.track_id);
    if (
      !/^[a-z0-9-]+$/i.test(track) ||
      !Number.isInteger(r.round) ||
      r.round < 1 ||
      r.round > races.length
    )
      return;
    by("outline").src = "assets/tracks/" + encodeURIComponent(track) + ".svg";
    document.documentElement.style.setProperty(
      "--track",
      "url(" + by("outline").src + ")",
    );
    const preview = by("drawingPreview");
    const lap = window.lapLayouts?.[r.round - 1];
    const venue = window.venues?.[r.round - 1];
    const passport = new URL("circuits/", location.href);
    passport.searchParams.set("round", String(Number(r.round)));
    by("circuitLink").href = passport.href;
    by("circuitLink").setAttribute("aria-label", "Circuit details → " + r.venue);
    if (preview.dataset.track !== track) {
      preview.dataset.track = track;
      preview.replaceChildren();
      by("sectorTimes").replaceChildren();
      by("outline").hidden = false;
      by("lapSource").textContent = "";
      if (lap && venue && window.drawRacingLine) {
        window.drawRacingLine(preview, lap);
        by("outline").hidden = true;
        const race = window.raceSectorBests[r.round-1];
        window.raceBoard(by("sectorTimes"),r.round-1);
        by("lapSource").textContent = venue[2].toFixed(3) + " km · " + venue[3] +
          " turns · " + race.year + " race bests · Independent sectors";
      }
    }
    by("lights").dateTime = r.race_start_utc;
    by("lights").textContent = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(new Date(r.race_start_utc));
    const dest =
      city?.id ||
      (zone.value === "venue"
        ? "venue"
        : F1Season.CITIES.find((c) => c.tz === tz)?.id);
    by("full").href =
      "calendar.html?round=" +
      Number(r.round) +
      (dest ? "&city=" + encodeURIComponent(dest) : "");
  }
  zone.onchange = display;
  display();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) display();
  });
})();

{
  const cells=document.querySelectorAll("[data-era-photo]");
  if (cells.length) {
    const show=cell=>{
      const photo=new Image(640,360);
      photo.alt=cell.getAttribute("aria-label");
      photo.decoding="async";
      photo.src=cell.dataset.eraPhoto;
      cell.replaceWith(photo);
    };
    if ("IntersectionObserver" in window) {
      const frames=new IntersectionObserver(entries=>{
        for (const {isIntersecting, target} of entries) if (isIntersecting) {
          frames.unobserve(target);
          show(target);
        }
      },{rootMargin:"130px"});
      cells.forEach(cell=>frames.observe(cell));
    } else cells.forEach(show);
    window.addEventListener("beforeprint",()=>cells.forEach(cell=>{if(cell.isConnected)show(cell)}),{once:true});
  }
}

{
  const boot = document.getElementById("bootCar");
  const by = id => document.getElementById(id);
  const entry = new URL(document.currentScript.src);
  const moduleUrl = new URL("car.js", entry);
  // Invalidate the previous viewer when the versioned entry changes.
  moduleUrl.search = entry.search;
  if (boot) {
    boot.hidden = false;
    const preview = document.getElementById("posterCar");
    const year = new URLSearchParams(location.search).get("car");
    const current = "2025";
    const view = by("carView");
    const buttons = [...by("garage").querySelectorAll("[data-explore]")];
    function markTab() {
      const name = ["drive","tunnel"].includes(view.value) ? view.value : "anatomy";
      for (const button of buttons) button.setAttribute("aria-pressed",String(button.dataset.explore === name));
    }
    function address(mode) {
      const url = new URL(location.href);
      url.searchParams.set("car",current);
      url.searchParams.set("view",mode);
      url.searchParams.delete("piece");
      if (mode !== "tunnel") ["study","speed","from"].forEach(key=>url.searchParams.delete(key));
      if (url.hash==="#benchCar") url.hash="assembly";
      history.replaceState(null,"",url);
    }
    for(const button of buttons) button.onclick = () => {
      const mode = button.dataset.explore;
      address(mode);
      view.value=mode;
      if (!by("benchCar").hidden) {
        view.dispatchEvent(new Event("input",{bubbles:true}));
      } else if (!boot.disabled) boot.click();
      markTab();
    };
    view.addEventListener("input",()=>{if (boot.hidden) address(view.value);markTab()});
    function reflect() {
      if(!boot.hidden)return;
      const url = new URL(location.href);
      const part = by("assemblyPiece").value;
      if (part && by("isolate").checked) url.searchParams.set("piece",part);
      else url.searchParams.delete("piece");
      url.searchParams.set("view",view.value);
      url.searchParams.set("car",current);
      if(url.href!==location.href) history.replaceState(null,"",url);
      markTab();
    }
    for(const event of ["change","click"]) by("benchCar").addEventListener(event,()=>queueMicrotask(reflect));
    markTab();
    if(year && year!==current) {
      const url=new URL(location.href);
      url.searchParams.set("car",current);
      history.replaceState(null,"",url);
    }
    preview.style.cursor = "pointer";
    preview.addEventListener("click", () => { if (!boot.hidden) boot.click(); });
    const drivePanel=by("driveControls");
    let rig;
    boot.onclick = async () => {
      const status = document.getElementById("carMessage");
      boot.disabled = true;
      drivePanel.hidden=true;
      by("probeControls").before(drivePanel);
      drivePanel.classList.remove("dr-fallback");
      by("driveV6").hidden=by("drivePlay").hidden=false;
      status.setAttribute("aria-busy","true");
      status.textContent = "Loading the assembly…";
      try {
        rig ??= (await import(new URL("rig.mjs" + entry.search, entry))).connect(current);
        rig.attach();
        (await import(new URL("explorer.js"+entry.search,entry))).teach();
        // The wind tunnel also has a fully local 2D instrument panel. Avoid
        // loading the 3D engine and car meshes when the GPU is unavailable.
        const context = document.getElementById("machine")
          .getContext("webgl2", { alpha: true, antialias: true });
        if (!context) throw new Error("WebGL 2 unavailable");
        const { mount } = await import(moduleUrl);
        await mount(2025);
        const preset = new URLSearchParams(location.search).get("view");
        if(!by("assemblyPiece").value && ["driver","onboard","tunnel","crank","drive","sensors","anatomy","cutaway","exploded","systems"].includes(preset)){
          const select=document.getElementById("carView");
          select.value=preset;select.dispatchEvent(new Event("input",{bubbles:true}));
        }
        boot.hidden = true;
        status.textContent = "";
        const canvas = document.getElementById("machine");
        canvas.focus({preventScroll:true});
        if (canvas.getBoundingClientRect().bottom > innerHeight) canvas.scrollIntoView({block:"center"});
      } catch {
        boot.closest(".turntable").hidden = false;
        boot.disabled = false;
        const tunnel = new URLSearchParams(location.search).get("view") === "tunnel";
        if (tunnel && rig) {
          rig.fallback();
          view.value = "tunnel";
          markTab();
          const bench = document.getElementById("windNote");
          bench.tabIndex = -1;
          bench.focus({ preventScroll: true });
          bench.scrollIntoView({ block: "start" });
        }
        document.getElementById("posterCar").hidden=false;
        document.getElementById("benchCar").hidden = true;
        if (new URLSearchParams(location.search).get("view")==="drive") {
          try {
            const {controls}=await import(new URL("driveline.mjs"+entry.search,entry));
            boot.closest(".turntable").after(drivePanel);
            drivePanel.classList.add("dr-fallback");
            drivePanel.hidden=false;
            by("driveV6").hidden=by("drivePlay").hidden=true;
            controls(drivePanel,()=>{},false);
            status.textContent="3D is unavailable. Use the paddles and step through the same energy calculations below.";
            drivePanel.scrollIntoView({block:"start"});
            return;
          } catch { /* Keep all static guides available if modules cannot load. */ }
        }
        status.textContent = tunnel && rig
          ? "3D is unavailable. The 2D wind tunnel below uses the same calculations."
          : "The 3D view needs WebGL 2 and local model files. All eleven system guides are available below.";
      } finally {
        status.removeAttribute("aria-busy");
      }
    };
    const initial = new URLSearchParams(location.search);
    if (initial.get("view") === "blueprint") location.replace("blueprint/");
    else if (year || initial.has("view") || initial.has("piece")) boot.click();
  }
}

{
  const pit=document.querySelector(".pit-math");
  if(pit){
    const ranges=[...pit.querySelectorAll("input")];
    const labels=ranges.map(r=>r.parentElement.appendChild(document.createElement("strong")));
    function calculate(){
      const [gap,gain,cost]=ranges.map((r,i)=>{
        labels[i].textContent=r.valueAsNumber.toFixed(1)+" s";
        return Math.round(r.valueAsNumber*10);
      });
      const lead=gain-gap-cost;
      pit.querySelector("output").textContent=[gain,gap,cost].map(v=>(v/10).toFixed(1)).join(" − ")+" = "+
        (lead===0?"level at pit exit":(Math.abs(lead)/10).toFixed(1)+" s "+(lead>0?"ahead":"behind"));
    }
    pit.addEventListener("input",calculate);
    pit.addEventListener("submit",e=>e.preventDefault());
    calculate();
  }
}

(() => {
  if (document.getElementById("bootCar") && location.hash === "#compounds")
    location.replace("../learn/tyres/#compounds");
  const root = document.getElementById("instruments");
  if (!root) return;
  const controls = root.querySelector(".probe-controls");
  const notes = [...root.querySelectorAll("details")];
  const pins = [...root.querySelectorAll("svg a")];
  function show(station) {
    for (const button of controls.children)
      button.setAttribute("aria-pressed", String(station.classList.contains(button.dataset.bank)));
    notes.forEach((note,i) => {
      const active = note === station;
      note.hidden = note.className !== station.className;
      note.open = active;
      pins[i].classList.toggle("selected",active);
      pins[i].classList.toggle("muted",note.hidden);
    });
    // Bring the open reading into view without moving the car away.
    const list = station.parentElement;
    requestAnimationFrame(()=>{if(station.open) list.scrollTop = station.offsetTop;});
  }
  controls.hidden = false;
  for (const button of controls.children)
    button.onclick = () => show(notes.find(note=>note.classList.contains(button.dataset.bank)));
  notes.forEach((note,i) => {
    pins[i].addEventListener("click", e => {
      e.preventDefault();
      show(note);
      history.replaceState(history.state, "", "#" + note.id);
    });
    note.addEventListener("toggle",()=>{ if(note.open && !pins[i].classList.contains("selected")) show(note); });
  });
  const fromLink = () => show(notes.find(note => "#"+note.id===location.hash) || notes[0]);
  fromLink();
  window.addEventListener("hashchange", fromLink);
})();
