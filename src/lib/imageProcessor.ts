import type { ProcessedPhoto } from '../types';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB raw input
export const MAX_OUTPUT_BYTES = 1.5 * 1024 * 1024; // 1.5 MB compressed upload
export const MAX_IMAGE_DIMENSION = 1200;

export function validateImageFile(file: File): string | null {
  if (!file.type || !ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Please choose a photo file (JPG, PNG, WebP, or GIF).';
  }
  if (file.size <= 0) {
    return 'That file looks empty. Please pick another photo.';
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    return 'That photo is larger than 15 MB. Please choose a smaller photo.';
  }
  return null;
}

export function computeResizedDimensions(
  width: number,
  height: number,
  maxDim: number = MAX_IMAGE_DIMENSION
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxDim, height: maxDim };
  }
  if (width <= maxDim && height <= maxDim) {
    return { width, height };
  }
  const ratio = width / height;
  if (width >= height) {
    return {
      width: maxDim,
      height: Math.max(1, Math.round(maxDim / ratio)),
    };
  }
  return {
    width: Math.max(1, Math.round(maxDim * ratio)),
    height: maxDim,
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read that image. Try another photo.'));
    };
    img.src = objectUrl;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to process photo on this device.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Resizes an image on the user's device and re-encodes it through Canvas,
 * which strips EXIF metadata (including GPS location and device info).
 */
export async function shrinkAndStripPhoto(
  file: File,
  onProgress?: (label: string) => void
): Promise<ProcessedPhoto> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  onProgress?.('Reading photo…');
  const img = await loadImageFromFile(file);

  const target = computeResizedDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height);
  onProgress?.('Shrinking & removing location info…');

  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize image processor.');
  }

  // Fill white background in case PNG/GIF has transparent pixels before JPEG export
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(img, 0, 0, target.width, target.height);

  let quality = 0.85;
  let blob = await canvasToJpegBlob(canvas, quality);

  // Step down quality if still above output cap
  while (blob.size > MAX_OUTPUT_BYTES && quality > 0.45) {
    quality -= 0.12;
    blob = await canvasToJpegBlob(canvas, quality);
  }

  if (blob.size > MAX_OUTPUT_BYTES) {
    throw new Error('Photo is still too large after shrinking. Please pick another photo.');
  }

  const randomFilename = `${crypto.randomUUID()}.jpg`;
  const previewUrl = URL.createObjectURL(blob);

  return {
    blob,
    previewUrl,
    randomFilename,
    width: target.width,
    height: target.height,
    sizeBytes: blob.size,
  };
}
