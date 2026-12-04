/** RGBA pixels, row-major, 4 bytes per pixel (as in `ImageData`). */
export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array;
}

export interface SilhouetteRow {
  /** Image row. */
  y: number;
  /** Leftmost and rightmost foreground pixel (inclusive). */
  left: number;
  right: number;
}

export interface Silhouette {
  /** Consecutive rows, top to bottom. */
  rows: SilhouetteRow[];
  /** Average color of the four corners, used as the background. */
  background: [number, number, number];
}

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  /** Linear RGB, 3 floats per vertex. */
  colors: Float32Array;
  indices: Uint16Array | Uint32Array;
}

export type CaptureErrorCode =
  | 'invalid-image'
  | 'no-silhouette'
  | 'touches-edge'
  | 'too-small'
  | 'file-type'
  | 'file-size'
  | 'decode-failed';

/** Every expected failure of the capture pipeline. `message` is meant for the user. */
export class CaptureError extends Error {
  readonly code: CaptureErrorCode;
  constructor(code: CaptureErrorCode, message: string) {
    super(message);
    this.name = 'CaptureError';
    this.code = code;
  }
}
