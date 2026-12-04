// Generates packages/capture/assets/sample-photo.png: a synthetic "photo" of a pumpkin
// on a plain light background, used as the example input for photo-to-3D.
// Written for this project (no prototype assets). Plain RGB PNG, filter 0, via zlib.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const W = 400;
const H = 300;
const BG = [238, 236, 230];

function pixel(x, y) {
  // Stem.
  if (x >= 191 && x <= 209 && y >= 58 && y <= 84) {
    const shade = 0.8 + 0.2 * ((x - 191) / 18);
    return [Math.round(70 * shade), Math.round(95 * shade), Math.round(40 * shade)];
  }
  // Body: a slightly flattened ellipse with vertical ridges.
  const dx = (x - 200) / 112;
  const dy = (y - 168) / 92;
  const r = Math.hypot(dx, dy);
  if (r < 1) {
    const ridge = 0.78 + 0.22 * Math.abs(Math.cos(dx * Math.PI * 2.5));
    const light = 0.75 + 0.25 * (1 - Math.hypot(dx + 0.35, dy + 0.35) / 1.6);
    const k = ridge * light;
    return [Math.min(255, Math.round(250 * k)), Math.round(120 * k), Math.round(25 * k)];
  }
  // Soft floor shadow keeps the background plain enough.
  return BG;
}

const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0; // filter: none
  for (let x = 0; x < W; x++) {
    const [r, g, b] = pixel(x, y);
    const o = y * (W * 3 + 1) + 1 + x * 3;
    raw[o] = r;
    raw[o + 1] = g;
    raw[o + 2] = b;
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // RGB
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../packages/capture/assets/sample-photo.png');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log(`wrote ${out} (${png.length} bytes)`);
