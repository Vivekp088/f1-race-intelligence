/* Championship archive, 2016–current. No API keys in the browser.
   Static standings are sourced from F1DB (CC BY 4.0).
   Original year-matched constructor graphics are archived Formula1.com images (SportsDataverse). */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") api.init();
  if (root) root.F1Standings = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const DATA_URL = "../data/standings.json";
  const COLORS = Object.freeze({
    red_bull:"#3671C6","red-bull":"#3671C6",mercedes:"#32B9B2",ferrari:"#E8002D",mclaren:"#FF8000",
    renault:"#EBCB38",alpine:"#00A1E9",williams:"#56A8E0",force_india:"#E793B3","force-india":"#E793B3",
    racing_point:"#E793B3","racing-point":"#E793B3",sauber:"#55A0BF","kick-sauber":"#52A3B0",alfa:"#A32635","alfa-romeo":"#A32635",haas:"#A9ABB3",
    toro_rosso:"#3877C4","toro-rosso":"#3877C4",alphatauri:"#738CAA",rb:"#4C83EC",racing_bulls:"#4C83EC","racing-bulls":"#4C83EC",
    aston_martin:"#269F80","aston-martin":"#269F80",audi:"#B4B9C0",cadillac:"#B5B8C0",manor:"#CC5353"
  });
  const points = value => Number(value);
  const format = value => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value)) ?
    new Intl.NumberFormat("en-US",{maximumFractionDigits:2}).format(Number(value)) : "—";
  const gap = (leader, contestant) =>
    Number.isFinite(Number(leader)) && Number.isFinite(Number(contestant)) ?
      Math.max(0,Math.round((points(leader)-points(contestant))*100)/100) : null;
  function gaps(rows) {
    const data = Array.isArray(rows) ? rows : [];
    if (!data.length) return [];
    const leader = Number(data[0].points);
    return data.map((row,i) => ({
      ...row, behind: gap(leader,row.points),
      ahead: i ? gap(data[i-1].points,row.points) : null
    }));
  }
  function validateSnapshot(data) {
    if (!data || data.schema_version !== 1 || data.start_season !== 2016 ||
        !Number.isInteger(data.current_season) || data.current_season < 2016 ||
        !data.seasons || typeof data.seasons !== "object" ||
        !/^\d{4}-\d{2}-\d{2}T/.test(data.fetched_at || "")) return false;
    for (let year=2016;year<=data.current_season;year++) {
      const season = data.seasons[String(year)];
      if (!season || !season.drivers || !season.constructors) return false;
      for (const kind of ["drivers","constructors"]) {
        const standings=season[kind];
        if (!Array.isArray(standings.rows) ||
            standings.rows.some(r => (r.position !== null && !Number.isInteger(r.position)) ||
              !Number.isFinite(Number(r.points)) || r.points < 0 ||
              !r.id || typeof r.name !== "string")) return false;
      }
    }
    return true;
  }
  function label(value) {
    return String(value || "").replace(/\s+/g," ").trim().slice(0,120);
  }
  function badgeLetters(name) {
    const words = label(name).split(" ").filter(Boolean);
    return (words.length > 1 ? words.slice(0,2).map(x=>x[0]).join("") :
      words[0]?.slice(0,2) || "?").toUpperCase();
  }
  function teamColor(id) {
    return Object.prototype.hasOwnProperty.call(COLORS,id) ? COLORS[id] : "#7E96A9";
  }
  function findQuery(query,allowedYears) {
    const params = new URLSearchParams(query || "");
    const value = Number(params.get("year"));
    return {
      year: Number.isInteger(value) && allowedYears.includes(value)
        ? value : allowedYears[0],
      view: params.get("view") === "constructors" ? "constructors" : "drivers",
    };
  }
  const $ = id => document.getElementById(id);
  function node(tag,className,content) {
    const el = document.createElement(tag);
    if(className) el.className=className;
    if(content !== undefined) el.textContent=String(content);
    return el;
  }
  let followLatest=true;
  let snapshot=null,selectedYear=null,view="drivers",lastLoaded=null;
  function selection() {
    return snapshot.seasons[String(selectedYear)][view];
  }
  function setText(id,value) {
    const target=$(id);
    if (target.textContent===String(value)) return;
    target.textContent=String(value);
    if (id==="standings-leader-points" && target.animate && value!=="—" && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      target.animate?.([{transform:"translateY(.2em)",opacity:.8},{transform:"none",opacity:1}],160);
  }
  function setStatus(text,status) {
    setText("standings-status",text);
    $("standings-status").dataset.status=status || "info";
  }
  function teamMark(id,name) {
    const mark=node("span","standings-identity-mark");
    mark.style.setProperty("--identity-color",teamColor(id));
    mark.setAttribute("aria-hidden","true");
    const record=window.F1TeamLogos?.display?.(id,selectedYear) || window.F1TeamLogos?.get?.(id,selectedYear);
    if(!record){
      // Never pretend an initials badge is the real team's historic identity.
      mark.classList.add("logo-unavailable");
      mark.textContent="Logo unavailable";
      return mark;
    }
    mark.classList.add("logo-slot","logo-wide");
    if(record.id==="alphatauri")mark.classList.add("logo-contrast");
    // Use the authentic full-color mark in both themes, never the artificial
    // white/black replacement when the default original contains team colors.
    const image=node("img","standings-team-logo");
    image.alt="";
    image.loading="lazy";
    image.decoding="async";
    image.referrerPolicy="no-referrer";
    image.title=record.label+" · "+record.year+" original team mark · "+record.format;
    image.addEventListener("load",()=>{
      mark.classList.add("has-logo");
    });
    const sources=[record.display_url,record.archive_url,record.source]
      .filter((value,index,values)=>value&&values.indexOf(value)===index);
    let attempt=0;
    image.addEventListener("error",()=>{
      attempt++;
      if(attempt<sources.length){
        image.dataset.logoProcessed="";
        image.src=sources[attempt];
        return;
      }
      image.remove();
      mark.classList.add("logo-unavailable");
      mark.textContent="Logo unavailable";
    });
    image.src=sources[0];
    mark.append(image);
    return mark;
  }
  function renderLogoCredits() {
    const list=$("logo-source-list");
    if(!list || !window.F1TeamLogos) return;
    list.replaceChildren();
    for(const source of window.F1TeamLogos.sources(selectedYear)){
      const record=window.F1TeamLogos.display?.(source.id,selectedYear)||source;
      const li=node("li");
      const a=node("a","",record.label+" · "+record.year+" · "+record.format);
      a.href=record.archive_url;
      a.target="_blank";
      a.rel="noopener noreferrer";
      a.title="Review archived original team image";
      li.append(a);
      const origin=node("a","standings-logo-origin"," F1 source");
      origin.href=record.source;
      origin.target="_blank";
      origin.rel="noopener noreferrer";
      li.append(origin);
      list.append(li);
    }
    if(!list.children.length){
      list.append(node("li","","No source-listed team logos for this season."));
    }
  }
  function standingsRow(item,max) {
    const row=node("tr","standings-rank-row");
    const pos=node("td","standings-position",item.position===null ? label(item.position_label || "—") : String(item.position).padStart(2,"0"));
    const identity=node("td","standings-identity");
    const labelbox=node("div","standings-identity-flex");
    const main=item.teams && item.teams.length ? item.teams[0] : {id:item.id,name:item.name};
    labelbox.append(teamMark(main.id,main.name));
    const names=node("div","standings-names");
    names.append(node("strong","standings-name",label(item.name)));
    if(view==="drivers") {
      const teamNames=(item.teams || []).map(t=>label(t.name)).filter(Boolean);
      names.append(node("span","standings-team-name",teamNames.join(" · ") || "Constructor not recorded"));
    } else names.append(node("span","standings-team-name","CONSTRUCTOR"));
    labelbox.append(names);
    identity.append(labelbox);
    const metric=node("td","standings-points-cell");
    metric.append(node("strong","",format(item.points)));
    const bar=node("span","standings-points-track");
    const fill=node("span","standings-points-bar");
    fill.style.width=(max>0 ? Math.max(0,Math.min(100,Number(item.points)/max*100)) : 0).toFixed(1)+"%";
    fill.style.setProperty("--bar-accent",teamColor(main.id));
    bar.append(fill);
    metric.append(bar);
    const behind=node("td","standings-gap-cell",item.position===1?"LEADER":"−"+format(item.behind));
    const ahead=node("td","standings-gap-cell",item.position===null || item.ahead===null?"—":"+"+format(item.ahead));
    const wins=node("td","standings-wins-cell",format(item.wins));
    for(const cell of [metric,behind,ahead,wins]) cell.classList.add("standings-numeric");
    row.append(pos,identity,metric,behind,ahead,wins);
    return row;
  }
  function updateURL() {
    if (!window.history || !window.history.replaceState) return;
    const params=new URLSearchParams(window.location.search);
    if (followLatest) params.delete("year");
    else params.set("year",String(selectedYear));
    params.set("view",view);
    window.history.replaceState(null,"","?"+params.toString());
  }
  function renderArchive() {
    const container=$("standings-years");
    container.replaceChildren();
    const years=Object.keys(snapshot.seasons).map(Number).sort((a,b)=>b-a);
    for(const year of years) {
      const entry=snapshot.seasons[String(year)];
      const d=entry.drivers.rows[0],c=entry.constructors.rows[0];
      const button=node("button","standings-year-card"+(year===selectedYear?" active":""));
      button.type="button";
      button.setAttribute("aria-pressed",String(year===selectedYear));
      button.append(node("strong","",String(year)),
        node("span","",d?label(d.name):"Results pending"),
        node("small","",c?label(c.name):"Constructor classification pending"));
      button.addEventListener("click",()=>{followLatest=false;selectedYear=year;$("standings-year").value=String(year);render();});
      container.append(button);
    }
  }
  function render(keepChartSelection=false) {
    if (!snapshot) return;
    if (!keepChartSelection) renderLogoCredits();
    const standings=selection();
    const data=gaps(standings.rows);
    const query=$("standings-search").value.trim().toLowerCase();
    const filtered=data.filter(item => !query || (item.name+" "+(item.teams || [])
      .map(t=>t.name).join(" ")).toLowerCase().includes(query));
    $("standings-drivers").setAttribute("aria-pressed",String(view==="drivers"));
    $("standings-constructors").setAttribute("aria-pressed",String(view==="constructors"));
    $("standings-drivers").classList.toggle("selected",view==="drivers");
    $("standings-constructors").classList.toggle("selected",view==="constructors");
    setText("standings-list-heading",view==="drivers"?"Drivers’ standings":"Constructors’ standings");
    setText("standings-asof",standings.round ? "AFTER ROUND "+standings.round : "AWAITING PUBLISHED CLASSIFICATION");
    const winner=snapshot.seasons[String(selectedYear)].winner;
    const reports=document.getElementById("season-reports");
    if(reports) reports.href="../season/reports/"+(selectedYear>=2026?"?season="+selectedYear:"");
    setText("standings-round-status", selectedYear+" · Round "+standings.round+
      (winner ? " winner · "+winner.driver+" ("+winner.team+")" : " · Published standings"));
    const leader=data[0],runner=data[1];
    setText("standings-leader",leader ? label(leader.name) : "Not yet available");
    setText("standings-leader-team",leader && leader.teams ?
      leader.teams.map(t=>label(t.name)).join(" · ") : view==="drivers"?"":"Constructors’ Championship");
    setText("standings-leader-points",leader ? format(leader.points) : "—");
    setText("standings-lead-gap",leader && runner ? "+"+format(gap(leader.points,runner.points)) : "—");
    setText("standings-leader-wins",leader ? format(leader.wins) : "—");
    setText("standings-count",filtered.length+" of "+data.length+" classified entrants");
    const tbody=$("standings-body");tbody.replaceChildren();
    if(filtered.length){
      for(const row of filtered)tbody.append(standingsRow(row,Number(leader.points)));
    }else{
      const tr=node("tr"),td=node("td","standings-empty",data.length?
        "No entrants match this search.":"No published championship standings for this season.");
      td.colSpan=6;tr.append(td);tbody.append(tr);
    }
    renderArchive();
    if(!keepChartSelection && window.F1StandingHistory)window.F1StandingHistory.render(snapshot,selectedYear,view);
    updateURL();
    setStatus(data.length?"Published "+selectedYear+" "+view+" classification displayed.":
      "No completed standings are currently published for this season.","success");
  }
  async function load(force) {
    setStatus("Loading sourced championship snapshots…","loading");
    $("standings-refresh").disabled=true;
    try {
      const response=await fetch(DATA_URL,{cache:force?"no-store":"no-cache",credentials:"omit"});
      if(!response.ok)throw Error("Standings snapshot unavailable (HTTP "+response.status+").");
      const data=await response.json();
      if(!validateSnapshot(data))throw Error("The published standings snapshot did not pass validation.");
      const years=Object.keys(data.seasons).map(Number).sort((a,b)=>b-a);
      if(!snapshot) {
        const selection=findQuery(window.location.search,years);
        followLatest=!years.includes(Number(new URLSearchParams(window.location.search).get("year")));
        selectedYear=selection.year;view=selection.view;
      }
      if(followLatest || !years.includes(selectedYear))selectedYear=years[0];
      if(!snapshot || snapshot.current_season!==data.current_season) {
        const select=$("standings-year");select.replaceChildren();
        for(const year of years) {
          const option=node("option","",String(year));
          option.value=String(year);select.append(option);
        }
      }
      snapshot=data;
      $("standings-year").value=String(selectedYear);
      const stamp=Date.parse(snapshot.fetched_at);
      lastLoaded=Number.isFinite(stamp)?new Date(stamp):null;
      setText("standings-freshness",lastLoaded?
        "Source checked "+lastLoaded.toLocaleString():"Snapshot check time unavailable");
      render();
    }catch(error){
      setStatus((error && error.message ? error.message : "Standings unavailable.")+
        (snapshot?" Previously loaded standings remain visible.":" Please retry or visit the source."),"error");
    }finally{$("standings-refresh").disabled=false;}
  }
  function init() {
    $("standings-year").addEventListener("change",()=>{
      const year=Number($("standings-year").value);
      if(snapshot && snapshot.seasons[String(year)]){followLatest=false;selectedYear=year;render();}
    });
    $("standings-drivers").addEventListener("click",()=>{view="drivers";render();});
    $("standings-constructors").addEventListener("click",()=>{view="constructors";render();});
    $("standings-search").addEventListener("input",()=>render(true));
    $("standings-refresh").addEventListener("click",()=>load(true));
    load(false);
  }
  return {gaps,validateSnapshot,teamColor,badgeLetters,findQuery,init};
});
