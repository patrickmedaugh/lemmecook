// Pure maths for browser-side photo resizing. The canvas part lives in apps/web.

/** Longest edge of any photo we send or analyse (CLAUDE.md §2). */
export const MAX_PHOTO_EDGE = 1600;
/** JPEG quality used when re-encoding in the browser. */
export const PHOTO_JPEG_QUALITY = 0.85;

export interface Size {
  width: number;
  height: number;
}

/** Scale (width, height) down so the longest edge is <= maxEdge. Never scales up. */
export function fitWithin(width: number, height: number, maxEdge: number = MAX_PHOTO_EDGE): Size {
  if (!(width > 0) || !(height > 0) || !(maxEdge > 0)) {
    throw new RangeError('fitWithin: width, height and maxEdge must be positive');
  }
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width: Math.round(width), height: Math.round(height) };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.min(maxEdge, Math.round(width * scale))),
    height: Math.max(1, Math.min(maxEdge, Math.round(height * scale))),
  };
}
