import { describe, expect, it } from 'vitest';
import { BufferGeometry, Mesh, Box3, Vector3 } from 'three';
import { loadGlb, normalizeModel } from '@realityforge/core';
import {
  CaptureError,
  encodeGlb,
  extractSilhouette,
  photoToGlb,
  revolveSilhouette,
  type RgbaImage,
} from '../src/index.js';

const BG: [number, number, number] = [245, 245, 240];
const BALL: [number, number, number] = [220, 75, 40];

/** Draws pixels where `inside(x, y)` is true in `fg`, the rest in `bg`. */
function paint(width: number, height: number, inside: (x: number, y: number) => boolean, fg = BALL, bg = BG): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set([...(inside(x, y) ? fg : bg), 255], (y * width + x) * 4);
  return { width, height, data };
}

const circle = (w = 120, h = 100, r = 30, cx = w / 2, cy = h / 2) =>
  paint(w, h, (x, y) => Math.hypot(x - cx, y - cy) < r);

/** A bottle: narrow neck on top of a wide body. */
const bottle = () =>
  paint(120, 160, (x, y) => (y >= 20 && y < 60 && Math.abs(x - 60) < 8) || (y >= 60 && y < 140 && Math.abs(x - 60) < 25));

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(CaptureError);
    expect((err as CaptureError).code).toBe(code);
    expect((err as CaptureError).message.length).toBeGreaterThan(10);
    return;
  }
  throw new Error(`expected CaptureError ${code}`);
}

function bounds(positions: Float32Array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    min[i % 3] = Math.min(min[i % 3]!, positions[i]!);
    max[i % 3] = Math.max(max[i % 3]!, positions[i]!);
  }
  return { min, max, size: max.map((v, i) => v - min[i]!) };
}

describe('P2 silhouette', () => {
  it('P2.1 finds the rows of a ball on a plain background', () => {
    const s = extractSilhouette(circle());
    expect(s.rows.length).toBeGreaterThan(50);
    expect(s.rows.length).toBeLessThan(62);
    const widest = Math.max(...s.rows.map((r) => r.right - r.left + 1));
    expect(widest).toBeGreaterThan(55);
    expect(widest).toBeLessThan(62);
    expect(s.background).toEqual(BG);
  });

  it('P2.4 rejects a uniform image', () => {
    expectCode(() => extractSilhouette(paint(100, 100, () => false)), 'no-silhouette');
  });

  it('P2.4 rejects an object that touches the image border', () => {
    expectCode(() => extractSilhouette(circle(100, 100, 30, 15, 50)), 'touches-edge');
    expectCode(() => extractSilhouette(paint(100, 100, (_x, y) => y > 30 && y < 70)), 'touches-edge');
    expectCode(() => extractSilhouette(paint(100, 100, (x) => Math.abs(x - 50) < 10)), 'touches-edge');
  });

  it('P2.4 rejects a silhouette that is too small', () => {
    expectCode(() => extractSilhouette(circle(100, 100, 6)), 'too-small');
  });

  it('P2.4 rejects a low-contrast object', () => {
    const faint = paint(100, 100, (x, y) => Math.hypot(x - 50, y - 50) < 30, [235, 235, 230]);
    expectCode(() => extractSilhouette(faint), 'no-silhouette');
  });

  it('P2.5 rejects buffers with the wrong size or out-of-range dimensions', () => {
    expectCode(() => extractSilhouette({ width: 100, height: 100, data: new Uint8ClampedArray(10) }), 'invalid-image');
    expectCode(() => extractSilhouette({ width: 20, height: 20, data: new Uint8ClampedArray(20 * 20 * 4) }), 'invalid-image');
    expectCode(() => extractSilhouette({ width: 5000, height: 40, data: new Uint8ClampedArray(5000 * 40 * 4) }), 'invalid-image');
    expectCode(() => extractSilhouette({ width: 40.5, height: 40, data: new Uint8ClampedArray(0) }), 'invalid-image');
  });
});

