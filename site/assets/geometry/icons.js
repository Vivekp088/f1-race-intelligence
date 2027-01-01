// Miniature postcards, in calendar order. Their scale and placement are
// illustrative. City landmarks are brought trackside for the tour.
const stops = [
  ["Sakhir tower", .93], ["Marina yacht", .76], ["Melbourne arts spire", .45],
  ["Suzuka Ferris wheel", .86], ["Shanghai canopy", .11], ["Miami stadium", .3],
  ["Montréal Biosphère", .45], ["Monte Carlo casino", .21], ["Algarve pavilion", .62],
  ["Silverstone Wing", .86], ["Bull at the Red Bull Ring", .29], ["Ardennes chalet", .12],
  ["Budapest Parliament", .56], ["Villa Reale", .42], ["Gate of Europe", .33],
  ["Flame Towers", .64], ["Galata Tower", .48], ["Marina Bay Sands", .72],
  ["Austin observation tower", .75], ["Angel of Independence", .86], ["São Paulo cable bridge", .35],
  ["Las Vegas Strip", .65], ["Katara Towers", .71], ["Yas Marina Hotel", .76],
  ["Rocca Sforzesca", .31], ["Sagrada Família", .41],
  ["North Sea beach", .57], ["Sepang grandstand", .86]
];

