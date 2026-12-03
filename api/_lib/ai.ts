// Glue between the api handlers and packages/ai. Recipes come back from
// writeRecipes only after packages/core's schema check, diet check and
// matching (matchRecipes); scan items only after validateDetectedItems.
import {
  DEFAULT_GEMINI_MODEL,
  GeminiError,
  createRestTransport,
  scanPhoto,
  writeRecipes,
  type GeminiTransport,
} from '@lemmecook/ai';
import type { ApiDeps } from './handlers.js';

/** A transport that always fails: used when GEMINI_API_KEY isn't set (503, no call to Google). */
export const MISSING_KEY_TRANSPORT: GeminiTransport = {
  async generate() {
    throw new GeminiError('unavailable', 'GEMINI_API_KEY is not set on the server.');
  },
};

export function geminiModel(env: Record<string, string | undefined>): string {
  return env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

/** Real Gemini when a key is set; otherwise every AI call answers "unavailable". The key never leaves the server. */
export function geminiTransportFromEnv(env: Record<string, string | undefined>): GeminiTransport {
  const apiKey = env.GEMINI_API_KEY?.trim();
  return apiKey ? createRestTransport({ apiKey }) : MISSING_KEY_TRANSPORT;
}

/** scan/recipes deps for the handlers. `recipesTransport` may pick per request (fake mode). */
export function aiDeps(
  scanTransport: GeminiTransport,
  recipesTransport: GeminiTransport | ((exclude: readonly string[]) => GeminiTransport),
  model: string,
): Pick<ApiDeps, 'scan' | 'recipes'> {
  return {
    scan: (request) => scanPhoto(scanTransport, request, { model }),
    recipes: (request) =>
      writeRecipes(
        typeof recipesTransport === 'function' ? recipesTransport(request.exclude) : recipesTransport,
        request,
        { model },
      ),
  };
}
