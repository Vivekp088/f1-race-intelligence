(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const season = $('rr-season'), picker = $('rr-picker'), body = $('rr-body');
  const views = ['Overview','Results','Strategy','Timing','Incidents'];
  const el = (tag, cls, ...children) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    for (const child of children.flat()) if (child != null) node.append(child);
    return node;
  };
  const box = (...kids) => el('section','rr-box',...kids);
  const div = (...kids) => el('div','',...kids);
  const grid = (...kids) => el('div','rr-grid',...kids);
  const note = text => el('p','rr-note',text);
  const title = text => el('h2','',text);
  const tag = text => el('span','rr-tag',text);
  const link = (text,url) => {
    const a=el('a','',text);
    a.href=local&&url.startsWith('../../')?'https://vivekp088.github.io/f1-race-intelligence/'+url.slice(6):url;
    if(local){a.target='_blank';a.rel='noopener noreferrer';}
    return a;
  };
  function button(text,fn) {
    const b=el('button','',text);
    b.type='button';
    b.onclick=fn;
    return b;
  }
  function selector(name,rows,fn) {
    const s=el('select');
    s.setAttribute('aria-label',name);
    rows.forEach((v,i)=>s.add(new Option(v,i)));
    s.onchange=()=>fn(s.selectedIndex);
    return s;
  }
  function table(headers,rows) {
    const wrap=el('div','rr-table',el('table','',
      el('thead','',el('tr','',headers.map(h=>el('th','',h)))),
      el('tbody','',rows.map(row=>el('tr','',row.map(x=>el('td','',x??'—')))))));
    wrap.tabIndex=0;
    wrap.setAttribute('role','region');
    wrap.setAttribute('aria-label',headers.join(', '));
    return wrap;
  }
  const sec = n => n==null?'—':(n/1000).toFixed(3);
  const clock = n => n?Math.floor(n/60000)+':'+sec(n%60000).padStart(6,'0'):'—';
  const signed = n => n>0?'+'+n:String(n);
  const median = a => {
    const s=[...a].sort((x,y)=>x-y),i=Math.floor(s.length/2);
    return s.length?(s[i]+s[s.length-1-i])/2:null;
  };
  const tile = (t,v,n) => div(tag(t),el('strong','',v),note(n));
  const metrics = (...kids) => el('div','rr-metrics',...kids);
  const minBy = (a,f) => a.reduce((best,x)=>!best||f(x)<f(best)?x:best,null);
  const pos = x => Number(x)>0?'P'+x:x;
  const delta = d => Number(d.grid)>0&&Number(d.pos)>0?d.grid-d.pos:null;
  const tire = (d,l) => d.runs.find(([a,b])=>a<=l&&l<=b)?.[2]||'—';
  function tireAge(d,lap){
    const run=d.runs.find(([a,b])=>a<=lap&&lap<=b);
    return run&&run[3]!=null?run[3]+lap-run[0]:null;
  }
  const damp = /SAFETY CAR|RED FLAG|SESSION SUSPENDED/;
  let race,drivers,winner,second,fast,stops,quick,orders,active,selected,request=0,pics={};
  function prepare(data) {
    race=data;
    drivers=race.drivers;
    [winner,second]=drivers;
    fast=minBy(drivers.filter(d=>d.fastest),d=>d.fastest);
    stops=drivers.flatMap(d=>d.stops.map(([lap,stationary,lane,before,after])=>({d,lap,stationary,lane,before,after})));
    quick=minBy(stops.filter(s=>s.stationary>0),s=>s.stationary);
    orders=Array.from({length:race.laps+1},()=>[]);
    for (const d of drivers) {
      d.byLap=new Map(d.times.map(t=>[t[0],t]));
      for(const [lap,,,,,,end] of d.times) if(end>0)orders[lap].push({d,end});
      d.clean=d.times.filter(([l,time,,,,out])=>l>1&&time>0&&!out&&!d.stops.some(s=>s[0]===l));
      d.pace=median(d.clean.map(t=>t[1]));
      d.spread=median(d.clean.map(t=>Math.abs(t[1]-d.pace)));
    }
    for(const rows of orders)rows.sort((a,b)=>a.end-b.end);
  }
  const ns='http://www.w3.org/2000/svg';
  function svg(name,attrs) {
    const e=document.createElementNS(ns,name);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
    return e;
  }
  const finishGap = d => d.ms!=null?'+'+sec(d.ms)+'s':d.gap||'—';
  function hero() {
    const map=svg('svg',{viewBox:'0 0 500 500','aria-hidden':true});
    if(race.track)map.append(svg('path',{d:race.track,fill:'none',stroke:'currentColor','stroke-width':8,'stroke-linejoin':'round'}));
    const date=new Date(race.date+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
    const head=el('div','rr-hero',div(tag('Round '+String(race.round).padStart(2,'0')+(race.year?'':' / 23')+'   ·   '+date),
      el('h2','',race.name+' Grand Prix'),el('p','',race.venue+'   /   '+race.laps+' laps   /   '+race.km+' km per lap')),map);
    const podium=el('div','rr-podium',drivers.slice(0,3).map((d,i)=>{
      const img=el('img'); img.alt='';img.width=75;img.height=76;
      if(!race.year&&pics[d.code])img.src=pics[d.code];else img.hidden=true;
      return div(el('b','rr-rank','0'+(i+1)),img,div(tag(i?d.team:'Winner · '+d.team),el('strong','',d.name),el('small','',i?finishGap(d):d.time)));
    }));
    return div(head,podium);
  }
  function compound(c) {
    return {SOFT:'#ff525c',MEDIUM:'#facc46',HARD:'#e2e7f3',INTERMEDIATE:'#48d895',WET:'#559bff'}[c]||'#a1a1aa';
  }
  function gapAt(a,b,l) {
    const x=a.byLap.get(l)?.[6],y=b.byLap.get(l)?.[6];
    return x&&y?y-x:null;
  }
  function gapChart() {
    const view=div(),pick=selector('Compare the winner with',drivers.slice(1).map(d=>d.name),draw);
    function draw(i) {
      const other=drivers[i+1],values=orders.map((_,l)=>gapAt(winner,other,l));
      const valid=values.filter(x=>x!=null);
      if(!valid.length){view.replaceChildren(note('No shared timed laps.'));return;}
      const lo=Math.min(0,...valid),hi=Math.max(1,...valid);
      const x=l=>62+(l-1)*606/(race.laps-1),y=v=>15+(hi-v)*155/(hi-lo);
      const chart=svg('svg',{viewBox:'0 0 684 202',role:'img','aria-label':'Gap to '+other.name+' in seconds. Above zero means '+winner.code+' was ahead.'});
      for(const v of new Set([lo,0,hi])){
        if(v && Math.abs(y(v)-y(0))<15)continue;
        chart.append(svg('line',{x1:58,x2:672,y1:y(v),y2:y(v),stroke:'currentColor',opacity:v?.18:.65}));
        const label=svg('text',{x:0,y:y(v)+4,fill:'currentColor'});label.textContent=(v/1000).toFixed(1);chart.append(label);
      }
      let path='',last=false;
      values.forEach((v,l)=>{if(v!=null)path+=(last?'L':'M')+x(l)+' '+y(v);last=v!=null;});
      chart.append(svg('path',{d:path,stroke:'var(--telemetry)',fill:'none','stroke-width':3}));
      for(const l of [1,Math.ceil(race.laps/2),race.laps]){
        const t=svg('text',{x:x(l)-6,y:195,fill:'currentColor'});t.textContent=l;chart.append(t);
      }
      const dots=[];
      for(const d of [winner,other])for(const [l] of d.stops)if(values[l]!=null){
        chart.append(svg('circle',{cx:x(l),cy:y(values[l]),r:5,fill:d===winner?'var(--action)':'var(--learning)'}));
        dots.push(d.code+' L'+l);
      }
      const periods=race.events.filter(e=>e[1]==='RED'||/^(VIRTUAL )?SAFETY CAR (DEPLOYED|ENDING|IN THIS LAP)|^SESSION SUSPENDED/.test(e[2]));
      for(const l of new Set(periods.map(e=>e[0]).filter(l=>l>0&&l<=race.laps)))chart.append(svg('line',{x1:x(l),x2:x(l),y1:12,y2:171,stroke:'var(--warning)','stroke-dasharray':'5 6'}));
      const cursor=svg('line',{y1:12,y2:171,stroke:'currentColor'});chart.append(cursor);
      const slider=el('input'),read=el('output');
      slider.type='range';slider.min=1;slider.max=race.laps;slider.setAttribute('aria-label','Explore the gap lap by lap');
      const swings=values.map((v,l)=>v!=null&&values[l-1]!=null?v-values[l-1]:null);
      const gain=Math.max(0,...swings.filter(Number.isFinite)),lap=swings.indexOf(gain);
      slider.value=lap>0?lap:race.laps;
      slider.oninput=()=>{
        const l=+slider.value,v=values[l];
        cursor.setAttribute('x1',x(l));cursor.setAttribute('x2',x(l));
        read.textContent='Lap '+l+' · '+(v==null?'No shared time':winner.code+' '+sec(Math.abs(v))+'s '+(v>=0?'ahead of ':'behind ')+other.code)+
          [winner,other].filter(d=>d.stops.some(s=>s[0]===l)).map(d=>' · '+d.code+' pitted').join('')+
          (periods.find(e=>e[0]===l)?' · Race control activity':'');
      };
      slider.oninput();
      view.replaceChildren(note('Above zero, '+winner.code+' leads. Below zero, '+other.code+' leads. The line uses estimated gaps at the end of each lap.'),chart,slider,read,
        note('Pit stops · '+(dots.join(' / ')||'None recorded')+(periods.length?' · Dashed lines mark safety car or stoppage messages.':'')),
        note(gain?'Biggest gain for '+winner.code+' against '+other.code+' came on lap '+lap+' ('+sec(gain)+'s). The timing alone cannot tell us why.':'No gain across consecutive shared laps.'));
    }
    draw(0);
    return box(title('Where did the gap change?'),pick,view);
  }
  function battle() {
    const pairs=new Map();
    for(let l=1;l<orders.length;l++){
      const row=orders[l];
      for(let i=1;i<row.length;i++){
        const a=row[i-1],b=row[i];
        if(b.end-a.end<=1000){
          const k=[a.d.code,b.d.code].sort().join('/');
          const p=pairs.get(k)||{a:a.d,b:b.d,count:0,swaps:0,first:l,last:l};
          p.count++;p.last=l;
          if(orders[l+1]?.some(r=>r.d===a.d)&&orders[l+1]?.some(r=>r.d===b.d)&&gapAt(a.d,b.d,l+1)<0)p.swaps++;
          pairs.set(k,p);
        }
      }
    }
    const pair=minBy([...pairs.values()],p=>-p.count),mover=minBy(Object.entries(race.moves),p=>-p[1]);
    return box(title('Battle of the race'),pair?el('h3','',pair.a.code+' vs '+pair.b.code):'—',
      note(pair?pair.count+' lap finishes within one second as neighbors, from lap '+pair.first+' to '+pair.last+'. '+(pair.swaps?'They reversed order on the next lap '+pair.swaps+(pair.swaps===1?' time.':' times.'):'Neither moved ahead of the other on the following lap.'):'No close pairs recorded.'),
      mover?note(mover[0]+' had the most recorded gains outside pit windows ('+mover[1]+'). These can include retirements or corrections. They are not all on-track passes.'):'');
  }
  const hasLaps=()=>drivers.some(d=>d.times.length);
  const hasTires=()=>drivers.some(d=>d.runs.length);
  function overview() {
    const gains=drivers.filter(d=>delta(d)!=null).sort((a,b)=>delta(b)-delta(a));
    if(race.year){
      const mover=gains[0];
      return div(metrics(tile('Winning margin',second.ms==null?finishGap(second):sec(second.ms)+'s','Ahead of '+second.code),
        tile('Fastest lap',clock(fast?.fastest),fast?fast.code+' · Lap '+fast.raceLap:'Unavailable'),
        tile('Pit lane visits',stops.length||'—','Recorded across the field'),
        tile('Most places gained',mover?signed(delta(mover)):'—',mover?mover.code+' · P'+mover.grid+' to P'+mover.pos:'Unavailable')),
        box(title('After the flag'),note(winner.name+' won from '+pos(winner.grid)+'. '+race.dc[0][0]+' led the drivers’ championship and '+race.cc[0][0]+' led the teams’ championship.'),
          note(hasLaps()?'Open Timing to compare laps and sector speeds.':'Lap timing is pending.'),
          note(hasTires()?'Open Strategy to see when each driver changed tires.':'Tire data is pending.')),
        hasLaps()&&race.laps>1?gapChart():null);
    }
    const close=minBy(drivers.flatMap((d,i)=>i&&d.ms!=null&&drivers[i-1].ms!=null?[[drivers[i-1],d,d.ms-drivers[i-1].ms]]:[]),a=>a[2]);
    const steady=minBy(drivers.filter(d=>d.clean.length>=race.laps/2),d=>d.spread);
    const long=minBy(drivers.flatMap(d=>d.runs.filter(r=>r[0]&&r[1]).map(r=>[d,r[2],r[1]-r[0]+1])),v=>-v[2]);
    const winStops=winner.stops.map(s=>s[0]);
    const lastBehind=orders.map((_,i)=>i).filter(i=>gapAt(winner,second,i)<0).at(-1);
    const turn=lastBehind&&lastBehind<race.laps&&gapAt(winner,second,lastBehind+1)>0?
      winner.code+' was behind '+second.code+' at the end of lap '+lastBehind+' and ahead at the end of lap '+(lastBehind+1)+'. ':'';
    const summary=winner.name+' won from '+pos(winner.grid)+', beating '+second.name+' by '+sec(second.ms)+' seconds. '+
      turn+(winStops.length?winner.code+' visited the pits on '+(winStops.length>1?'laps ':'lap ')+winStops.join(', ')+'. ':'')+
      (race.dc[0][0]===winner.name?'The win left '+winner.code+' on top of the championship.':race.dc[0][0]+' led the championship after this race.');
    return div(metrics(tile('Winning margin',sec(second.ms)+'s','Ahead of '+second.code),
      tile('Fastest lap',clock(fast.fastest),fast.code+' · Lap '+fast.raceLap),
      tile('Best timed stop',quick?quick.stationary.toFixed(1)+'s':'—',quick?quick.d.code+' · L'+quick.lap+' · '+stops.filter(s=>s.stationary>0).length+'/'+stops.length+' timed':'No stationary times'),
      tile('Most places gained',signed(delta(gains[0])),gains[0].code+' · P'+gains[0].grid+' to P'+gains[0].pos)),
      el('div','rr-story',gapChart(),div(box(tag('The race in 60 seconds'),el('p','rr-summary',summary),link('Watch the lap replay ↗','../../replay.html?session='+race.session)),battle())),
      box(title('Three things to tell a friend'),grid(
        tile('Closest classified pair',close[0].code+' / '+close[1].code,sec(close[2])+'s apart at the finish'),
        tile('Longest recorded stint',long[0].code+' · '+long[2]+' laps',long[1]+' tires'),
        tile('Steadiest lap times',steady?.code||'—',steady?'Typical variation of '+sec(steady.spread)+'s':'Not enough laps')),
        note('Consistency uses the median distance from each driver’s typical lap time, excluding the start and pit laps. At least half the race distance is required. Cautions can affect this.')),
      weather());
  }
  function weather() {
    if(!race.weather.length)return box(title('Race conditions'),note('No race weather samples available.'));
    const range=i=>{
      const a=race.weather.map(r=>r[i]).filter(v=>Number.isFinite(v)&&(i!==2||v!==0));
      return a.length?Math.min(...a)+'–'+Math.max(...a):'—';
    };
    return box(title('Race conditions'),metrics(tile('Air',range(1)+' °C','Temperature range'),tile('Track',range(2)+' °C',race.weather.some(r=>r[2]===0)?'One zero reading excluded':'Surface temperature'),
      tile('Rain',race.weather.some(r=>r[3])?'Detected':'None logged','At the weather station'),tile('Wind',range(4)+' m/s',race.weather.length+' readings')));
  }
  function profile() {
    const panel=div(),s=selector('Driver report card',drivers.map(d=>d.name),show);
    function show(i) {
      const d=drivers[i],mates=drivers.filter(x=>x.team===d.team&&x!==d);
      if(race.year&&!hasLaps()){
        panel.replaceChildren(metrics(tile('Qualifying',pos(d.qual),'Started '+pos(d.grid)),
          tile('Finish',pos(d.pos),d.reason||d.points+' points'),tile('Fastest lap',clock(d.fastest),d.raceLap?'Race lap '+d.raceLap:'Unavailable'),
          tile('Laps',d.laps,d.team)));
        return;
      }
      panel.replaceChildren(metrics(tile('Qualifying',pos(d.qual),'Started '+pos(d.grid)),tile('Finish',pos(d.pos),d.reason||d.points+' points'),
        tile('Typical lap',clock(d.pace),d.clean.length+' laps sampled'),tile('Variation',d.spread!=null?sec(d.spread)+'s':'—','Median deviation')),
        note('Excludes lap one, pit entry and exit laps. Lower variation means more consistent times.'),
        ...mates.map(m=>note('Teammate · '+m.name+' finished '+pos(m.pos)+'. '+(m.pace&&d.pace?
          d.code+' was '+sec(Math.abs(m.pace-d.pace))+'s '+(d.pace<m.pace?'quicker':'slower')+' per typical lap. Tire, traffic and retirement differences matter.':'Not enough timed laps to compare.'))));
    }
    s.selectedIndex=selected;show(selected);
    return box(title('Driver report card'),s,panel);
  }
  function results() {
    const score=(name,rows)=>el('details','rr-box',el('summary','',name+' championship · before and after'),
      note('Change includes Sprint points and any published adjustments since the last round.'),
      table(['Name','Before','After','Points before','Points after','Change'],rows.map(([driver,a,b,c,d])=>[driver,a,c,b,d,signed(d-b)])));
    return div(profile(),box(title('Final classification'),note('Tap a driver for their report card. Gap is time behind the winner. Interval is time behind the car ahead. Swipe across for more columns.'),
      table(['Finish','Driver','Team','Grid','Change','Gap','Interval','Laps','Points','Status'],drivers.map((d,i)=>{
        const prev=drivers[i-1];
        const interval=i&&d.ms!=null&&prev.ms!=null?'+'+sec(d.ms-prev.ms):null;
        const gap=d.ms!=null?'+'+sec(d.ms):d.gap||(Number(d.pos)&&d.laps<race.laps?'+'+(race.laps-d.laps)+'L':'—');
        const choose=button(d.name,()=>{selected=i;renderTab();$('rr-panel').scrollIntoView({block:'start'});$('rr-panel').querySelector('select').focus({preventScroll:true});});
        return [d.pos,choose,d.team,d.grid,delta(d)!=null?signed(delta(d)):null,i?gap:d.time,interval,d.laps,d.points,d.reason||(d.pen?'+'+d.pen+'s':'—')];
      }))),score('Drivers’',race.dc),score('Teams’',race.cc));
  }
  function simulation() {
    const field=drivers.filter(d=>d.ms!=null),s=selector('Driver for the scenario',field.map(d=>d.name),update);
    const which=selector('Scenario',['Pit one lap earlier','Remove added time penalty','Stop at full speed instead of under caution'],update);
    const slider=el('input'),label=el('span'),out=el('output'),info=note('');
    slider.type='range';slider.min=-10;slider.max=10;slider.step=0.1;slider.value=0;
    slider.setAttribute('aria-label','Assumed seconds gained or lost');slider.oninput=update;
    function update(){
      const d=field[s.selectedIndex],mode=which.selectedIndex;
      slider.hidden=label.hidden=mode===1;
      const gain=mode===1?d.pen:mode===2?-Math.abs(+slider.value):+slider.value;
      slider.min=mode===2?0:-10;
      label.textContent=mode===2?'Extra pit loss · '+(-gain).toFixed(1)+'s':'Assumed gain · '+signed(gain)+'s';
      const target=d.ms-Math.round(gain*1000);
      const place=1+field.filter(x=>x!==d&&x.ms<target).length;
      const tie=field.some(x=>x!==d&&x.ms===target);
      out.textContent=d.code+' · P'+d.pos+' → '+(tie?'Level on time':'P'+place);
      info.textContent=['Assume an earlier stop saves or costs time. Move the slider to try a different margin.',
        d.pen?'Removes only the '+d.pen+'s added to the final time.':'No added time in the classification. A penalty served in the pits stays in the result.',
        'Model the extra seconds a pit stop might cost without a safety car. This does not reverse bunching or replay the whole race.'][mode];
    }
    update();
    return box(title('What if?'),tag('Simulation · unofficial'),grid(s,which),info,label,slider,out,note('Only finishers with elapsed times are compared. Other cars keep their recorded times. No points are changed.'));
  }

  function strategy(){
    const laneVisits=()=>box(title('Pit lane visits'),note('Lane time includes driving through the pits. It is longer than the tire change itself.'),
      stops.length?table(['Driver','Lap','Lane time'],stops.sort((a,b)=>a.lap-b.lap).map(s=>[s.d.name,s.lap,s.lane?s.lane.toFixed(3)+'s':'—'])):note('No pit data published.'));
    if(race.year&&!hasTires())return div(note('Tire stints are pending.'),laneVisits());
    const timeline=drivers.map(d=>{
      const strip=el('div','rr-strip'),describe=[];
      for(const [a,b,c,age] of d.runs){
        if(!a||!b)continue;
        const part=el('span','',c[0]);
        part.style.left=(a-1)/race.laps*100+'%';
        part.style.width=(b-a+1)/race.laps*100+'%';
        part.style.background=compound(c);
        part.title=c+' · L'+a+'–'+b+' · '+(age??'Unknown')+' laps old at start';
        describe.push(part.title);strip.append(part);
      }
      const detail=el('details','rr-run',el('summary','',el('b','',d.code),strip),note(describe.join(' / ')||'No stint data.'));
      return detail;
    });
    const pitRows=[...stops].sort((a,b)=>(a.stationary||Infinity)-(b.stationary||Infinity)).map(({d,lap,stationary,lane,before,after})=>{
      return [d.code,lap,stationary?stationary.toFixed(1)+'s':'—',lane?lane.toFixed(3)+'s':'—',before&&after?'P'+before+' → P'+after+' ('+signed(before-after)+')':'—'];
    });
    const wear=div(),pick=selector('Tire pace by driver',drivers.map(d=>d.name),i=>show(drivers[i]));
    function show(d){
      wear.replaceChildren(table(['Stint','Laps','First 3','Last 3','Change'],d.runs.map(([a,b,c])=>{
        const times=d.clean.filter(t=>t[0]>=a&&t[0]<=b).map(t=>t[1]);
        const first=median(times.slice(0,3)),last=median(times.slice(-3));
        return [c,a+'–'+b,times.length>=6?clock(first):null,times.length>=6?clock(last):null,times.length>=6?signed((last-first)/1000)+'s':null];
      })));
    }
    show(winner);
    return div(box(title('Tire strategy'),note('S soft · M medium · H hard · I intermediate · W wet. Open a row for the lap ranges. Blank space means no recorded stint.'),...timeline),
      hasLaps()?box(title('Did the tires slow down?'),pick,wear,note('Median of the first and last three non-pit laps, excluding the opening lap. At least six are needed. Fuel, cautions and traffic also change pace.')):null,
      race.year?laneVisits():box(title('Pit stops'),note('Stationary times available for '+stops.filter(s=>s.stationary>0).length+' of '+stops.length+' lane visits. Lane time includes driving through the pits and can include stoppages. Positions compare the running order before and after each visit, including other cars’ moves.'),
        pitRows.length?table(['Driver','Lap','Stopped','Lane','Places ±'],pitRows):note('No stop measurements recorded.')),race.year?null:simulation());
  }
  function timing(){
    if(!hasLaps())return box(title('Fastest laps'),note('Lap-by-lap timing is pending.'),fast?table(['Driver','Time','Race lap','Off best'],
      drivers.filter(d=>d.fastest).sort((a,b)=>a.fastest-b.fastest).map(d=>[d.name,clock(d.fastest),d.raceLap,'+'+sec(d.fastest-fast.fastest)+'s'])):note('No lap times published.'));
    const records=drivers.flatMap(d=>d.times.filter(t=>!t[5]&&t[1]>0&&t.slice(2,5).every(v=>v>0)&&Math.abs(t[2]+t[3]+t[4]-t[1])<10).map(t=>({d,t})));
    const best=[2,3,4].map(i=>minBy(records,r=>r.t[i]));
    const perfect=best.reduce((sum,r,i)=>sum+(r?.t[i+2]||0),0);
    const panel=div(),sel=selector('Lap times for driver',drivers.map(d=>d.name),show);
    function show(i){
      const d=drivers[i];
      if(!d.times.length){panel.replaceChildren(note('No timed laps were recorded for '+d.name+'.'));return;}
      panel.replaceChildren(table(['Lap','Time','Sector 1','Sector 2','Sector 3','Tire','Pit',...(race.year?['Tire age','Speed 1','Speed 2','Speed trap']:[])],d.times.map(t=>[
        t[0],t[1]&&t[1]===d.fastest?el('b','rr-purple',clock(t[1])):clock(t[1]),
        ...[2,3,4].map(j=>best[j-2]?.t===t?el('b','rr-purple',sec(t[j])):sec(t[j])),
        tire(d,t[0]),t[5]?'Out':d.stops.some(s=>s[0]===t[0])?'In':'—',...(race.year?[tireAge(d,t[0]),...t.slice(7,10)]:[])])));
    }
    sel.selectedIndex=selected;show(selected);
    return div(records.length&&fast?box(title('The perfect lap'),note('The track is split into three sections. What if one driver put together the quickest observed time in each?'),
      metrics(...best.map(({d,t},i)=>tile('Sector '+(i+1),sec(t[i+2])+'s',d.code+' · Lap '+t[0])),tile('Theoretical',clock(perfect),'Combined sectors')),
      note('Fastest recorded race lap · '+fast.name+' in '+clock(fast.fastest)+' on race lap '+fast.raceLap+'. The combined time is '+sec(Math.abs(fast.fastest-perfect))+'s '+(perfect<=fast.fastest?'quicker.':'slower because some samples are missing.')),
      note('Sector bests use complete timed laps excluding pit exits, with sector sums within 0.010s of the lap. These are timing observations, not official sector records.')):note('Not enough complete sector times for a theoretical lap.'),
      fast?box(title('Fastest laps'),note('Race lap follows the leader’s count. Driver lap is the lap on that car’s own clock. They can differ if a driver has been lapped.'),table(['Driver','Time','Race lap','Driver lap','Tire','Off best'],drivers.filter(d=>d.fastest).sort((a,b)=>a.fastest-b.fastest).map(d=>[d.code,clock(d.fastest),d.raceLap,d.fl,tire(d,+d.fl),'+'+sec(d.fastest-fast.fastest)]))):null,
      box(title('Every timed lap'),sel,race.year?note('Tire age counts laps already run on that set at the start of the lap. Speeds are in km/h at the two intermediate timing points and the speed trap. Swipe across for all readings.'):null,note('Purple highlights a sector best or this driver’s quickest race lap. A dash means no reading.'),panel));
  }
  function incidents(){
    const panel=div();
    const groups=['Penalties','Flags & safety cars','Reviews','All messages'];
    const filter=selector('Race control category',groups,show);
    function show(i){
      const rows=race.events.filter(([,flag,msg])=>[ /PENALTY|DISQUALIFIED|REPRIMAND/.test(msg),flag||damp.test(msg),/REVIEW|INVESTIGAT|INCIDENT|NO FURTHER/.test(msg),true ][i]);
      panel.replaceChildren(...rows.map(([lap,flag,msg])=>el('div','rr-event',tag(lap?'Lap '+lap:'Race'),el('p','',msg))));
      if(!rows.length)panel.append(note('No matching messages in the saved feed.'));
    }
    show(0);
    const added=drivers.filter(d=>d.pen>0);
    return div(box(title(race.year?'Time penalties':'Race control'),race.year?null:note('A review is not a penalty. “Served” means a driver has already taken the penalty. The same decision may appear twice.'),
      note(added.length?'Time added to the published results · '+added.map(d=>d.code+' +'+d.pen+'s').join(' / '):'No extra time listed in the final results file.'),
      race.year?null:[filter,panel]),
      box(title('Retirements and non-starters'),drivers.some(d=>d.reason)?table(['Driver','Laps','Reason'],drivers.filter(d=>d.reason).map(d=>[d.name,d.laps,d.reason])):note('No retirement reasons recorded.')));
  }
  function credits(){
    const group = (heading,...items) => el('section','rr-source',title(heading),...items);
    if(race.year){
      const source=el('details','rr-box rr-credits',el('summary','','Sources and calculation notes'),
        group('Race results and standings',el('p','',link('F1DB '+race.release+' ↗','https://github.com/f1db/f1db/releases/tag/'+encodeURIComponent(race.release)),
          ' supplies the classification, qualifying positions, fastest laps, pit lane times and standings. Adapted under ',link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'),'.'),
          note('We check every six hours. A new report appears after F1DB publishes the Grand Prix result and both championships. Sprint points count toward the championships.'),
          race.session?group('Timing and tires',
            note('OpenF1 provides recorded laps and tire stints. Gaps use estimated lap finish times. Missing readings are left blank.'),
            el('div','rr-links',hasLaps()?link('OpenF1 laps ↗','https://api.openf1.org/v1/laps?session_key='+race.session):null,
              hasTires()?link('OpenF1 stints ↗','https://api.openf1.org/v1/stints?session_key='+race.session):null)):null,
          race.track?div(link('Circuit artwork by Roy Jules · Credits','../../credits.html')):null,
          link('FIA decisions and appeals ↗','https://www.fia.com/documents/championships/fia-formula-one-world-championship-14')));
      source.id='sources';return source;
    }
    const feeds = {laps:'Lap times',stints:'Tire stints',pit:'Pit stops',race_control:'Race control',
      weather:'Weather',position:'Positions',overtakes:'Overtakes'};
    const source = el('details','rr-box rr-credits',el('summary','','Sources and calculation notes'),
      group('Results and decisions',
        el('p','',link('F1DB v2026.23.0 ↗','https://github.com/f1db/f1db/releases/tag/v2026.23.0'),
          ' supplies results, starting grids, fastest laps, points, qualifying times and time penalties. We adapted the data under ',link('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'),'.'),
        note('Race points cover the Grand Prix only. Championship totals include Sprint points and published adjustments.'),
        el('div','rr-links',link('Official race result ↗','https://www.formula1.com'+race.source),link('FIA decisions and appeals ↗','https://www.fia.com/documents/championships/fia-formula-one-world-championship-14'))),
      group('Timing and race control',
        el('p','',link('OpenF1 ↗','https://openf1.org/docs/'),' provides the timing feeds for session '+race.session+'. Formula 1 provides race control messages.'),
        el('div','rr-links',Object.entries(feeds).map(([k,label])=>link(label+' ↗','https://api.openf1.org/v1/'+k+'?session_key='+race.session)))),
      group('How to read the numbers',
        ...[
          ['Pit stops','We rank stops by time spent stationary. Some visits only have a total time in the pit lane, so we leave them out of this ranking.'],
          ['Overtakes','We exclude passes within 30 seconds of either car’s pit timestamp, before or after. For longer visits we use the full pit lane time on each side instead.'],
          ['Gaps','We compare when drivers finish the same lap, using the start time plus the lap time. Missing data, lapped cars, safety periods and later penalties can change the final result.'],
          ['Weather','We omit isolated zero track temperatures between positive readings. Zero wind speed still counts.']
        ].map(([label,copy])=>el('p','',el('strong','',label+'. '),copy))),
      group('Circuit maps and photos',
        el('p','',link('Roy Jules ↗','https://github.com/f1db/f1-circuits-svg'),' drew the circuit outlines. We recolored them under CC BY 4.0. ',link('Formula 1 portraits and project credits','../../credits.html'))));
    source.id='sources';return source;
  }
  function renderTab(anchor = ""){
    const panel=$('rr-panel');
    panel.replaceChildren([overview,results,strategy,timing,incidents][active]());
    document.querySelectorAll('#rr-tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String(active===i)));
    if(!local&&location.protocol.startsWith('http'))history.replaceState(null,'','?season='+(race.year||2026)+'&round='+race.round+'&view='+views[active].toLowerCase()+anchor);
  }
  const local=window.privateReports;
  async function read(file){
    if(local)return local[file];
    const res=await fetch('./'+file+'.json',{cache:'no-cache'});
    if(!res.ok)throw Error('Race data unavailable');
    return res.json();
  }
  async function load(anchor = ""){
    const stamp=++request;
    const year=Number(season.value),n=Number(picker.value);
    body.replaceChildren(note('Loading the race report…'));
    try{
      const data=await read(year===2026?n:year+'/'+n);
      if((data.year||2026)!==year||data.round!==n)throw Error('Report mismatch');
      if(stamp!==request)return;
      selected=0;
      prepare(data);
      const tabs=el('div','',views.map((v,i)=>button(v,()=>{active=i;renderTab();})));
      tabs.id='rr-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Race report sections');
      const panel=div();panel.id='rr-panel';
      body.replaceChildren(hero(),tabs,panel,credits());
      renderTab(anchor);
      if(anchor==='#sources'){
        $('sources').open=true;
        $('sources').scrollIntoView();
      }
    }catch(err){if(stamp===request)body.replaceChildren(note('This report could not load.'),button('Try again',()=>load(anchor)));console.error(err);}
  }
  async function chooseSeason(round,anchor=''){
    const stamp=++request,year=Number(season.value);
    picker.disabled=true;
    picker.replaceChildren();
    body.replaceChildren(note('Loading races…'));
    try{
      const list=await read(year===2026?'rounds':year+'/rounds');
      if(stamp!==request)return;
      for(const [n,name] of list)picker.add(new Option('R'+String(n).padStart(2,'0')+'  ·  '+name,n));
      picker.value=String(list.some(([n])=>n===round)?round:list.at(-1)[0]);
      picker.disabled=false;
      await load(anchor);
    }catch{
      if(stamp===request)body.replaceChildren(note('Unable to load races.'),button('Retry',()=>chooseSeason(round,anchor)));
    }
  }
  async function init(){
    const q=new URLSearchParams(location.search);
    const years=local?[2026]:await read('seasons');
    const requested=Number(q.get('season'))||(q.has('round')?2026:years.at(-1));
    for(const year of [...years].reverse())season.add(new Option(year,year));
    season.value=String(years.includes(requested)?requested:years.at(-1));
    season.hidden=years.length<2;
    if(local)pics=local.pics;
    else try{
      const index=await (await fetch('../../grid/index-2026.json')).json();
      for(const [code,row] of Object.entries(index))pics[code]='../../grid/'+row[2];
    }catch{ /* Portraits are optional. */ }
    season.onchange=()=>chooseSeason();
    active=Math.max(0,views.findIndex(v=>v.toLowerCase()===q.get('view')));
    picker.onchange=()=>load();
    await chooseSeason(Number(q.get('round')),location.hash==='#sources' ? '#sources' : '');
  }
  init().catch(()=>body.replaceChildren(note('Unable to load race list.'),button('Retry',()=>location.reload())));
})();
