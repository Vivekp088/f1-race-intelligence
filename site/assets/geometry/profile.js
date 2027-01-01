// Distances are registered to the saved lap's timing line, not the grid.
// Each legacy sector occupies exactly a third of the replay parameter.
function sample(xs,x,col=1) {
  let a=0,b=xs.length-1;
  while(b-a>1){const k=(a+b)>>1;if(xs[k][0]<=x)a=k;else b=k}
  const t=Math.max(0,Math.min(1,(x-xs[a][0])/(xs[b][0]-xs[a][0])));
  return xs[a][col]+t*(xs[b][col]-xs[a][col]);
}
let tables;
const hasWidths=i=>[0,3,4,6,9,10,11,12,13,18,19,20].includes(i);
export function prepareWidths(i){
  if(!hasWidths(i))return;
  tables ??= fetch(new URL("./widths.json",import.meta.url)).then(r=>{
    if(!r.ok)throw Error("Width samples unavailable");
    return r.json();
  }).catch(e=>{tables=null;throw e});
  return tables;
}
async function widthsFor(i, distance){
  const [name,,cm]=(await prepareWidths(i))[i];
  if(cm.length!==500 || cm.some(n=>!(n>500&&n<3000)))throw Error("Invalid track width");
  const data=cm.concat(cm[0]).map((v,k)=>[distance*k/500,v/100]);
  return {name,width:d=>sample(data,d)};
}
export async function profile(i,pts,scale,distance){
  const s=[0];
  for(const path of pts)s.push(s.at(-1)+path.slice(1).reduce((a,p,k)=>a+Math.hypot(p.x-path[k].x,p.y-path[k].y),0)/scale);
  const metres=q=>{const j=Math.min(2,Math.floor(q*3));return s[j]+(s[j+1]-s[j])*(3*q-j)};
  const at=d=>sample(s.map((m,j)=>[m,j/3]),d);
  let width,bank=()=>0,elevation,relief,description,jumps;
  const surveyed=hasWidths(i);
  const section=surveyed ? await widthsFor(i,distance).catch(()=>null) : null;
  width=section?.width || (()=>12);
  const source=section ? 'Width estimates follow <a href="https://github.com/TUMFTM/racetrack-database/blob/master/tracks/'+section.name+'.csv">TUM’s '+section.name+' centreline</a>. We aligned corner sequences, combined both sides and smoothed 500 samples. <a href="assets/geometry/widths.json">Adapted data</a> · <a href="assets/geometry/LICENSE.txt">LGPL 3.0</a>.' : 'Road width is an illustrative 12 m. No verified width profile is loaded.';
  // FIA reference widths describe a circuit, not every individual corner.
  const register="https://api.fia.com/sites/default/files/circuits_fia20261104.pdf";
  const references={
    1:[12.5,"Jeddah’s 10–15 m range is represented by its midpoint.","Saudi GP guide","https://www.fia.com/sites/default/files/pdf_saudi_media_kit-2025-english.pdf#page=11"],
    2:[12,"The approach to Turn 11 is 15 m wide. Elsewhere the model uses an estimated 12 m.","Australian GP guide","https://www.fia.com/sites/default/files/gp22_166_media_kit_v2.pdf#page=20",[[3930,12],[4030,15],[4122,15],[4220,12]],["Turn 11 approach",4050]],
    5:[12,"Miami varies from 10 to 15.24 m. The model uses the FIA reference of 12 m.","Apex Circuit Design","https://www.apexcircuitdesign.com/experience/formula-1-miami-grand-prix"],
    8:[14,"The model uses the 14 m FIA reference width.","Algarve circuit","https://autodromodoalgarve.com/the-park/racing-track/"],
    15:[9,"Baku narrows to 7.6 m near the castle. The rest uses the 9 m FIA reference.","Baku City Circuit","https://www.bakucitycircuit.com/news/10-years-10-grands-prix-how-baku-left-its-mark-on-formula-1-history",[[2650,9],[2719,7.6],[2733,7.6],[2800,9]],["Castle",2720]],
    16:[18,"Istanbul Park ranges from 14.5 to 21.5 m. The model uses the midpoint.","TOSFED","https://tosfedistanbulpark.com/en/the-circuit/"],
    17:[9,"Marina Bay uses the 9 m FIA reference for the 4.927 km layout.","FIA circuit list",register+"#page=2"],
    21:[13,"The Strip varies from 12 to 15 m. The model uses the 13 m FIA reference.","Las Vegas GP guide","https://api.fia.com/sites/default/files/las_vegas_grand_prix_2026_media_kit.pdf#page=14"],
    22:[12,"The circuit lists a 12 m track width.","Lusail","https://www.lcsc.qa/circuit-and-venue-hire"],
    23:[12,"Turn 5 was widened to 20 m. Elsewhere the model uses an estimated 12 m.","Yas Marina","https://www.yasmarinacircuit.com/en/w/track-reveal-1",[[1340,12],[1420,20],[1450,20],[1530,12]],["Turn 5 hairpin",1444]]
  };
  if(references[i]){
    const [base,info,title,url,knots,jump]=references[i];
    width=knots?d=>sample(knots,d):()=>base;
    jumps=jump?[jump]:[];
    description=info+' <a href="'+url+'">'+title+'</a>.'+([5,8,15,21].includes(i)?' <a href="'+register+'">FIA circuit list</a>.':'')+' Displayed widths are model values. Heights follow the replay. Banking is unverified and shown level.';
  }else if(i===14){
    // Corner stations from the saved polyline. Bank is signed: positive
    // lowers the right edge. Crossfall between published points is modeled.
    const widths=[[0,15],[445,15],[499,12.5],[659,12],[1084,12],[1480,13],[1528,12],[1550,13],[1553,12.09],[1585,11.02],[1771,12],[2696,12],[3269,17],[3315,12.10],[3484,12],[4165,12],[4258,25],[4348,12],[4370,12],[4513,11.1],[4799,12],[5177,12],[5297,14.88],[5414,15]];
    const grades=[[0,0],[390,0],[445,-3],[499,1],[659,-3],[890,0],[1300,2],[1490,0],[1539,-3],[1569,3],[1771,-3],[1909,5],[1981,-7],[2090,0],[2253,2],[2374,2],[2422,2],[2530,24],[2862,24],[2970,0],[3292,-4],[3484,-3],[3748,-3],[3928,2],[4004,4],[4258,-2],[4428,-1],[4799,-2],[4945,-1],[5237,-1],[5340,0],[5414,0]];
    width=d=>sample(widths,d);
    bank=d=>sample(grades,d)/100;
    relief=26;
    jumps=[["T1 · Braking",445],["T7 · Crest",1771],["T12 · La Monumental",2696]];
    description='MADRING publishes corner widths, banking and the low and high points at turns 2 and 7 (671–697 m). The replay fits the lap trace to those heights and interpolates between corner measurements. A 24% bank is about 13.5°. <a href="https://www.madring.com/en/circuit">MADRING specifications</a>';
  }else if(i===11){

    // Circuit plan zero is near the grid. Align La Source with the replay.
    const levels=[[0,418],[220,424],[310,419],[690,403],[890,391],[1130,415],[1490,446],[2200,463],[2470,470],[2870,455],[3110,438],[3600,402],[4280,377],[4740,375],[5100,373],[5700,388],[6000,398],[6540,408],[7004,418]];
    elevation=d=>sample(levels,(d+7004-155)%7004)-373;
    relief=97;
    jumps=[["La Source",373],["Eau Rouge",1046],["Raidillon",1259]];
    description=source+' Heights interpolate the <a href="https://www.spa-francorchamps.be/assets/e70cff50-ae5d-4aaa-896b-54c8a953a357/all-plan-acces.pdf">circuit elevation plan</a> with an estimated 155 m start offset. Banking is unverified and shown level across the road.';
  }else if(i===7){
    const widths=[[0,12],[198,10],[582,9],[884,9],[1235,9.45],[1408,9],[1746,8.87],[1960,10.12],[2073,9.3],[2365,8],[2517,9],[2780,9],[2896,8.5],[2991,9],[3337,12]];
    width=d=>sample(widths,d);
    relief=42;
    jumps=[["Fairmont hairpin",1235],["Tunnel",1746],["Tabac",2365]];
    description='Approximate widths at Fairmont, the tunnel, Nouvelle Chicane and Tabac come from <a href="https://www.kymillman.com/blog/why-overtaking-is-nearly-impossible-at-the-monaco-grand-prix/">Kym Illman</a>. Other widths are estimated. Elevation uses the saved lap’s 42 m range. Banking is unverified and shown level across the road.';
  }else{
    description=source+' Heights follow a recorded lap. Banking is unverified, so the surface stays level from side to side.';
    jumps=[];
  }
  if(i===3){
    const original=width;
    width=d=>Math.max(10,Math.min(16,original(d)));
    jumps=[["Degner exit",2455],["Underpass",2538],["Upper deck",4910]];
    description+=' The <a href="https://www.suzukacircuit.jp/eng/course_s/">Suzuka course guide</a> gives a 10–16 m width range. The bridge clearance is modeled from adjacent lap heights.';
  }
  return {reference:!!references[i],bridge:i===3,metres,at,width,bank,elevation,relief,description,jumps,estimated:!!section||i===7||i===14};
}
