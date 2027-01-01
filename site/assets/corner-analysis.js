// Turn pins are the map's own numbered markers. They locate the bend on
// the reference line, not the exact apex of an individual driver's path.
(function (root) {
  "use strict";
  const cache = new WeakMap();
  const finite = Number.isFinite;

  function pins(layout) {
    if (cache.has(layout)) return cache.get(layout);
    // Each stored M polyline spans exactly one sector on the replay clock.
    // Project to a segment so a long straight doesn't bias the turn time.
    const segments = [];
    layout.s.forEach((path, sector) => {
      let distance = 0;
      const pathSegments = [];
      let prev;
      for (const pair of path.slice(1).trim().split(/\s+/)) {
        const [x,y] = pair.split(",").map(Number);
        if (prev) {
          const dx=x-prev.x, dy=y-prev.y, length=Math.hypot(dx,dy);
          if (length>0) {
            pathSegments.push({...prev, dx, dy, length, distance, sector});
            distance+=length;
          }
        }
        prev={x,y};
      }
      for (const segment of pathSegments) {
        segment.total=distance;
        segments.push(segment);
      }
    });
    const result=[];
    for (const [id,x,y] of layout.turns) {
      let best=Infinity, q=0;
      for (const s of segments) {
        const rx=x-s.x, ry=y-s.y;
        const f=Math.max(0,Math.min(1,(rx*s.dx+ry*s.dy)/(s.length*s.length)));
        const error=(rx-f*s.dx)**2+(ry-f*s.dy)**2;
        if (error<best) {
          best=error;
          q=(s.sector+(s.distance+s.length*f)/s.total)/3;
        }
      }
      if (finite(best))result.push({label:String(id),q,sector:Math.min(3,1+Math.floor(q*3))});
    }
    result.sort((a,b)=>a.q-b.q);
    // Derive direction from the same source path at every graphics setting.
    // Clamp the baseline inside a close chicane and omit ambiguous kinks.
    function point(q) {
      const sector=Math.min(2,Math.floor(q*3));
      const f=q*3-sector;
      const s=segments.find(r=>r.sector===sector && f*r.total<=r.distance+r.length);
      if (!s)return null;
      const u=(f*s.total-s.distance)/s.length;
      return {x:s.x+u*s.dx,y:s.y+u*s.dy};
    }
    result.forEach((pin,i)=>{
      const q=pin.q, reach=Math.min(.006,(q-(result[i-1]?.q??0))/2,((result[i+1]?.q??1)-q)/2);
      const a=point(q-reach), b=point(q), c=point(q+reach);
      pin.direction=null;
      if (!a || !b || !c || !reach)return;
      const dx=b.x-a.x, dy=b.y-a.y, ux=c.x-b.x, uy=c.y-b.y;
      const angle=Math.atan2(dx*uy-dy*ux,dx*ux+dy*uy);
      if (Math.abs(angle)>.07)pin.direction=angle>0?"right":"left";
    });
    cache.set(layout,result);
    return result;
  }

  function referenceHeight(line, scale, q) {
    if (!line?.length || !(scale>0))return null;
    const pos=q*line.length,k=Math.floor(pos);
    const b=line[k%line.length],next=line[(k+1)%line.length];
    const height=(b.y+(pos-k)*(next.y-b.y))/scale;
    return finite(height)?Math.max(0,height):null;
  }

  const valid=(v,max)=>finite(v)&&v>=0&&v<=max?v:null;
  function sample([ms,speed,brake,throttle,gear]) {
    return {t:ms/1000, speed:valid(speed,450), gear:Number.isInteger(gear)?valid(gear,8):null,
      throttle:valid(throttle,100), brake:[true,1,100].includes(brake)?true:[false,0].includes(brake)?false:null};
  }

  function readings(rows,start,time,end) {
    // Keep the actual sample times. Never synthesize a lift, late brake or
    // acceleration through a gap, or attribute a neighbour's trace to a lap.
    const entry=rows[0]?.t<=start+.5 ? rows[0] : null;
    const exit=rows.at(-1)?.t>=end-.5 ? rows.at(-1) : null;
    let apex=null, slowest=null, braking=null, power=null, lift=false;
    let complete=!!entry && !!exit && rows.length>=2, mixed=false;
    for (let i=0;i<rows.length;i++) {
      const row=rows[i],prev=rows[i-1];
      if (prev && row.t-prev.t>1)complete=false;
      if (Math.abs(row.t-time)<=.5 && (!apex || Math.abs(row.t-time)<Math.abs(apex.t-time)))apex=row;
      if (row.speed!==null && (!slowest || row.speed<slowest.speed))slowest=row;
      if (row.brake && row.throttle===100) { mixed=true; continue; }
      if (row.brake && !braking)braking=row;
      if (!prev || row.t-prev.t>1 || row.throttle===null || prev.throttle===null)continue;
      if (prev.throttle-row.throttle>=15)lift=true;
      if (!power && row.brake===false && prev.throttle===0 && row.throttle>0)power=row;
    }
    const drop=complete && entry.speed!==null && rows.every(r=>r.speed!==null)
      ? entry.speed-slowest.speed : null;
    let severity=null;
    if (braking) severity=drop>=100?"Heavy braking":"Braking";
    else if (complete && !mixed && rows.every(r=>r.brake===false && r.throttle!==null)) {
      if (lift)severity="Lift";
      else if (rows.every(r=>r.throttle===100)) severity="Full throttle";
      else if (rows.every(r=>r.throttle===0)) severity="Coasting";
      else if (apex?.throttle>0)severity="On power";
    }
    return {entry,apex,exit,slowest,braking,power,drop,severity,mixed,complete};
  }

  function build({layout,trace=[],splits=layout?.splits,timingOnly=false,road,line,scale}) {
    if (!layout?.turns?.length || layout.s?.length!==3 ||
        splits?.length!==3 || !splits.every(s=>finite(s)&&s>0)) return [];
    const source=!timingOnly && Array.isArray(trace)?trace.filter(r=>finite(r?.[0])):[];
    const timeline=root.LapChannels.timeline(source,splits);
    const duration=splits[0]+splits[1]+splits[2];
    const turns=pins(layout).map(pin=>({...pin,time:timeline.timeAt(pin.q*30000)}));
    let cursor=0;
    return turns.map((pin,i)=>{
      const {time,q}=pin,prev=turns[i-1],next=turns[i+1];
      // Divide close complexes halfway between the two markers. On straights
      // restrict the samples to the immediate approach and departure.
      const start=Math.max(time-3.5,prev?(prev.time+time)/2:0);
      const end=Math.min(time+2.5,next?(time+next.time)/2:duration);
      const rows=[];
      while (cursor<source.length && source[cursor][0]<end*1000) {
        const row=source[cursor++];
        if (row[0]>=start*1000)rows.push(sample(row));
      }
      return {...pin,start,end,metres:road?.metres(q)??null,height:referenceHeight(line,scale,q),
        ...readings(rows,start,time,end)};
    });
  }

  function active(turns,t) {
    if (!turns.length || !finite(t))return -1;
    const next=turns.findIndex(c=>t<c.end);
    return next===-1?0:next;
  }
  root.CornerAnalysis={build,active};
})(globalThis);
