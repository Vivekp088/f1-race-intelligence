// One replay clock drives the lap tools. There is no second renderer or live feed.
window.LapRoom=(()=>{
  const modes=[
    ["coach","Coach","M3 18V8l5-3 8 3 5-3v11l-5 3-8-3-5 2M8 5v11m8-8v11"],
    ["ghost","Ghost","M3 17l4-10h10l4 10h-3l-2-2H8l-2 2H3zm3-5h12M4 8H2m20 0h-2"],
    ["loads","G-force","M3 18a10 10 0 1 1 18 0M12 14l5-6M6 14h1m5-8v1m5 7h1M9 19h6"],
    ["precision","Precision","M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 12h4"],
    ["engineer","Engineer","M4 14v-3a8 8 0 0 1 16 0v3M4 12H2v5h5v-5H4m16 0h2v5h-5v-5h3m0 5v1q0 3-7 3h-2"]
  ];
  const write=(node,text)=>{if(node.textContent!==text)node.textContent=text};
  const lap=t=>Math.floor(t/60)+":"+(t%60).toFixed(3).padStart(6,"0");
  const speed=v=>v==null?"—":Math.round(RaceUnits.speed(v))+" "+RaceUnits.speedLabel();
  const metres=x=>RaceUnits.speedLabel()==="mph"?(x*3.28084).toFixed(1)+" ft":x.toFixed(1)+" m";
  const cards=names=>'<div class="lr-values">'+names.map(n=>'<div><span>'+n+'</span><b>—</b></div>').join('')+'</div>';
  const prompt=(n)=>'<button type="button" aria-pressed="false">'+n+'</button>';
  const validMode=m=>modes.some(([key])=>m===key);
  function attach(o){
    const {T,scene,marker,line,curve,scale,road,layout,meta,splits,trace,frame,locator,ux,uz,
      i,driver,seek,play,redraw,positionAt,read,icon,state}=o;
    const duration=splits.reduce((a,b)=>a+b,0);
    const el=document.createElement("section");
    el.id="lapRoom";
    el.setAttribute("aria-label","Lap tools");
    const tag=mode=>'<button type="button" id="lr-'+mode[0]+'" data-tool="'+mode[0]+'" aria-expanded="false" aria-controls="lrPanel">'+icon(mode[2])+mode[1]+'</button>';
    el.innerHTML='<div class="lr-head"><span><i></i>Lap tools</span>'+modes.map(tag).join("")+'<small></small></div><div id="lrPanel" hidden></div>';
    frame.after(el);
    const $=s=>el.querySelector(s);
    const all=s=>Array.from(el.querySelectorAll(s));
    const panel=$("#lrPanel"),head=$(".lr-head small");
    let destroyed=false,mode="",turns,index=-1,loop=null,selection=null,saved,ghost,beacon,dot,requested=0;
    let q=0,t=o.elapsed(),channels,question=0,meters=0,height=0;
    let shownSpeed="";
    const active=()=>CornerAnalysis.active(turns,t);
    const getTurns=()=>turns??=CornerAnalysis.build({layout,trace,splits,timingOnly:meta.timingOnly,line,scale,road});
    function reset(){
      loop=null;
      if($("#lrLoop"))$("#lrLoop").setAttribute("aria-pressed","false");
    }
    const to=(index,justPin=false)=>{
      const c=turns[index];
      reset();
      seek(justPin?c.time:c.start);
      selectTurn(index);
      redraw();
    };
    function selectTurn(j){
      if(j<0 || !turns[j])return;
      index=j;
      const c=turns[j];
      $("#lrTurn").value=String(j);
      write($("#lrLabel"),"Sector "+c.sector+"  /  "+(c.direction?c.direction+" turn":"Turn "+c.label));
      const sample=c.apex, gear=sample?.gear;
      const loss=c.drop>1?"Speed falls by "+speed(c.drop)+" in this section. ":"";
      const facts=c.braking?"Watch the brake come on"+(c.power?" and the throttle return":"")+".":
        c.severity==="Full throttle"?"The driver keeps the accelerator down through this bend.":
        c.severity==="Lift"?"The driver eases off the accelerator without braking.":
        c.severity==="Coasting"?"Both pedals are off. Momentum keeps the car moving.":
        sample?"Watch how speed changes either side of the marker.":"Use the timing lines to follow this bend.";
      write($("#lrAdvice"),meta.timingOnly?"This lap has sector times only. Switch to the saved lap for pedal and speed readings.":loss+facts);
      write($("#lrPhase"),c.severity || (meta.timingOnly?"Timing only":"Turn marker"));
      const fields=all('.lr-values b');
      [c.entry,sample,c.exit].forEach((s,k)=>write(fields[k],speed(s?.speed)));
      write($("#lrGear"),"At the marker"+(gear?" · Gear "+gear:"")+(sample?.throttle!=null?" · "+sample.throttle+"% throttle":""));
      const notes=c.mixed?" Conflicting pedal inputs were excluded.":!c.complete && !meta.timingOnly?" Some readings are missing.":"";
      write($("#lrFine"),"Sample window · "+lap(c.start)+" – "+lap(c.end)+". The pin shows the approximate location of the bend."+notes);
    }
    function coach(){
      if(!getTurns().length){panel.textContent="No turn markers are available for this layout.";return}
      panel.innerHTML='<div class="lr-block"><span class="lr-cap" id="lrLabel"></span>'+
        '<div class="lr-skip"><button type="button" aria-label="Previous turn">‹</button><select id="lrTurn" aria-label="Choose a corner"></select><button type="button" aria-label="Next turn">›</button></div>'+
        '<div class="lr-actions"><button type="button" class="lr-primary" id="lrReplay">Replay turn</button><button id="lrLoop" type="button" aria-pressed="false">Loop</button></div></div>'+
        '<div class="lr-block"><h3 id="lrPhase"></h3><p id="lrAdvice"></p><p id="lrGear"></p></div><div class="lr-block">'+cards(["Entry","Turn pin","Exit"])+'<small id="lrFine"></small></div>';
      turns.forEach((c,k)=>$("#lrTurn").add(new Option("Turn "+c.label,k)));
      $("#lrTurn").onchange=e=>to(+e.target.value,true);
      all(".lr-skip button").forEach((b,n)=>b.onclick=()=>to((index+(n?1:-1)+turns.length)%turns.length,true));
      $("#lrReplay").onclick=()=>{to(index);play()};
      $("#lrLoop").onclick=()=>{
        if(loop){reset();return}
        to(index);
        loop=turns[index];
        $("#lrLoop").setAttribute("aria-pressed","true");
        play();
      };
      selectTurn(active());
    }
    // Both cars run on the one reference line. Match the rival's clock to
    // measured timing gates without fabricating their line, brake or throttle.
    const along=new T.Vector3(),left=new T.Vector3(),up=new T.Vector3(),pose=new T.Matrix4();
    function makeGhost(){
      if(ghost)return;
      ghost=new T.Mesh(marker.geometry,new T.MeshBasicMaterial({color:0x24daff,transparent:true,opacity:.54,depthWrite:false}));
      ghost.scale.copy(marker.scale);
      ghost.renderOrder=3;
      // A second marker keeps the rival visible at circuit scale.
      beacon=new T.Mesh(new T.RingGeometry(8,11,24),new T.MeshBasicMaterial({color:0x00ddff,side:T.DoubleSide}));
      beacon.rotation.x=-Math.PI/2;
      scene.add(ghost,beacon);
      dot=document.createElementNS(locator.namespaceURI,"circle");
      for(const [key,value] of Object.entries({r:4,fill:"#00d7ff",stroke:"#02253c","stroke-width":1.6}))dot.setAttribute(key,value);
      locator.before(dot);
    }
    function ghostPose(seconds,wide,hide){
      if(!ghost || !selection)return;
      ghost.visible=!hide && seconds<selection.seconds;
      beacon.visible=ghost.visible && wide;
      if(!ghost.visible){if(!dot.style.display)dot.style.display="none";return}
      let otherTime=seconds/selection.seconds*duration;
      if(selection.splits){
        let a=0,b=0;
        for(let k=0;k<3;k++){
          const part=selection.splits[k];
          if(seconds<a+part || k===2){otherTime=b+(seconds-a)/part*splits[k];break}
          a+=part;b+=splits[k];
        }
      }
      const f=positionAt(otherTime*1000);
      curve.getPoint(f,ghost.position);
      ghost.position.y+=5.8+.025*scale;
      curve.getTangent(f,along);
      left.set(along.z,0,-along.x).normalize();
      left.y=road.bank(road.metres(f));
      up.crossVectors(along,left).normalize();
      left.crossVectors(up,along).normalize();
      ghost.quaternion.setFromRotationMatrix(pose.makeBasis(left,up,along));
      if(wide){beacon.position.copy(ghost.position);beacon.position.y+=2.3}
    }
    function showRival(row){
      makeGhost();
      selection=row;
      state.rival=[row.driver,row.year,row.lap].join("-");
      const delta=Math.round((duration-row.seconds)*1000);
      const label=meta.driver+" "+(delta===0?"ties "+row.driver:(Math.abs(delta)/1000).toFixed(3)+" s "+(delta<0?"faster":"slower"));
      write($("#lrResult"),label);
      const set=all(".lr-values b");
      const totals=!row.splits;
      const labels=all(".lr-values span");
      if(totals){
        ["Your lap","Ghost","Difference"].forEach((k,j)=>write(labels[j],k));
        [lap(duration),lap(row.seconds),(Math.abs(delta)/1000).toFixed(3)+" s"].forEach((v,j)=>write(set[j],v));
      }else{
        set.forEach((n,j)=>{
          const d=Math.round((splits[j]-row.splits[j])*1000);
          write(labels[j],"S"+(j+1));
          write(n,(d<0?"−":d>0?"+":"")+(Math.abs(d)/1000).toFixed(3));
          n.dataset.gain=d<0?"yes":d>0?"no":"";
        });
      }
      write($("#lrMeaning"),totals?"Only lap times are available. The ghost follows the reference pace scaled to its total time.":
        "Seconds by sector. Minus means "+meta.driver+" was quicker. Ghost motion between timing lines is estimated.");
      const source=$("#lrCredit");
      source.href=row.source || "https://openf1.org/docs/#laps";
      source.textContent=row.source?"Formula 1":"OpenF1";
      write($("#lrTime"),meta.driver+" "+lap(duration)+"  ·  "+row.driver+" "+lap(row.seconds));
      write(head,"Ghost  /  "+row.driver);
      redraw();
    }
    async function compare(){
      const id=++requested;
      panel.innerHTML='<p role="status">Loading comparable race laps…</p>';
      try{
        const rows=(await read("assets/ghost-rivals.json")).venues[i];
        if(destroyed || mode!=="ghost" || id!==requested)return;
        const choices=rows.filter(r=>r.driver!==meta.driver).sort((a,b)=>
          Number(b.year===meta.year)-Number(a.year===meta.year) || b.year-a.year || Math.abs(a.lap-meta.lap)-Math.abs(b.lap-meta.lap));
        if(!choices.length)throw Error();
        panel.innerHTML='<div class="lr-block"><label for="lrRival" class="lr-cap">Cyan ghost · race lap</label><select id="lrRival"></select>'+
          '<div class="lr-actions"><button id="lrRace" type="button" class="lr-primary">Start together</button><button type="button" id="lrOff">Hide ghost</button></div></div>'+
          '<div class="lr-block"><h3 id="lrResult"></h3><p id="lrTime"></p><p class="lr-live" id="lrNow"></p></div>'+
          '<div class="lr-block">'+cards(["S1","S2","S3"])+'<small><span id="lrMeaning"></span> <a id="lrCredit" rel="noopener" target="_blank"></a></small></div>';
        const select=$("#lrRival");
        const seen=new Set();
        for(const r of choices){
          if(!seen.has(r.year)){const group=document.createElement("optgroup");group.label=r.year+" race";select.append(group);seen.add(r.year)}
          const key=[r.driver,r.year,r.lap].join("-");
          const option=new Option(driver(r.driver)+" · L"+r.lap+" · "+r.year,key);
          select.lastChild.append(option);
          if(key===state.rival)select.value=key;
        }
        select.onchange=()=>showRival(choices[select.selectedIndex]);
        $("#lrRace").onclick=()=>{seek(0);play()};
        $("#lrOff").onclick=()=>{open("");$("#lr-ghost").focus({preventScroll:true})};
        select.onchange();
      }catch{
        if(!destroyed && mode==="ghost" && id===requested){
          panel.innerHTML='<p>Comparison laps are unavailable. The reference lap is ready.</p><button type="button">Try again</button>';
          panel.querySelector("button").onclick=compare;
        }
      }
    }
    function precision(){
      panel.innerHTML='<div class="lr-block"><span class="lr-cap">Replay precision</span><h3 id="lrDist"></h3><p id="lrRecorded"></p></div>'+
      '<div class="lr-block">'+cards(["Width","Height","Bank"])+'<small id="lrModel"></small></div>'+
      '<div class="lr-block"><span class="lr-cap">What is illustrated?</span><p>Car placement, buildings and the pit route are modeled. Height is relative to the lowest point.</p><details><summary>Geometry sources</summary><div id="lrRef"></div></details></div>';
      write($("#lrRecorded"),meta.year+" · "+meta.driver+" · "+(meta.timingOnly?"Recorded splits. Position is estimated.":"Recorded lap and sensor samples.")+" Layout from "+layout.year+".");
      const provenance=i===14?"Widths and bank angles are interpolated from MADRING data.":road.estimated?
        "Width is estimated from a published profile.":"Width is a model value.";
      write($("#lrModel"),provenance+(i===14?"":" A dash means banking is unverified.")+" Height is estimated.");
      $("#lrRef").innerHTML=road.description;
    }
    function answer(){
      const v=channels?.values;
      if(!v || meta.timingOnly || !channels.sample)return "This moment has no sensor reading. The car’s estimated position comes from lap timing.";
      const m=channels.mode;
      if(question===0){
        if(m==="Mixed input")return "The feed reports full throttle and braking together. That can be a timing mismatch, so treat this reading with caution.";
        if(m==="Braking")return "The brake is on. Watch the speed fall as the driver slows for the next part of the lap. The feed does not show brake pressure.";
        if(m==="Coasting")return "Both pedals are off. Momentum keeps the car moving while air resistance and friction slow it down.";
        if(m==="Stopped")return "The speed sensor reads zero at this moment.";
        if(m==="On power")return "The driver is pressing the accelerator. Compare the throttle bar with speed as the car leaves the bend.";
        return "One or more channels are missing. A dash means the sensor has no reading here.";
      }
      if(question===1)return v.throttle==null?"No throttle reading here.":v.throttle===0?
        "Throttle is at zero. It tells you how much accelerator the driver is using, not how fast the car is moving.":
        "The green bar shows the accelerator input. Even at full throttle, air resistance and the gear limit how much faster the car can go.";
      return v.gear==null?"The gear reading is missing here.":v.gear>=6?
        "A higher gear lets the wheels turn faster for each turn of the engine. Watch the engine speed fall on an upshift.":
        "Lower gears multiply the turning force at the wheels. The driver feeds in the throttle gently to avoid wheelspin.";
    }
    function engineer(){
      panel.innerHTML='<div class="lr-block"><span class="lr-cap">Ask the engineer</span><div class="lr-questions">'+["What’s happening?","Throttle","Gears"].map(prompt).join("")+'</div></div>'+
        '<div class="lr-block"><h3 id="lrMode"></h3><p id="lrAnswer"></p></div><div class="lr-block">'+cards(["Speed","Throttle","Gear"])+'<small>Explained from the selected replay. Pause or scrub to inspect a reading.</small></div>';
      const buttons=all(".lr-questions button");
      const ask=j=>{question=j;buttons.forEach((b,k)=>b.setAttribute("aria-pressed",String(j===k)));refresh()};
      buttons.forEach((b,j)=>b.onclick=()=>ask(j));
      ask(question);
    }
    const signed=g=>g==null?"—":(g>=.05?"+":g<=-.05?"−":"")+(Math.abs(g)<.05?0:Math.abs(g)).toFixed(1)+" g";
    let meterUpdate;
    function meter(){
      const {series,drive,brake}=o.loads;
      const peak=Math.max(5,Math.ceil(Math.abs(brake?.g??0)),Math.ceil(drive?.g??0));
      const valid=brake||drive;
      const ref=window.BrakingGuide?.[i];
      const apex=i===11?"Eau Rouge at Spa":i===9?"Maggots and Becketts at Silverstone":"Suzuka’s first turn";
      const example=i===11||i===9?"up to 5 g":"over 5 g during the 2024 season";
      const reference=ref?'<p><a href="'+ref[3]+'" rel="noopener" target="_blank">Brembo</a> '+(ref[4]?'modeled':'reported')+' <b>'+ref[2].toFixed(1)+' g</b> of deceleration at '+ref[1]+' in '+ref[0]+'. That’s a separate example. Smoothing can soften the peak on this lap.</p>':'';
      // One visual scale for the entire lap. Represent only the axis measured
      // by changes of speed. A point moving sideways would imply an IMU.
      panel.innerHTML='<div class="lr-block lr-force">'+
        '<span class="lr-cap" id="lrIdentity"></span><div class="lr-read"><strong id="lrG">—</strong><b id="lrLoadState"></b></div>'+
        '<div class="lr-meter" aria-hidden="true"><span></span><i></i></div>'+
        '<div class="lr-scale"><span>−'+peak+' g · Slowing</span><span>0</span><span>Speeding up · +'+peak+' g</span></div>'+
        '<p id="lrFeel"></p></div>'+
        '<div class="lr-block"><span class="lr-cap" id="lrSpan"></span>'+
        '<div class="lr-trace"><svg viewBox="0 0 500 88" preserveAspectRatio="none" aria-hidden="true"><path class="lr-zero" d="M0 29H500"/><path class="lr-wave"/><path class="lr-needle" d="M0 0V88"/></svg>'+
        '<input id="lrLoadSeek" type="range" min="0" step="0.01" aria-label="Seek through the G-force trace"></div>'+
        '<div class="lr-peaks"><button type="button" id="lrDecel"></button><button type="button" id="lrAccel"></button></div><small id="lrBurden"></small></div>'+
        '<div class="lr-block"><span class="lr-cap">What the driver feels</span>'+reference+
        '<p>Holding your head steady gets harder as you turn. At '+apex+', <a href="https://www.mercedesamgf1.com/news/g-force-and-formula-one-explained" target="_blank" rel="noopener">Mercedes reports a sideways load of '+example+'</a>. This gauge only shows changes in forward speed.</p>'+
        '<details><summary>How we estimate G-force</summary><small>1 g is about 9.81 m/s². We fit a line to the recorded speeds up to half a second either side of each sample, then divide its slope by 9.81 after converting to metres per second. Gaps and suspect jumps stay blank. The harness supports the driver under braking. Load direction and duration both matter. The display cannot measure a driver’s limit or crash forces. <a href="https://openf1.org/docs/#car-data" target="_blank" rel="noopener">Car data fields</a></small></details></div>';
      write($("#lrIdentity"),meta.driver+" · "+meta.year+" L"+meta.lap+"  /  Estimated G-force");
      const slider=$("#lrLoadSeek"),needle=$(".lr-needle"),wave=$(".lr-wave");
      const load=$("#lrG"),feedback=$("#lrFeel"),status=$("#lrLoadState"),section=$(".lr-force"),caption=$("#lrSpan");
      let path="",covered=0,hard=0;
      for(let j=0;j<series.length;j++){
        const cur=series[j],prev=series[j-1];
        if(cur.g==null)continue;
        const span=cur.t-prev?.t;
        const joins=prev?.g!=null && span<=.5;
        if(joins){
          covered+=span;
          // Count only the portion of this interval below −2 g.
          const lo=Math.min(cur.g,prev.g),hi=Math.max(cur.g,prev.g);
          if(hi<=-2)hard+=span;
          else if(lo< -2)hard+=span*(-2-lo)/(hi-lo);
        }
        path+=(joins?"L":"M")+(500*cur.t/duration).toFixed(2)+" "+(29-55*cur.g/peak).toFixed(2);
      }
      if(valid){
        wave.setAttribute("d",path);
        slider.max=duration;
        slider.oninput=()=>seek(+slider.value);
        write($("#lrBurden"),hard.toFixed(1)+" s at 2 g or more while slowing. Reliable data covers "+Math.min(100,100*covered/duration).toFixed(0)+"% of the lap.");
      }else{
        $(".lr-trace").hidden=true;
        $(".lr-peaks").hidden=true;
        write($("#lrBurden"),"Choose a lap with recorded speed to see the force trace.");
      }
      for(const [key,title,item] of [["#lrDecel","Peak deceleration",brake],["#lrAccel","Peak acceleration",drive]]){
        const b=$(key);
        if(!item){b.hidden=true;continue}
        b.innerHTML='<span>'+title+'</span><b>'+signed(item.g)+'</b><small>Jump · '+lap(item.t)+'</small>';
        b.onclick=()=>{seek(item.t);redraw()};
      }
      meterUpdate=()=>{
        const g=o.loads.at(t);
        const value=signed(g),direction=g==null?"No reading":g<=-.05?"Slowing down":g>=.05?"Speeding up":"Steady speed";
        write(load,value);
        write(status,direction);
        write(caption,(valid?"Lap trace  /  ":"No readings  /  ")+lap(t));
        section.dataset.sense=g==null?"missing":g<0?"minus":"plus";
        section.style.setProperty("--load",50*(g??0)/peak+"%");
        const kg=g==null?0:Math.round(Math.abs(g)*50)/10;
        const text=g==null?"There isn’t enough reliable speed data here.":Math.abs(g)<.05?"Forward speed is steady. The driver can still feel a sideways push in a turn.":
          "You feel pushed "+(g<0?"forward against the belts":"back into the seat")+". Holding a 5 kg object steady takes about as much force as lifting "+kg.toFixed(1)+" kg.";
        write(feedback,text);
        slider.value=t;
        slider.setAttribute("aria-valuetext",lap(t)+" · "+value+" · "+direction);
        needle.setAttribute("transform","translate("+500*t/duration+" 0)");
      };
    }

    function refresh(){
      if(mode==="loads"){meterUpdate();return}
      if(mode==="coach" && turns?.length){
        const n=loop?index:active();
        if(n!==index || shownSpeed!==RaceUnits.speedLabel())selectTurn(n);
        shownSpeed=RaceUnits.speedLabel();
        write(head,"Turn "+turns[n].label+"  /  S"+turns[n].sector);
      } else if(mode==="ghost" && selection && $("#lrNow")){
        write($("#lrNow"),t>=selection.seconds?"Ghost finished":"Running together · "+lap(t));
      } else if(mode==="precision"){
        write($("#lrDist"),metres(meters)+" into the lap");
        const values=all(".lr-values b");
        [metres(road.width(meters)),metres(height),i===14?Math.abs(100*road.bank(meters)).toFixed(1)+"%":"—"].forEach((v,k)=>write(values[k],v));
      } else if(mode==="engineer"){
        const v=channels?.values;
        write($("#lrMode"),(channels?.mode==="—" || !channels ? "No reading":channels.mode)+" · S"+(1+Math.min(2,Math.floor(q*3))));
        write($("#lrAnswer"),answer());
        const fields=all(".lr-values b");
        [speed(v?.speed),v?.throttle==null?"—":v.throttle+"%",String(v?.gear??"—")].forEach((text,k)=>write(fields[k],text));
      }
    }
    function open(next){
      reset();
      meterUpdate=null;
      selection=null;
      if(ghost){ghost.visible=beacon.visible=false;dot.style.display="none"}
      state.mode=mode=validMode(next)?next:"";
      all("[data-tool]").forEach(b=>b.setAttribute("aria-expanded",String(mode===b.dataset.tool)));
      el.dataset.mode=mode;
      panel.scrollTop=0;
      panel.hidden=!mode;
      panel.replaceChildren();
      write(head,"");
      if(mode){
        panel.setAttribute("aria-labelledby","lr-"+mode);
        // A shared link can choose a tool, but never a property to invoke.
        switch (mode) {
          case "coach": coach(); break;
          case "ghost": compare(); break;
          case "loads": meter(); break;
          case "precision": precision(); break;
          case "engineer": engineer(); break;
        }
        refresh();
      }
      redraw();
    }
    for(const b of all("[data-tool]"))b.onclick=()=>open(mode===b.dataset.tool?"":b.dataset.tool);
    if(state.mode)open(state.mode);
    if(state.turn && mode==="coach"){
      const turn=getTurns().findIndex(c=>c.label===state.turn);
      if(turn>=0)to(turn,true);
      state.turn="";
    }
    return {
      step(seconds){return loop && seconds>=loop.end?loop.start+(seconds-loop.end)%(loop.end-loop.start):seconds},
      reset,
      ghostPose,
      tick(seconds,f,y,data){
        t=seconds;q=f;height=y;meters=road.metres(f);channels=data;
        if(dot && selection && ghost.visible){
          dot.style.display="";
          dot.setAttribute("cx",ux(ghost.position.x));
          dot.setAttribute("cy",uz(ghost.position.z));
        }
        if(mode!=="coach" && mode!=="ghost")write(head,"Est. "+signed(data.g));
        if(mode)refresh();
      },
      destroy(){
        destroyed=true;
        if(ghost){
          scene.remove(ghost,beacon);
          ghost.material.dispose();
          beacon.material.dispose();
          beacon.geometry.dispose();
          dot.remove();
        }
        el.remove();
      }
    };
  }
  return {attach,validMode};
})();
