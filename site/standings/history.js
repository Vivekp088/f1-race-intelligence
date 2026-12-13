/* Race-by-race championship charts; all points are recorded F1DB standings. */
(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.F1StandingHistory=api;
})(typeof window!=="undefined"?window:null,function(){
 "use strict";
 function historyData(snapshot,year,kind){
  const raw=snapshot?.seasons?.[String(year)]?.[kind];
  if(!raw||!Array.isArray(raw.history))return {rounds:[],series:[],snapshots:[]};
  const snapshots=raw.history.filter(x=>Number.isInteger(x.round)&&Array.isArray(x.rows))
   .sort((a,b)=>a.round-b.round);
  const ids=new Map((raw.rows||[]).map(x=>[x.id,{id:x.id,name:x.name,rank:x.position??999,
   team:x.teams?.[0]?.id||x.id}]));
  for(const record of snapshots)for(const item of record.rows){
   if(!ids.has(item.id))ids.set(item.id,{id:item.id,name:item.id.replace(/_/g," "),
    rank:999,team:item.id});
  }
  const series=[...ids.values()].sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name))
   .map(x=>({...x,values:snapshots.map(s=>{
    const v=s.rows.find(p=>p.id===x.id);
    return v?{round:s.round,points:Number(v.points),
     position:v.position===null?null:Number(v.position)}:null;
   })}));
  return {rounds:snapshots.map(x=>x.round),series,snapshots};
 }
 function leaderAtRound(snapshots,round){
  const snap=snapshots.find(x=>x.round===round);
  if(!snap)return null;
  const sorted=snap.rows.filter(x=>Number.isFinite(Number(x.points))).slice()
   .sort((a,b)=>Number(b.points)-Number(a.points)||(a.position??999)-(b.position??999));
  return !sorted.length?null:{id:sorted[0].id,points:Number(sorted[0].points),
   gap:sorted.length>1?Math.max(0,Number((sorted[0].points-sorted[1].points).toFixed(2))):null,
   rows:sorted};
 }
 function csvForSelected(data,ids){
  const out=['"round","id","name","points","championship_position"'];
  const quote=x=>'"'+String(x??"").replace(/"/g,'""')+'"';
  for(const s of data.series.filter(x=>ids.includes(x.id)))for(const r of s.values)
   if(r)out.push([r.round,s.id,s.name,r.points,r.position].map(quote).join(","));
  return out.join("\r\n")+"\r\n";
 }
 const NS="http://www.w3.org/2000/svg";
 const $=id=>document.getElementById(id);
 function el(tag,text,klass){
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=String(text);
  if(klass)n.className=klass;
  return n;
 }
 function svg(tag,attrs,value){
  const n=document.createElementNS(NS,tag);
  for(const [key,v] of Object.entries(attrs||{}))n.setAttribute(key,String(v));
  if(value!==undefined)n.textContent=String(value);
  return n;
 }
 function fmt(x){return Number.isFinite(Number(x))?
  new Intl.NumberFormat("en-US",{maximumFractionDigits:2}).format(Number(x)):"—";}
 let data=null,year=2021,kind="drivers",mode="points",selected=new Set(),focus=null;
 const COLORS=["#d65a56","#43a6a2","#f0a45b","#8d7dd7","#5aa0d5","#a88a5a","#c771aa","#58a575"];
 function color(item,index){
  const team=kind==="drivers"?item.team:item.id;
  const shade=window.F1Standings?.teamColor?.(team);
  return shade&&shade!=="#7E96A9"?shade:COLORS[index%COLORS.length];
 }
 function draw(){
  if(!data||!data.rounds.length)return;
  const target=$("history-svg");target.replaceChildren();
  const left=62,right=20,top=24,bottom=52,W=940,H=340;
  const round0=data.rounds[0],roundN=data.rounds.at(-1);
  const visible=data.series.filter(s=>selected.has(s.id));
  const maxima=data.series.flatMap(s=>s.values.filter(Boolean)
   .map(x=>mode==="points"?x.points:x.position).filter(Number.isFinite));
  const maximum=mode==="points"?Math.ceil(Math.max(1,...maxima)*1.08/25)*25:
   Math.max(5,Math.ceil(Math.max(1,...maxima)));
  const min=mode==="points"?0:1;
  const x=n=>left+(n-round0)/Math.max(1,roundN-round0)*(W-left-right);
  const y=n=>top+(mode==="points"?(maximum-n)/(maximum-min):(n-min)/(maximum-min))*
   (H-top-bottom);
  for(let t=0;t<=5;t++){
   const v=min+(maximum-min)*t/5, yy=y(v);
   target.append(svg("line",{x1:left,x2:W-right,y1:yy,y2:yy,stroke:"var(--graph-grid,#425567)",
    "stroke-dasharray":"4 5"}));
   target.append(svg("text",{x:left-10,y:yy+4,"text-anchor":"end","font-size":12,
    fill:"var(--graph-text,#bdc9d4)"},fmt(v)));
  }
  for(const r of data.rounds){
   if(data.rounds.length>17&&r%2===1&&r!==round0&&r!==roundN)continue;
   target.append(svg("text",{x:x(r),y:H-25,"text-anchor":"middle","font-size":11,
    fill:"var(--graph-text,#bdc9d4)"},String(r)));
  }
  target.append(svg("text",{x:W/2,y:H-4,"text-anchor":"middle","font-size":12,
   fill:"var(--graph-text,#bdc9d4)"},"Completed GP round"));
  target.append(svg("text",{x:20,y:170,transform:"rotate(-90 20 170)",
   "text-anchor":"middle","font-size":12,fill:"var(--graph-text,#bdc9d4)"},
   mode==="points"?"Championship points":"Championship position (P1 top)"));
  if(focus!==null)target.append(svg("line",{x1:x(focus),x2:x(focus),y1:top,y2:H-bottom,
   stroke:"var(--graph-marker,#f2b098)","stroke-dasharray":"5 4","stroke-width":2}));
  visible.forEach((series,index)=>{
   const stroke=color(series,index);let path="",continuous=false;
   for(const r of series.values){
    const v=r&&(mode==="points"?r.points:r.position);
    if(!Number.isFinite(v)){continuous=false;continue;}
    path+=(continuous?"L":"M")+x(r.round).toFixed(1)+","+y(v).toFixed(1)+" ";
    continuous=true;
   }
   if(path){
    const line=svg("path",{d:path,fill:"none",stroke,
     "stroke-width":3,"stroke-linecap":"round","stroke-linejoin":"round"});
    line.append(svg("title",{},series.name+" championship progression"));
    target.append(line);
   }
   for(const r of series.values){
    const v=r&&(mode==="points"?r.points:r.position);
    if(!Number.isFinite(v))continue;
    const dot=svg("circle",{cx:x(r.round),cy:y(v),r:r.round===focus?5:3,
     fill:stroke,stroke:"var(--graph-dot-outline,#182331)","stroke-width":1});
    dot.append(svg("title",{},series.name+" · Round "+r.round+" · "+fmt(r.points)+
      " points · P"+(r.position??"unranked")));
    target.append(dot);
   }
  });
  target.setAttribute("aria-label",(kind==="drivers"?"Drivers":"Constructors")+
   " championship "+mode+" by completed race from "+round0+" to "+roundN);
 }
 function roundView(){
  if(!data)return;
  $("history-round-label").textContent=focus??"—";
  const leader=leaderAtRound(data.snapshots,focus);
  const table=$("history-round-body");table.replaceChildren();
  if(!leader){$("history-round-summary").textContent="No published classification for this round.";return;}
  const name=data.series.find(x=>x.id===leader.id)?.name||leader.id;
  $("history-round-summary").textContent="Round "+focus+": "+name+" leads with "+fmt(leader.points)+
    " points"+(leader.gap===null?"":", "+fmt(leader.gap)+" ahead of P2")+".";
  const rows=leader.rows.slice(0,10);
  for(const r of rows){
   const tr=el("tr");
   for(const [val,klass] of [[r.position??"—",""],[data.series.find(s=>s.id===r.id)?.name||r.id,""],
    [fmt(r.points),"standings-numeric"],[fmt(leader.points-r.points),"standings-numeric"]]){
    tr.append(el("td",val,klass));
   }table.append(tr);
  }
  $("history-comparison-context").textContent="Round "+focus+" · Top "+rows.length+
   " of "+leader.rows.length;
  draw();
 }
 function legend(){
  const field=$("history-legend");field.replaceChildren();
  field.append(el("legend","Compare up to 8 entrants"));
  data.series.slice(0,16).forEach((s,index)=>{
   const label=el("label",undefined,"history-legend-item");
   const input=el("input");input.type="checkbox";input.checked=selected.has(s.id);
   input.disabled=!selected.has(s.id)&&selected.size>=8;
   input.setAttribute("aria-label","Show "+s.name+" on chart");
   input.addEventListener("change",()=>{
    if(input.checked&&selected.size<8)selected.add(s.id);
    else selected.delete(s.id);
    legend();draw();
   });
   const colorDot=el("span",undefined,"history-color-dot");
   colorDot.style.backgroundColor=color(s,index);
   label.append(input,colorDot,el("span",s.name));
   field.append(label);
  });
 }
 function render(snapshot,selectedYear,selectedKind){
  year=selectedYear;kind=selectedKind;
  data=historyData(snapshot,year,kind);
  const available=year>=2021&&data.rounds.length>0;
  $("history-content").hidden=!available;
  $("history-status").textContent=available?"Published "+year+" "+
   (kind==="drivers"?"driver":"constructor")+" standings after each completed Grand Prix.":
   "Race-by-race history begins in 2021. No published round data is available for this selection.";
  $("history-download").disabled=!available;
  if(!available)return;
  selected=new Set(data.series.slice(0,6).map(s=>s.id));
  focus=data.rounds.at(-1);
  $("history-round").min=String(data.rounds[0]);
  $("history-round").max=String(focus);
  $("history-round").value=String(focus);
  legend();roundView();
 }
 function setMode(next){
  mode=next;
  for(const id of ["points","position"]){
   $("history-"+id).classList.toggle("selected",id===mode);
   $("history-"+id).setAttribute("aria-pressed",String(id===mode));
  }
  draw();
 }
 function init(){
  $("history-points").addEventListener("click",()=>setMode("points"));
  $("history-position").addEventListener("click",()=>setMode("position"));
  $("history-round").addEventListener("input",()=>{
   const r=Number($("history-round").value);
   focus=data.rounds.reduce((a,b)=>Math.abs(b-r)<Math.abs(a-r)?b:a);
   roundView();
  });
  $("history-download").addEventListener("click",()=>{
   if(!data)return;
   const blob=new Blob([csvForSelected(data,[...selected])],{type:"text/csv;charset=utf-8"});
   const url=URL.createObjectURL(blob);
   const a=document.createElement("a");a.href=url;a.download="f1-"+year+"-"+kind+"-by-round.csv";
   document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),500);
  });
 }
 if(typeof document!=="undefined"){
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
  else init();
 }
 return {historyData,leaderAtRound,csvForSelected,render};
});
