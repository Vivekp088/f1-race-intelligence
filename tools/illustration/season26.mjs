// A second side elevation, at the same drafting scale as the MCL39.
// Use the 2026 wheelbase limit for comparison. Body profiles and hardware
// placement are schematic. This is not McLaren geometry or an aero solver.
import * as T from "../../site/assets/three.module.min.js";

export function season26(original) {
  const result = [];
  const sx = 1.700 / 1.784;
  const omit = /^(cover-|duct-[lr]f|mgu-h$|beam$|drs$|rear-|front-|pylon$|fence-|sill-|floor$|fin$)/;
  for (const m of original) {
    const {id} = m.userData;
    if (omit.test(id)) continue;
    const wheel = /^(tyre|rim|nut|rotor|hub|caliper|bell|pads)-/.test(id);
    if (/^tyre-/.test(id) && m.material.name !== "ext_tyre") continue;
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix), p = g.attributes.position;
    const axle = id.endsWith("f") ? -1 : 1;
    const rad = axle < 0 ? 0.3525 : 0.355;
    for (let j=0; j<p.count; j++) {
      let x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      if (wheel) {
        const k=id.startsWith("tyre") ? rad/.36 : 1;
        x=axle*1.7 + (x-axle*1.784)*k;
        y=rad+(y-.36)*k;
        z*=.95;
      } else {
        x*=sx;
        z*=.95;
        if (id==="body" && x>0 && y>.58) {
          y+=.043*Math.sin(Math.min(Math.PI,x*2.1))*(y-.58)/.46;
        }
        if (id==="roof") y+=.016;
        if(id==="mgu-k") { y=.27+(y-.27)*1.16; x=.43+(x-.43)*1.09; }
      }
      p.setXYZ(j,x,y,z);
    }
    include(g,id,m.userData.external);
  }
  function include(g,id,external=true) {
    const m = new T.Mesh(g);
    m.userData={id,external,axis:new T.Vector3()};
    result.push(m);
  }
  function section(id, contour, z, span) {
    const s = new T.Shape(contour.map(([x,y])=>new T.Vector2(x,y)));
    s.closePath();
    include(new T.ExtrudeGeometry(s,{depth:span,bevelEnabled:false}).translate(0,0,z),id);
  }
  // Open spokes, no 2025 wheel covers. Left wheel faces are visible.
  for (const side of [-1,1]) {
    for(const a of [-1,1]){
      const [x,y,z]=[a*1.7,a<0?.3525:.355,side*.941];
      for (let j=0;j<10;j++) {
        const blade = new T.BoxGeometry(.021,.184,.014).translate(0,.136,0);
        include(blade.rotateZ(j*Math.PI/5+.08).translate(x,y,z),"spoke");
      }
      include(new T.TorusGeometry(.205,.007,8,60).translate(x,y,z),"rim-lip");
      include(new T.CylinderGeometry(.055,.055,.032,14).rotateX(Math.PI/2).translate(x,y,z),"hub");
    }
    section("deflector",[[-1.27,.093],[-1.238,.365],[-1.145,.36],[-1.075,.11]],side*.797,.012);
    for (let i=0;i<3;i++){
      const x=-1.075+i*.072;
      section("turning-vane",[[x,.104],[x-.052,.323-i*.044],[x-.01,.307-i*.044],[x+.037,.112]],side*.793,.02);
    }
    section("front-plate",[[-2.662,.145],[-2.45,.289],[-2.22,.317],[-2.18,.111],[-2.26,.095],[-2.65,.103]],side*.88,.011);
    section("rear-plate",[[1.959,.38],[1.954,.83],[2.03,.885],[2.278,.903],[2.29,.42],[2.235,.38]],side*.49,.014);
    section("wing-stay",[[1.83,.488],[2.013,.84],[2.15,.874],[2.105,.819],[2.056,.806],[1.88,.461]],side*.106,.019);
  }
  section("tail",[[1.834,.337],[2.373,.21],[2.373,.369],[2.04,.51]],-.1,.20);
  section("lower-body",[[-.19,.165],[1.32,.115],[1.149,.39],[.27,.492]],-.48,.96);
  section("floor",[[-1.297,.126],[-1.2,.074],[.83,.074],[1.31,.113],[1.88,.235],[2.312,.372],[2.312,.405],[1.88,.272],[1.23,.158],[-1.297,.155]],-.736,1.472);
  section("side-fence",[[-1.237,.081],[1.34,.081],[1.28,.133],[-1.028,.142]],.722,.011);
  section("front-main",[[-2.814,.13],[-2.74,.132],[-2.51,.187],[-2.442,.23],[-2.584,.187],[-2.77,.157]],-.87,1.74);
  section("front-flap",[[-2.59,.205],[-2.4,.272],[-2.313,.336],[-2.446,.276],[-2.57,.24]],-.849,1.698);
  section("front-flap-2",[[-2.4,.308],[-2.223,.395],[-2.32,.375],[-2.409,.328]],-.83,1.66);
  section("rear-main",[[1.826,.758],[1.91,.738],[2.078,.759],[2.225,.857],[2,.788],[1.856,.786]],-.48,.96);
  section("rear-flap",[[2.013,.818],[2.205,.914],[2.295,.981],[2.258,.968],[2.007,.847]],-.48,.96);
  section("rear-flap-2",[[2.12,.933],[2.266,.996],[2.21,.995],[2.11,.954]],-.46,.92);
  include(new T.CylinderGeometry(.019,.019,.304,14).rotateZ(Math.PI/2).translate(.404,.315,.022),"turbo-shaft",false);
  return result;
}