export function icons(T,add,curve,line,road,scale,id,terrain,compact,pit=[]){
  if(!road || !stops[id])return null;
  const [name,anchor]=stops[id],length=road.metres(1);
  const offsetPoint=(d)=>curve.getPoint(road.at(d));
  // Prefer a level site outside a bend, clear of the entire racing line
  // including adjacent switchbacks. No per-frame placement or geometry work.
  let best;
  for(const delta of [0,-80,80,-170,170,-300,300]){
    const d=anchor*length+delta;
    if(d<130 || d>length-100)continue;
    const p=offsetPoint(d),t=curve.getTangent(road.at(d)).setY(0).normalize();
    for(const side of [-1,1])for(const r of [52,74,100]){
      const origin=new T.Vector3(-t.z,0,t.x).multiplyScalar(r*scale*side).add(p);
      const {x,z}=origin;
      if(line.some(v=>(x-v.x)**2+(z-v.z)**2 < (48*scale)**2) ||
         pit.some(v=>(x-v.x)**2+(z-v.z)**2 < (49*scale)**2))continue;
      const pad=20*scale,base=terrain.height(x,z);
      const slope=Math.max(...[terrain.height(x+pad,z),terrain.height(x-pad,z),
        terrain.height(x,z+pad),terrain.height(x,z-pad)].map(h=>Math.abs(h-base)));
      const oncoming=offsetPoint(d-65);
      const forward=curve.getTangent(road.at(d-65)).setY(0).normalize();
      const toModel=origin.clone().sub(oncoming).setY(0).normalize();
      const score=r*.15+Math.abs(delta)*.02+(slope+Math.abs(base-p.y-5.8))/scale+
        (1-forward.dot(toModel))*36;
      if(!best||score<best.score)best={origin:origin.setY(base),score,d,toModel,slope};
    }
  }
  if(!best)return null;
  const {origin,toModel,d}=best,positions=[],colors=[],afterDark=[];
  const unitBox=new T.BoxGeometry(),shapes=new Map(),v=new T.Vector3(),n=new T.Vector3();
  const sun=new T.Vector3(-.36,.83,-.43).normalize();
  const paint=new T.Color(),rot=new T.Quaternion(),up=new T.Vector3(0,1,0);
  const pi=Math.PI,sin=Math.sin,cos=Math.cos;
  const cream=0xfff2d7,white=0xf8fafb,roof=0xd94c44,slate=0x30445e,glass=0x427892;
  const blue=0x67b8d3,steel=0xaabcc5,gold=0xffbf4c,moss=0x538969,teal=0x1b596b;
  let peak=0;
  function stamp(geometry,x,y,z,w,h,b,tint,q){
    const attrs=geometry.attributes;
    // Bake the evening palette once. Bright hotel trim and ride lights stay
    // visible without adding lights, postprocessing or another draw call.
    const neon=!(y<1) && (tint===gold || tint===0xe77cb8 || tint===blue ||
      (id===21 && tint===steel) || (id===3 && tint===white));
    const warm=tint===0xe77cb8 || tint===gold;
    paint.set(tint);
    for(let j=0;j<(geometry.index?.count??attrs.position.count);j++){
      const i=geometry.index?geometry.index.array[j]:j;
      v.fromBufferAttribute(attrs.position,i).set(v.x*w,v.y*h,v.z*b);
      n.fromBufferAttribute(attrs.normal,i);
      if(q){v.applyQuaternion(q);n.applyQuaternion(q)}
      const shade=.72+.40*n.dot(sun);
      const a=(x+v.x)*scale,c=(z+v.z)*scale;
      positions.push(origin.x+toModel.z*a+toModel.x*c,origin.y+(y+v.y)*scale,origin.z-toModel.x*a+toModel.z*c);
      colors.push(paint.r*shade,paint.g*shade,paint.b*shade);
      const intensity=neon?1.26*shade+.24:shade;
      afterDark.push(paint.r*intensity*(neon?1:.32),paint.g*intensity*(neon?.95:.52),paint.b*intensity*(neon&&warm?.73:.78));
      peak=Math.max(peak,y+v.y);
    }
  }
  function box(x,y,z,w,h,b,color,lean=0){
    stamp(unitBox,x,y,z,w,h,b,color,lean?rot.setFromAxisAngle(new T.Vector3(0,0,1),lean):null);
  }
  function bar(x,y,z,X,Y,Z,size,color){
    const dir=new T.Vector3(X-x,Y-y,Z-z),h=dir.length();
    if(h<.001)return;
    stamp(unitBox,(x+X)/2,(y+Y)/2,(z+Z)/2,size,h,size,color,rot.setFromUnitVectors(up,dir.normalize()));
  }
  function round(x,y,z,width,height,color,taper=1,depth=width){
    if(!shapes.has(taper))shapes.set(taper,new T.CylinderGeometry(.5*taper,.5,1,compact?12:18));
    stamp(shapes.get(taper),x,y,z,width,height,depth,color);
  }
  function globe(x,y,z,w,h,b,color){
    if(!shapes.has("ball"))shapes.set("ball",new T.SphereGeometry(.5,compact?12:20,compact?8:12));
    stamp(shapes.get("ball"),x,y,z,w,h,b,color);
  }
  function lattice(radius,center,steps,depth,tint){
    for(let j=0;j<steps;j++){
      const a=j*2*pi/steps,b=a+2*pi/steps;
      bar(radius*cos(a),center+radius*sin(a),depth,radius*cos(b),center+radius*sin(b),depth,.72,tint);
    }
  }
  const sides=[-1,1];
  const foundation=Math.min(24,4+best.slope/scale);
  round(0,-foundation/2,0,58,foundation+.5,steel,1,37);
  round(0,.32,0,57,.36,id===1?blue:cream,1,36);
  // A dark inset grounds each model and separates pale walls from the plinth.
  round(1,.54,1,50,.12,id===1?glass:0xb3aaa0,1,29);
  // A narrow perimeter path and bollards give the miniature a human scale.
  if(id!==1){
    for(let i=0;i<14;i++){
      const a=2*pi*i/14, x=26*cos(a), z=15.65*sin(a);
      box(x,1.18,z,.46,1.4,.46,slate);
      box(x,2,z,.64,.35,.64,gold);
    }
  }
  switch(id){
    case 0: // Sakhir's circular balconies and the crown above the glass drum
      round(0,20,0,14,40,glass,1.12);
      for(let k=0;k<8;k++){
        round(0,k*4.5+3,0,19+k*.55,1.25,white);
        round(0,k*4.5+3.7,0,19.1+k*.55,.43,roof);
      }
      for(let k=0;k<10;k++){
        const x=cos(k*pi/5),z=sin(k*pi/5);
        bar(8*x,0,8*z,13*x,45,13*z,.7,white);
      }
      round(0,38,0,29,2,cream);
      round(0,42,0,27,7,white,.22);
      break;
    case 1:
      round(0,3,0,34,6,white,1.36,10);
      round(0,3,0,36,1.2,slate,1.08,11);
      box(0,8,0,17,5,9,cream);
      box(0,9,0,17.6,1.6,9.3,teal);
      box(-3,25,0,1,48,1,slate);
      for(let j=0;j<18;j++){
        const w=1+j*.96;
        box(-2+w/2,46-j*1.92,1,w,2.1,1,j===11?roof:white);
        box(-4-w*.46,39-j*1.52,0,w*.9,1.64,1,j===9?blue:cream);
      }
      break;
    case 2:
      round(0,5,0,36,10,teal,1.15);
      round(0,11,0,44,5,cream,.72);
      for(let j=0;j<10;j++){
        const a=j*pi/5;
        bar(17*cos(a),12,17*sin(a),0,66,0,1.1,white);
      }
      for(let j=0;j<5;j++)round(0,17+j*9,0,31-5.6*j,.9,j%2?blue:white);
      break;
    case 3:
      for(const s of sides){
        bar(-10,0,s*6,0,28,s*2,2,roof);
        bar(10,0,s*6,0,28,s*2,2,roof);
      }
      lattice(23,28,32,0,roof);
      lattice(20,28,32,0,cream);
      for(let j=0;j<20;j++){
        const a=j*pi/10,x=cos(a)*23,y=sin(a)*23+28;
        bar(0,28,0,x,y,0,.35,white);
        box(x,y-1,0,3.2,3.6,3.7,[roof,blue,gold,moss][j%4]);
        box(x,y-.7,0,3.28,1.4,3.8,teal);
      }
      for(const side of sides){
        round(side*10,1,0,7,1.5,white);
        globe(0,28,side*2.7,5.5,5.5,3,cream);
        globe(0,28,side*3.85,3,3,1.8,roof);
      }
      globe(0,28,0,8,8,6,roof);
      break;
    case 4:
      for(let j=-1;j<=1;j++){
        const x=j*16,y=24+4*j;
        round(x,y/2,0,5,y,slate,.66);
        round(x,y-3,0,3,7,steel,5);
        round(x,y+1,0,19,1.4,white);
        round(x,y+2,0,17,1.6,roof,.26);
      }
      break;
    case 5: case 8: case 9: case 11: case 13: {
      const chalet=id===11,wing=id===9,stadium=id===5;
      const trim=stadium?0x07aeac:chalet?roof:wing?white:id===13?0x935e46:0xe89864;
      box(0,8,0,44,16,20,wing?glass:cream);
      for(let j=0;j<3;j++){
        for(let k=-5;k<=5;k++)box(k*3.8,3+j*5,-10,wing?3.65:2.1,3.2,.5,wing?teal:slate);
        box(0,5+j*5,-10.4,45,.55,1,trim);
      }
      if(stadium){
        for(const s of sides)for(const t of sides){
          box(22*s,13,10*t,1,26,1,white);
          bar(22*s,26,10*t,5*s,16,11*t,.64,white);
        }
        box(0,16.5,0,48,1,24,white);
        box(0,17.2,0,34,.8,14,slate);
        box(0,17.8,0,24,.5,11,moss);
      }else if(wing){
        for(let j=0;j<3;j++)box(j*14-14,19,0,17,1.4,22,white,(j-1)*.49+.16);
      }else{
        for(const s of sides)box(11.5*s,19,0,25,1.3,22,trim,-s*.33);
        if(chalet){
          box(14,20,2,3,9,4,cream);
          box(14,25,2,4,1,5,slate);
          // Half timber frame, viewing balcony and a small Belgian tricolour.
          for(let j=-4;j<=4;j++)box(j*4.6,8,-10.6,.48,16,.58,0x573e35);
          for(let j=-3;j<=3;j++)box(j*5,18,-10.6,5.8,.5,.6,0x573e35,j%2?-.55:.55);
          box(0,10,-12,40,.65,4,slate);
          for(let j=-10;j<=10;j++)box(j*1.9,11,-13.8,.3,2.2,.32,slate);
          box(0,12,-13.8,40,.3,.38,slate);
          box(-10,24,2,.4,15,.4,slate);
          [slate,gold,roof].forEach((t,k)=>box(-9+k*2,29,2,2,4,.4,t));
        }else{
          for(let k=-2;k<=2;k++)box(k*3.9,7,-12,1,14,1,white);
          if(id===13){
            // Portico, low wings and ornamental roofline of the royal villa.
            box(0,16,-11,17,4,5,cream);
            round(0,20,-11,19,5,trim,0,9);
            globe(0,16,-13.5,3,3,.6,gold);
            for(const side of sides){
              box(side*20,9,0,8,18,23,cream);
              box(side*20,18,0,8,1,24,white);
              round(side*20,20,0,10,5,trim,.44,24);
              for(let k=0;k<3;k++)for(const t of sides)box(side*20+t*2,3+k*5,-11.6,2,3.5,.6,teal);
              for(let k=0;k<4;k++)box(side*17,.8+k*.38,-14+k,11,.6,2,steel);
            }
          }else{
            // Tiled arches and a lighthouse on a white coastal terrace.
            for(let k=0;k<4;k++){
              const x=k*7-11;
              globe(x,9,-10.8,5,5,.8,glass);
              box(x,5,-10.8,5,8,1,glass);
            }
            round(14,14,3,10,29,cream,.75);
            round(14,27,3,9,3,roof);
            round(14,29,3,11,.7,slate);
            round(14,31,3,7,4,gold);
            round(14,35,3,9,5,roof,0);
          }
        }
      }
      break;
    }
    case 21: {
      // Compact Strip skyline. A stepped hotel, glass curtain walls and
      // lit roof bands frame the Sphere at the foot of the towers.
      for(let j=0;j<5;j++){
        const x=(j-2)*10,h=[24,45,33,55,32][j];
        const edge=[0xe77cb8,gold,blue,0xe77cb8,gold][j];
        box(x,h/2,9,10,h,10,j%2===1?slate:teal);
        box(x,h,9,10.6,1.2,11,edge);
        for(const side of sides)box(x+4.4*side,h/2,3.8,.6,h,.6,edge);
        for(let level=4;level<h;level+=3){
          for(let bay=-1;bay<=1;bay++)
            box(x+bay*2.6,level,3.8,1.8,1,.55,(bay+j+level)%4 ? steel : gold);
        }
        if(j%2===1){
          box(x,h+2,9,7,4,8,teal);
          box(x,h+4,9,8,1,9,edge);
          round(x,h+9,9,.75,10,white,0);
        }
      }
      globe(0,13,-7,24,24,24,gold);
      for(const side of sides)globe(side*4,16,-18,2.3,4.5,2.8,slate);
      const smile=k=>[k,8+k*k*.086,-8-Math.sqrt(11.5**2-k*k)];
      for(let k=-7;k<7;k++)bar(...smile(k),...smile(k+1),1,slate);
      // A lit boulevard winds between the towers.
      for(const side of sides){
        for(let j=0;j<5;j++){
          const a=j*.3;
          const x=side*(15+8*sin(a)),z=-12*cos(a);
          box(x,2.7,z,.35,4.8,.35,slate);
          globe(x,5.2,z,1.2,1.2,1.2,gold);
        }
      }
      break;
    }
    case 6: {
      globe(0,22,0,42,42,42,glass);
      const rings=8,seg=16;
      const point=(i,j)=>{
        const a=(i/rings-.5)*pi,b=(j+i*.5)*2*pi/seg;
        return [22*cos(b)*cos(a),22+22*sin(a),22*sin(b)*cos(a)];
      };
      for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){
        const a=point(i,j);
        bar(...a,...point(i,j+1),.34,white);
        bar(...a,...point(i+1,j),.34,white);
        if(!compact)bar(...a,...point(i+1,j-1),.34,white);
      }
      break;
    }
    case 7: case 12: {
      const budapest=id===12,top=budapest?0x994c4d:0x537573;
      box(0,9,0,45,18,19,cream);
      box(0,18,0,46,2,20,top);
      for(let i=-6;i<=6;i++){
        box(i*3.25,7,-9.6,2.3,9,.5,teal);
        box(i*3.25,14,-9.6,1.7,3.1,.5,slate);
      }
      for(const s of sides){
        const x=s*15.5;
        box(x,13,-6,7,26,12,white);
        box(x,23,-6,8,.7,13,top);
        box(x,19,-12.1,4,6,.6,glass);
        if(budapest){
          round(x,33,-6,9,14,top,0);
          for(let j=0;j<3;j++) round(s*(6+j*3),22,2,3,9+j,cream,0);
        }else{
          globe(x,26,-6,8,12,11,top);
          round(x,33,-6,1.2,4,gold,0);
        }
      }
      box(0,11,-9,14,22,8,cream);
      for(let j=-1;j<=1;j++){
        box(j*4,5,-13,3.1,8,.6,slate);
        globe(j*4,9,-13,3.1,3.1,.6,slate);
      }
      for(let j=0;j<4;j++)box(0,j*.43+.45,-15,18-j*2,.5,6-j,white);
      box(0,11,-13,16,1,2,white);
      globe(0,17,-13,7,7,.6,gold);
      globe(0,17,-13.3,5.2,5.2,.62,white);
      box(0,18,-13.7,.5,2,.25,slate);
      box(1,17,-13.7,2,.5,.25,slate);
      round(0,22,0,17,8,cream);
      globe(0,27,0,17,budapest?28:14,17,top);
      round(0,budapest?42:35,0,2,10,gold,0);
      break;
    }
    case 10:
      lattice(22,23,36,4,steel);
      lattice(20.5,23,36,4,slate);
      // The Styrian bull rises in profile through the metal hoop.
      globe(0,21,0,27,13,11,0x655345);
      for(let j=-3;j<=3;j++) {
        const r=Math.sqrt(1-(j/4)**2);
        globe(j*3.2,21,0,.72,r*14,r*12,0x8b6952);
      }
      globe(-12,26,0,12,14,12,0x57493f);
      globe(-19,27,0,9,8,8,0x756052);
      globe(-23,26,0,4,4,6,slate);
      for(const s of sides){
        globe(-20,29,3.3*s,1.3,1.3,1.3,gold);
        bar(-18,29,2*s,-22,32,6*s,1.4,cream);
        bar(-22,32,6*s,-23,36,7*s,1.1,cream);
        bar(-10,21,3*s,-14,17+s*2,3*s,3.3,slate);
        bar(-14,17+s*2,3*s,-10,12+s*2,3*s,1.8,slate);
        bar(8,20,3*s,14+s,11,3*s,4,0x655345);
        bar(14+s,11,3*s,16+s*2,1,3*s,2,slate);
      }
      bar(10,23,0,20,27,0,1,slate);
      bar(20,27,0,24,24,0,1,slate);
      break;
    case 14:
      for(const s of sides){
        box(s*14,24,0,11,50,15,teal,s*.19);
        for(const t of sides){
          bar(18.7*s+5*t,0,-7.7,9.3*s+5*t,49,-7.7,1.1,white);
          bar(18.7*s+5*t,0,-7.7,9.3*s-5*t,49,-7.7,.58,white);
        }
        for(let k=1;k<11;k++)box(s*(19-k*.95),k*4.5,-7.6,10,.28,.52,blue);
        box(s*9.3,49,0,12,1.4,16,roof);
      }
      break;
    case 15:
      for(let k=-1;k<=1;k++){
        const x=k*16,levels=17-3*Math.abs(k)+k;
        for(let j=0;j<levels;j++){
          const t=j/levels,w=14*(1-.95*t*t*t),center=x+8*t*t;
          round(center,j*3+1.6,0,w,3.25,j%4===1?glass:teal,.96,14-t*6);
          round(center,j*3+3.1,0,w+.4,.4,j%5===0?cream:blue,.99,14.5-t*6);
        }
      }
      break;
    case 16:
      round(0,15,0,18,30,0xd5ad7e,.93);
      for(let level=0;level<3;level++){
        round(0,level*8+6,0,18.2,.54,cream);
        for(let j=-2;j<=2;j++){
          const t=j*.55;
          globe(8.6*sin(t),level*8+10,-8.6*cos(t),1.65,3.2,1.5,slate);
        }
      }
      round(0,29,0,22,2,cream);
      round(0,32,0,18,5,slate);
      for(let j=0;j<14;j++)box(9*sin(j*pi/7),32,9*cos(j*pi/7),.72,6,.72,cream);
      round(0,35,0,21,1,cream);
      round(0,43,0,21,16,teal,0);
      globe(0,51,0,2,2,2,gold);
      break;
    case 17:
      for(let j=-1;j<=1;j++){
        const x=j*15;
        box(x,19,0,11,38,13,glass);
        for(const side of sides)box(x+5*side,18,0,1.8,38,15,cream,-side*.025);
        for(let level=0;level<9;level++)box(x,2+level*4,-6.6,10,.58,.5,steel);
      }
      round(1,39,0,48,4,cream,1.15,16);
      round(1,41,0,55,.8,blue,1,18);
      for(let j=0;j<8;j++){
        const x=-15+j*4;
        box(x,42.4,4,.5,2.5,.5,slate);
        globe(x,44,4,3,3.6,3,moss);
      }
      break;
    case 18:
      for(const s of sides){
        for(const k of sides)bar(4*s,0,k*2,2*s,53,k*2,1.4,white);
        for(let j=0;j<10;j++){
          const w=4-j*.2;
          bar(-w,5.3*j,s*2,w-.2,5.3*(j+1),s*2,.58,white);
          bar(w,5.3*j,s*2,-w+.2,5.3*(j+1),s*2,.58,white);
        }
      }
      box(0,50,0,17,2,12,cream);
      box(0,52,0,15,3,11,glass);
      for(let j=-2;j<=2;j++){
        const z=j*1.65;
        bar(6,2,z,6,47,z,1,roof);
        bar(6,47,z,4,54,z,1,roof);
        bar(4,54,z,-1,57,z,1,roof);
        bar(-1,57,z,-11,56,z,1,roof);
      }
      break;
    case 19:
      for(let j=0;j<5;j++)round(0,j*1.4+.8,0,29-3*j,1.4,cream);
      box(0,11,0,14,9,14,0xc9bda6);
      box(0,15,0,16,1,16,white);
      round(0,28,0,6,26,cream,.8);
      round(0,40,0,8,3,gold);
      globe(0,46,0,3.8,10,4,gold);
      globe(0,52,0,2.8,3.2,3,gold);
      for(const s of sides){
        for(let j=0;j<4;j++)bar(0,45+j,0,s*(11-j),50+j*1.7,1,1.5,gold);
        bar(0,48,-1,6*s,49+s*3,-3,1.2,gold);
      }
      break;
    case 20:
      box(0,10,0,50,2,10,slate);
      box(0,11,0,50,.5,10,white);
      for(const s of sides){
        bar(-8,0,s*4,6,46,s*4,2.5,steel);
        bar(8,0,s*4,-6,46,s*4,2.5,white);
        for(let j=0;j<10;j++)for(const k of sides){
          bar(k*(6-j*.45),46-j*1.4,s*4,k*(24-j*2),11,s*4,.3,gold);
        }
      }
      break;
    case 22:
      for(const s of sides)for(let j=0;j<16;j++){
        const t=j/16,w=22-18*t,x=s*(10+12*t*t);
        round(x,1.6+j*2.8,0,w,3.2,glass,.98,14);
        round(x,3.1+j*2.8,0,w+.25,.44,cream,1,14.3);
        box(x-s*w*.5,1.6+j*2.8,0,1.4,3.3,8,white);
      }
      break;
    case 23:
      // Sweep a diamond grid over both glazed wings of the marina hotel.
      for(const side of sides){
        box(side*12,8,0,19,15,19,teal);
        for(let j=0;j<4;j++)box(side*12,3+j*3.5,-9.5,19,.6,1,cream);
      }
      box(0,13,0,9,4,7,glass);
      {
        const ribs=compact?16:22,steps=compact?8:10;
        const shell=(i,j)=>{
          const t=(i+j*.5)*2*pi/ribs;
          const r=1-.18*(j/steps)**2;
          return [26*cos(t)*r,6+j*16/steps+3*sin(2*t+.5),13*sin(t)*r];
        };
        const tint=new T.Color();
        function panel(a,b,c,tone){
          tint.setHex(tone);
          for(const [x,y,z] of [a,b,c]){
            positions.push(origin.x+(toModel.z*x+toModel.x*z)*scale,origin.y+y*scale,
              origin.z+(-toModel.x*x+toModel.z*z)*scale);
            colors.push(tint.r,tint.g,tint.b);
            afterDark.push(tint.r*.81,tint.g*.58,tint.b*1.42);
            peak=Math.max(peak,y);
          }
        }
        for(let i=0;i<ribs;i++)for(let j=0;j<steps;j++){
          const a=shell(i,j),b=shell(i+1,j),c=shell(i,j+1),e=shell(i+1,j+1);
          panel(a,b,c,[0x4979a5,0x7867a6,0x71b3cd][(i+j)%3]);
          panel(b,c,e,0x4c608c);
          bar(...a,...c,.32,white);
          bar(...b,...c,.32,white);
          if(j===steps-1){
            panel(c,e,[0,21,0],i%2?0x8da5c5:0x8199b9);
            bar(...c,...e,.55,white);
          }
          if(!j)bar(...a,...b,.55,white);
        }
      }
      break;
    case 24: { // Imola's Rocca Sforzesca, with a square keep and round corner towers.
      const brick=0xb96146,clay=0xd67e56;
      box(0,6.1,0,32,11,16,brick);
      box(0,11.7,0,32.6,.7,16.5,clay);
      box(0,12.1,0,29,.4,14,0x724439);
      for(const side of sides){
        for(const end of sides){
          const x=side*15,z=end*7;
          round(x,7.3,z,9,13.6,clay,.86);
          round(x,14.6,z,9.6,2.6,brick);
          round(x,16,z,9.7,.55,cream);
          round(x,16.4,z,8.5,.5,0x844039);
          for(let j=0;j<8;j++)box(x+4*cos(j*pi/4),17, z+4*sin(j*pi/4),1.5,1.5,1.5,brick);
          if(end===-1)box(x,10,-11.08,.75,2.4,.5,slate);
        }
        box(side*16.2,12.25,0,1.2,1.35,12,clay);
        for(let j=-4;j<=4;j++)box(j*2.5,12.7,side*7.8,1.5,1.5,1.3,clay);
      }
      box(0,19,2,11,15,10,clay);
      box(0,25.6,2,12,2,11,brick);
      box(0,26.8,2,12.3,.55,11.3,cream);
      for(let j=-2;j<=2;j++){
        box(j*2.55,28,-3,1.8,2,1.3,brick);
        box(j*2.55,28,7,1.8,2,1.3,brick);
        box(j*2,22.4,-3.14,1,3,.3,slate);
      }
      box(0,4.2,-8.2,6,7.4,1,cream);
      box(0,3.95,-8.8,4.7,6.8,.45,slate);
      box(0,.75,-11,5.6,.4,5,0x956344);
      box(0,31,2,.42,9,.42,steel);
      [moss,white,roof].forEach((color,j)=>box(1+j*1.9,33.7,2,1.9,3.6,.42,color));
      break;
    }
    case 25: { // A miniature of the Barcelona basilica, brought to the circuit.
      const sandstone=0xd9aa76,ochre=0xb47949;
      box(0,6,1,35,11,17,sandstone);
      box(0,12,1,31,2.4,16,ochre);
      for(const sign of sides){
        box(sign*7,16,1,17,2.2,15,0xd8b188,-sign*.42);
        for(const [x,z,h] of [[15,-6,24],[8,-7,30],[10,6,25]]){
          round(sign*x,h/2+.55,z,6.7,h,sandstone,.46);
          round(sign*x,h+.4,z,3.6,2,ochre);
          round(sign*x,h+3,z,3.2,4.4,sign>0?teal:glass,.22);
          box(sign*x,h+5.8,z,1.5,1.5,1.5,gold,.76);
          if(z<0)for(let j=0;j<3;j++)
            box(sign*x,14+j*3,z-2.58+.18*j,1.25,2,.7,slate);
        }
      }
      round(0,26,3,10,30,sandstone,.25);
      round(0,40,3,3.5,3,ochre,.77);
      bar(0,41,3,0,46.5,3,.86,gold);
      bar(-2,44.5,3,2,44.5,3,.84,gold);
      for(let j=-1;j<=1;j++){
        const x=j*4.3,h=8-Math.abs(j)*2;
        box(x,h/2+.6,-7.7,3.2,h,.7,slate);
        for(const side of sides)bar(x+side*1.7,h+.5,-8,x,h+3,-8,.62,cream);
      }
      for(let j=0;j<12;j++){
        const angle=pi*j/6;
        bar(0,14,-7.8,2.7*cos(angle),14+2.7*sin(angle),-7.8,.73,j%2?blue:gold);
      }
      break;
    }
    case 26: { // Timber lifeguard stand and beach huts in the dunes.
      const sand=0xeacb8a,wood=0x835c43;
      round(0,.68,0,51,.3,sand,1,29);
      round(0,1,9,36,.35,blue,1,8);
      for(let i=0;i<3;i++)box(-9+i*9,1.23,8+i%2,5,.14,.55,white);
      const paint=[0xdf674d,0x3ca59b,0xf8b545,0x5090b0];
      for(let j=0;j<4;j++){
        const x=(j<2? -1:1)*(10+7*(j%2));
        box(x,3.65,-2,6,5.5,7,paint[j]);
        box(x,3,-5.6,2.5,4.2,.4,cream);
        box(x,4,-5.88,1.5,1.35,.26,glass);
        for(const side of sides)box(x+side*1.6,7.17,-2,4.1,.6,8,white,-side*.56);
      }
      for(const x of [-4,4])for(const z of [-3,3]){
        bar(x*1.2,.65,z*1.2,x,10,z,.64,wood);
        bar(x,.7,z,-x,9,z,.32,wood);
      }
      box(0,9.7,0,12,.9,10,wood);
      box(0,11.6,0,9,3.3,7,white);
      box(0,14.5,0,9.4,2.8,7.25,teal);
      box(0,16,0,11.5,.85,9,roof);
      for(let j=-2;j<=2;j++)box(j*2.25,14.5,-3.7,.3,3,.3,cream);
      lattice(1,11.72,12,-3.68,roof);
      for(let j=0;j<4;j++){
        const a=(j+.5)*pi/2;
        box(cos(a),11.72+sin(a),-3.75,.6,.7,.72,white,a);
      }
      box(3,20,1,.32,8,.32,slate);
      box(5.5,22,1,5,2,.3,roof);
      box(5.5,20,1,5,2,.3,gold);
      for(let j=0;j<5;j++){
        const x=j*7-14;
        round(x,1.65,-9+(j%2),8,2.3,moss,.33,4.5);
      }
      break;
    }
    case 27: { // A fan of folded sails on top of the grandstand.
      box(0,3,1,40,5.2,14,slate);
      for(let j=0;j<7;j++){
        const z=j*2-7,y=4+j*1.5;
        box(0,y,z,40,1.7,2.2,j%2 ? 0x328fa5:0x57bba9);
        for(const side of sides)box(side*10,y+.1,z,1.2,1.8,2.2,cream);
      }
      box(0,2,-7.7,40,2.7,.55,slate);
      for(let j=-4;j<=4;j++)box(j*4.35,2.1,-8,3.9,1.6,.25,j%2?gold:0x2d778a);
      for(const x of [-19,-10,0,10,19]){
        bar(x,.7,6,x,14,6,.95,steel);
        bar(x,7,5,x,20,1,.75,steel);
        bar(x,19,1,x,23,-10,.6,white);
      }
      // Panels use triangles rather than a separate mesh for each folded sail.
      const skin=new T.BufferGeometry(),xyz=[];
      for(let x=-20;x<20;x+=5){
        const a=[x,21,-10],b=[x+2.5,24,-12],c=[x+5,21,-10],p=[x+2.5,18,1];
        const m=[x,20,9],u=[x+2.5,22,10],q=[x+5,20,9];
        xyz.push(...a,...p,...b,...b,...p,...c,...a,...m,...p,...m,...u,...p,...u,...q,...p,...p,...q,...c);
        bar(...a,...p,.36,white);
        bar(...p,...b,.35,white);
        bar(...p,...u,.35,white);
        bar(...a,...b,.4,blue);
        bar(...b,...c,.4,blue);
        bar(...a,...c,.32,white);
      }
      skin.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
      skin.computeVertexNormals();
      stamp(skin,0,0,0,1,1,1,0xe4ecf5);
      skin.dispose();
      break;
    }
  }
  unitBox.dispose();
  for(const shape of shapes.values())shape.dispose();
  const batch=new T.BufferGeometry();
  batch.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  batch.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  batch.computeBoundingSphere();
  const mesh=new T.Mesh(batch,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const day=batch.getAttribute("color").array;
  const evening=new Float32Array(afterDark);
  let dark=false;
  mesh.userData.setTime=night=>{
    if(dark===night)return;
    dark=night;
    const attribute=batch.getAttribute("color");
    attribute.array=night?evening:day;
    attribute.needsUpdate=true;
  };
  mesh.name=name;
  add(mesh);
  return {name,metres:d-65,focus:origin.clone().add(new T.Vector3(0,peak*.46*scale,0))};
}
