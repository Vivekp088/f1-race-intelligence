// Build a self-contained derivative of shunqi's 2025 MCL39 via LibreCorsa.
// See docs/atlas.md for attribution, the source revision and reproduction.
import fs from "node:fs";
import crypto from "node:crypto";
import { MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
const data = fs.readFileSync(process.argv[2]);
if (crypto.createHash("sha256").update(data).digest("hex") !==
 "fb4111f4d4e6dff2999654740a600af29b003d86ce6e79626cb42a091c6160a0")
  throw Error("Unexpected LC25 geometry");
const end = 20 + data.readUInt32LE(12),
  g = JSON.parse(data.subarray(20, end)),
  bin = data.subarray(end + 8);
await Promise.all([MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const blocks = [], views = [], accessors = [];
let size = 0;
function unpack(i) {
  const a = g.accessors[i], v = g.bufferViews[a.bufferView];
  const e = v.extensions.EXT_meshopt_compression;
  const bytes = Buffer.alloc(v.byteLength);
  MeshoptDecoder.decodeGltfBuffer(bytes,e.count,e.byteStride,
    bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
  return bytes.subarray(a.byteOffset || 0);
}
function append(block, index, a) {
  const byteStride = index ? undefined : block.length/a.count;
  views.push({ buffer:0, byteOffset:size, byteLength:block.length,
    byteStride, target:index ? 34963 : 34962 });
  const bytes = Buffer.alloc((block.length+3)&~3);
  block.copy(bytes);
  size+=bytes.length;
  blocks.push(bytes);
  return accessors.push({...a,bufferView:views.length-1})-1;
}
const nodes = [], meshes = [];
function node(i) {
  const n=g.nodes[i], out={name:n.name,translation:n.translation,rotation:n.rotation};
  const id=nodes.push(out)-1;
  // Align the axle midpoint with the atlas origin.
  if (!i) { out.name = "MCL39"; out.translation=[0,0,0.279717]; }
  if(n.children)out.children=n.children.map(node);
  if(n.mesh==null)return id;
  const primitives=[];
  out.mesh=meshes.push({primitives})-1;
  // Keep object translations in metres. Only quantize local vertex positions.
  out.children ??= [];
  const part={name:n.name,mesh:out.mesh,scale:[3,3,3]};
  delete out.mesh;
  out.children.push(nodes.push(part)-1);
  for(const p of g.meshes[n.mesh].primitives){
    const a=g.accessors[p.indices], pos=unpack(p.attributes.POSITION);
    const xyz=new Float32Array(pos.buffer,pos.byteOffset,pos.length/4);
    const Index=a.componentType===5123?Uint16Array:Uint32Array;
    const raw=unpack(p.indices), input=new Index(raw.buffer,raw.byteOffset,a.count);
    let indices=Uint32Array.from(input);
    if (a.count>6000) {
      [indices]=MeshoptSimplifier.simplify(indices,xyz,3,3*Math.floor(a.count*0.52/3),0.001);
    }
    const [remap,count]=MeshoptSimplifier.compactMesh(indices);
    if(count>=65536)throw Error("Primitive too large");
    const coords=Buffer.alloc(count*8), normals=Buffer.alloc(count*4), norm=unpack(p.attributes.NORMAL);
    const min=[32767,32767,32767],max=[-32767,-32767,-32767];
    for(let i=0;i<remap.length;i++) {
      const j=remap[i];
      if(j>=count)continue;
      for(let k=0;k<3;k++){
        const x=Math.round(xyz[3*i+k]*32767/3);
        coords.writeInt16LE(x,j*8+k*2);
        min[k]=Math.min(min[k],x);
        max[k]=Math.max(max[k],x);
        normals[4*j+k]=norm[4*i+k];
      }
    }
    primitives.push({material:p.material,attributes:{
      POSITION:append(coords,false,{type:"VEC3",componentType:5122,normalized:true,count,min,max}),
      NORMAL:append(normals,false,{type:"VEC3",componentType:5120,normalized:true,count})},
      indices:append(Buffer.from(Uint16Array.from(indices).buffer),true,{type:"SCALAR",componentType:5123,count:indices.length})});
  }
  return id;
}
node(0);
const colors=[0xff8000,0x222932,0x57c6f7,0x323842,0x181b20,0xf92d28,0x757a82,0xb9cdd6,0xb9cdd6,0x53575d,0x24262b];
const materials=g.materials.map(({name},i)=>({
  name:name.toLowerCase(),pbrMetallicRoughness:{baseColorFactor:[...[16,8,0].map(s=>(((colors[i]??0x393e45)>>s&255)/255)**2.2),1],metallicFactor:.15,roughnessFactor:.43}
}));
const j = JSON.stringify({
  asset: {
    version: "2.0",
    copyright: "2025 McLaren MCL39 by shunqi, LibreCorsa adaptation with DeX steering wheel. CC BY 4.0. Geometry, paint and materials adapted by Race Intelligence. See LICENSES.txt.",
  },
  scene: 0,
  scenes: g.scenes,
  nodes,
  meshes,
  materials,
  buffers: [{ byteLength: size }],
  bufferViews: views,
  accessors,
  extensionsUsed: ["KHR_mesh_quantization"],
  extensionsRequired: ["KHR_mesh_quantization"],
});
const text = Buffer.from(j.padEnd((j.length + 3) & ~3)),
  words = (...args) => {
    const b = Buffer.alloc(4 * args.length);
    args.forEach((x, i) => b.writeUInt32LE(x, 4 * i));
    return b;
  };
fs.writeFileSync(
  process.argv[3],
  Buffer.concat([
    words(0x46546c67, 2, 28 + text.length + size, text.length, 0x4e4f534a),
    text,
    words(size, 0x004e4942),
    ...blocks,
  ]),
);
