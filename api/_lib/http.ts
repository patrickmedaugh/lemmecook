// Small helpers for Web-standard Request/Response handlers (Vercel Node runtime).
import { createHash } from 'node:crypto';
import { PASSCODE_HEADER, type ApiError, type ApiErrorCode } from '@lemmecook/core';

/** Vercel's request body limit is 4.5 MB; a 1600 px JPEG in base64 is well under 2 MB. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  });
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  retryAfterSec?: number,
): Response {
  const body: ApiError = { error: { code, message, ...(retryAfterSec ? { retryAfterSec } : {}) } };
  return json(status, body, retryAfterSec ? { 'retry-after': String(retryAfterSec) } : {});
}

export function readPasscode(request: Request): string | null {
  return request.headers.get(PASSCODE_HEADER);
}

/**
 * A hashed visitor id from the client IP (Vercel sets x-forwarded-for /
 * x-real-ip). The raw IP is never stored or logged.
 */
export function visitorId(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = forwarded || request.headers.get('x-real-ip') || 'unknown';
  return createHash('sha256').update(`lemmecook:${ip}`).digest('hex').slice(0, 32);
}

/** Reads a JSON body with a size limit. Returns undefined if missing, too big or not JSON. */
export async function readJson(request: Request, maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > maxBytes) return undefined;
  const text = await request.text();
  if (text.length === 0 || text.length > maxBytes) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
