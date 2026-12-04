// Browser client for our own api/ routes. Only text goes to /api/recipes; only
// the resized JPEG goes to /api/scan. The passcode travels in a header.
import {
  PASSCODE_HEADER,
  type ApiError,
  type ApiErrorCode,
  type IngredientReader,
  type ReaderResult,
  type RecipesRequest,
  type RecipesResponse,
  type ScanRequest,
  type ScanResponse,
} from '@lemmecook/core';
import { toBase64 } from './resizePhoto';

export type UiErrorCode = ApiErrorCode | 'network' | 'timeout' | 'reader_failed';

export interface UiError {
  code: UiErrorCode;
  message: string;
}

/** Plain-language fallbacks when the server didn't send a message. */
const MESSAGES: Record<UiErrorCode, string> = {
  bad_request: 'Something in that request looked wrong. Please try again.',
  bad_passcode: 'That passcode is not right.',
  not_configured: 'The app passcode has not been set up yet.',
  rate_limited: 'Too many tries in a short time. Please wait a few minutes.',
  daily_cap: "Today's free AI limit is used up. You can still type ingredients; try again tomorrow.",
  ai_unavailable: "The AI didn't answer. Please try again in a minute.",
  ai_invalid: 'The AI sent back something we could not use. Please try again.',
  not_implemented: 'This part is not built yet.',
  network: "Couldn't reach LemmeCook. Check your connection and try again.",
  timeout: 'That took too long. Check your connection and try again.',
  reader_failed: "Couldn't read that photo. Try another one, or type what you have.",
};

export class ApiCallError extends Error {
  readonly code: UiErrorCode;
  constructor(code: UiErrorCode, message?: string) {
    super(message ?? MESSAGES[code]);
    this.code = code;
  }
  toUi(): UiError {
    return { code: this.code, message: this.message };
  }
}

export function toUiError(err: unknown, fallback: UiErrorCode = 'network'): UiError {
  if (err instanceof ApiCallError) return err.toUi();
  return { code: fallback, message: MESSAGES[fallback] };
}

const TIMEOUT_MS = 60_000;

async function post(path: string, passcode: string, body?: unknown, signal?: AbortSignal): Promise<Response> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [PASSCODE_HEADER]: passcode },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: combined,
    });
  } catch {
    throw new ApiCallError(timeout.aborted ? 'timeout' : 'network');
  }
  if (response.ok) return response;
  let parsed: Partial<ApiError> | undefined;
  try {
    parsed = (await response.json()) as Partial<ApiError>;
  } catch {
    parsed = undefined;
  }
  const code = parsed?.error?.code;
  if (code && code in MESSAGES) throw new ApiCallError(code, parsed?.error?.message || undefined);
  throw new ApiCallError(response.status === 401 ? 'bad_passcode' : 'ai_unavailable');
}

/** Resolves true if the passcode is right; throws ApiCallError for anything other than "wrong". */
export async function checkPasscode(passcode: string): Promise<boolean> {
  try {
    await post('/api/passcode', passcode);
    return true;
  } catch (err) {
    if (err instanceof ApiCallError && err.code === 'bad_passcode') return false;
    throw err;
  }
}

/** Text only: the body is exactly RecipesRequest (the server rejects anything else). */
export async function fetchRecipes(
  passcode: string,
  request: RecipesRequest,
  signal?: AbortSignal,
): Promise<RecipesResponse> {
  const body: RecipesRequest = {
    ingredients: request.ingredients,
    staples: request.staples,
    diet: { diets: request.diet.diets, avoid: request.diet.avoid },
    exclude: request.exclude,
  };
  const response = await post('/api/recipes', passcode, body, signal);
  return (await response.json()) as RecipesResponse;
}

/** The cloud reader: Gemini behind /api/scan. The UI shows the Google privacy note before using it. */
export function createCloudReader(getPasscode: () => string | null): IngredientReader {
  return {
    id: 'cloud',
    label: 'Gemini (cloud)',
    sendsPhotoOffDevice: true,
    async read(photo, options): Promise<ReaderResult> {
      const passcode = getPasscode();
      if (!passcode) throw new ApiCallError('bad_passcode');
      options?.onProgress?.({ stage: 'reading' });
      const started = performance.now();
      const body: ScanRequest = { image: { mimeType: 'image/jpeg', base64: toBase64(photo.bytes) } };
      const response = await post('/api/scan', passcode, body, options?.signal as AbortSignal | undefined);
      const data = (await response.json()) as ScanResponse;
      return {
        items: data.items,
        ms: Math.round(performance.now() - started),
        readerId: 'cloud',
        model: data.model,
      };
    },
  };
}
