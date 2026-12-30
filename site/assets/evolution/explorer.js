// Contextual help is shared by the viewer, the measurement rig and its 2D fallback.
export function teach() {
  const by = id=>document.getElementById(id);
  if (by("viewerHint")) return;
  const hints = {
    assemblyPiece:"Pick a named part to examine it alone. Show car places it back in the assembly.",
    carView:"Choose a way to inspect the same car. Try Exploded assembly to see where each part fits.",
    homeCar:"Return to the assembled car and reset the camera. Tunnel measurements have a separate reset.",
    fullCar:"Use the full screen for the model and controls. Press Escape to return.",
    machine:"Drag to orbit. Use the arrow keys to rotate or + and − to zoom. Pick a part to identify it.",
    openCar:"Make the shell transparent so the parts beneath it become visible.",
    isolate:"Hide everything except the selected system. Clear this to put the car back around it.",
    pickPart:"Choose a system to highlight. Isolate it for a closer look.",
    sizeCar:"Bring the camera closer or pull back. This does not change the size of the model.",
    spread:"Move assemblies apart along teaching paths. Slide left to put them back.",
    flowSpeed:"The speed of air entering the tunnel. Double it at the same setup to see roughly four times the aerodynamic load.",
    windYaw:"The angle between the airflow and the car. Zero faces the air head-on. Try a few degrees to represent a crosswind.",
    flowSlice:"Choose where to look at the airflow. Underfloor shows the paths between the floor and the road.",
    beltRoll:"Move the road with the incoming air. A fixed floor slows the air next to it and changes the load under the car.",
    openRig:"Hide the tunnel structure to inspect the air paths. Measurements stay the same.",
    probeRake:"Show a grid of probes behind the car. A real rake samples pressure across the disturbed air.",
    surveyX:"Move the probe grid downstream. Watch the two patches of slower air spread behind the wheels.",
    wingMode:"Corner mode carries more load. Straight mode flattens the wings to reduce drag. This is a 2026 teaching model.",
    windRun:"Pause the animated flow to trace one path. The model still recomputes when you change a setting.",
    windSave:"Save the current readings for comparison. The next change shows a difference relative to this setup.",
    windExport:"Download this simulated run, its settings, units and reference as JSON.",
    windReset:"Restore the default setup and comparison. Start again at 30 m/s with the car facing the inlet.",
    rInfront:"Front wing setting. Raise it to shift more aerodynamic load to the front axle.",
    rInrear:"Rear wing setting. Raise it to add rear grip at the cost of extra drag.",
    rIngap:"Distance from the floor to the moving road. A tiny gap can restrict the flow. Try either side of 35 mm.",
    rIndensity:"Mass of air in one cubic meter. Lower density gives less drag and downforce at the same speed.",
    rInarea:"Area used to convert the coefficients to forces. This is an assumed value in square meters.",
    rIncd:"Drag coefficient. Higher values mean more air resistance at the same speed and area.",
    rIncl:"Downforce coefficient. Higher values increase the force pressing the tires into the track.",
    rInz:"Move sideways across the wake. Zero is the center of the car.",
    rInh:"Change the probe height above the road. Try 0.4 m behind a wheel.",
    wakeMap:"Pick a position in this rear view to sample the wake. The sliders also move the probe.",
    lensToggle:"Separate the selected system from the rest of the model.",
    probePick:"Select a camera, sensor or receiver to see its representative position and purpose.",
    crankPhase:"Move through two turns of the crankshaft to follow all four strokes."
  };
  const root = by("assembly");
  const tip = document.createElement("div");
  tip.id="viewerHint";tip.setAttribute("role","tooltip");tip.hidden=true;
  root.append(tip);
  let timer;
  const hide=()=>{clearTimeout(timer);tip.hidden=true};
  function show(target, floating=false) {
    hide();
    const label = target.closest("label");
    const field = label?.querySelector("input,select") || target.closest("button,input,select,canvas");
    const msg = field && (hints[field.id] || field.dataset.tip);
    if (!msg) return;
    const readout=by("helpReadout");
    if (readout) readout.textContent=msg;
    // Touch and keyboard users get the in-flow control guide and field descriptions.
    // On desktop, use spare space beside the whole column, never above another control.
    if (!floating || innerWidth<1210 || (readout && !readout.hidden && readout.getClientRects().length)) return;
    timer=setTimeout(()=>{
      const panel=field.closest("#benchCar > *");
      if (!panel || !field.getClientRects().length || field.id==="machine") return;
      const box=field.getBoundingClientRect();
      if (box.bottom<0 || box.top>innerHeight) return;
      const parent = by("displayCase").open ? by("displayCase") : root;
      parent.append(tip);
      tip.textContent=msg;tip.hidden=false;
      const left=panel.getBoundingClientRect().left-tip.offsetWidth-14;
      if (left<10 || tip.offsetHeight>innerHeight-20) return hide();
      tip.style.left=left+"px";
      tip.style.top=Math.max(10,Math.min(innerHeight-tip.offsetHeight-10,
        box.top+(box.height-tip.offsetHeight)/2))+"px";
    },350);
  }
  root.querySelectorAll("[data-angle]").forEach(b=>b.dataset.tip="Look at the car from the "+(b.dataset.angle==="top"?"top":b.textContent.toLowerCase())+". Drag the model to leave this angle.");
  [...by("windTabs").children].forEach((b,i)=>b.dataset.tip=["Change air speed, yaw and road movement.","Tune the wing settings and floor gap. Change one variable per run.","Measure the slower air behind the car with a movable probe."][i]);
  for (const [id,copy] of Object.entries(hints)){
    const el=by(id);if(!el)continue;
    const text=document.createElement("span");
    text.hidden=true;text.id=id+"-explained";text.textContent=copy;
    root.append(text);
    el.setAttribute("aria-describedby",[el.getAttribute("aria-describedby"),text.id].filter(Boolean).join(" "));
  }
  root.addEventListener("pointerover",e=>{if(e.pointerType==="mouse")show(e.target,true)});
  root.addEventListener("pointerout",hide);
  root.addEventListener("pointerleave",hide);
  root.addEventListener("focusin",e=>{if(e.target.matches(":focus-visible"))show(e.target)});
  root.addEventListener("focusout",hide);
  root.addEventListener("pointerdown",e=>{
    if(e.pointerType==="touch")show(e.target);
    else hide();
  });
  root.addEventListener("keydown",e=>{if(e.key==="Escape")hide()});
  window.addEventListener("resize",hide);
  window.addEventListener("scroll",hide,{capture:true,passive:true});
  by("helpToggle").onclick=()=>{
    const readout=by("helpReadout");
    readout.hidden=!readout.hidden;
    by("helpToggle").setAttribute("aria-expanded",String(!readout.hidden));
  };
}
