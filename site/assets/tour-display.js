// The instrument panel reads the same lap sample and timeline as the 3D car.
// A pit tour has its own clock. It never inherits a driver's recorded signals.
window.TourDisplay = (() => {
  const $ = id => document.getElementById(id);
  const write = (node, value) => {
    if (node.textContent !== value) node.textContent = value;
  };
  const clock = t => {
    const ms = Math.round(t * 1000);
    return Math.floor(ms / 60000) + ":" + (ms % 60000 / 1000).toFixed(3).padStart(6, "0");
  };

  function mount(dock, bar, frame, icon, initialWatch) {
    const tools = document.createElement("div");
    tools.className = "tour-tools";
    tools.innerHTML =
      '<button type="button" id="pits" aria-pressed="false">' +
        icon("M3 20V8l9-5 9 5v12h-4v-9H7v9z M7 15h10 M7 18h10") +
        '<span>Pit lane</span></button>' +
      '<button type="button" id="watch" aria-pressed="false">' +
        icon("M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5") +
        '<span>Watch</span></button>';
    const row = document.createElement("div");
    row.className = "tour-row";
    frame.before(row);
    row.append($("pickLap"), tools);
    const watch = $("watch");
    const pit = $("pits");
    pit.setAttribute("aria-label","Pit lane");
    const pitNotes = document.createElement("div");
    pitNotes.id = "pitNotes";
    pitNotes.hidden = true;
    frame.after(pitNotes);
    let on = false, native = false;
    const muted = [];
    function expand(next) {
      if (on === next) return;
      on = next;
      if (next) {
        $("pickLap").open = false;
        bar.append(tools);
        // Keep tab navigation in the player on browsers without element fullscreen.
        for (let el = dock; el && el !== document.body; el = el.parentElement) {
          for (const other of el.parentElement.children) {
            if (other === el || other.inert || /^(SCRIPT|LINK|STYLE)$/.test(other.tagName)) continue;
            muted.push(other);
            other.inert = true;
          }
        }
      } else {
        for (const other of muted.splice(0)) other.inert = false;
        row.append(tools);
      }
      document.documentElement.classList.toggle("watching-lap", next);
      dock.classList.toggle("is-watch", next);
      watch.lastChild.textContent = next ? "Exit" : "Watch";
      watch.setAttribute("aria-label", next ? "Exit expanded replay" : "Watch expanded replay");
      watch.setAttribute("aria-pressed", String(next));
      watch.querySelector("path").setAttribute("d", next ?
        "M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5" : "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5");
      watch.focus({preventScroll:true});
      dock.dispatchEvent(new Event("watchchange"));
    }
    function leave() {
      if (document.fullscreenElement === dock) document.exitFullscreen().catch(()=>{});
      native = false;
      expand(false);
    }
    function fullscreenChanged() {
      if (document.fullscreenElement === dock) native = true;
      else if (native) leave();
    }
    function shortcut(e) {
      if (!on || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (e.key === "Escape" && $("pickLap").open) {
        $("pickLap").open=false;
        dock.querySelector(".tv-driver")?.focus({preventScroll:true});
        e.preventDefault();
      } else if (e.key === "Escape" && !dock.querySelector("details[open]")) leave();
      if (e.target.closest("select,input,textarea,summary,[contenteditable]")) return;
      if ((e.code === "Space" && !e.target.closest("button")) || e.key.toLowerCase() === "k") {
        e.preventDefault();
        $("rotate").click();
      }
    }
    watch.onclick = () => {
      if (on) return leave();
      expand(true);
      if (navigator.userActivation?.isActive!==false && document.fullscreenEnabled && dock.requestFullscreen)
        dock.requestFullscreen({navigationUI:"hide"}).catch(()=>{ /* viewport mode is already active */ });
    };
    watch.setAttribute("aria-label","Watch expanded replay");
    function closeSheet(e) {
      if(on && $("pickLap")?.open && !e.target.closest("#pickLap,.tv-driver"))$("pickLap").open=false;
    }
    document.addEventListener("pointerdown",closeSheet);
    document.addEventListener("fullscreenchange", fullscreenChanged);
    document.addEventListener("keydown", shortcut);
    if (initialWatch) expand(true);
    const setPit = active => {
      dock.classList.toggle("in-pits",active);
      pit.setAttribute("aria-pressed",String(active));
      pit.setAttribute("aria-label",active?"Back to lap":"Pit lane");
      pit.lastChild.textContent=active?"Back to lap":"Pit lane";
      pitNotes.hidden=!active;
    };
    return {
      pit, setPit, pitNotes, leave,
      destroy() {
        document.removeEventListener("keydown",shortcut);
        document.removeEventListener("pointerdown",closeSheet);
        document.removeEventListener("fullscreenchange",fullscreenChanged);
        leave();
      }
    };
  }

  function instruments(stage, meta, splits, hasRPM, tire, seekSector, jumpPit) {
    const hud = document.createElement("section");
    hud.className = "ride-hud broadcast";
    hud.setAttribute("aria-label","Replay instruments");
    hud.innerHTML = `
      <div class="tv-head"><b class="tv-id"></b><span class="tv-source"></span><button type="button" class="tv-driver" aria-controls="pickLap"></button><span class="tv-mode"></span></div>
      <div class="tv-body">
        <div class="tv-speed">
          <svg viewBox="0 0 100 76" aria-hidden="true">
            <path d="M10 70A44 44 0 1 1 90 70"/>
            <path class="tv-needle" pathLength="100" d="M10 70A44 44 0 1 1 90 70"/>
          </svg>
          <strong></strong><small></small>
        </div>
        <div class="tv-gear"><b></b><small>Gear</small></div>
        <div class="tv-inputs">
          <div class="ride-revs"><div class="ri-strip" aria-hidden="true"></div><span></span></div>
          <div class="tv-pedal">Throttle<i></i><b></b></div>
          <div class="tv-pedal tv-brake">Brake<i></i><b></b></div>
        </div>
        <div class="tv-route"><b></b><span></span></div>
      </div>`;
    const board = document.createElement("section");
    board.className="tv-timing";
    board.setAttribute("aria-label","Lap timing");
    board.innerHTML='<div><span class="tv-lap"></span><b class="tv-time"></b><span class="tv-tire"></span></div><div class="tv-splits"></div>';
    const sectors = [0,1,2].map((k)=>{
      const el = document.createElement("button");
      el.type="button";
      el.innerHTML='<span>S'+(k+1)+'</span><b>—</b>';
      el.setAttribute("aria-label","Go to sector "+(k+1)+", recorded time "+splits[k].toFixed(3)+" seconds");
      el.onclick=()=>seekSector(k);
      board.lastChild.append(el);
      return el;
    });
    const route = document.createElement("div");
    route.className="tv-pit-keys";
    for (const [key,label] of [["entry","Pit entry"],["box","Pit box"],["exit","Pit exit"]]) {
      const btn=document.createElement("button");
      btn.type="button";
      btn.textContent=label;
      btn.onclick=()=>jumpPit(key);
      route.append(btn);
    }
    hud.querySelector(".tv-route").append(route);
    stage.append(hud,board);
    const get = q => hud.querySelector(q);
    const id=get(".tv-id"),source=get(".tv-source"),mode=get(".tv-mode");
    const driverButton=get(".tv-driver");
    const name=$("driverName").textContent;
    driverButton.textContent=name;
    driverButton.setAttribute("aria-label","Driver and lap options for "+name);
    driverButton.onclick=()=>{
      $("pickLap").open=!$("pickLap").open;
      if($("pickLap").open)$("pickLap").firstElementChild.focus({preventScroll:true});
    };
    const speed=get(".tv-speed strong"),unit=get(".tv-speed small"),needle=get(".tv-needle"),gear=get(".tv-gear b");
    const revs=get(".ride-revs");
    revs.hidden=!hasRPM;
    const updateRevs=RaceInstruments.tachometer(revs);
    const [gas,brake] = hud.querySelectorAll(".tv-pedal b");
    const gasBar=gas.previousElementSibling,brakeBar=brake.previousElementSibling;
    const lap=board.querySelector(".tv-lap"),time=board.querySelector(".tv-time"),tyre=board.querySelector(".tv-tire");
    const routeLabel=get(".tv-route b"),routeTime=get(".tv-route span");
    const start=[0,splits[0],splits[0]+splits[1]];
    lap.textContent=meta.year+"  /  Lap "+meta.lap;
    tyre.textContent=tire ? tire.compound[0]+tire.compound.slice(1).toLowerCase() : "";
    if (tire) tyre.dataset.compound=tire.compound;
    hud.classList.toggle("splits-only",!!meta.timingOnly);
    function dial(v) {
      write(speed, v==null ? "—": String(Math.round(RaceUnits.speed(v))));
      write(unit,RaceUnits.speedLabel());
      needle.style.strokeDasharray = String(Math.min(100,(v||0)/4.5))+" 100";
    }
    function drive(channels,sector,t,simulation,visit) {
      if (simulation) {
        write(id,"PIT");
        write(source,meta.driver+" · "+(visit?"L"+visit[0]:"Sim"));
        write(mode,simulation.underground?"Tunnel":visit?.[1]!=null?"Timed stop":"Example stop");
        write(routeLabel,simulation.phase);
        write(routeTime,"Stop "+simulation.stopped.toFixed(2)+" s");
        dial(simulation.speed);
        return;
      }
      write(id,meta.driver);
      write(source,meta.timingOnly?"Splits only":"Replay");
      write(mode,meta.timingOnly?"S"+(sector+1):"S"+(sector+1)+"  ·  "+channels.mode);
      write(time,clock(t));
      sectors.forEach((btn,k)=>{
        const active=k===sector;
        if (active!==btn.hasAttribute("aria-current")) active ? btn.setAttribute("aria-current","true") : btn.removeAttribute("aria-current");
        write(btn.lastChild,k>sector?"—":(active?Math.max(0,t-start[k]):splits[k]).toFixed(3));
      });
      if(meta.timingOnly)return;
      const v=channels.values;
      dial(v.speed);
      write(gear,v.gear===0?"N":String(v.gear??"—"));
      if(hasRPM) updateRevs(v.rpm);
      write(gas,v.throttle==null?"—":v.throttle+"%");
      gasBar.style.setProperty("--pedal",(v.throttle||0)+"%");
      brakeBar.style.setProperty("--pedal",v.brake==="On"?"100%":"0%");
      write(brake,v.brake==="On" && v.throttle===100?"On*":v.brake);
    }
    return {hud,board,drive};
  }

  function legend(el,layer) {
    el.hidden=layer==="mini" || layer==="asphalt";
    if (el.hidden) return;
    const speed=v=>Math.round(RaceUnits.speed(v));
    if (layer==="speed") {
      el.innerHTML='<span>'+speed(0)+'</span><i class="tv-range"></i><span>'+speed(350)+'+ '+RaceUnits.speedLabel()+'</span>';
    } else {
      const keys=layer==="brake"?[["#ff454b","Brake on"],["#78e6ce","Off"]]:[["#ff635c","S1"],["#ffffff","S2"],["#ffc451","S3"]];
      el.innerHTML=keys.map(([color,title])=>'<span><i style="background:'+color+'"></i>'+title+'</span>').join("");
    }
  }
  // A stop is attached to its race and driver. Season round numbers alone
  // cannot identify a circuit when the calendar changes.
  function selectVisit(data,venue,session,meta,target,requested){
    const id=meta.year===2021?({8:"2021-3",16:"2021-16"})[venue]:session;
    const event=data?.events?.[id];
    const valid=event && event[0]===meta.year && event[2]===venue;
    const visits=valid ? data.sessions[id]?.[meta.driver] || [] : [];
    const visit=visits.find(row=>row[0]===requested) ||
      visits.find(row=>row[0]>=target) || visits.at(-1);
    return {visits,visit};
  }
  function showVisit(notes,meta,team,visits,visit,route,change,showPlan){
    const selecting=notes.contains(document.activeElement) && document.activeElement.id==="pitVisit";
    notes.innerHTML='<div class="pit-header"><b class="pit-driver"></b><span></span></div>'+
      '<dl><div><dt>Stopped</dt><dd></dd></div><div><dt>In pit lane</dt><dd></dd></div>'+
      '<div><dt>Full simulation</dt><dd></dd></div></dl>'+
      '<span class="pit-context"></span><div class="pit-links"><button type="button">Pit entry and exit map</button></div>';
    notes.querySelector(".pit-driver").textContent=[team,meta.driver].filter(Boolean).join(" · ");
    const line=notes.querySelector(".pit-header span");
    if(visits.length>1){
      const select=document.createElement("select");
      select.id="pitVisit";
      select.setAttribute("aria-label","Pit visit in "+meta.year);
      for(const row of visits)select.add(new Option(meta.year+" · Lap "+row[0],String(row[0]),false,row===visit));
      select.onchange=()=>change(visits[select.selectedIndex]);
      line.append(select);
      if(selecting)select.focus({preventScroll:true});
    }else line.textContent=visit?meta.year+" · Lap "+visit[0]:"Pit lane simulation";
    const [service,lane,full]=notes.querySelectorAll("dd");
    service.textContent=route.dwell.toFixed(2)+" s"+(visit?.[1]==null?" example":"");
    lane.textContent=visit?.[2]!=null?visit[2].toFixed(3)+" s":"Unavailable";
    full.textContent=route.duration.toFixed(2)+" s";
    notes.querySelector(".pit-context").textContent=(visit?.[1]==null?
      "Stationary time unavailable. The stop is an example. ":"")+
      "Pit lane time includes the stop. The simulation also shows the approach and rejoin. Garage positions and driving speeds are illustrated.";
    notes.querySelector("button").onclick=showPlan;
    const links=notes.querySelector(".pit-links");
    for(const [label,url] of [["OpenF1","https://openf1.org/docs/#pit"],["F1DB","https://github.com/f1db/f1db"]]){
      const link=document.createElement("a");
      link.href=url;
      link.textContent=label;
      links.append(link);
    }
  }
  return {mount,instruments,legend,clock,selectVisit,showVisit};
})();
