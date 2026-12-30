const test = require("node:test");
const assert = require("node:assert/strict");
const near = (a,b) => assert(Math.abs(a-b)<1e-5, String(a)+" vs "+b);

test("the cutaway keeps the car's rear tires, shaft separation and axle through layout changes", async () => {
  const T=await import("../site/assets/three.module.min.js");
  const {gearbox}=await import("../site/assets/evolution/drive.mjs");
  const {point}=await import("../site/assets/evolution/driveline.mjs");
  const study=gearbox(), get=n=>study.rig.getObjectByName(n);
  const world=n=>get(n).getWorldPosition(new T.Vector3());
  const camera=new T.OrthographicCamera(-2,2,2,-2,.05,50);
  try {
    for(const stacked of [true,false]) {
      for(let gear=1;gear<=8;gear++){
        study.update({p:point(gear,"deploy",390),turns:2,axle:0,chargeFlow:.3,station:4,stacked});
        study.rig.updateMatrixWorld(true);
        near(world("Left rear").distanceTo(world("Right rear")),1.475);
        near(world("Input shaft").distanceTo(world("Output shaft")),.135);
        near(world("Output shaft").y,world("Rear axle").y);
        near(world("Output shaft").z,world("Rear axle").z);
        near(world("Rear axle").y,.36);
        near(world("Rear axle").z,0);
        near(get("V6 block").getWorldScale(new T.Vector3()).x*.606,.080);
        for (const wheel of ["Left rear","Right rear"]) {
          const t=get(wheel).children[0];
          const b=new T.Box3().setFromObject(t,true);
          near(b.max.y,.72);
          near(b.min.y,0);
          near(b.max.z-b.min.z,.455);
        }
      }
      const measure=new T.Vector3();
      for (const aspect of [.82,1.44,2.2]) for (const [az,el] of [[1.06,1.12],[1.06,.56],[0,0],[1.57,0],[1.57,1.57],[3.14,0],[-1.2,-.8]]) {
        camera.position.set(-10*Math.cos(az)*Math.cos(el),.4+10*Math.sin(el),10*Math.sin(az)*Math.cos(el));
        camera.lookAt(0,.4,0);
        study.fit(camera,aspect,1);
        study.rig.traverseVisible(o=>{
          if (!o.isMesh) return;
          const p=o.geometry.attributes.position;
          for(let i=0;i<p.count;i+=3) {
            measure.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).project(camera);
            assert(Math.abs(measure.x)<1 && Math.abs(measure.y)<1,"Cropped cutaway");
          }
        });
      }
    }
  } finally {study.dispose();}
});

test("streamlines clear the assembled car at zero and both yaw limits",async()=>{
  const {scene}=await import("../tools/illustration/scene.mjs");
  const {section}=await import("../site/assets/evolution/tunnel.js");
  const T=await import("../site/assets/three.module.min.js");
  const meshes=(await scene()).filter(m=>m.userData.external || ["skids","plank"].includes(m.userData.id));
  // A coarse spatial index lets us intersect the actual triangles, including
  // the hidden inboard faces. Double-sided intersections catch either winding.
  const bins=new Map();
  const id=(x,y,z)=>(x+50)*10000+(y+20)*100+z+40;
  function visit(a,b,c,call) {
    const lo=key=>Math.floor(Math.min(a[key],b[key],c[key])*8);
    const hi=key=>Math.floor(Math.max(a[key],b[key],c[key])*8);
    const [x1,x2,y1,y2,z1,z2]=[lo("x"),hi("x"),lo("y"),hi("y"),lo("z"),hi("z")];
    for(let x=x1;x<=x2;x++) for(let y=y1;y<=y2;y++) for(let z=z1;z<=z2;z++) call(id(x,y,z));
  }
  for(const m of meshes) {
    m.updateMatrixWorld();
    const v=m.geometry.attributes.position, idx=m.geometry.index;
    const vert=i=>new T.Vector3().fromBufferAttribute(v,idx?idx.getX(i):i).applyMatrix4(m.matrixWorld);
    for(let i=0;i<(idx?.count??v.count);i+=3) {
      const a=vert(i),b=vert(i+1),c=vert(i+2);
      const tri={a,b,c,name:m.userData.id};
      visit(a,b,c,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(tri);});
    }
  }
  const ray=new T.Ray(),hit=new T.Vector3(),bad=new Set();
  let segments=0;
  for (const yaw of [-8,0,8]) for (let j=-5;j<=5;j++) for(let l=0;l<6;l++) {
    if(l===0 && Math.abs(j)>3) continue;
    let p;
    for(let i=0;i<=108;i++){
      const q=new T.Vector3(i*8/108-4,0,0);
      section(q.x,j*.221,l,Math.tan(yaw*Math.PI/180),40,.5,q);
      assert(q.y>0 && Number.isFinite(q.z));
      if(p){
        segments++;
        const d=p.distanceTo(q);
        ray.origin.copy(p);
        ray.direction.copy(q).sub(p).normalize();
        visit(p,q,p,k=>{
          for(const {a,b,c,name} of bins.get(k)||[]) {
            if(ray.intersectTriangle(a,b,c,false,hit) && p.distanceTo(hit)<=d)
              bad.add(name+" x="+q.x.toFixed(2)+" level="+l+" trace="+j);
          }
        });
      }
      p=q;
    }
  }
  assert.equal(bad.size,0,[...bad].slice(0,12).join(", "));
  console.log(segments,"segments tested");
});
