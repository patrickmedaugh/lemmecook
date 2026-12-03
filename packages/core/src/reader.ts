// The IngredientReader contract. Both the on-device reader (packages/vision)
// and the cloud reader (apps/web client for /api/scan) implement it, so the
// app can switch readers with one setting. Types only.
import type { DetectedIngredient } from './types.js';

/** A photo already resized in the browser: JPEG, longest edge <= MAX_PHOTO_EDGE. */
export interface ResizedPhoto {
  bytes: Uint8Array;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
}

export type ReaderId = 'on-device' | 'cloud' | 'fake';

export interface ReadProgress {
  stage: 'downloading' | 'loading' | 'reading';
  /** Bytes downloaded so far (model download, first run only). */
  loadedBytes?: number;
  totalBytes?: number;
}

export interface ReaderResult {
  items: DetectedIngredient[];
  /** Photo-in to list-out time, excluding the one-time model download. */
  ms: number;
  readerId: ReaderId;
  /** e.g. "LFM2.5-VL-1.6B q4 (webgpu)" or "gemini-2.5-flash". */
  model: string;
}

/** Structural stand-in for AbortSignal (core has no DOM types); a real AbortSignal fits. */
export interface AbortSignalLike {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void): void;
}

export interface ReadOptions {
  signal?: AbortSignalLike;
  onProgress?: (progress: ReadProgress) => void;
}

export interface IngredientReader {
  readonly id: ReaderId;
  /** Plain-language name for the UI. */
  readonly label: string;
  /** True for the cloud reader: the UI must show the Google privacy note first. */
  readonly sendsPhotoOffDevice: boolean;
  read(photo: ResizedPhoto, options?: ReadOptions): Promise<ReaderResult>;
}
