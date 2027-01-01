// Pit traces show service roads, often just the straight outside the garages.
// The through lane and garage positions are a model. A measured stationary
// time can replace the example stop without stretching the driving path.
import {pitTunnel} from "./tunnel.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)};
const asphalt=0x515969,white=0xf1f3ee,yellow=0xffcf54,ink=0x112139;

// Some saved service-road tails continue past a hairpin or cross a kerb.
// End these traces on the straight before easing onto the racing line.
// [fraction to keep from, fraction to keep to, approach and merge length in m]
const limits={
  5:[.11,1,68,58],6:[.13,1,80,57],7:[.14,.90,43,43],
  9:[0,.94,98,51],11:[.055,.92,55,49],14:[0,.63,52,50],
  15:[0,.81,57,43],20:[0,.86,65,51],21:[.08,.81,65,50],27:[.32,.98,62,57]
};
function interpolate(rows,v,key) {
  let left=0,right=rows.length-1;
  while(right-left>1){
    const mid=(left+right)>>1;
    if(rows[mid][key]<=v)left=mid;else right=mid;
  }
  return left;
}

export function makePitRoute(T,add,curve,line,road,scale,terrain,points,id){
  if(!road || points.length<2)return null;
  const unit=scale,V=T.Vector3,length=road.metres(1);
  const [from,to,inMetres,outMetres]=limits[id] || [0,1,62,64];
  const [first,last]=[from,to].map(k=>Math.round(k*(points.length-1)));
  const raw=k=>new V(points[k].x-500,0,points[k].y-310);
  const normal=v=>new V(-v.z,0,v.x).normalize();
  const wrap=d=>road.at((d+length)%length);
  const direction=id===7?1:Math.sign(nearest(raw((first+last)>>1)).side)||1;

  // The road's parameter advances by sector, so interpolate in metres
  // when locating approach points near the timing line.
  function nearest(point){
    let j=0,best=Infinity;
    for(let k=0;k<line.length;k++){
      const v=line[k],d=(v.x-point.x)**2+(v.z-point.z)**2;
      if(d<best){j=k;best=d}
    }
    const n=line.length,p=line[j];
    const f=line[(j+1)%n].clone().sub(line[(j+n-1)%n]).setY(0).normalize();
    const offset=point.clone().sub(p).setY(0);
    const d=road.metres(j/n)+offset.dot(f)/unit;
    const q=wrap(d);
    return {q,side:offset.dot(normal(f))/unit,d:d>length/2?d-length:d};
  }
  const main=d=>curve.getPoint(wrap(d)).add(new V(0,5.8,0));
  // The source map does not resolve every gap between the barriers and
  // the garages. Keep the service lane clear of the running surface.
  const guide=[];
  const samples=Math.max(30,Math.ceil((last-first)/4));
  for(let j=0;j<=samples;j++){
    const v=raw(Math.round(first+(last-first)*j/samples)),match=nearest(v);
    const roadD=road.metres(match.q);
    const space=road.width(roadD)*.65+4.35;
    if(match.side*direction<space && id!==7){
      const tangent=curve.getTangent(match.q);
      v.addScaledVector(normal(tangent),unit*(direction*space-match.side));
    }
    guide.push(v);
  }
  // At the Monaco pit entry the returning lane on the far side of the
  // harbour is closer in plan view. Join the final bend at Rascasse.
  const d0=id===7?-386:nearest(guide[0]).d-inMetres;
  const d1=id===23?809:nearest(guide.at(-1)).d+outMetres;
  // Start and end on short, tangent-aligned ramps. The diagonal through
  // Club at Silverstone follows the pit road instead of the race corner.
  function link(inside,outside,extension,station,sign){
    const end=main(station).setY(0);
    const gap=end.distanceTo(inside);
    const a=inside.clone().sub(outside).normalize().multiplyScalar(Math.min(gap*.31,unit*extension*.36)).add(inside);
    const b=curve.getTangent(wrap(station)).setY(0).normalize().multiplyScalar(-sign*gap*.34).add(end);
    return new T.CubicBezierCurve3(inside,a,b,end).getPoints(Math.ceil(gap/(3*unit))).slice(1);
  }
  const before=link(guide[0],guide[1],inMetres,d0,-1).reverse();
  const after=id===23?[]:link(guide.at(-1),guide.at(-2),outMetres,d1,1);
  const plan=before.concat(guide,after);
  // Smooth exported polyline joins while retaining both connection points.
  for(let pass=0;pass<3;pass++){
    const prev=plan.map(v=>v.clone());
    for(let j=1;j<plan.length-1;j++)
      plan[j].multiplyScalar(.5).addScaledVector(prev[j-1],.25).addScaledVector(prev[j+1],.25);
  }
  const spine=new T.CatmullRomCurve3(plan);
  spine.arcLengthDivisions=plan.length*2;
  const total=spine.getLength()/unit;
  const count=Math.ceil(total/3);
  const step=total/count;
  const boxIndex=Math.round(count*(id===9 ? .59 : .5));
  const box=step*boxIndex;
  const stalls=id===9?62:Math.min(total*.16,77);
  // At Monaco the garages face the harbour on the opposite straight.
  const boxSide=id===7 ? -1 : direction;
  const rows=[];
  for(let j=0;j<=count;j++){
    const u=j/count,p=spine.getPointAt(u),f=spine.getTangentAt(u);
    const side=normal(f),d=step*j;
    const nearestLap=nearest(p);
    // Around the harbour and Club Corner the nearest point can switch
    // to an opposing straight. Keep the service road on a gradual slope.
    const q=id===7 || id===9 ? wrap(d0+(d1-d0)*u) : nearestLap.q;
    const nearby=curve.getPoint(q).y+5.8;
    let y=nearby;
    // Lift the apron clear of the inferred terrain, including the garage side.
    for(const offset of [-3.25,0,3.25,5.55*boxSide]){
      const edge=p.clone().addScaledVector(side,unit*offset);
      y=Math.max(y,terrain.height(edge.x,edge.z)+.17*unit);
    }
    p.y=y;
    const row={p,d,f,q,nearestLap,slope:0};
    row.place=(x,h=0)=>p.clone().addScaledVector(side,unit*x).setY(p.y+(h+x*row.slope)*unit);
    rows.push(row);
  }
  // Spread changes in height over several samples. Independent nearest
  // matches can jump between opposite sides of the Monaco harbour.
  for(let pass=0;pass<9;pass++){
    const heights=rows.map(r=>r.p.y);
    for(let j=1;j<count;j++){
      const h=(heights[j-1]+2*heights[j]+heights[j+1])/4;
      rows[j].p.y=Math.max(h,rows[j].p.y-.014*unit);
    }
  }
  rows.forEach((r,j)=>{
    const delta=step*Math.min(j,count-j);
    const taper=id===23?step*j:delta;
    const y=curve.getPoint(r.q).y+5.8;
    if(taper<24)r.p.y=y+(r.p.y-y)*ease(taper/24);
    r.p.y+=.065*unit*ease(taper/9);
    // The main ribbon supplies the asphalt through the junction. Trim the
    // lane to its shoulder, leaving a narrow overlap outside the white line.
    // Keep the driving spline tangent to the lap, even as the mesh tapers.
    const match=r.nearestLap,m=road.metres(match.q);
    const tangent=curve.getTangent(match.q).setY(0).normalize();
    const track=curve.getPoint(match.q),bank=road.bank(m);
    const cos=tangent.dot(r.f),side=r.p.clone().sub(track).dot(normal(tangent))/unit;
    const width=road.width(m)/Math.hypot(1,bank);
    const gap=Math.abs(side)-.645*width;
    const half=3.35;
    r.inner=-half;
    r.outer=half;
    r.separation=1;
    if(gap<half+6 && cos>.3 && side*direction>=-.5){
      const align=1-ease((gap-half)/5);
      const level=track.y+5.8+unit*(.035*ease(taper/8)-bank*side);
      r.p.y+=(level-r.p.y)*align;
      r.slope=-bank*cos*align;
      r.cut=(.59*width-direction*side)/cos;
      r.inner=Math.min(half,Math.max(-half,r.cut));
      r.separation=ease((gap-half+.38)/.75);
    }
    r.apron=ease((stalls+22-Math.abs(r.d-box))/22);
    if(boxSide===direction)r.outer+=2.8*r.apron;
    else r.inner-=2.8*r.apron;
    r.inPaint=Math.min(.15*r.separation,(r.outer-r.inner)*.33);
    r.outPaint=Math.min(.15,(r.outer-r.inner)*.33);
  });
  // Legacy stands and the Yas tunnel expect the unraised service trace.
  const lane=rows.map(({p})=>p.clone().add(new V(0,-.7,0)));
  const exitView=id===23?pitTunnel(T,add,curve,line,road,unit,terrain,lane):null;
  if(exitView)exitView.name="Pit tunnel";

  const mesh=pitPaint(T,add);
  const inIndex=Math.round(Math.min(45,total*.11)/step);
  const outIndex=count-inIndex;
  for(let j=0;j<count;j++){
    const a=rows[j],b=rows[j+1];
    if(a.inner===a.outer && b.inner===b.outer)continue;
    // Resolve the exact tip between samples instead of letting the last
    // triangle jut onto the lap beyond the edge of the shoulder.
    const point=(r,other,x,h=0)=>{
      const p=r.place(direction*x,h);
      if(r.inner<r.outer)return p;
      const fraction=(r.cut-r.outer)/(r.cut-(other.cut??other.inner));
      return p.lerp(other.place(direction*x,h),clamp(fraction));
    };
    // Adjacent bands share their vertices, so no paint decal can flicker.
    const band=(x,z,color,h=0)=>mesh.quad(
      point(a,b,x(a),h),point(a,b,z(a),h),
      point(b,a,z(b),h),point(b,a,x(b),h),color);
    const start=r=>r.inner+r.inPaint,end=r=>r.outer-r.outPaint;
    band(start,end,asphalt);
    if(a.inPaint || b.inPaint)band(r=>r.inner,start,white);
    band(end,r=>r.outer,white);
    if((a.apron||b.apron) && j%2)
      band(()=>direction*boxSide*1.37,()=>direction*boxSide*1.53,yellow,.035);
    for(const edge of ["inner","outer"]){
      if(edge==="inner" && (!a.inPaint || !b.inPaint))continue;
      const foot=r=>point(r,r===a?b:a,r[edge],-Math.max(.5,(r.p.y-terrain.height(r.p.x,r.p.z))/unit+1));
      mesh.quad(point(a,b,a[edge]),point(b,a,b[edge]),foot(b),foot(a),0x425061);
    }
  }
  function local(index,x,h,z) {
    const at=clamp((index+z/step)/count)*count;
    const l=Math.min(count-1,Math.floor(at));
    return rows[l].place(x,h).lerp(rows[l+1].place(x,h),at-l);
  }
  const entry=rows[inIndex].p.clone(),exit=exitView?.exit||rows[outIndex].p.clone();
  // Fit the whole sign outside the pit lane and any nearby return straight.
  function board(j,stepSign,label){
    for(;Math.abs(j-boxIndex)>4;j+=stepSign){
      const anchor=rows[j],offset=direction*(anchor.outer+2.44);
      const frame=(x,y,z)=>anchor.place(offset+x,y).addScaledVector(anchor.f,z*unit);
      const clear=[-2,0,2].every(x=>{
        const p=frame(x,0,0),match=nearest(p);
        return Math.abs(match.side)>.65*road.width(road.metres(match.q))+.36 &&
          !lane.some(v=>(v.x-p.x)**2+(v.z-p.z)**2<(3.55*unit)**2);
      });
      if(clear){mesh.sign(frame,label,yellow);break;}
    }
  }
  board(inIndex,1,"PIT IN");
  if(!exitView)board(outIndex,-1,"PIT OUT");
  else {
    const point=exitView.path.at(-25),f=exitView.path.at(-22).clone().sub(point).setY(0).normalize(),n=normal(f);
    mesh.sign((x,h,z)=>point.clone().addScaledVector(n,(x-5.8)*unit).addScaledVector(f,z*unit).setY(point.y+h*unit),"PIT OUT",yellow);
  }
  // Draw each stripe on the curved apron rather than projecting a flat
  // decal through the ground. The highlighted box is shared with playback.
  // Every visible garage and its painted box share a station and side.
  // Only the selected driver gets a team assignment. The other bays are neutral.
  const bays=[],pitch=16,eachSide=Math.floor((stalls-6)/pitch);
  for(let n=-eachSide;n<=eachSide;n++){
    const z=n*pitch;
    const f=local(boxIndex,0,0,z+1).sub(local(boxIndex,0,0,z-1)).setY(0).normalize();
    bays.push({p:local(boxIndex,0,0,z),f,side:boxSide,half:pitch/2-.12,active:n===0});
    const paint=n?0xa2acbb:yellow;
    const boxPoint=(x,d)=>local(boxIndex,boxSide*(3.56+x),.06,z+d);
    const stripe=(x0,z0,x1,z1)=>mesh.quad(boxPoint(x0,z0),boxPoint(x1,z0),boxPoint(x1,z1),boxPoint(x0,z1),paint);
    for(const s of [-1,1]){
      stripe(-1.75,s*3.78,1.75,s*3.55);
      stripe(s*1.75,-3.55,s*1.54,3.55);
    }
    if(!n)stripe(-1.54,.9,1.54,1.18);
  }
  // The nameplate and apron stripe are in the same vertex buffer as the
  // pit paint. A livery change only writes the reserved colour range.
  const start=mesh.mark();
  const panel=(x,h,z)=>local(boxIndex,boxSide*x,h,z);
  for(const sign of [-1,1]){
    const z=4.1*sign;
    mesh.quad(panel(1.76,.075,z),panel(5.36,.075,z),panel(5.36,.075,z+.62*sign),panel(1.76,.075,z+.62*sign),ink);
  }
  mesh.quad(panel(5.87,3.3,-5),panel(5.87,3.3,5),panel(5.87,4.25,5),panel(5.87,4.25,-5),ink);
  const end=mesh.mark();
  // Small overhead pit board beside the box, facing the arriving car.
  const placard=(x,h)=>local(boxIndex,boxSide*4.45+x,h,3.8);
  const boardPanel=(x,h,w,k,c)=>mesh.quad(placard(x,h),placard(x+w,h),placard(x+w,h+k),placard(x,h+k),c);
  boardPanel(-1.34,2.2,2.68,1.35,ink);
  boardPanel(-1.75,3.55,3.5,.1,0x516074);
  const pixels=mesh.mark();
  for(let n=0;n<3;n++)for(let y=0;y<5;y++)for(let x=0;x<3;x++){
    const u=-1.09+(4*n+x)*.2,v=3.27-y*.2;
    const at=(dx,dy)=>local(boxIndex,boxSide*4.45+u+dx,v+dy,3.76);
    mesh.quad(at(0,0),at(.20,0),at(.20,-.20),at(0,-.20),ink);
  }
  const tint=mesh.finish();
  const setTeam=(code,color)=>{
    tint(start,end,color);
    for(let k=0;k<3;k++){
      const bits=glyphs[code?.[k]]||0;
      for(let b=0;b<15;b++){
        const left=pixels+6*(15*k+b);
        tint(left,left+6,bits&(1<<(14-b))?white:ink);
      }
    }
  };

  // Occupancy includes the full lane, with a separate mask to keep
  // barriers and poles out of the entry and merge tapers.
  const xs=lane.map(p=>p.x),zs=lane.map(p=>p.z);
  const left=Math.min(...xs),right=Math.max(...xs),back=Math.min(...zs),front=Math.max(...zs);
  const outside=(x,z,pad)=>x<left-pad||x>right+pad||z<back-pad||z>front+pad;
  const near=(x,z,r=9)=>!outside(x,z,r*unit)&&lane.some(v=>(v.x-x)**2+(v.z-z)**2<(r*unit)**2);
  function opening(q,sign){
    const d=road.metres(q);
    if(exitView && sign===-1 && d>=750 && d<=825)return true;
    const center=curve.getPoint(q);
    // Include the ends of a whole low-detail rail panel. A midpoint
    // radius alone can leave a short barrier poking into a diagonal merge.
    const half=length*unit/1800,clearance=3.92*unit;
    const edge=road.width(d)*unit*.645,pad=half+clearance+edge;
    if(outside(center.x,center.z,pad))return false;
    const n=normal(curve.getTangent(q)),bound=pad*pad;
    return lane.some(p=>{
      const dx=p.x-center.x,dz=p.z-center.z;
      if(dx*dx+dz*dz>bound)return false;
      const lateral=sign*(dx*n.x+dz*n.z);
      const along=Math.max(0,Math.abs(dx*n.z-dz*n.x)-half);
      return lateral>.25*unit && (lateral-edge)**2+along*along<clearance**2;
    });
  }
  // A 32 m sweep used to send the nose through the previous team's stall.
  // Stay in the fast lane until the adjacent bay clears the front wing.
  const drive=rows.map(r=>({
    p:r.place(boxSide*3.56*ease((12-Math.abs(r.d-box))/10.75)),q:r.q
  }));
  let portalIn=-1,portalOut=-1;
  let exitIndex=outIndex;
  if(exitView){
    portalIn=count+exitView.portalIn;
    portalOut=count+exitView.portalOut;
    for(const p of exitView.path.slice(1))drive.push({p,q:nearest(p).q});
    exitIndex=drive.length-25;
    // The tunnel mesh tapers into the left edge of the racing surface.
    // Continue across the painted merge before handing back to the lap.
    for(let j=1;j<=18;j++){
      const q=wrap(809+j*2.5),t=ease(j/18);
      const p=curve.getPoint(q).addScaledVector(normal(curve.getTangent(q)),-6.65*unit*(1-t));
      p.y+=5.8+(.045+6.65*road.bank(road.metres(q)))*unit*(1-t);
      drive.push({p,q});
    }
  }
  const route={lane,exitView,near,opening,entry,exit,bays,setTeam};
  route.setStop=(stationary)=>{
    const dwell=Number.isFinite(stationary)&&stationary>0 ? stationary : 2.5;
    if(route.dwell!==dwell)Object.assign(route,pitMotion(drive,unit,boxIndex,inIndex,exitIndex,portalIn,portalOut,dwell));
  };
  route.setStop(null);
  return route;
}

