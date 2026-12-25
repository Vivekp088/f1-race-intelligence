// node scripts/prepare_formula.mjs lod0.glb site/assets/evolution/formula.glb
// Three.js examples are a build dependency only. No decoder is sent to visitors.
import fs from "node:fs";
import crypto from "node:crypto";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
const data = fs.readFileSync(process.argv[2]);
if (
  crypto.createHash("sha256").update(data).digest("hex") !==
  "2ab5f663afa09effe72e049c60f00f3e06d488f0007ba628f53d06c56ea98722"
)
  throw Error("Unexpected Tevy v1 input");
const end = 20 + data.readUInt32LE(12),
  g = JSON.parse(data.subarray(20, end)),
  bin = data.subarray(end + 8);
await MeshoptDecoder.ready;
const blocks = [],
  mapped = new Map(),
  views = [],
  accessors = [];
let size = 0;
function take(i) {
  const a = g.accessors[i],
    v = g.bufferViews[a.bufferView];
  if (!mapped.has(a.bufferView)) {
    const ext = v.extensions.EXT_meshopt_compression;
    const bytes = Buffer.alloc((v.byteLength + 3) & ~3);
    MeshoptDecoder.decodeGltfBuffer(
      bytes,
      ext.count,
      ext.byteStride,
      bin.subarray(ext.byteOffset, ext.byteOffset + ext.byteLength),
      ext.mode,
      ext.filter,
    );
    mapped.set(a.bufferView, views.length);
    blocks.push(bytes);
    views.push({
      buffer: 0,
      byteOffset: size,
      byteLength: v.byteLength,
      byteStride: v.byteStride,
      target: v.target,
    });
    size += bytes.length;
  }
  return accessors.push({ ...a, bufferView: mapped.get(a.bufferView) }) - 1;
}
for (const mesh of g.meshes)
  for (const p of mesh.primitives) {
    p.attributes = {
      POSITION: take(p.attributes.POSITION),
      NORMAL: take(p.attributes.NORMAL),
    };
    p.indices = take(p.indices);
  }
const materials = g.materials.map(({ name, pbrMetallicRoughness }) => ({
  name,
  pbrMetallicRoughness: {
    baseColorFactor: pbrMetallicRoughness.baseColorFactor,
  },
}));
const j = JSON.stringify({
  asset: {
    version: "2.0",
    copyright: "Tevy Open-Wheel Formula Car v1, CC0-1.0, adapted",
  },
  scene: 0,
  scenes: g.scenes,
  nodes: g.nodes,
  meshes: g.meshes,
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
