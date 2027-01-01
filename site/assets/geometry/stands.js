// One illustrated texture for the stands, pit windows and wire fence. The crowd
// is shaded into the seating tiers so individual fans never need draw calls.
function trackAtlas(T,accent,random){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const g=canvas.getContext("2d");
  function rect(x,y,w,h,ink){g.fillStyle=ink;g.fillRect(x,y,w,h);}
  rect(0,0,512,512,"#fff");
  rect(0,0,512,244,"#445366");
  const jackets=[accent,"#e2e4e5","#3672ae","#c14944","#2a3e58","#ffc457","#efe7cf","#43566e"];
  const faces=["#de9c69","#f4bd96","#aa7056","#fccea1","#794c3e"];
  for(let row=0;row<10;row++){
    const y=row*24;
    rect(0,y,512,3,"#899aa8");
    for(let k=0;k<32;k++){
      const x=k*16;
      if(k===0 || k===16){rect(x,y,16,21,"#c9c7bc");continue;}
      rect(x+1,y+4,14,16,"#627993");
      if(random()<.11)continue;
      const cap=random()<.55?accent:"#303641";
      const jacket=jackets[Math.floor(random()*jackets.length)];
      const skin=faces[Math.floor(random()*faces.length)];
      const top=y+2+Math.floor(random()*4);
      rect(x+2,top+7,12,10,jacket);
      rect(x+4,top+1,8,8,skin);
      rect(x+3,top,10,3,cap);
      if(random()<.22){
        rect(x,top,2,11,skin);
        rect(x+14,top-1,2,12,skin);
      }
    }
  }
  // Overscan prevents the neighbouring atlas bands bleeding into the fence.
  g.clearRect(0,248,512,132);
  for(let j=0;j<4;j++){
    const x=j*128;
    rect(x,251,8,124,"#556678");
    rect(x+1,251,1,124,"#bdcdd4");
    for(let k=1;k<5;k++)rect(x+k*25,253,2.8,120,"#6a7e8d");
  }
  for(let k=0;k<6;k++)rect(0,257+k*22,512,k===0?8:3,"#485869");
  // Garage bays and the glazed hospitality level.
  for(let k=0;k<4;k++){
    const x=k*128;
    rect(x,384,128,115,"#e4e3d8");
    rect(x+3,388,122,39,"#7191a7");
    rect(x+3,388,122,12,"#496778");
    for(let i=1;i<5;i++)rect(x+i*25,388,3,39,"#cddae1");
    rect(x,432,128,9,accent);
    rect(x+8,446,112,55,"#364355");
    rect(x+8,446,112,8,"#1b2838");
    rect(x+16,454,96,3,"#f5e7b8");
    rect(x+18,472,26,25,accent);
    rect(x+85,467,25,29,"#8394a6");
    rect(x+68,485,21,12,"#1c2934");
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=T.RepeatWrapping;
  map.anisotropy=2;
  return map;
}

export function stands(T,add,curve,line,road,scale,id,terrain,compact,pit){
  const length=road.metres(1);
  let seed=id+163;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const accent=["#c44a4d","#237970","#487bb2","#ce4549","#cf7744","#3a98a2",
    "#d14b51","#c9404b","#387c71","#3579b1","#ce5148","#dda438",
    "#408069","#c84043","#cb5549","#409297","#cb454d","#457eb7",
    "#bf4f4e","#39877a","#dc9c37","#9466a0","#9c425d","#3e9ba4"][id] || "#c84e4b";
  const material=new T.MeshBasicMaterial({
    map:trackAtlas(T,accent,random),vertexColors:true,side:T.DoubleSide,alphaTest:.4
  });
  if(compact)material.map.anisotropy=1;
  const white=0xfff7e7, steel=0x53687f, stone=0xb6bfc9;
  const ink=new T.Color();
  const footprints=[];
  let xyz=[],colors=[],uv=[],indices=[];
  // Compile a stretch of track into one mesh. Its bounding sphere allows
  // the renderer to skip the entire stretch when the camera moves away.
  function flush(name){
    if(!indices.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);
    mesh.name=name;
    mesh.userData.miniature=true;
    add(mesh);
    xyz=[];colors=[];uv=[];indices=[];
  }
  function panel(a,b,c,d,tint,top=506,bottom=506,repeat=0){
    const start=xyz.length/3;
    ink.set(tint);
    for(const v of [a,b,c,d]){
      xyz.push(v.x,v.y,v.z);
      colors.push(ink.r,ink.g,ink.b);
    }
    uv.push(0,1-top/512,repeat,1-top/512,repeat,1-bottom/512,0,1-bottom/512);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  function frame(p,t,side){
    const f=t.clone().setY(0).normalize();
    const n=new T.Vector3(-f.z*side,0,f.x*side);
    return (x,y,z)=>new T.Vector3(p.x+(x*n.x+z*f.x)*scale,p.y+y*scale,p.z+(x*n.z+z*f.z)*scale);
  }
  function post(at,x,z,y,h,width=.28){
    panel(at(x,y+h,z-width),at(x,y+h,z+width),at(x,y,z+width),at(x,y,z-width),steel);
    panel(at(x-width,y+h,z),at(x+width,y+h,z),at(x+width,y,z),at(x-width,y,z),stone);
  }
  function occupied(x,z){
    return footprints.some(p=>(Math.abs(x-p.x)<p.r && Math.abs(z-p.z)<p.r && (x-p.x)**2+(z-p.z)**2<p.r*p.r));
  }
  function reserve(p,r){footprints.push({x:p.x,z:p.z,r:r*scale});}
  function near(path,v,r){
    const limit=(r*scale)**2;
    return path.some(t=>(t.x-v.x)**2+(t.z-v.z)**2<limit);
  }
  if(terrain.sight)reserve(terrain.sight.focus,34);
  // Place stands outside both the road and any parallel strand of a hairpin.
  function terrace(distance){
    const q=road.at(distance);
    const p=curve.getPoint(q),t=curve.getTangent(q);
    for(const offset of [20,32,47])for(const sign of [-1,1]){
      const at=frame(p,t,sign);
      const front=offset,back=front+12;
      const half=distance===70?36:(compact?20:24);
      const anchors=[];
      for(let z=-half;z<=half;z+=8)anchors.push(at(front+6,0,z));
      if(anchors.some(v=>near(line,v,20)||near(pit,v,20)||occupied(v.x,v.z)))continue;
      const bases=anchors.map(v=>(terrain.height(v.x,v.z)-p.y)/scale);
      const lo=Math.min(...bases),hi=Math.max(...bases);
      if(hi-lo>7)continue;
      for(const v of anchors)reserve(v,12);
      const deck=hi+2,roof=deck+11;
      function fascia(x,y,h,c){
        panel(at(x,y+h,-half),at(x,y+h,half),at(x,y,half),at(x,y,-half),c);
      }
      fascia(front,lo-1,deck-lo+1,stone);
      fascia(front-.1,deck-.65,.6,accent);
      fascia(back,lo-1,deck-lo+8,0x748699);
      // Raked seating. The crowd faces the track, with two stair aisles per bay.
      panel(at(back,deck+7,-half),at(back,deck+7,half),at(front,deck,half),at(front,deck,-half),0xffffff,3,238,half===36?3:2);
      // A raised front row gives each crowd a silhouette in the chase view.
      // The back rows stay in the shared atlas and cost just two triangles.
      const shirts=[accent,0xf9edc8,0x4876ac,0xe77a52,0xbdc9d8,0x354d62];
      for(let z=-half+1.4;z<half-.5;z+=1.1){
        if(Math.abs(z)<1)continue;
        const h=deck+.7+random()*.23;
        const shoulder=front+.35;
        const point=(w,y)=>at(shoulder,y,z+w);
        panel(point(-.3,h),point(.3,h),point(.42,deck+.12),point(-.42,deck+.12),
          shirts[Math.floor(random()*shirts.length)]);
        panel(point(-.13,h+.32),point(.13,h+.32),point(.19,h),point(-.19,h),
          random()<.5?0xd39d7e:0xf3cba4);
      }
      for(const z of [-half,half]){
        panel(at(front,deck,z),at(back,deck+7,z),at(back,lo-1,z),at(front,lo-1,z),0x96a6b4);
        const edge=z+Math.sign(z)*.04;
        panel(at(front,deck+.2,edge),at(back,deck+7.2,edge),at(back,deck+6.65,edge),at(front,deck-.35,edge),white);
        panel(at(front,deck-.4,edge),at(back,deck-.4,edge),at(back,deck-1,edge),at(front,deck-1,edge),steel);
      }
      for(let z=-half;z<=half;z+=8){
        post(at,back,z,lo-1,roof-lo+1);
        post(at,front,z,deck,roof-deck+.8,.17);
        panel(at(back,roof,z),at(front-1,roof+1,z),at(front-1,roof+.5,z),at(back,roof-.7,z),steel);
      }
      // A short canopy keeps the lower seats visible in the flyover.
      panel(at(back+1,roof,-half),at(back+1,roof,half),at(front+4,roof+.65,half),at(front+4,roof+.65,-half),white);
      fascia(front+4,roof-.1,.75,white);
      fascia(front+3.98,roof-.35,.28,accent);
      for(let z=-half;z<half;z+=8){
        post(at,back,z,roof,4,.09);
        panel(at(back,roof+4,z),at(back+.4,roof+3.6,z+3),at(back+.4,roof+2.1,z+3),at(back,roof+2.5,z),(z+half)%16===0?white:accent);
      }
      return;
    }
  }
  if(pit.length>1){
    const path=new T.CatmullRomCurve3(pit);
    const mid=path.getPoint(.5),t=path.getTangent(.5);
    const closest=line.reduce((a,b)=>a.distanceToSquared(mid)<b.distanceToSquared(mid)?a:b);
    const sign=mid.clone().sub(closest).dot(new T.Vector3(-t.z,0,t.x))>=0?1:-1;
    const n=Math.min(10,Math.floor(path.getLength()/(20*scale)));
    for(let k=0;k<n;k++){
      const u=.5+((k+.5)/n-.5)*.45;
      const p=path.getPointAt(u);
      p.y+=.7;
      const at=frame(p,path.getTangentAt(u),sign);
      const center=at(11,0,0);
      if(near(line,center,18))continue;
      const half=Math.min(11,path.getLength()*.21/n/scale);
      const base=Math.min(-1,(terrain.height(center.x,center.z)-p.y)/scale-1);
      reserve(center,half+5);
      panel(at(6,8,-half),at(6,8,half),at(6,0,half),at(6,0,-half),0xffffff,386,498,.75);
      panel(at(6,0,-half),at(6,0,half),at(6,base,half),at(6,base,-half),steel);
      panel(at(16,8,-half),at(16,8,half),at(16,base,half),at(16,base,-half),stone);
      for(const z of [-half,half]){
        panel(at(6,8,z),at(16,8,z),at(16,base,z),at(6,base,z),0x889cad);
        const lip=z+Math.sign(z)*.04;
        panel(at(6,8,lip),at(16,8,lip),at(16,7.6,lip),at(6,7.6,lip),accent);
        panel(at(7,7,lip),at(15,7,lip),at(15,5.1,lip),at(7,5.1,lip),0x426380);
      }
      for(const y of [4.6,8]){
        panel(at(5,y,-half),at(16,y,-half),at(16,y,half),at(5,y,half),white);
        panel(at(5,y,-half),at(5,y,half),at(5,y-.36,half),at(5,y-.36,-half),y===8?accent:white);
      }
    }
    flush("Pit buildings");
  }
  // Fence panels remain attached to the cambered edge of the racing surface.
  // Leave gaps at the pit lane and the grade-separated crossing at Suzuka.
  function fences(d){
    if(id===23 && d>=280 && d<=700)return [];
    if(road.bridge && (Math.abs(d-2538)<40 || Math.abs(d-4910)<40))return [];
    const q=road.at(d),p=curve.getPoint(q),t=curve.getTangent(q);
    const n=new T.Vector3(-t.z,-road.bank(d),t.x).normalize().multiplyScalar((road.width(d)*.65+.12)*scale);
    p.y+=5.8+.83*scale;
    return [-1,1].map(sign=>{
      const foot=p.clone().addScaledVector(n,sign);
      if(near(pit,foot,5))return null;
      const head=foot.clone();
      head.y+=2.57*scale;
      return {foot,head};
    });
  }
  const count=compact?9:13;
  for(let j=0;j<count;j++){
    const d=j===0?70:j===count-1?length-83:length*j/count;
    if(id!==23 || d<230 || d>750)terrace(d);
    let last=[];
    for(let s=Math.max(0,d-77);s<=Math.min(length,d+77);s+=5){
      const current=fences(s);
      for(let side=0;side<2;side++){
        const a=last[side],b=current[side];
        if(a && b && a.foot.distanceToSquared(b.foot)<(10*scale)**2){
          panel(a.head,b.head,b.foot,a.foot,0xffffff,256,370,.25);
        }
      }
      last=current;
    }
    flush("Grandstand and catch fence");
  }
  return {occupied};
}