// Three columns by five rows. Repaint in place when a driver changes.
const glyphs={
  A:0o25755,B:0o65656,C:0o34443,D:0o65556,E:0o74647,F:0o74644,G:0o34553,
  H:0o55755,I:0o72227,J:0o11152,K:0o55655,L:0o44447,M:0o57755,N:0o57555,
  O:0o25552,P:0o65644,Q:0o25573,R:0o65655,S:0o34216,T:0o72222,U:0o55557,
  V:0o55552,W:0o55775,X:0o55255,Y:0o55222,Z:0o71247
};

// Use one vertex-colour batch so labels need neither a texture nor new fonts.
function pitPaint(T,add){
  const xyz=[],rgb=[],inkColor=new T.Color();
  function quad(a,b,c,d,color){
    inkColor.setHex(color);
    for(const p of [a,b,c,a,c,d]){
      xyz.push(p.x,p.y,p.z);
      rgb.push(inkColor.r,inkColor.g,inkColor.b);
    }
  }
  const letters={
    P:[7,5,7,4,4],I:[7,2,2,2,7],T:[7,2,2,2,2],
    N:[9,13,15,11,9],O:[7,5,5,5,7],U:[5,5,5,5,7]
  };
  function sign(at,label,highlight){
    function panel(x,y,x2,y2,color,z=0){
      quad(at(x,y,z),at(x2,y,z),at(x2,y2,z),at(x,y2,z),color);
    }
    panel(-.09,-2,.09,3.1,0x38475a);
    panel(-.18,.05,.18,1.31,white,-.015);
    panel(-.18,.44,.18,.98,highlight,-.03);
    panel(-1.96,1.58,1.96,3.33,ink,-.05);
    panel(-1.96,3.10,1.96,3.33,highlight,-.075);
    const width=c=>c==="N"?4:c===" "?2:3;
    const count=Array.from(label).reduce((a,c)=>a+width(c)+1,0)-1;
    let column=-count/2;
    for(const c of label){
      if(letters[c])letters[c].forEach((bits,j)=>{
        for(let k=0;k<width(c);k++){
          if(!(bits&(1<<(width(c)-k-1))))continue;
          // For a camera looking along +Z, screen-right points toward -X.
          const x=(column+k)*.141,y=2.84-j*.19;
          panel(x,y-.191,x+.142,y,white,-.10);
        }
      });
      column+=width(c)+1;
    }
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    geo.computeBoundingSphere();
    const m=add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    m.name="Pit entry, boxes and exit";
    m.renderOrder=-1;
    const colors=geo.attributes.color;
    return (start,end,color)=>{
      inkColor.set(color);
      for(let i=start;i<end;i++)colors.setXYZ(i,inkColor.r,inkColor.g,inkColor.b);
      colors.needsUpdate=true;
    };
  }
  return {quad,sign,finish,mark:()=>rgb.length/3};
}

