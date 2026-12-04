import { CaptureError, type RgbaImage } from './types.js';

export interface FileToRgbaOptions {
  /** Largest side after downscaling. Default 512. */
  maxSide?: number;
  /** Largest accepted file size in bytes. Default 15 MB. */
  maxBytes?: number;
}

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;

/**
 * Browser only. Validates a user file, decodes it locally and returns RGBA pixels,
 * downscaled so the largest side is at most `maxSide`. Transparent areas become white.
 * Nothing leaves the browser.
 */
export async function fileToRgba(file: Blob & { name?: string }, options: FileToRgbaOptions = {}): Promise<RgbaImage> {
  const maxSide = options.maxSide ?? 512;
  const maxBytes = options.maxBytes ?? 15 * 1024 * 1024;
  const isImage = file.type ? file.type.startsWith('image/') : IMAGE_EXT.test(file.name ?? '');
  if (!isImage) throw new CaptureError('file-type', 'That file is not an image. Choose a JPG or PNG photo.');
  if (file.size > maxBytes) {
    throw new CaptureError('file-size', `The photo is larger than ${Math.round(maxBytes / 1024 / 1024)} MB. Use a smaller photo.`);
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new CaptureError('decode-failed', 'The photo could not be opened. Try a JPG or PNG file.');
  }
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new CaptureError('decode-failed', 'This browser cannot read image pixels.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const { data } = ctx.getImageData(0, 0, width, height);
    return { width, height, data };
  } finally {
    bitmap.close();
  }
}

/** Browser only. Starts a download of GLB bytes. */
export function downloadGlb(glb: Uint8Array, filename: string): void {
  const copy = new Uint8Array(glb); // detach from any larger buffer
  const url = URL.createObjectURL(new Blob([copy], { type: 'model/gltf-binary' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.glb') ? filename : `${filename}.glb`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
