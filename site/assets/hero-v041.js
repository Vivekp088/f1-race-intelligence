/* v0.4.1 homepage preview — genuine 2027 calendar + published OpenF1/F1DB.
   No inferred race times, synthetic lap data, live-timing promises, or API keys.
   All external data is requested only after the visitor chooses a data tab.
 */
(function(root,factory){
 "use strict";
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.F1HomepagePreview=api;
 if(typeof document!=="undefined"){
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",api.init);
  else api.init();
 }
})(typeof window!=="undefined"?window:null,function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const MODES=["circuit","pace","standings"];
 const OPENF1="https://api.openf1.org/v1";
 const SNAPSHOT="data/standings.json";
 const SAMPLE={year:2025,country:"Bahrain"};
 const fmtPoints=x=>new Intl.NumberFormat("en-US",{maximumFractionDigits:2}).format(x);
 function median(values){
  const items=values.filter(Number.isFinite).slice().sort((a,b)=>a-b);
  if(!items.length)return null;
  const i=Math.floor(items.length/2);
  return items.length%2?items[i]:(items[i-1]+items[i])/2;
 }
 function lapClock(seconds){
  if(!Number.isFinite(seconds)||seconds<0)return "—";
  return Math.floor(seconds/60)+":"+(seconds%60).toFixed(3).padStart(6,"0");
 }
 function trustedSession(rows){
  if(!Array.isArray(rows))return null;
  const valid=rows.filter(x=>Number.isSafeInteger(Number(x.session_key))&&
   Number(x.session_key)>0&&x.session_name==="Race"&&
   Number(x.year)===SAMPLE.year&&x.country_name===SAMPLE.country);
  return valid.sort((a,b)=>String(b.date_start).localeCompare(String(a.date_start)))[0]||null;
 }
 function paceRows(laps,drivers){
  if(!Array.isArray(laps)||!Array.isArray(drivers))return [];
  const names=new Map(drivers.filter(d=>Number.isInteger(Number(d.driver_number)))
   .map(d=>[Number(d.driver_number),String(d.name_acronym||"").trim().toUpperCase()]));
  const grouped=new Map();
  for(const lap of laps.slice(0,15000)){
   const id=Number(lap.driver_number),duration=Number(lap.lap_duration);
   if(!names.has(id)||!Number.isInteger(id)||!Number.isFinite(duration)||
      duration<50||duration>250||lap.is_pit_out_lap===true)continue;
   if(!grouped.has(id))grouped.set(id,[]);
   grouped.get(id).push(duration);
  }
  return [...grouped].map(([id,times])=>{
   const initial=median(times);
   const clean=times.filter(t=>t<=initial*1.15);
   return {id,code:names.get(id),laps:clean.length,median:median(clean)};
  }).filter(r=>r.laps>=8&&/^[A-Z0-9]{2,5}$/.test(r.code)&&
   Number.isFinite(r.median))
   .sort((a,b)=>a.median-b.median||a.code.localeCompare(b.code)).slice(0,5);
 }
 function standingsRows(snapshot){
  if(!snapshot||!snapshot.seasons||typeof snapshot.seasons!=="object")return null;
  const years=Object.keys(snapshot.seasons).map(Number).filter(y=>y>=2016&&y<=2100);
  if(!years.length)return null;
  const year=Math.max(...years),record=snapshot.seasons[String(year)]?.drivers;
  if(!record||!Array.isArray(record.rows))return null;
  const rows=record.rows.filter(x=>typeof x.name==="string"&&
   Number.isFinite(Number(x.points))&&Number.isInteger(Number(x.position)))
   .sort((a,b)=>Number(a.position)-Number(b.position)).slice(0,5)
   .map(x=>({name:x.name,points:Number(x.points),position:Number(x.position)}));
  return rows.length?{year,round:record.round,rows}:null;
 }
 function nextRace(data,now){
  if(!data||data.season!==2027||!Array.isArray(data.races)||data.races.length!==24)return null;
  return data.races.find(r=>Number.isInteger(r.round)&&r.round>=1&&r.round<=24&&
   Number.isFinite(Date.parse(r.race_start_utc))&&Date.parse(r.race_start_utc)>now)||null;
 }
 function add(tag,klass,content){
  const el=document.createElement(tag);
  if(klass)el.className=klass;
  if(content!==undefined)el.textContent=String(content);
  return el;
 }
 function state(id,message,mode){
  const n=$(id);
  n.textContent=message;
  n.dataset.state=mode||"info";
  n.hidden=false;
 }
 function rowList(id,items,type){
  const list=$(id);list.replaceChildren();
  const reference=type==="pace"?items[0].median:items[0].points;
  const widest=type==="pace"?Math.max(1,...items.map(x=>x.median-reference)):reference;
  for(let i=0;i<items.length;i++){
   const item=items[i];
   const row=add("li");
   const head=add("div","hero-preview-head");
   const name=add("strong","",type==="pace"?item.code:item.position+". "+item.name);
   const difference=type==="pace"?i===0?"FASTEST":"+"+(item.median-reference).toFixed(3)+" s":
    fmtPoints(item.points)+" pts";
   const score=add("span","",difference);
   const bar=add("div","hero-preview-track");
   bar.setAttribute("aria-hidden","true");
   const fill=add("span","hero-preview-fill");
   const amount=type==="pace"?100-50*(item.median-reference)/widest:
     (reference>0?item.points/reference*100:0);
   fill.style.width=Math.max(0,Math.min(100,amount)).toFixed(1)+"%";
   bar.append(fill);
   head.append(name,score);row.append(head,bar);
   if(type==="pace")row.setAttribute("aria-label",item.code+": median usable lap "+
    lapClock(item.median)+", "+item.laps+" laps; "+
    (i===0?"fastest":(item.median-reference).toFixed(3)+" seconds slower"));
   list.append(row);
  }
  list.hidden=false;
 }
 async function getJson(url){
  const controller=new AbortController();
  const handle=setTimeout(()=>controller.abort(),11000);
  try{
   const response=await fetch(url,{cache:"default",credentials:"omit",signal:controller.signal});
   if(!response.ok)throw Error("HTTP "+response.status);
   const result=await response.json();
   return result;
  }finally{clearTimeout(handle);}
 }
 let paceLoaded=false,standingsLoaded=false,paceLoading=false,standingsLoading=false;
 async function showPace(){
  if(paceLoaded||paceLoading)return;
  paceLoading=true;state("hero-pace-status","Loading recorded 2025 Bahrain Race laps from OpenF1…","loading");
  try{
   const query=new URLSearchParams({year:String(SAMPLE.year),country_name:SAMPLE.country,session_name:"Race"});
   const sessions=await getJson(OPENF1+"/sessions?"+query);
   const session=trustedSession(sessions);
   if(!session)throw Error("The published 2025 Bahrain Race session could not be verified.");
   const key=Number(session.session_key);
   const [drivers,laps]=await Promise.all([
    getJson(OPENF1+"/drivers?session_key="+key),
    getJson(OPENF1+"/laps?session_key="+key)
   ]);
   const rows=paceRows(laps,drivers);
   if(rows.length<2)throw Error("Not enough valid completed laps for a pace comparison.");
   rowList("hero-pace-bars",rows,"pace");
   const details=rows.reduce((a,r)=>a+r.laps,0);
   state("hero-pace-status",rows.length+" drivers · "+
    details+" usable laps · Median leader "+lapClock(rows[0].median),"success");
   paceLoaded=true;
  }catch(err){
   state("hero-pace-status","Pace data is unavailable right now. The full historical analyzer remains available. ("+
    (err?.name==="AbortError"?"Request timed out":"OpenF1 did not return a usable session")+")","error");
  }finally{paceLoading=false;}
 }
 async function showStandings(){
  if(standingsLoaded||standingsLoading)return;
  standingsLoading=true;
  state("hero-standings-status","Reading the latest published F1DB championship snapshot…","loading");
  try{
   const rows=standingsRows(await getJson(SNAPSHOT));
   if(!rows||rows.rows.length<2)throw Error("No verified classification");
   $("hero-standings-heading").textContent=rows.year+" Drivers’ Championship";
   $("hero-standings-subtitle").textContent="Published classification after round "+rows.round;
   $("hero-standings-link").href="standings/?year="+rows.year+"&view=drivers";
   rowList("hero-standings-list",rows.rows,"standings");
   state("hero-standings-status","Top five classified drivers · "+rows.year+
    " · Leader "+fmtPoints(rows.rows[0].points)+" points","success");
   standingsLoaded=true;
  }catch(_){
   state("hero-standings-status","Published standings could not be loaded. Open the full archive to retry.","error");
  }finally{standingsLoading=false;}
 }
 function refreshCircuit(){
  try{
   const season=window.F1Season;
   const calendar=JSON.parse($("calendar-data").textContent);
   const race=nextRace(calendar,Date.now());
   if(!race)throw Error("No next GP");
   if(!season?.validRace?.(race))throw Error("Unverified GP");
   const zone=$("race-zone")?.value||season.DEFAULT_CITY;
   const city=season.selectionInfo(zone,race);
   const when=season.dateTimeParts(race,zone);
   $("hero-circuit-round").textContent="NEXT RACE · ROUND "+String(race.round).padStart(2,"0");
   $("hero-circuit-title").textContent=race.name+" Grand Prix";
   $("hero-circuit-venue").textContent=race.venue+" · "+
     (race.sprint?"Sprint weekend":"Grand Prix weekend");
   $("hero-circuit-art").setAttribute("data-round",String(race.round));
   $("hero-circuit-art").setAttribute("aria-label",race.name+" circuit layout, static reference artwork");
   $("hero-circuit-city").textContent=city.label.toUpperCase()+" · RACE START";
   $("hero-circuit-time").textContent=when.hour+":"+when.minute+" "+when.period+" "+when.abbreviation;
   $("hero-circuit-day").textContent=when.weekday+", "+when.month+" "+when.day+", 2027";
   $("hero-circuit-date").textContent=race.start_date.slice(5)+" – "+race.end_date.slice(5);
   $("hero-circuit-link").href="circuits/?round="+race.round;
   $("hero-circuit-zoom").disabled=false;
   $("hero-circuit-zoom").dataset.round=String(race.round);
   $("hero-circuit-zoom").dataset.trackName=race.name+" Grand Prix";
   const days=Math.max(0,Math.ceil((Date.parse(race.race_start_utc)-Date.now())/86400000));
   $("hero-circuit-countdown").textContent=days+" days until race start";
  }catch(_){
   $("hero-circuit-title").textContent="Explore the 2027 calendar";
   $("hero-circuit-venue").textContent="Next Grand Prix details unavailable";
   $("hero-circuit-time").textContent="—";
   $("hero-circuit-day").textContent="See published event schedule";
   $("hero-circuit-date").textContent="2027 season";
   $("hero-circuit-countdown").textContent="Official times may change";
   $("hero-circuit-zoom").disabled=true;
  }
 }
 function activate(mode,focus){
  if(!MODES.includes(mode))return false;
  for(const current of MODES){
   const active=current===mode;
   const tab=$("hero-tab-"+current);
   tab.classList.toggle("is-active",active);
   tab.setAttribute("aria-selected",String(active));
   tab.tabIndex=active?0:-1;
   $("hero-panel-"+current).hidden=!active;
  }
  if(focus)$("hero-tab-"+mode).focus();
  $("hero-current-mode").textContent=mode==="circuit"?"2027 CALENDAR":
   mode==="pace"?"RECORDED OPENF1 DATA":"PUBLISHED F1DB";
  if(mode==="pace")void showPace();
  if(mode==="standings")void showStandings();
  return true;
 }
 function init(){
  if(!$("hero-intelligence"))return;
  refreshCircuit();
  for(const [index,mode] of MODES.entries()){
   const button=$("hero-tab-"+mode);
   button.addEventListener("click",()=>activate(mode,false));
   button.addEventListener("keydown",event=>{
    let next=null;
    if(event.key==="ArrowRight")next=MODES[(index+1)%MODES.length];
    if(event.key==="ArrowLeft")next=MODES[(index+MODES.length-1)%MODES.length];
    if(event.key==="Home")next=MODES[0];
    if(event.key==="End")next=MODES.at(-1);
    if(next){event.preventDefault();activate(next,true);}
   });
  }
  $("race-zone")?.addEventListener("change",refreshCircuit);
  document.addEventListener("visibilitychange",()=>{
   if(!document.hidden)refreshCircuit();
  });
 }
 return {nextRace,trustedSession,median,lapClock,paceRows,standingsRows,activate,init};
});
