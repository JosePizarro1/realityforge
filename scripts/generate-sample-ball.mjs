// Generates packages/core/assets/sample-ball.glb.
// A UV sphere with basketball-like vertex colors. It is deliberately NOT centered
// and NOT unit sized (radius 25 at offset 10,20,-5) so that normalizeModel has work to do.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RADIUS = 25;
const CENTER = [10, 20, -5];
const SEG = 32;
const RINGS = 20;

const positions = [];
const normals = [];
const colors = [];
for (let r = 0; r <= RINGS; r++) {
  const v = r / RINGS;
  const phi = v * Math.PI;
  for (let s = 0; s <= SEG; s++) {
    const u = s / SEG;
    const theta = u * Math.PI * 2;
    const nx = Math.sin(phi) * Math.cos(theta);
    const ny = Math.cos(phi);
    const nz = Math.sin(phi) * Math.sin(theta);
    positions.push(CENTER[0] + RADIUS * nx, CENTER[1] + RADIUS * ny, CENTER[2] + RADIUS * nz);
    normals.push(nx, ny, nz);
    // Dark seam lines: around the equator and along two meridians.
    const seam = Math.abs(ny) < 0.05 || Math.abs(nx) < 0.04 || Math.abs(nz) < 0.04;
    colors.push(...(seam ? [0.08, 0.05, 0.04] : [0.93, 0.45, 0.12]));
  }
}
const indices = [];
for (let r = 0; r < RINGS; r++) {
  for (let s = 0; s < SEG; s++) {
    const a = r * (SEG + 1) + s;
    const b = a + SEG + 1;
    indices.push(a, b, a + 1, a + 1, b, b + 1);
  }
}

const posBuf = Buffer.from(new Float32Array(positions).buffer);
const norBuf = Buffer.from(new Float32Array(normals).buffer);
const colBuf = Buffer.from(new Float32Array(colors).buffer);
const idxBuf = Buffer.from(new Uint32Array(indices).buffer);
const bin = Buffer.concat([posBuf, norBuf, colBuf, idxBuf]);

const min = [Infinity, Infinity, Infinity];
const max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < positions.length; i += 3) {
  for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], positions[i + k]);
    max[k] = Math.max(max[k], positions[i + k]);
  }
}

const count = positions.length / 3;
const json = {
  asset: { version: '2.0', generator: 'realityforge scripts/generate-sample-ball.mjs' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, name: 'SampleBall' }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
  materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.7 } }],
  accessors: [
    { bufferView: 0, componentType: 5126, count, type: 'VEC3', min, max },
    { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count, type: 'VEC3' },
    { bufferView: 3, componentType: 5125, count: indices.length, type: 'SCALAR' },
  ],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: posBuf.length, target: 34962 },
    { buffer: 0, byteOffset: posBuf.length, byteLength: norBuf.length, target: 34962 },
    { buffer: 0, byteOffset: posBuf.length + norBuf.length, byteLength: colBuf.length, target: 34962 },
    { buffer: 0, byteOffset: posBuf.length + norBuf.length + colBuf.length, byteLength: idxBuf.length, target: 34963 },
  ],
  buffers: [{ byteLength: bin.length }],
};

const pad = (buf, byte) => {
  const rem = buf.length % 4;
  return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem, byte)]);
};
const jsonBuf = pad(Buffer.from(JSON.stringify(json)), 0x20);
const binBuf = pad(bin, 0);
const total = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); // "glTF"
header.writeUInt32LE(2, 4);
header.writeUInt32LE(total, 8);
const chunk = (len, type) => {
  const b = Buffer.alloc(8);
  b.writeUInt32LE(len, 0);
  b.writeUInt32LE(type, 4);
  return b;
};
const glb = Buffer.concat([
  header,
  chunk(jsonBuf.length, 0x4e4f534a),
  jsonBuf,
  chunk(binBuf.length, 0x004e4942),
  binBuf,
]);

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../packages/core/assets/sample-ball.glb');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, glb);
console.log(`wrote ${out} (${glb.length} bytes)`);
