import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Box3, BoxGeometry, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { loadGlb, normalizeModel } from '../src/index.js';

function sampleBuffer(): ArrayBuffer {
  const file = readFileSync(fileURLToPath(new URL('../assets/sample-ball.glb', import.meta.url)));
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
}

function measure(obj: Mesh | ReturnType<typeof normalizeModel>) {
  obj.updateMatrixWorld(true);
  const box = new Box3().setFromObject(obj);
  return { size: box.getSize(new Vector3()), center: box.getCenter(new Vector3()) };
}

describe('R3 model normalization', () => {
  it('sample GLB loads and is centered and scaled to the collider diameter', async () => {
    const scene = await loadGlb(sampleBuffer());
    const raw = measure(scene as never);
    // The sample is intentionally off-center and about 50 units wide.
    expect(raw.size.x).toBeGreaterThan(40);
    expect(raw.center.length()).toBeGreaterThan(10);

    const root = normalizeModel(scene, { diameter: 0.24 });
    const { size, center } = measure(root);
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(0.24, 4);
    expect(center.length()).toBeLessThan(1e-4);
  });

  it('different models normalize to the same size and center', () => {
    const a = new Mesh(new BoxGeometry(10, 2, 4));
    a.position.set(5, 5, 5);
    const b = new Mesh(new BoxGeometry(0.01, 0.005, 0.002));
    b.position.set(-3, 0, 1);
    const ma = measure(normalizeModel(a, { diameter: 0.5 }));
    const mb = measure(normalizeModel(b, { diameter: 0.5 }));
    expect(Math.max(ma.size.x, ma.size.y, ma.size.z)).toBeCloseTo(0.5, 5);
    expect(Math.max(mb.size.x, mb.size.y, mb.size.z)).toBeCloseTo(0.5, 5);
    expect(ma.center.length()).toBeLessThan(1e-5);
    expect(mb.center.length()).toBeLessThan(1e-5);
  });

  it('rejects empty models and invalid diameters', () => {
    expect(() => normalizeModel(new Mesh(), { diameter: 1 })).toThrow();
    expect(() => normalizeModel(new Mesh(new BoxGeometry(1, 1, 1)), { diameter: 0 })).toThrow();
  });

  it('rejects a corrupt GLB', async () => {
    await expect(loadGlb(new TextEncoder().encode('not a glb').buffer as ArrayBuffer)).rejects.toBeDefined();
  });
});
