import type { MeshData, RgbaImage, Silhouette } from './types.js';

export interface RevolveOptions {
  /** Vertices around each ring. Default 40. */
  sides?: number;
  /** Ring count minus one, sampled evenly along the silhouette. Default 40. */
  steps?: number;
}

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * Spins each silhouette row around the vertical axis. The result is an approximation
 * for round objects: centered on the origin, largest dimension 2, outward normals,
 * per-vertex colors sampled from the photo.
 */
export function revolveSilhouette(image: RgbaImage, silhouette: Silhouette, options: RevolveOptions = {}): MeshData {
  const sides = Math.max(3, Math.floor(options.sides ?? 40));
  const steps = Math.max(1, Math.floor(options.steps ?? 40));
  const { width, data } = image;
  const rows = silhouette.rows;
  const color = (x: number, y: number): [number, number, number] => {
    const i = (y * width + x) * 4;
    return [srgbToLinear(data[i]! / 255), srgbToLinear(data[i + 1]! / 255), srgbToLinear(data[i + 2]! / 255)];
  };

  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  for (let j = 0; j <= steps; j++) {
    const { left, right, y } = rows[Math.round((j * (rows.length - 1)) / steps)]!;
    const cx = (left + right) / 2;
    const radius = (right - left + 1) / 2;
    for (let k = 0; k < sides; k++) {
      const az = (k * 2 * Math.PI) / sides;
      pos.push(Math.sin(az) * radius, -y, Math.cos(az) * radius);
      // Sample just inside the edge; the back half mirrors the front of the photo.
      const sx = Math.round(cx + Math.sin(az) * Math.max(0, radius - 2));
      col.push(...color(Math.min(right, Math.max(left, sx)), y));
      if (j < steps) {
        const a = j * sides + k;
        const b = j * sides + ((k + 1) % sides);
        idx.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  // Flat caps at the top and bottom rings.
  for (const j of [0, steps]) {
    const row = j === 0 ? rows[0]! : rows[rows.length - 1]!;
    const center = pos.length / 3;
    pos.push(0, -row.y, 0);
    col.push(...color(Math.round((row.left + row.right) / 2), row.y));
    for (let k = 0; k < sides; k++) {
      const a = j * sides + k;
      const b = j * sides + ((k + 1) % sides);
      if (j === 0) idx.push(center, a, b);
      else idx.push(center, b, a);
    }
  }

  // Center on the bounding box and scale the largest side to 2.
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) {
    min[i % 3] = Math.min(min[i % 3]!, pos[i]!);
    max[i % 3] = Math.max(max[i % 3]!, pos[i]!);
  }
  const mid = min.map((v, k) => (v + max[k]!) / 2);
  const scale = 2 / Math.max(...max.map((v, k) => v - min[k]!));
  const positions = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i++) positions[i] = (pos[i]! - mid[i % 3]!) * scale;

  const vertexCount = positions.length / 3;
  const indices = vertexCount > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
  return { positions, normals: computeNormals(positions, indices), colors: new Float32Array(col), indices };
}

/** Area-weighted vertex normals from the triangle winding. */
export function computeNormals(positions: Float32Array, indices: ArrayLike<number>): Float32Array {
  const n = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]! * 3;
    const b = indices[t + 1]! * 3;
    const c = indices[t + 2]! * 3;
    const ux = positions[b]! - positions[a]!;
    const uy = positions[b + 1]! - positions[a + 1]!;
    const uz = positions[b + 2]! - positions[a + 2]!;
    const vx = positions[c]! - positions[a]!;
    const vy = positions[c + 1]! - positions[a + 1]!;
    const vz = positions[c + 2]! - positions[a + 2]!;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) {
      n[v] = n[v]! + nx;
      n[v + 1] = n[v + 1]! + ny;
      n[v + 2] = n[v + 2]! + nz;
    }
  }
  for (let v = 0; v < n.length; v += 3) {
    const len = Math.hypot(n[v]!, n[v + 1]!, n[v + 2]!);
    if (len > 0) {
      n[v] = n[v]! / len;
      n[v + 1] = n[v + 1]! / len;
      n[v + 2] = n[v + 2]! / len;
    } else {
      n[v + 1] = 1;
    }
  }
  return n;
}
