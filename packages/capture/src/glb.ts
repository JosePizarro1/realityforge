import type { MeshData } from './types.js';

const FLOAT = 5126;
const UNSIGNED_SHORT = 5123;
const UNSIGNED_INT = 5125;
const ARRAY_BUFFER = 34962;
const ELEMENT_ARRAY_BUFFER = 34963;

const align4 = (n: number) => Math.ceil(n / 4) * 4;

export interface EncodeOptions {
  /** Node and mesh name in the file. Default "RealityForgeCapture". */
  name?: string;
}

/** Encodes one indexed mesh with POSITION, NORMAL and COLOR_0 as a binary glTF 2.0 file. */
export function encodeGlb(mesh: MeshData, options: EncodeOptions = {}): Uint8Array {
  const name = options.name ?? 'RealityForgeCapture';
  const vertexCount = mesh.positions.length / 3;
  const indices = mesh.indices instanceof Uint32Array && vertexCount <= 65535 ? new Uint16Array(mesh.indices) : mesh.indices;
  const blocks = [mesh.positions, mesh.normals, mesh.colors, indices];

  let binLength = 0;
  const bufferViews = blocks.map((block, i) => {
    const view = {
      buffer: 0,
      byteOffset: binLength,
      byteLength: block.byteLength,
      target: i === 3 ? ELEMENT_ARRAY_BUFFER : ARRAY_BUFFER,
    };
    binLength += align4(block.byteLength);
    return view;
  });

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.positions.length; i++) {
    min[i % 3] = Math.min(min[i % 3]!, mesh.positions[i]!);
    max[i % 3] = Math.max(max[i % 3]!, mesh.positions[i]!);
  }

  const json = {
    asset: { version: '2.0', generator: '@realityforge/capture' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
    materials: [
      {
        name: 'capture',
        doubleSided: true,
        pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.8 },
      },
    ],
    accessors: [
      { bufferView: 0, componentType: FLOAT, count: vertexCount, type: 'VEC3', min, max },
      { bufferView: 1, componentType: FLOAT, count: vertexCount, type: 'VEC3' },
      { bufferView: 2, componentType: FLOAT, count: vertexCount, type: 'VEC3' },
      {
        bufferView: 3,
        componentType: indices instanceof Uint32Array ? UNSIGNED_INT : UNSIGNED_SHORT,
        count: indices.length,
        type: 'SCALAR',
      },
    ],
    bufferViews,
    buffers: [{ byteLength: binLength }],
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = align4(jsonBytes.length);
  const total = 12 + 8 + jsonLength + 8 + binLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.fill(0x20, 20, 20 + jsonLength); // JSON padding is spaces
  out.set(jsonBytes, 20);
  const binStart = 20 + jsonLength;
  view.setUint32(binStart, binLength, true);
  view.setUint32(binStart + 4, 0x004e4942, true); // "BIN"
  blocks.forEach((block, i) => {
    out.set(new Uint8Array(block.buffer, block.byteOffset, block.byteLength), binStart + 8 + bufferViews[i]!.byteOffset);
  });
  return out;
}
