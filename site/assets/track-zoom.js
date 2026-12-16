/* Circuit Zoom Viewer — static, reviewed 2027 track SVGs only.
   This viewer never accepts arbitrary asset URLs or loads third-party images. */
(function (root, factory) {
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof document!=="undefined"){
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",api.init);
    else api.init();
  }
  if(root)root.F1TrackZoom=api;
})(typeof window!=="undefined"?window:null,function(){
  "use strict";
  const MAX=3.5,MIN=1,STEP=0.5;
  function validRound(value){
    const n=Number(value);
    return Number.isInteger(n)&&n>=1&&n<=24 ? n:null;
  }
  function scaleTo(value){
    const numeric=Number(value);
    if(!Number.isFinite(numeric))return MIN;
    return Math.max(MIN,Math.min(MAX,Math.round(numeric*10)/10));
  }
  function create(tag,klass,text){
    const node=document.createElement(tag);
    if(klass)node.className=klass;
    if(text!==undefined)node.textContent=String(text);
    return node;
  }
  function init(){
    if(document.getElementById("track-zoom-dialog"))return;
    const dialog=create("dialog","track-zoom-dialog");
    dialog.id="track-zoom-dialog";
    dialog.setAttribute("aria-labelledby","track-zoom-title");
    dialog.setAttribute("aria-describedby","track-zoom-help");
    const header=create("div","track-zoom-head");
    const titleBox=create("div","track-zoom-heading");
    titleBox.append(create("span","track-zoom-kicker","2027 CIRCUIT VIEWER"));
    const title=create("h2","", "Circuit map");
    title.id="track-zoom-title";
    titleBox.append(title);
    const close=create("button","track-zoom-close","Close ✕");
    close.type="button";
    close.setAttribute("aria-label","Close circuit viewer");
    header.append(titleBox,close);
    const stage=create("div","track-zoom-stage race-card");
    stage.tabIndex=0;
    stage.setAttribute("role","group");
    stage.setAttribute("aria-label","Zoomable track drawing. Use arrow keys to pan when zoomed.");
    const art=create("div","circuit-art");
    art.setAttribute("data-round","0");
    art.setAttribute("role","img");
    art.setAttribute("aria-label","Circuit outline");
    stage.append(art);
    const toolbar=create("div","track-zoom-toolbar");
    const minus=create("button","","−");
    minus.type="button";minus.setAttribute("aria-label","Zoom out");
    const level=create("output","track-zoom-value","100%");
    level.setAttribute("aria-live","off");
    level.setAttribute("aria-label","Current zoom level");
    const plus=create("button","","+");
    plus.type="button";plus.setAttribute("aria-label","Zoom in");
    const reset=create("button","track-zoom-reset","Reset view");
    reset.type="button";
    toolbar.append(minus,level,plus,reset);
    const help=create("p","track-zoom-help",
      "Use + / − to zoom. Drag the circuit or use the arrow keys to move around. Esc closes the viewer.");
    help.id="track-zoom-help";
    dialog.append(header,stage,toolbar,help);
    document.body.append(dialog);
    let zoom=1,panX=0,panY=0,startX=0,startY=0,pointerId=null,previousFocus=null;
    function clampPan(){
      const width=stage.clientWidth||800, height=stage.clientHeight||500;
      panX=Math.max(-width*(zoom-1)/2,Math.min(width*(zoom-1)/2,panX));
      panY=Math.max(-height*(zoom-1)/2,Math.min(height*(zoom-1)/2,panY));
    }
    function update(){
      clampPan();
      art.style.transform="translate("+panX+"px,"+panY+"px) scale("+zoom+")";
      level.textContent=Math.round(zoom*100)+"%";
      minus.disabled=zoom<=MIN;
      plus.disabled=zoom>=MAX;
      reset.disabled=zoom===MIN&&panX===0&&panY===0;
      stage.classList.toggle("is-zoomed",zoom>MIN);
    }
    function setZoom(next){
      zoom=scaleTo(next);
      if(zoom===MIN){panX=0;panY=0;}
      update();
    }
    function open(round,name,trigger){
      const checked=validRound(round);
      if(!checked)return false;
      previousFocus=trigger||document.activeElement;
      title.textContent=(name||"Grand Prix")+" circuit";
      art.setAttribute("data-round",String(checked));
      art.setAttribute("aria-label","2027 circuit map for "+(name||"round "+checked));
      zoom=1;panX=0;panY=0;update();
      if(typeof dialog.showModal==="function")dialog.showModal();
      else{dialog.setAttribute("open","");}
      window.drawGuide?.(art,checked,help);
      close.focus();
      return true;
    }
    function exit(){
      if(typeof dialog.close==="function" && dialog.open)dialog.close();
      else dialog.removeAttribute("open");
    }
    close.addEventListener("click",exit);
    minus.addEventListener("click",()=>setZoom(zoom-STEP));
    plus.addEventListener("click",()=>setZoom(zoom+STEP));
    reset.addEventListener("click",()=>setZoom(1));
    dialog.addEventListener("close",()=>{
      if(previousFocus&&typeof previousFocus.focus==="function")previousFocus.focus();
    });
    dialog.addEventListener("click",event=>{if(event.target===dialog)exit();});
    stage.addEventListener("keydown",event=>{
      if(event.key==="+" || event.key==="="){event.preventDefault();setZoom(zoom+STEP);}
      if(event.key==="-"){event.preventDefault();setZoom(zoom-STEP);}
      if(event.key==="0"){event.preventDefault();setZoom(1);}
      if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key)&&zoom>1){
        event.preventDefault();
        const delta=36;
        if(event.key==="ArrowLeft")panX-=delta;
        if(event.key==="ArrowRight")panX+=delta;
        if(event.key==="ArrowUp")panY-=delta;
        if(event.key==="ArrowDown")panY+=delta;
        update();
      }
    });
    stage.addEventListener("pointerdown",event=>{
      if(zoom<=MIN || event.button!==0)return;
      pointerId=event.pointerId;
      startX=event.clientX-panX;startY=event.clientY-panY;
      if(stage.setPointerCapture)stage.setPointerCapture(pointerId);
    });
    stage.addEventListener("pointermove",event=>{
      if(pointerId!==event.pointerId)return;
      panX=event.clientX-startX;panY=event.clientY-startY;update();
    });
    function release(event){if(pointerId===event.pointerId)pointerId=null;}
    stage.addEventListener("pointerup",release);
    stage.addEventListener("pointercancel",release);
    document.addEventListener("click",event=>{
      const launch=event.target.closest(".track-zoom-launch");
      if(!launch)return;
      const artSource=launch.closest(".race-card")?.querySelector(".circuit-art");
      const round=launch.dataset.round||artSource?.dataset.round;
      // Resolve the circuit title from visible, text-only headings. Do not
      // duplicate provider-sourced names inside HTML data attributes.
      const context=launch.closest(".hero-intelligence, .race-card, .passport-visual");
      const heading=context?.querySelector("#hero-circuit-title, h3, #passport-title") ||
        (launch.id==="passport-track-zoom" ? document.getElementById("passport-title") : null);
      const label=(heading?.textContent?.trim() || launch.dataset.trackName ||
        artSource?.getAttribute("aria-label")?.replace(/^Circuit outline for /,"") ||
        "Grand Prix").slice(0,100);
      open(round,label,launch);
    });
  }
  return {validRound,scaleTo,init};
});
