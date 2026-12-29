// The Garage keeps its pressure demonstration even when no experiments are published.
const wings = null;
const $ = id => document.getElementById(id);
export function connect(year) {
  const note = $("windNote"), slot = document.createComment("Tunnel"), speed = $("flowSpeed");
  note.before(slot);
  speed.replaceChildren(...Array.from({length:51},(_,i)=>new Option(i+" m/s",String(i))));
  const initial = new URLSearchParams(location.search).get("speed");
  speed.value = initial && /^([0-9]|[1-4][0-9]|50)$/.test(initial) ? initial : "30";
  const guide = document.createElement("div");
  guide.className="rigCoach";
  guide.innerHTML='<button type="button" id="helpToggle" aria-controls="helpReadout" aria-expanded="false">Control guide</button><button id="windReset" type="button">Reset run</button><p hidden id="helpReadout">Hover, focus or tap a control to learn what it changes.</p>';
  $("windTabs").after(guide);
  $("windTabs").hidden = true;
  $("scales").hidden = !wings;
  if (wings) {
    $("scales").innerHTML='<small>SIMULATED · ACTIVE WINGS</small><div id="modeSwitch"><label>Wing mode <select id="wingMode"><option value="corner">Corner</option><option value="straight">Straight</option></select></label></div><p class="rigContext">2026 wing experiment on a 2025 silhouette. Save a corner run, then flatten the wings at the same speed.</p><output id="loads"></output>';
  }
  $("mathRig").innerHTML='<button type="button" aria-expanded="false" aria-controls="rigEq">How the numbers work</button><div id="rigEq" hidden><p>Dynamic pressure q = ½ρv². Air density ρ is set to 1.2 kg/m³ and v is air speed in m/s. Doubling the speed quadruples q. Yaw changes the angle of flow, leaving q unchanged.</p></div>';
  $("mathRig").firstChild.onclick = e => {
    const text = $("rigEq");
    text.hidden = !text.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!text.hidden));
  };
  if (wings) {
    const data=document.createElement("p");
    data.textContent="Illustrative values only. S = 1.5q cos²(yaw). Front and rear factors f, r start at 0.45 and 0.50. Straight mode scales them by 0.62 and 0.32. Floor factor g = 0.68 + 0.32 exp(−(5/27)²) at a 40 mm gap. A fixed belt multiplies g by 0.88. Load = 3.3 S (0.38f + 0.50r + 0.50g). Drag = 0.88 S (0.68 + 0.22f² + 0.42r² + 0.08g).";
    const rule=document.createElement("a");
    rule.href=wings.FIA;
    rule.textContent="2026 FIA wing positions · C3.10.10 and C3.11.6";
    $("rigEq").append(data,rule);
  }
  let reference;
  function render() {
    const p={...wings?.base,speed:+speed.value,density:1.2,gap:40,yaw:+$("windYaw").value,
      station:+$("surveyX").value,belt:$("beltRoll").checked,straight:$("wingMode")?.value==="straight"};
    const F=wings ? wings.force(p) : {q:0.6*p.speed**2,r:0.5,floor:p.belt?1:0.88};
    note.state={p,F,sheet:null};
    reference ??= {p,F};
    $("yawValue").textContent=p.yaw+"°";
    $("rakeValue").textContent=(p.station-2.50).toFixed(2)+" m aft";
    $("windLoad").textContent="Dynamic pressure · "+F.q.toFixed(1)+" Pa";
    const change=reference.F.q ? (100*(F.q/reference.F.q-1)).toFixed(1)+"%" : (F.q-reference.F.q).toFixed(1)+" Pa";
    $("windDelta").textContent="Reference "+reference.p.speed+" m/s · Pressure change "+change;
    if(wings) $("loads").textContent=["drag","load"].map(k=>(k==="drag"?"Drag ":"Downforce ")+F[k].toFixed(1)+" N (Δ "+(F[k]-reference.F[k]).toFixed(1)+" N)").join(" · ");
    note.dispatchEvent(new Event("rigchange"));
  }
  note.addEventListener("input",render);
  $("windSave").onclick=()=>{reference=null;render()};
  $("windReset").onclick=()=>{
    speed.value="30";
    $("windYaw").value="0";
    $("surveyX").value="3.05";
    $("flowSlice").value="all";
    $("probeRake").checked=$("openRig").checked=false;
    $("beltRoll").checked=true;
    if(wings) $("wingMode").value="corner";
    reference=null;
    $("flowSlice").dispatchEvent(new Event("input",{bubbles:true}));
    speed.dispatchEvent(new Event("change",{bubbles:true}));
  };
  $("windExport").onclick=()=>{
    const {p,F}=note.state;
    const run={year,model:wings?"Simulated active wings":"Simulated dynamic pressure",units:"SI, yaw in degrees, gap in mm, power in kW, trims and balance in %",reference,p,F};
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify(run,null,2)],{type:"application/json"}));
    a.download="tunnel-run.json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  function flat(on) {
    for(const id of ["flowSlice","openRig","probeRake","surveyX",...(!wings?["windYaw","beltRoll"]:[])])
      $(id).parentElement.hidden=on;
    note.classList.toggle("flatTunnel",on);
    $("windRun").hidden=on;
  }
  render();
  return {
    attach(){flat(false);slot.after(note)},
    fallback(){
      flat(true);
      $("benchCar").after(note);
      note.hidden=false;
      $("tunnelLesson").textContent="Compare readings here even when the 3D viewer is unavailable.";
      render();
    },
  };
}