// Integrate speed over each segment with constant acceleration. The last
// metres before the box approach zero velocity without snapping to a halt.
function pitMotion(drive,unit,boxIndex,inIndex,outIndex,portalIn,portalOut,dwell){
  const path=drive.map(r=>r.p);
  let length=0;
  drive.forEach((r,j)=>{
    if(j)length+=r.p.distanceTo(drive[j-1].p)/unit;
    r.d=length;
  });
  const box=drive[boxIndex].d,inlet=drive[inIndex].d,outlet=drive[outIndex].d;
  const tunnelStart=drive[portalIn]?.d??Infinity,tunnelEnd=drive[portalOut]?.d??Infinity;
  let seconds=0;
  drive.forEach((r,j)=>{
    const d=r.d,extra=Math.max(0,inlet-d,d-outlet);
    const limit=60/3.6+ease(extra/38)*25/3.6;
    const nearTunnel=portalIn>=0?ease((65-Math.max(tunnelStart-d,d-tunnelEnd,0))/47):0;
    r.speed=Math.min(limit-nearTunnel*7,Math.sqrt(2*5.2*Math.abs(box-d)));
    if(j){
      const a=drive[j-1];
      seconds+=2*(d-a.d)/(a.speed+r.speed);
    }
    r.time=seconds;
    if(j===boxIndex)seconds+=dwell;
  });
  const duration=seconds;
  const stop=drive[boxIndex].time;
  const stops={
    entry:drive[inIndex].time/duration,
    box:stop/duration,
    exit:drive[outIndex].time/duration
  };

  // Unit-speed Hermite interpolation removes changes of direction at the
  // sampled joins and keeps the camera smooth in the underpass.
  drive.forEach((r,j)=>{
    const a=drive[Math.max(0,j-1)],b=drive[Math.min(drive.length-1,j+1)];
    r.heading=b.p.clone().sub(a.p).normalize();
  });
  function location(m){
    const d=Math.max(0,Math.min(length,m)),j=interpolate(drive,d,"d"),a=drive[j],b=drive[j+1];
    const span=b.d-a.d,t=(d-a.d)/Math.max(.00001,span),k=span*unit*t*(1-t);
    return a.p.clone().lerp(b.p,ease(t)).addScaledVector(a.heading,k*(1-t)).addScaledVector(b.heading,-k*t);
  }
  function at(progress){
    // Shared links carry milliseconds. Restore the arrival frame precisely.
    const raw=clamp(progress)*duration;
    const t=Math.abs(raw-stop)<.000501?stop:raw;
    const j=interpolate(drive,t,"time"),a=drive[j],b=drive[j+1];
    const pause=j===boxIndex?dwell:0;
    const dt=Math.max(0,t-a.time-pause),span=b.time-a.time-pause;
    const speed=a.speed+(b.speed-a.speed)*dt/Math.max(.00001,span);
    const distance=a.d+dt*(a.speed+speed)/2;
    const position=location(distance);
    const tangent=location(distance+3.9).sub(location(distance-3.9)).normalize();
    const stopped=Math.min(dwell,Math.max(0,t-stop));
    const phase=t>=stop && t<stop+dwell?"Pit stop":distance<=inlet+10?"Pit entry":
      distance>=Math.min(outlet-34,tunnelStart-24)?"Pit exit":"Pit lane";
    const underground=distance>=tunnelStart && distance<=tunnelEnd;
    return {position,tangent,speed:speed*3.6,phase,underground,distance,length,stopped,dwell,q:a.q};
  }
  function camera(cam,progress,mode){
    const {position,distance:d}=at(progress);
    const fly=mode!=="on" && mode!=="chase";
    const cover=portalIn>=0?ease((59-Math.max(tunnelStart-d,d-tunnelEnd-16,0))/44):0;
    const back=mode==="on"?0:fly?17-10.1*cover:8.4-1.5*cover;
    const high=mode==="on"?1.15:fly?11.5-9.32*cover:3.35-1.17*cover;
    const look=mode==="on"?9:fly?6-4.75*cover:1.9;
    const tangent=location(d+7).sub(location(d-7)).normalize();
    const eye=d>=back?location(d-back):location(0).addScaledVector(tangent,(d-back)*unit);
    const target=d+look<=length?location(d+look):position.clone().addScaledVector(tangent,look*unit);
    cam.position.copy(eye);
    cam.position.y+=high*unit;
    target.y+=(mode==="on"?1.07:.55)*unit;
    cam.lookAt(target);
  }
  return {duration,stops,at,camera,path,dwell};
}
