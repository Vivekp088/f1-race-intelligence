// Yas Marina's recorded pit trace stops before the underpass. Continue it
// using the two connecting service-road shapes from scenery-5 (OpenFreeMap,
// OpenMapTiles, © OpenStreetMap contributors). The FIA 2025 Abu Dhabi event
// notes, document 4, p. 2 show the crossing and merge between turns 2 and 3.
// The portals, depth, ramp grades and adjusted offsets are illustrative.
export function pitTunnel(T,add,curve,line,road,scale,terrain,pit){
  if(!road || pit.length<2)return null;
  const end=pit.at(-1);
  const v=(x,z)=>new T.Vector3(x-500,0,z-310);
  // The saved map and lap are offset slightly. Align the inlet to pit road
  // and the outlet to the inside of the main track, leaving its line clear.
  function inside(d,m){
    const q=road.at(d),f=curve.getTangent(q);
    return curve.getPoint(q).setY(0).addScaledVector(new T.Vector3(f.z,0,-f.x).normalize(),scale*m);
  }
  const plan=new T.CatmullRomCurve3([
    end.clone().setY(0),v(463,389),v(468.3,399.9),v(473.6,406.9),
    v(484.2,406.1),v(493.1,391.3),v(510,383),v(539,371.3),
    v(565.9,360.9),v(576,353.4),v(586.3,340.3),inside(719,17),inside(766,11),inside(809,6.65)
  ]);
  const sections=13,steps=10;
  const entry=3*steps,outlet=6*steps;
  const rows=[];
  // Follow the bend of the track on the last ramp instead of cutting a
  // chord across it and turning back into the main lane at the junction.
  const approach=j=>j<120?719+(j-110)*4.7:766+(j-120)*4.3;
  const offset=j=>j<120?17-(j-110)*.6:11-(j-120)*.435;
  const align=j=>{
    const t=Math.max(0,Math.min(1,(j-110)/10));
    return t*t*(3-2*t);
  };
  const center=j=>{
    const p=plan.getPoint(j/(steps*sections));
    return j<=110?p:p.lerp(inside(approach(j),offset(j)),align(j));
  };
  for(let j=0;j<=steps*sections;j++){
    const point=center(j);
    const f=j<110?plan.getTangent(j/(steps*sections)):
      center(Math.min(j+1,steps*sections)).sub(center(j-1)).normalize();
    const across=new T.Vector3(-f.z,0,f.x).normalize();
    let closest=Infinity,nearest;
    for(const a of line){
      const d=(point.x-a.x)**2+(point.z-a.z)**2;
      if(d<closest){closest=d;nearest=a;}
    }
    const track=nearest.y+5.8;
    const surface=terrain.height(point.x,point.z);
    const grade=Math.max(0,Math.min(1,j/entry,(outlet+16-j)/16));
    const floor=Math.max(surface+.13*scale,track-.35*scale);
    point.y=j===0?end.y+.7:floor;
    const u=Math.max(0,Math.min(1,(j-entry+1)/13,(outlet+1-j)/12));
    const depth=u*u*(3-2*u);
    // Hide the underground segment under both the road and the landscape.
    const below=Math.min(track,surface)-6*scale;
    point.y+=(below-point.y)*depth;
    // Ease the merge into road level and narrow the outer paint at the end.
    const blend=Math.max(0,(j-11*steps)/(2*steps));
    if(blend){
      const at=approach(j);
      const height=curve.getPoint(road.at(at)).y+5.8+(.045+road.bank(at)*offset(j))*scale;
      point.y+=(height-point.y)*align(j);
    }
    // The outside edge converges onto the main shoulder. Ease the inner
    // edge away from the lap so the painted strip never crosses the track.
    const width=3.25*(1-blend*blend);
    const inner=j<120?width:Math.min(width,Math.max(0,offset(j)-road.width(approach(j))*.59));
    const paint=Math.min(.15,width/2);
    const at=(x,y=0,d=0)=>point.clone().addScaledVector(across,x*scale)
      .addScaledVector(f,d*scale).setY(point.y+y*scale);
    rows.push({point,at,width,inner,paint,grade});
  }

  // Slip the cut edges between the inner and outer faces of the
  // retaining wall. Leave the surface over the buried crossing intact.
  if(terrain.grid){
    function ramp(begin,finish){
      const run=rows.slice(begin,finish+1);
      const side=(row,x)=>{
        const p=row.at(x);
        return new T.Vector2(p.x,p.z);
      };
      return run.map(r=>side(r,-3.56)).concat(run.reverse().map(r=>side(r,3.56)));
    }
    openRamps(T,add,terrain,[ramp(entry-2,entry+12),ramp(outlet-12,outlet+2)]);
  }

  const positions=[],colors=[],ink=new T.Color();
  function quad(a,b,c,d,tint,brightness=1){
    ink.setHex(tint).multiplyScalar(brightness);
    for(const p of [a,b,c,a,c,d]){
      positions.push(p.x,p.y,p.z);
      colors.push(ink.r,ink.g,ink.b);
    }
  }
  const aqua=0x779993,navy=0x122439,white=0xe6f9ff,stone=0xa3b6c0;
  // The last point lies on the existing lap apron.
  for(let j=0;j<rows.length-2;j++){
    const a=rows[j],b=rows[j+1];
    const roof=j>=entry && j<outlet;
    const shade=roof ? .32 : 1-.62*a.grade**3;
    const ia=Math.min(a.paint,a.inner),ib=Math.min(b.paint,b.inner);
    quad(a.at(a.paint-a.width),a.at(a.inner-ia),b.at(b.inner-ib),b.at(b.paint-b.width),0x515969,shade);
    for(const s of [-1,1]){
      const x=s<0?-a.width:a.inner,y=s<0?-b.width:b.inner;
      const stripeA=s<0?a.paint:ia,stripeB=s<0?b.paint:ib;
      quad(a.at(x),a.at(x-s*stripeA),b.at(y-s*stripeB),b.at(y),white,shade+.13);
      if(j>=11*steps){
        if(s===-1)quad(a.at(x,-3),a.at(x),b.at(y),b.at(y,-3),stone);
        continue;
      }
      const h=roof?4:1+2.87*a.grade,k=roof?4:1+2.87*b.grade;
      const X=x+s*.64,Y=y+s*.64;
      quad(a.at(x),a.at(x,h),b.at(y,k),b.at(y),stone,roof ? (j%2 ? .46 : .41) : shade);
      if(roof){
        // Recessed light strips and a continuous guide line share the
        // tunnel mesh. No extra lights or per-frame shadow maps.
        const u=x-s*.035,v=y-s*.035;
        quad(a.at(u,.55),a.at(u,.68),b.at(v,.68),b.at(v,.55),aqua,.8);
        if(j%2===0)quad(a.at(u,3.35),a.at(u,3.56),b.at(v,3.56),b.at(v,3.35),white);
      }
      quad(a.at(X,-2),a.at(X,h),b.at(Y,k),b.at(Y,-2),0x75899a,shade);
      quad(a.at(x,h),a.at(X,h),b.at(Y,k),b.at(y,k),white);
      quad(a.at(X+s*.03,h-.5),a.at(X+s*.03,h-.1),b.at(Y+s*.03,k-.1),b.at(Y+s*.03,k-.5),aqua);
    }
    if(roof){
      quad(a.at(-3.9,4),a.at(3.9,4),b.at(3.9,4),b.at(-3.9,4),0x435464);
      continue;
    }
  }
  // Two rectangular portal frames, rendered together with the pit road.
  for(const index of [entry,outlet]){
    const {at}=rows[index],front=index===entry?-1:1;
    function slab(x1,x2,y1,y2,z1,z2,color){
      const p=(x,y,z)=>at(x,y,z*front);
      quad(p(x1,y1,z2),p(x1,y2,z2),p(x2,y2,z2),p(x2,y1,z2),color);
      quad(p(x1,y1,z1),p(x1,y2,z1),p(x2,y2,z1),p(x2,y1,z1),color,.64);
      quad(p(x1,y2,z1),p(x1,y2,z2),p(x2,y2,z2),p(x2,y2,z1),color,1.15);
      for(const x of [x1,x2])quad(p(x,y1,z1),p(x,y1,z2),p(x,y2,z2),p(x,y2,z1),color,.72);
    }
    slab(-4.45,4.45,3.63,5.03,-.85,1,navy);
    slab(-4.45,4.45,4.82,5.15,-.87,1.04,aqua);
    slab(-3.24,3.24,3.54,3.78,.92,1.02,white);
    for(const s of [-1,1]){
      slab(3.1*s,4.45*s,-.86,3.76,-.84,1,stone);
      for(let k=0;k<4;k++)slab(3.12*s,4.4*s,k*.86,k*.86+.42,.99,1.03,k%2?navy:aqua);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  add(new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
  return {focus:rows[entry].at(0,1.9),metres:368,exit:rows.at(-1).point.clone(),path:rows.map(r=>r.point),portalIn:entry,portalOut:outlet};
}

// Replace only the grid cells around the two ramps. Removing whole ground
// tiles would leave gaps beside the walls and under the main circuit.
function openRamps(T,add,terrain,holes){
  const {nx,nz,width,depth,patches,turf,ground}=terrain.grid;
  const {position,color,uv}=ground.attributes;
  const xs=holes.flat().map(p=>(p.x/width+.5)*nx);
  const zs=holes.flat().map(p=>(p.y/depth+.5)*nz);
  const left=Math.floor(Math.min(...xs)),right=Math.ceil(Math.max(...xs));
  const top=Math.floor(Math.min(...zs)),bottom=Math.ceil(Math.max(...zs));
  const stride=nx+1;
  for(const patch of patches){
    const indices=patch.index.array, keep=[];
    // Both triangles of a PlaneGeometry cell begin at its upper left
    // vertex as a pair. Preserve the rest of the batch and its bounds.
    for(let k=0;k<indices.length;k+=6){
      const x=indices[k]%stride,z=Math.floor(indices[k]/stride);
      if(x<left || x>=right || z<top || z>=bottom)
        keep.push(...indices.subarray(k,k+6));
    }
    if(keep.length!==indices.length)patch.setIndex(keep);
  }

  const border=[],vertices=[],tones=[],tex=[];
  // Match every outer vertex, including the map texture and baked shade.
  function edge(x,z){
    const k=z*stride+x;
    border.push(new T.Vector2(position.getX(k),position.getZ(k)));
    vertices.push(position.getX(k),position.getY(k),position.getZ(k));
    tones.push(color.getX(k),color.getY(k),color.getZ(k));
    tex.push(uv.getX(k),uv.getY(k));
  }
  for(let x=left;x<right;x++)edge(x,top);
  for(let z=top;z<bottom;z++)edge(right,z);
  for(let x=right;x>left;x--)edge(x,bottom);
  for(let z=bottom;z>top;z--)edge(left,z);
  for(const ring of holes)for(const {x,y:z} of ring){
    const u=x/width+.5, v=z/depth+.5;
    vertices.push(x,terrain.height(x,z),z);
    tex.push(u,1-v);
    const k=Math.round(v*nz)*stride+Math.round(u*nx);
    tones.push(color.getX(k),color.getY(k),color.getZ(k));
  }
  const patch=new T.BufferGeometry();
  patch.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  patch.setAttribute("uv",new T.Float32BufferAttribute(tex,2));
  patch.setAttribute("color",new T.Float32BufferAttribute(tones,3));
  // Viewed from above, the XZ plane has the opposite winding to XY.
  patch.setIndex(T.ShapeUtils.triangulateShape(border,holes).flat().reverse());
  add(new T.Mesh(patch,turf)).renderOrder=2;
}
