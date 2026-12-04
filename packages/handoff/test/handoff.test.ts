import { describe, expect, it } from 'vitest';
import {
  HANDOFF_KEY,
  MAX_GLB_BYTES,
  MAX_AGE_MS,
  fnv1a,
  offerModel,
  takeModel,
  type StorageLike,
} from '../src/index.js';

class MemoryStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

/** Smallest structurally valid GLB header plus padding to `size` bytes. */
function fakeGlb(size = 256): Uint8Array {
  const b = new Uint8Array(size);
  const v = new DataView(b.buffer);
  v.setUint32(0, 0x46546c67, true);
  v.setUint32(4, 2, true);
  v.setUint32(8, size, true);
  for (let i = 12; i < size; i++) b[i] = (i * 31) & 0xff;
  return b;
}

function stored(s: MemoryStorage) {
  return JSON.parse(s.getItem(HANDOFF_KEY)!);
}

describe('H1 handoff', () => {
  it('H1.2 round trip returns the same bytes and name', () => {
    const s = new MemoryStorage();
    const glb = fakeGlb(1000);
    expect(offerModel(glb, 'pumpkin.glb', { storage: s })).toEqual({ status: 'ok' });
    const env = stored(s);
    expect(env).toMatchObject({ v: 1, kind: 'model/gltf-binary', name: 'pumpkin.glb', size: 1000, fnv1a: fnv1a(glb) });
    const r = takeModel({ storage: s });
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.name).toBe('pumpkin.glb');
    expect([...r.glb]).toEqual([...glb]);
  });

  it('H1.4 is consumed once', () => {
    const s = new MemoryStorage();
    offerModel(fakeGlb(), 'a.glb', { storage: s });
    expect(takeModel({ storage: s }).status).toBe('ok');
    expect(s.getItem(HANDOFF_KEY)).toBeNull();
    expect(takeModel({ storage: s })).toEqual({ status: 'empty' });
  });

  it('H1.4 invalid data is removed too', () => {
    const s = new MemoryStorage();
    s.setItem(HANDOFF_KEY, 'not json');
    expect(takeModel({ storage: s }).status).toBe('invalid');
    expect(s.getItem(HANDOFF_KEY)).toBeNull();
  });

  it('H1.3 refuses oversize and non-GLB input and stores nothing', () => {
    const s = new MemoryStorage();
    expect(offerModel(fakeGlb(MAX_GLB_BYTES + 4), 'big.glb', { storage: s }).status).toBe('invalid');
    const wrongMagic = fakeGlb();
    wrongMagic[0] = 0;
    expect(offerModel(wrongMagic, 'x.glb', { storage: s }).status).toBe('invalid');
    const wrongLength = fakeGlb();
    new DataView(wrongLength.buffer).setUint32(8, 999, true);
    expect(offerModel(wrongLength, 'x.glb', { storage: s }).status).toBe('invalid');
    const v1 = fakeGlb();
    new DataView(v1.buffer).setUint32(4, 1, true);
    expect(offerModel(v1, 'x.glb', { storage: s }).status).toBe('invalid');
    expect(offerModel(new Uint8Array(4), 'x.glb', { storage: s }).status).toBe('invalid');
    expect(s.map.size).toBe(0);
  });

  it('H1.3 sanitizes the name on offer', () => {
    const s = new MemoryStorage();
    expect(offerModel(fakeGlb(), '../../etc/<x>.glb', { storage: s }).status).toBe('ok');
    expect(stored(s).name).toMatch(/^[\w .-]{1,64}\.glb$/);
    s.map.clear();
    offerModel(fakeGlb(), 'pumpkin', { storage: s });
    expect(stored(s).name).toBe('pumpkin.glb');
  });

  it('H1.5 rejects tampered envelopes', () => {
    const cases: Array<[string, (e: Record<string, unknown>) => void]> = [
      ['version', (e) => (e.v = 2)],
      ['kind', (e) => (e.kind = 'text/html')],
      ['size', (e) => (e.size = 12)],
      ['checksum', (e) => (e.fnv1a = '00000000')],
      ['name', (e) => (e.name = '<script>.glb')],
      ['data', (e) => (e.data = '!!!')],
      ['expired', (e) => (e.createdAt = Date.now() - MAX_AGE_MS - 1000)],
      ['future', (e) => (e.createdAt = Date.now() + 60_000)],
    ];
    for (const [label, mutate] of cases) {
      const s = new MemoryStorage();
      offerModel(fakeGlb(), 'a.glb', { storage: s });
      const env = stored(s);
      mutate(env);
      s.setItem(HANDOFF_KEY, JSON.stringify(env));
      const r = takeModel({ storage: s });
      expect(r.status, label).toBe('invalid');
      expect('glb' in r, label).toBe(false);
    }
  });

  it('H1.5 rejects a payload whose bytes are not a GLB even with a matching checksum', () => {
    const s = new MemoryStorage();
    offerModel(fakeGlb(), 'a.glb', { storage: s });
    const env = stored(s);
    const junk = new Uint8Array(env.size).fill(7);
    env.data = btoa(String.fromCharCode(...junk));
    env.fnv1a = fnv1a(junk);
    s.setItem(HANDOFF_KEY, JSON.stringify(env));
    expect(takeModel({ storage: s }).status).toBe('invalid');
  });

  it('H1.6 blocked storage never throws', () => {
    const throwingAccess = {
      get storage(): StorageLike {
        throw new DOMException('blocked', 'SecurityError');
      },
    };
    expect(offerModel(fakeGlb(), 'a.glb', throwingAccess)).toEqual({ status: 'blocked' });
    expect(takeModel(throwingAccess)).toEqual({ status: 'blocked' });
    expect(offerModel(fakeGlb(), 'a.glb', { storage: null })).toEqual({ status: 'blocked' });
    expect(takeModel({ storage: null })).toEqual({ status: 'blocked' });
    const quota: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(offerModel(fakeGlb(), 'a.glb', { storage: quota })).toEqual({ status: 'blocked' });
    const readFails: StorageLike = {
      getItem: () => {
        throw new Error('nope');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(takeModel({ storage: readFails })).toEqual({ status: 'blocked' });
  });

  it('defaults to globalThis.sessionStorage and treats its absence as blocked', () => {
    expect('sessionStorage' in globalThis).toBe(false); // Node test environment
    expect(takeModel()).toEqual({ status: 'blocked' });
  });
});
