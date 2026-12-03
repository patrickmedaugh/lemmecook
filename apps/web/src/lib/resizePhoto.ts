// Browser-side photo resizing (CLAUDE.md §2): longest edge <= 1600 px, JPEG.
// Runs before any reader sees the photo — on-device or cloud. The original
// file is never kept or uploaded. Size maths lives in packages/core.
import { MAX_PHOTO_EDGE, PHOTO_JPEG_QUALITY, fitWithin, type ResizedPhoto } from '@lemmecook/core';

export async function resizePhoto(file: Blob, maxEdge = MAX_PHOTO_EDGE): Promise<ResizedPhoto> {
  // 'from-image' applies EXIF rotation so phone photos aren't sideways.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxEdge);
    const blob = await drawToJpeg(bitmap, width, height);
    return { bytes: new Uint8Array(await blob.arrayBuffer()), mimeType: 'image/jpeg', width, height };
  } finally {
    bitmap.close();
  }
}

async function drawToJpeg(bitmap: ImageBitmap, width: number, height: number): Promise<Blob> {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not available');
    ctx.drawImage(bitmap, 0, 0, width, height);
    return canvas.convertToBlob({ type: 'image/jpeg', quality: PHOTO_JPEG_QUALITY });
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not available');
  ctx.drawImage(bitmap, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode photo'))),
      'image/jpeg',
      PHOTO_JPEG_QUALITY,
    ),
  );
}

/** Base64 for the /api/scan JSON body (cloud reader only). */
export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
