import { encodeGlb, type EncodeOptions } from './glb.js';
import { revolveSilhouette, type RevolveOptions } from './revolve.js';
import { extractSilhouette, type SilhouetteOptions } from './silhouette.js';
import type { MeshData, RgbaImage, Silhouette } from './types.js';

export { CaptureError } from './types.js';
export type { CaptureErrorCode, MeshData, RgbaImage, Silhouette, SilhouetteRow } from './types.js';
export { extractSilhouette, validateImage, MIN_SIDE, MAX_SIDE, MIN_ROWS } from './silhouette.js';
export type { SilhouetteOptions } from './silhouette.js';
export { revolveSilhouette, computeNormals } from './revolve.js';
export type { RevolveOptions } from './revolve.js';
export { encodeGlb } from './glb.js';
export type { EncodeOptions } from './glb.js';

export interface PhotoToGlbResult {
  silhouette: Silhouette;
  mesh: MeshData;
  glb: Uint8Array;
  triangles: number;
}

/**
 * Photo pixels in, GLB bytes out. Pure and synchronous; throws `CaptureError` when the
 * photo has no usable silhouette. The mesh is an approximation for round objects.
 */
export function photoToGlb(
  image: RgbaImage,
  options: SilhouetteOptions & RevolveOptions & EncodeOptions = {},
): PhotoToGlbResult {
  const silhouette = extractSilhouette(image, options);
  const mesh = revolveSilhouette(image, silhouette, options);
  return { silhouette, mesh, glb: encodeGlb(mesh, options), triangles: mesh.indices.length / 3 };
}
