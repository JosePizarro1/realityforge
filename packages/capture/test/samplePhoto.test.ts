import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { photoToGlb, type RgbaImage } from '../src/index.js';

/** Minimal decoder for the generated sample: 8-bit RGB, no interlace, filter 0 on every row. */
function readSamplePng(): RgbaImage {
  const file = readFileSync(fileURLToPath(new URL('../assets/sample-photo.png', import.meta.url)));
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  expect(file[24]).toBe(8);
  expect(file[25]).toBe(2);
  const idat: Buffer[] = [];
  for (let o = 8; o < file.length; ) {
    const len = file.readUInt32BE(o);
    const type = file.toString('ascii', o + 4, o + 8);
    if (type === 'IDAT') idat.push(file.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    expect(raw[y * (width * 3 + 1)]).toBe(0);
    for (let x = 0; x < width; x++) {
      const s = y * (width * 3 + 1) + 1 + x * 3;
      data.set([raw[s]!, raw[s + 1]!, raw[s + 2]!, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

describe('sample photo asset', () => {
  it('the bundled example photo converts to a GLB, stem included', () => {
    const image = readSamplePng();
    const { silhouette, triangles, glb } = photoToGlb(image);
    // Stem starts at row 58, body ends near row 260.
    expect(silhouette.rows[0]!.y).toBe(58);
    expect(silhouette.rows.at(-1)!.y).toBeGreaterThan(255);
    expect(triangles).toBe(40 * 40 * 2 + 2 * 40);
    expect(glb.byteLength).toBeGreaterThan(1000);
  });
});