describe('P2 revolved mesh', () => {
  it('P2.2 every index points to a vertex and attributes line up', () => {
    const img = circle();
    const mesh = revolveSilhouette(img, extractSilhouette(img));
    const vertices = mesh.positions.length / 3;
    expect(mesh.normals.length).toBe(mesh.positions.length);
    expect(mesh.colors.length).toBe(mesh.positions.length);
    expect(mesh.indices.length % 3).toBe(0);
    for (const i of mesh.indices) expect(i).toBeLessThan(vertices);
  });

  it('P2.2 normals are unit length and point away from the axis on the sides', () => {
    const img = circle();
    const mesh = revolveSilhouette(img, extractSilhouette(img));
    let outward = 0;
    let sideVerts = 0;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      const [nx, ny, nz] = [mesh.normals[v * 3]!, mesh.normals[v * 3 + 1]!, mesh.normals[v * 3 + 2]!];
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 4);
      const [px, py, pz] = [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!];
      if (Math.hypot(px, pz) > 0.3) {
        sideVerts++;
        if (px * nx + py * ny + pz * nz > 0) outward++;
      }
    }
    expect(outward).toBe(sideVerts);
  });

  it('P2.3 a ball becomes a roughly round mesh, centered, largest side 2', () => {
    const img = circle();
    const { size, min, max } = bounds(revolveSilhouette(img, extractSilhouette(img)).positions);
    expect(Math.max(...size)).toBeCloseTo(2, 5);
    for (const s of size) expect(s).toBeGreaterThan(1.85);
    for (let k = 0; k < 3; k++) expect(Math.abs(min[k]! + max[k]!)).toBeLessThan(1e-5);
  });

  it('P2.1 a bottle keeps its narrow neck and wide body', () => {
    const img = bottle();
    const mesh = revolveSilhouette(img, extractSilhouette(img));
    const { size } = bounds(mesh.positions);
    expect(size[1]).toBeCloseTo(2, 5); // taller than wide
    expect(size[0]).toBeLessThan(1.1);
    // Radius near the top (neck) is much smaller than near the bottom (body).
    let neck = 0;
    let body = 0;
    for (let v = 0; v < mesh.positions.length / 3; v++) {
      const r = Math.hypot(mesh.positions[v * 3]!, mesh.positions[v * 3 + 2]!);
      const y = mesh.positions[v * 3 + 1]!;
      if (y > 0.7) neck = Math.max(neck, r);
      if (y < -0.3) body = Math.max(body, r);
    }
    expect(neck).toBeLessThan(body * 0.5);
  });

  it('P2.1 colors come from the photo (linear sRGB of the ball color)', () => {
    const img = circle();
    const mesh = revolveSilhouette(img, extractSilhouette(img));
    const toLinear = (c: number) => ((c / 255 + 0.055) / 1.055) ** 2.4;
    expect(mesh.colors[0]).toBeCloseTo(toLinear(BALL[0]), 3);
    expect(mesh.colors[1]).toBeCloseTo(toLinear(BALL[1]), 3);
  });
});

describe('P3 GLB', () => {
  it('P3.1 writes a valid binary glTF 2.0 header and chunks', () => {
    const { glb, mesh } = photoToGlb(circle());
    const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength);
    expect(view.getUint32(0, true)).toBe(0x46546c67); // "glTF"
    expect(view.getUint32(4, true)).toBe(2);
    expect(view.getUint32(8, true)).toBe(glb.byteLength);
    const jsonLen = view.getUint32(12, true);
    expect(view.getUint32(16, true)).toBe(0x4e4f534a); // "JSON"
    expect(jsonLen % 4).toBe(0);
    const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLen)));
    const binLen = view.getUint32(20 + jsonLen, true);
    expect(view.getUint32(24 + jsonLen, true)).toBe(0x004e4942); // "BIN"
    expect(binLen % 4).toBe(0);
    expect(json.buffers[0].byteLength).toBeLessThanOrEqual(binLen);
    expect(json.accessors[0].count).toBe(mesh.positions.length / 3);
    expect(json.accessors[3].count).toBe(mesh.indices.length);
    expect(json.meshes[0].primitives[0].attributes).toEqual({ POSITION: 0, NORMAL: 1, COLOR_0: 2 });
    for (const bv of json.bufferViews) expect(bv.byteOffset % 4).toBe(0);
  });

  it('P3.2 the exported GLB loads back through @realityforge/core with the same counts', async () => {
    const { glb, mesh, triangles } = photoToGlb(bottle());
    const buffer = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer;
    const scene = await loadGlb(buffer);
    const meshes: Mesh[] = [];
    scene.traverse((o) => (o as Mesh).isMesh && meshes.push(o as Mesh));
    expect(meshes).toHaveLength(1);
    const geo = meshes[0]!.geometry as BufferGeometry;
    expect(geo.getAttribute('position').count).toBe(mesh.positions.length / 3);
    expect(geo.getAttribute('normal').count).toBe(mesh.positions.length / 3);
    expect(geo.getAttribute('color').count).toBe(mesh.positions.length / 3);
    expect(geo.getIndex()!.count / 3).toBe(triangles);
    const root = normalizeModel(scene, { diameter: 0.24 });
    root.updateMatrixWorld(true);
    const box = new Box3().setFromObject(root);
    const size = box.getSize(new Vector3());
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(0.24, 4);
    expect(box.getCenter(new Vector3()).length()).toBeLessThan(1e-4);
  });

  it('encodeGlb uses 32-bit indices when the mesh needs them', () => {
    const n = 70000;
    const glb = encodeGlb({
      positions: new Float32Array(n * 3).map((_, i) => i % 7),
      normals: new Float32Array(n * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      colors: new Float32Array(n * 3).fill(0.5),
      indices: new Uint32Array([0, 1, n - 1]),
    });
    const jsonLen = new DataView(glb.buffer).getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jsonLen)));
    expect(json.accessors[3].componentType).toBe(5125);
  });
});
