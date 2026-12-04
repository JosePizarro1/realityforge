import { CaptureError, type RgbaImage, type Silhouette, type SilhouetteRow } from './types.js';

export const MIN_SIDE = 32;
export const MAX_SIDE = 4096;
/** Minimum number of rows in the silhouette. */
export const MIN_ROWS = 18;
/** Minimum foreground pixels for a row to count. */
const MIN_ROW_PIXELS = 8;

export interface SilhouetteOptions {
  /** RGB distance from the background above which a pixel is foreground. Default 58. */
  threshold?: number;
}

/** Throws `invalid-image` unless the buffer is a well-formed RGBA image within size limits. */
export function validateImage(image: RgbaImage): void {
  const { width, height, data } = image ?? ({} as RgbaImage);
  const ok =
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= MIN_SIDE &&
    height >= MIN_SIDE &&
    width <= MAX_SIDE &&
    height <= MAX_SIDE &&
    data != null &&
    data.length === width * height * 4;
  if (!ok) {
    throw new CaptureError(
      'invalid-image',
      `The image must be RGBA pixels between ${MIN_SIDE} and ${MAX_SIDE} px per side.`,
    );
  }
}

/**
 * Finds the object's outline row by row. Assumes one object on a plain background
 * that contrasts with it, with a margin around the object.
 */
export function extractSilhouette(image: RgbaImage, options: SilhouetteOptions = {}): Silhouette {
  validateImage(image);
  const { width, height, data } = image;
  const threshold = options.threshold ?? 58;
  const at = (x: number, y: number) => (y * width + x) * 4;
  const corners = [at(2, 2), at(width - 3, 2), at(2, height - 3), at(width - 3, height - 3)];
  const background = [0, 1, 2].map((c) => corners.reduce((s, i) => s + data[i + c]!, 0) / 4) as [
    number,
    number,
    number,
  ];

  // Foreground rows: enough pixels, and they fill at least half of their span.
  const rows: Array<SilhouetteRow | null> = [];
  for (let y = 1; y < height - 1; y++) {
    let left = width;
    let right = -1;
    let count = 0;
    for (let x = 1; x < width - 1; x++) {
      const i = at(x, y);
      const d = Math.hypot(data[i]! - background[0], data[i + 1]! - background[1], data[i + 2]! - background[2]);
      if (d > threshold) {
        if (x < left) left = x;
        right = x;
        count++;
      }
    }
    rows.push(count >= MIN_ROW_PIXELS && count >= (right - left + 1) * 0.5 ? { y, left, right } : null);
  }

  // Longest run of consecutive foreground rows.
  let best: SilhouetteRow[] = [];
  let run: SilhouetteRow[] = [];
  for (const row of [...rows, null]) {
    if (row) run.push(row);
    else {
      if (run.length > best.length) best = run;
      run = [];
    }
  }

  if (best.length === 0) {
    throw new CaptureError(
      'no-silhouette',
      'No object found. Use a photo of one round object on a plain background that contrasts with it.',
    );
  }
  const touches =
    best[0]!.y <= 1 || best[best.length - 1]!.y >= height - 2 || best.some((r) => r.left <= 1 || r.right >= width - 2);
  if (touches) {
    throw new CaptureError(
      'touches-edge',
      'The object touches the edge of the photo. Leave some plain background around it.',
    );
  }
  if (best.length < MIN_ROWS) {
    throw new CaptureError('too-small', 'The object is too small in the photo. Move closer or crop the photo.');
  }
  return { rows: best, background };
}
