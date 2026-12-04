/**
 * Hands one GLB from one RealityForge app to another in the same tab, same origin,
 * through sessionStorage. Nothing is sent over the network. Data is validated and
 * consumed once. Pure apart from the injected storage; no dependencies.
 */

export const HANDOFF_KEY = 'realityforge:handoff:glb';
export const MAX_GLB_BYTES = 1024 * 1024;
export const MAX_AGE_MS = 10 * 60 * 1000;
const VERSION = 1;
const KIND = 'model/gltf-binary';
const NAME_RE = /^[\w .-]{1,64}\.glb$/;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface HandoffOptions {
  /** Defaults to `globalThis.sessionStorage`. `null` means no storage. */
  storage?: StorageLike | null;
}

export type OfferResult = { status: 'ok' } | { status: 'blocked' } | { status: 'invalid'; reason: string };
export type TakeResult =
  | { status: 'ok'; glb: Uint8Array; name: string }
  | { status: 'empty' }
  | { status: 'blocked' }
  | { status: 'invalid'; reason: string };

interface Envelope {
  v: number;
  kind: string;
  name: string;
  size: number;
  fnv1a: string;
  createdAt: number;
  data: string;
}

/** FNV-1a 32-bit as 8 hex digits. Detects truncation or edits; not a security boundary. */
export function fnv1a(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** null when `bytes` is a size-limited glTF 2.0 binary whose header length matches; otherwise the reason. */
export function glbProblem(bytes: Uint8Array): string | null {
  if (bytes.byteLength < 20) return 'too short for a GLB';
  if (bytes.byteLength > MAX_GLB_BYTES) return `larger than ${MAX_GLB_BYTES} bytes`;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) return 'not a GLB file';
  if (view.getUint32(4, true) !== 2) return 'not glTF 2.0';
  if (view.getUint32(8, true) !== bytes.byteLength) return 'GLB length does not match';
  return null;
}

function safeName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const stem = base.replace(/\.glb$/i, '').replace(/[^\w .-]/g, '_').replace(/^[ .]+/, '').slice(0, 60) || 'model';
  return `${stem}.glb`;
}

function resolveStorage(options: HandoffOptions): StorageLike | null {
  // Reading sessionStorage can itself throw (SecurityError) when storage is blocked.
  try {
    if ('storage' in options) return options.storage ?? null;
    return (globalThis as { sessionStorage?: StorageLike }).sessionStorage ?? null;
  } catch {
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function fromBase64(text: string): Uint8Array {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Stores the GLB for the next page in this tab. Never throws. */
export function offerModel(glb: Uint8Array, name: string, options: HandoffOptions = {}): OfferResult {
  const problem = glbProblem(glb);
  if (problem) return { status: 'invalid', reason: problem };
  const storage = resolveStorage(options);
  if (!storage) return { status: 'blocked' };
  const envelope: Envelope = {
    v: VERSION,
    kind: KIND,
    name: safeName(name),
    size: glb.byteLength,
    fnv1a: fnv1a(glb),
    createdAt: Date.now(),
    data: toBase64(glb),
  };
  try {
    storage.setItem(HANDOFF_KEY, JSON.stringify(envelope));
    return { status: 'ok' };
  } catch {
    // Quota exceeded or storage disabled for writes.
    try {
      storage.removeItem(HANDOFF_KEY);
    } catch {
      /* ignore */
    }
    return { status: 'blocked' };
  }
}

/** Reads and removes the handed-over GLB. The key is removed before validation. Never throws. */
export function takeModel(options: HandoffOptions = {}): TakeResult {
  const storage = resolveStorage(options);
  if (!storage) return { status: 'blocked' };
  let raw: string | null;
  try {
    raw = storage.getItem(HANDOFF_KEY);
    if (raw === null) return { status: 'empty' };
    storage.removeItem(HANDOFF_KEY);
  } catch {
    return { status: 'blocked' };
  }
  const invalid = (reason: string): TakeResult => ({ status: 'invalid', reason });
  if (raw.length > Math.ceil((MAX_GLB_BYTES * 4) / 3) + 1024) return invalid('too large');
  let env: Partial<Envelope>;
  try {
    env = JSON.parse(raw) as Partial<Envelope>;
  } catch {
    return invalid('not JSON');
  }
  if (!env || typeof env !== 'object') return invalid('not an object');
  if (env.v !== VERSION) return invalid('unsupported version');
  if (env.kind !== KIND) return invalid('wrong kind');
  if (typeof env.name !== 'string' || !NAME_RE.test(env.name)) return invalid('bad name');
  if (typeof env.createdAt !== 'number') return invalid('missing time');
  const age = Date.now() - env.createdAt;
  if (age < -5000 || age > MAX_AGE_MS) return invalid('expired');
  if (typeof env.data !== 'string' || typeof env.size !== 'number') return invalid('missing data');
  let glb: Uint8Array;
  try {
    glb = fromBase64(env.data);
  } catch {
    return invalid('bad base64');
  }
  if (glb.byteLength !== env.size) return invalid('size mismatch');
  if (fnv1a(glb) !== env.fnv1a) return invalid('checksum mismatch');
  const problem = glbProblem(glb);
  if (problem) return invalid(problem);
  return { status: 'ok', glb, name: env.name };
}
