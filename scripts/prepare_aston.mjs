import {pack, write} from "./pack_geometry.mjs";
// Quantize the validated AMR23 parts produced by prepare_aston.py.
import fs from "node:fs";
import path from "node:path";
import {MeshoptSimplifier} from "meshoptimizer";
await MeshoptSimplifier.ready;
const nodes = [{name:"AMR23",children:[]}], meshes=[], materials=[];
for(const file of fs.readdirSync(process.argv[2]).filter(x=>x.endsWith(".xyz")).sort()){
  const name=file.slice(0,-4);
  const read=end=>Uint8Array.from(fs.readFileSync(path.join(process.argv[2],name+end))).buffer;
  const source=new Float32Array(read(".xyz")),input=new Uint32Array(read(".idx"));
  const target=name==="Bodywork" ? .58 : name.startsWith("WHEEL") ? .22 : .25;
  const [idx]=MeshoptSimplifier.simplify(input,source,3,3*Math.floor(input.length*target/3),.003);
  const [map,count]=MeshoptSimplifier.compactMesh(idx);
  const verts=new Float32Array(count*3), normals=new Float32Array(count*3);
  for(let i=0;i<map.length;i++) if(map[i]<count)
    verts.set(source.subarray(i*3,i*3+3),map[i]*3);
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=[idx[i]*3,idx[i+1]*3,idx[i+2]*3];
    for(let j=0;j<3;j++){
      const u=(j+1)%3, v=(j+2)%3;
      const cross=(verts[b+u]-verts[a+u])*(verts[c+v]-verts[a+v])-(verts[b+v]-verts[a+v])*(verts[c+u]-verts[a+u]);
      for(const p of [a,b,c]) normals[p+j]+=cross;
    }
  }
  for(let i=0;i<normals.length;i+=3){
    const len=Math.hypot(normals[i],normals[i+1],normals[i+2]);
    if(len>0)for(let k=0;k<3;k++)normals[i+k]/=len;
    else normals[i+1]=1;
  }
  const paint=/Bodywork|Mirrors|Rear wing/.test(name);
  const color=paint ? [0.003,.194,.149,1] : name.startsWith("WHEEL") ? [.015,.017,.022,1] : [.029,.038,.046,1];
  const material=materials.push({name:paint?"paint":name.toLowerCase(),pbrMetallicRoughness:{baseColorFactor:color}})-1;
  const mesh=meshes.push({primitives:[pack(idx,count,verts,normals,material,null,3.2)]})-1;
  nodes[0].children.push(nodes.push({name,mesh,scale:[3.2,3.2,3.2]})-1);
}
write({nodes, meshes, materials, scenes:[{nodes:[0]}],
  copyright:"AMR23 by Redgrund via Wikimedia Commons, adapted by Race Intelligence. CC BY 4.0. See LICENSES.txt."});
