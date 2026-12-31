// Illustrative scenery. Local x runs across the road and z follows the lap.
// Merge small parts into one static batch per district.
export function landmarks(T,add,curve,line,road,scale,id,terrain,compact){
  const length=road.metres(1);
  const boxes=new T.BoxGeometry(),fir=new T.ConeGeometry(.5,1,6);
  const point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color();
  let seed=id+42;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function district(distance,build){
    const q=road.at(distance),p=curve.getPoint(q),f=curve.getTangent(q);
    f.y=0;f.normalize();
    const x=new T.Vector3(-f.z,0,f.x);
    const pos=[],rgb=[];
    function part(u,h,v,w,height,len,tint,geometry=boxes){
      const g=geometry.attributes;
      color.set(tint);
      for(const n of geometry.index.array){
        point.fromBufferAttribute(g.position,n);
        normal.fromBufferAttribute(g.normal,n);
        const a=(u+point.x*w)*scale,b=(v+point.z*len)*scale;
        pos.push(p.x+a*x.x+b*f.x,p.y+5.8+(h+point.y*height)*scale,p.z+a*x.z+b*f.z);
        const shade=.78+.19*normal.y+.15*normal.x-.12*normal.z;
        rgb.push(color.r*shade,color.g*shade,color.b*shade);
      }
    }
    function fit(u,v,margin){
      const a=p.x+(u*x.x+v*f.x)*scale,b=p.z+(u*x.z+v*f.z)*scale;
      if(line.some(t=>(a-t.x)**2+(b-t.z)**2<((11+margin)*scale)**2))return null;
      return (terrain.height(a,b)-p.y-5.8)/scale;
    }
    build(part,fit);
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    g.computeBoundingSphere();
    add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  }
  if(id===3){
    district(2538,(part)=>{
      for(const s of [-1,1]){
        part(12*s,.95,0,2.2,7.8,19,0xabb3ad);
        part(11.2*s,4.45,0,2.4,.65,19,0xd4d8d4);
        for(let k=-8;k<=8;k+=4)part(10.82*s,2,k,.32,4.4,.7,0x8c9595);
        part(10.6*s,.46,0,.35,.9,19,0x2e5d4a);
      }
    });
    district(4910,(part)=>{
      for(const s of [-1,1]){
        const d=road.width(4910)*.645;
        part(s*d,-.5,0,.45,1,38,0x67757d);
        part(s*d,-.52,0,.52,.32,37,0x138570);
        part(s*d,.44,0,.35,.85,39,0xe7ebed);
        for(let j=-18;j<=18;j+=3)part(s*d,1.52,j,.1,1.6,.12,0x344653);
        part(s*d,2.32,0,.12,.12,36,0x455760);
        for(let j=-4;j<=4;j+=2)part(j,-1,0,.42,.46,35,0x495762);
      }
    });
  }
  // Glazing, cantilever roofs and separate floor slabs keep pit buildings legible from above.
  for(const d of [45,length-73]){
    district(d,(part,fit)=>{
      for(const s of [-1,1]){
        const u=s*52,h=fit(u,0,27);
        if(h===null)continue;
        const floors=s===1?3:2;
        part(u,h+floors*1.75,0,14,floors*3.5+1,46,0x96a2aa);
        for(let k=0;k<floors;k++){
          part(u-7*s,h+2+3.5*k,0,.5,2.65,45,0x426279);
          part(u-s,h+3.4+3.5*k,0,16,.35,47,0xe6ebe8);
          for(let a=-22;a<=22;a+=4)part(u-7.4*s,h+1.8+3.5*k,a,.45,3.5,.32,0xced4d2);
        }
        part(u-2*s,h+3.5*floors+.55,0,20,.5,49,0xf8faf6);
        part(u-12*s,h+3.5*floors+.4,0,.25,.72,49,0xbf453c);
        part(u+s*3,h+3.5*floors+1.7,6,5,1.8,9,0x868e9a);
      }
    });
  }
  if([2,3,6,8,9,10,11,12,13,14,16,20].includes(id)){
    const regions=id===3?[2300,2460,2510,2620,2710,4800,4990]:id===11?[160,550,800,1010,1120,1300,1510,2050,2600,3700,4280,5120,6300]:[240,1020,length*.51,length-300];
    for(const d of regions)district(d,(part,fit)=>{
      for(let j=0;j<(compact?24:48);j++){
        const u=(random()>.5?1:-1)*(18+random()*39),v=random()*140-70;
        const h=fit(u,v,4);
        if(h===null)continue;
        const size=5+random()*9;
        part(u,h+1.4,v,.6,3.7,.6,0x604939);
        part(u,h+size*.55,v,size*.63,size,size*.63,[0x225440,0x426847,0x315740,0x537649][j%4],fir);
      }
    });
  }
  boxes.dispose();fir.dispose();
}
