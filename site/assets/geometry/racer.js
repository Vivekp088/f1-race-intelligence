// The lap renderer applies vehicle width and axle spacing to this single mesh.
// Model in metres, with the nose pointing down +Z. All lighting is baked.
export function raceCar(T, add, distant=false) {
  const xyz=[], colors=[], indices=[], repaint=[];
  const black=0x171a24, tire=0x23242c, steel=0x758494, alloy=0xc5d1d8;
  const paint="body", trim="trim", lid="helmet";
  const normal=new T.Vector3();
  function append(g, tint, x=0, y=0, z=0, rx=0, ry=0, rz=0){
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const start=xyz.length/3;
    const pos=g.attributes.position;
    const dynamic=typeof tint==="string";
    const c=new T.Color(dynamic?0xffffff:tint);
    for(let j=0;j<pos.count;j++){
      xyz.push(pos.getX(j)/1.9,pos.getY(j),pos.getZ(j)/3.4);
      normal.fromBufferAttribute(g.attributes.normal,j);
      const light=.75+.31*normal.y+.13*normal.z-.19*normal.x;
      if(dynamic)repaint.push([colors.length,tint,light]);
      colors.push(c.r*light,c.g*light,c.b*light);
    }
    if(g.index)for(const j of g.index.array)indices.push(start+j);
    else for(let j=0;j<pos.count;j++)indices.push(start+j);
    g.dispose();
  }
  const box=(w,h,d,...args)=>append(new T.BoxGeometry(w,h,d),...args);
  const oval=(w,h,d,...args)=>append(new T.SphereGeometry(1,distant?6:12,distant?4:7).scale(w,h,d),...args);
  function rod(a,b,r=.018,col=black){
    const from=new T.Vector3(...a),to=new T.Vector3(...b);
    const axis=to.clone().sub(from);
    const bar=new T.CylinderGeometry(r,r,axis.length(),5,1,true);
    bar.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize()));
    append(bar,col,...from.lerp(to,.5).toArray());
  }
  // Each section gives the longitudinal position, half width, bottom, top and
  // optional lateral offset. The chamfers catch light even at flyover scale.
  function loft(tint,sections){
    const p=[],ids=[];
    const ring=[[-.78,0],[.78,0],[1,.21],[1,.69],[.7,.94],[0,1],[-.7,.94],[-1,.69],[-1,.21]];
    const n=ring.length;
    for(const [z,w,b,t,x=0] of sections){
      const i=p.length/3;
      for(const [u,v] of ring)p.push(x+u*w,b+v*(t-b),z);
      if(i)for(let j=0;j<n;j++){
        const a=i+j, b=i+(j+1)%n;
        ids.push(a-n,b-n,b,a-n,b,a);
      }
    }
    const last=p.length/3-n;
    for(let j=1;j<n-1;j++)ids.push(0,j+1,j,last,last+j,last+j+1);
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setIndex(ids);
    g.computeVertexNormals();
    append(g,tint);
  }

  // Revolve the radial cross section. Shared rings give a beveled tire,
  // colored sidewall and recessed hub without overlapping cylinder caps.
  function wheel(x,side,width,z) {
    const e=width/2;
    // The wheel hub is sub-pixel from the flyover rig. Retain the shoulder,
    // side stripe and original dimensions. Chase keeps the full radial profile.
    const profile=distant ? [
      [0,-e,black],[.32,-e,black],[.36,-e+.032,tire],[.36,e-.032,tire],
      [.308,e-.012,black],[.286,e-.012,0xffd04c],[.25,e-.012,black],[0,e,steel]
    ] : [
      [0,-e,black],[.32,-e,black],[.35,-e+.007,tire],[.36,-e+.032,0x2c3039],
      [.36,e-.047,0x2c3039],[.355,e-.028,tire],[.339,e-.014,0x393d45],
      [.31,e-.012,black],[.301,e-.012,0xffd04c],[.283,e-.012,0xffd04c],
      [.275,e-.012,black],[.232,e-.012,black],[.225,e-.012,steel],
      [.211,e-.012,steel],[.202,e-.012,black],[.149,e-.037,black],
      [.093,e-.039,0x363e4a],[.084,e-.026,alloy],[.061,e-.014,alloy],
      [.05,e,0xff5736],[0,e,0xff5736]
    ];
    const segments=distant?8:20;
    let previous=[];
    for(const [r,offset,tint] of profile){
      const row=[],c=new T.Color(tint);
      for(let j=0;j<(r?segments:1);j++){
        const theta=j*2*Math.PI/segments;
        const a=Math.cos(theta),b=Math.sin(theta);
        const light=.79+.33*a+.13*b-.12*side;
        row.push(xyz.length/3);
        xyz.push((x+side*offset)/1.9,.36+r*a,(z+r*b)/3.4);
        colors.push(c.r*light,c.g*light,c.b*light);
      }
      if(previous.length)for(let j=0;j<segments;j++){
        const k=(j+1)%segments;
        const a=previous[j%previous.length],b=previous[k%previous.length];
        const c=row[j%row.length],d=row[k%row.length];
        if(a!==b)side>0?indices.push(a,b,d):indices.push(a,d,b);
        if(c!==d)side>0?indices.push(a,d,c):indices.push(a,c,d);
      }
      previous=row;
    }
  }

  // A narrow contact patch, stepped floor and cutaway diffuser.
  box(1.53,.018,2.6,0x24282f,0,.012,-.17);
  box(1.55,.06,2.55,black,0,.091,-.14);
  box(1.08,.075,.84,black,0,.135,-1.71,.15);
  for(let k=-3;k<=3;k++)box(.018,.13,.46,0x313746,k*.163,.155,-1.93);
  loft(paint,[[-1.96,.145,.2,.42],[-1.1,.31,.115,.57],[-.45,.38,.115,.68],
    [.06,.345,.12,.59],[.7,.29,.21,.55],[1.25,.2,.28,.53],[1.84,.155,.24,.44],
    [2.54,.114,.139,.279],[2.74,.104,.14,.206]]);
  loft(trim,[[.75,.032,.53,.569],[1.25,.048,.52,.551],[1.84,.038,.431,.46],[2.54,.03,.26,.293],[2.7,.027,.197,.23]]);
  // Tapering engine cover, dorsal fin, roll hoop intake and camera pod.
  loft(paint,[[-1.74,.075,.38,.52],[-1.18,.17,.405,.69],[-.56,.195,.54,.935],[-.32,.15,.55,.993],[-.245,.131,.59,.976]]);
  loft(trim,[[-1.57,.018,.52,.7],[-1.05,.022,.665,.787],[-.47,.032,.89,.942]]);
  oval(.109,.099,.048,black,0,.86,-.245);
  box(.258,.047,.102,trim,0,1.004,-.352);
  box(.078,.04,.12,black,0,1,-.351);
  oval(.247,.124,.411,black,0,.604,.149);
  oval(.141,.149,.145,lid,0,.757,.088);
  oval(.144,.061,.146,0x163048,0,.773,.105);
  oval(.143,.024,.142,0x81d7ed,0,.796,.105);
  oval(.136,.035,.133,lid,0,.823,.09);

  for(const s of [-1,1]){
    // Pinched sidepods and radiator mouths, separated from the floor.
    loft(paint,[[-1.4,.072,.119,.221,.38*s],[-.89,.15,.123,.326,.456*s],
      [-.35,.237,.128,.52,.483*s],[.056,.247,.208,.538,.5*s],[.32,.218,.296,.489,.49*s]]);
    oval(.186,.071,.031,black,.49*s,.388,.324);
    box(.425,.026,.132,trim,.49*s,.484,.32,.05);
    box(.064,.069,2.31,paint,.741*s,.14,-.136);
    box(.026,.019,2.12,trim,.755*s,.18,-.162);
    for(let k=0;k<4;k++)box(.159,.018,.032,black,.494*s,.482-.022*k,-.429-.069*k,-.33);
    rod([.24*s,.59,.465],[.548*s,.646,.439],.014);
    box(.149,.07,.106,paint,.551*s,.65,.432);
    box(.122,.042,.008,alloy,.551*s,.65,.377);
    // Halo side rails and the central pillar.
    rod([.212*s,.64,-.19],[.225*s,.867,.104],.026);
    rod([.225*s,.867,.104],[.184*s,.895,.4],.024);
    rod([.184*s,.895,.4],[0,.882,.498],.024);
    for(const z of [-1.7,1.7]){
      const rear=z<0,w=rear ? .387 : .308;
      const x=(.95-w/2)*s;
      for(const sign of [-1,1]){
        rod([.15*s,.272,z+.34*sign],[x,.235,z]);
        rod([.16*s,.461,z+.395*sign],[x,.445,z]);
      }
      rod([.182*s,.514,z+.18],[x,.294,z],.024,steel);
      wheel(x,s,w,z);
    }
    // Painted wing tips contrast against the white track edge.
    box(.038,.202,.533,paint,.925*s,.17,2.465,-.06);
    box(.04,.039,.538,trim,.925*s,.274,2.465,-.06);
    box(.056,.33,.429,paint,.58*s,.747,-2.211,.125);
    box(.058,.061,.4,trim,.58*s,.883,-2.225,.125);
    rod([.094*s,.341,-1.89],[.094*s,.73,-2.177],.037);
    box(.319,.046,.169,black,.347*s,.434,-2.126,.24);
  }
  rod([0,.882,.498],[0,.536,.601],.024);
  for(let j=0;j<3;j++){
    box(1.866-.04*j,.04,.227,j===1?paint:black,0,.092+.063*j,2.659-j*.182,.18);
  }
  box(1.16,.059,.208,black,0,.697,-2.098,.17);
  box(1.174,.106,.19,paint,0,.793,-2.27,.32);
  box(1.17,.048,.082,trim,0,.867,-2.365,.29);
  box(.165,.16,.092,black,0,.349,-2.131);
  box(.093,.127,.033,0xff2e29,0,.347,-2.188);
  append(new T.CylinderGeometry(.062,.063,.291,10),steel,0,.508,-2.009,Math.PI/2);
  append(new T.CylinderGeometry(.047,.047,.02,10),black,0,.508,-2.154,Math.PI/2);

  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  const attribute=new T.Float32BufferAttribute(colors,3);
  g.setAttribute("color",attribute);
  const car=add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true})));
  car.renderOrder=-3;
  // Update only painted vertices when changing driver, including warm scenes.
  const helmetColors=[0xffda35,0xef655d,0x55d8fe,0xf0f4ff,0xbd92ff,0xaaf45a];
  const setLivery=(driver,teamColor)=>{
    const code=String(driver||"").toUpperCase();
    const key=Array.from(code).reduce((hash,c)=>(hash*31+c.charCodeAt(0))>>>0,0);
    const hex=/^#?[0-9a-f]{6}$/i.test(teamColor)?parseInt(teamColor.replace("#",""),16):0xe83330;
    const body=new T.Color(hex);
    const dark=body.r*.2126+body.g*.7152+body.b*.0722<.45;
    const palette={body,trim:new T.Color(dark?0xfff4d9:0x1f283f),helmet:new T.Color(helmetColors[key%helmetColors.length])};
    for(const [j,zone,light] of repaint){
      const c=palette[zone];
      attribute.setXYZ(j/3,c.r*light,c.g*light,c.b*light);
    }
    attribute.needsUpdate=true;
  };
  car.userData.setLivery=setLivery;
  setLivery();
  return car;
}
