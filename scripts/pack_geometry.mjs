import fs from "node:fs";
const blocks = [], views = [], accessors = [];
let size = 0;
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
export function pack(indices,count,xyz,norm,material,remap,scale=3) {
    if(count>=65536)throw Error("Primitive too large");
    const coords=Buffer.alloc(count*8), normals=Buffer.alloc(count*4);
    const min=[32767,32767,32767],max=[-32767,-32767,-32767];
    for(let i=0;i<(remap?.length??count);i++) {
      const j=remap?remap[i]:i;
      if(j>=count)continue;
      for(let k=0;k<3;k++){
        const x=Math.round(xyz[3*i+k]*32767/scale);
        coords.writeInt16LE(x,j*8+k*2);
        min[k]=Math.min(min[k],x);
        max[k]=Math.max(max[k],x);
        normals[4*j+k]=remap ? norm[4*i+k] : Math.round(127*norm[3*i+k]);
      }
    }
    return {material,attributes:{
      POSITION:append(coords,false,{type:"VEC3",componentType:5122,normalized:true,count,min,max}),
      NORMAL:append(normals,false,{type:"VEC3",componentType:5120,normalized:true,count})},
      indices:append(Buffer.from(Uint16Array.from(indices).buffer),true,{type:"SCALAR",componentType:5123,count:indices.length})};
}

export function write({nodes, meshes, materials, scenes, copyright}) {
const j = JSON.stringify({
  asset: {
    version: "2.0",
    copyright,
  },
  scene: 0,
  scenes,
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
}
