// Route handlers built from injected dependencies so they can be unit-tested
// and mounted in the Vite dev server (fake-AI mode) without Vercel.
// Never log request bodies: they can contain photos.
import type { RecipesRequest, RecipesResponse, ScanRequest, ScanResponse } from '@lemmecook/core';
import type { GuardedRoute, QuotaGuard } from './guard.js';
import { apiError, json, readJson, readPasscode, visitorId } from './http.js';
import { parseRecipesRequest, parseScanRequest } from './validate.js';

export interface ApiDeps {
  guard: QuotaGuard;
  /** packages/ai cloud reader. Undefined until wired (returns 501). */
  scan?: (request: ScanRequest) => Promise<ScanResponse>;
  /** packages/ai recipe writer + packages/core checks. Undefined until wired (returns 501). */
  recipes?: (request: RecipesRequest) => Promise<RecipesResponse>;
}

export type Handler = (request: Request) => Promise<Response>;

const GUARD_MESSAGES = {
  not_configured: 'The app passcode has not been set up yet.',
  bad_passcode: 'That passcode is not right.',
  rate_limited: 'Too many tries in a short time. Please wait a few minutes.',
  daily_cap: "Today's free AI limit is used up. You can still type ingredients; try photos again tomorrow.",
} as const;

const AI_ERRORS = {
  // Google's own 429 can be a per-minute limit, not only the daily one.
  quota: {
    status: 429,
    code: 'daily_cap',
    message: "Google's free AI limit is reached for now. You can still type ingredients; try again in a few minutes or tomorrow.",
  },
  unavailable: { status: 503, code: 'ai_unavailable', message: "The AI didn't answer. Please try again in a minute." },
  bad_response: { status: 502, code: 'ai_invalid', message: 'The AI sent back something we could not use. Please try again.' },
} as const;

/**
 * Turns a packages/ai failure (GeminiError, matched by its `kind`) into a
 * plain-language API error. Nothing from the request is echoed or logged.
 */
export function aiErrorResponse(err: unknown): Response {
  const kind = typeof err === 'object' && err !== null && 'kind' in err ? (err as { kind: unknown }).kind : undefined;
  const mapped =
    kind === 'quota' || kind === 'unavailable' || kind === 'bad_response' ? AI_ERRORS[kind] : AI_ERRORS.unavailable;
  return apiError(mapped.status, mapped.code, mapped.message);
}

async function callAi<T>(call: () => Promise<T>): Promise<Response> {
  try {
    return json(200, await call());
  } catch (err) {
    return aiErrorResponse(err);
  }
}

function guarded(deps: ApiDeps, route: GuardedRoute, inner: Handler): Handler {
  return async (request) => {
    if (request.method !== 'POST') return apiError(405, 'bad_request', 'Use POST.');
    const result = deps.guard.check(route, visitorId(request), readPasscode(request));
    if (!result.ok) {
      return apiError(result.status, result.code, GUARD_MESSAGES[result.code], result.retryAfterSec);
    }
    return inner(request);
  };
}

export function createPasscodeHandler(deps: ApiDeps): Handler {
  return guarded(deps, 'passcode', async () => json(204, null));
}

export function createScanHandler(deps: ApiDeps): Handler {
  return guarded(deps, 'scan', async (request) => {
    const body = parseScanRequest(await readJson(request));
    if (!body) return apiError(400, 'bad_request', 'Send one JPEG photo.');
    const scan = deps.scan;
    if (!scan) return apiError(501, 'not_implemented', 'Photo reading is not built yet.');
    return callAi(() => scan(body));
  });
}

export function createRecipesHandler(deps: ApiDeps): Handler {
  return guarded(deps, 'recipes', async (request) => {
    const body = parseRecipesRequest(await readJson(request));
    if (!body) return apiError(400, 'bad_request', 'Send your ingredient list and diet settings only.');
    const recipes = deps.recipes;
    if (!recipes) return apiError(501, 'not_implemented', 'Recipes are not built yet.');
    return callAi(() => recipes(body));
  });
}

export function createRoutes(deps: ApiDeps): Record<string, Handler> {
  return {
    '/api/passcode': createPasscodeHandler(deps),
    '/api/scan': createScanHandler(deps),
    '/api/recipes': createRecipesHandler(deps),
  };
}
