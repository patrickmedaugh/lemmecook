// HTTP contract between apps/web and api/. Types only.
import type { DetectedIngredient, DietProfile, RankedRecipe } from './types.js';

/** Header carrying the passcode the owner set in Vercel (APP_PASSCODE). */
export const PASSCODE_HEADER = 'x-lemmecook-passcode';

/** POST /api/passcode — body ignored; 204 if the header passcode is right, 401 if not. */

/** POST /api/scan — cloud reader. Photo is resized in the browser first. */
export interface ScanRequest {
  image: { mimeType: 'image/jpeg'; base64: string };
}
export interface ScanResponse {
  items: DetectedIngredient[];
  model: string;
  ms: number;
}

/**
 * POST /api/recipes — text only. The server rejects any extra field (e.g. an
 * image), so photos can never ride along with a recipe request.
 */
export interface RecipesRequest {
  /** Canonical ingredient names from the list (diet-clashing items already removed by the UI via core). */
  ingredients: string[];
  /** Staples the user kept ticked. */
  staples: string[];
  diet: DietProfile;
  /** Recipe ids already shown, for "More ideas". */
  exclude: string[];
}
export interface RecipesResponse {
  recipes: RankedRecipe[];
  /** How many AI recipes were dropped by the core diet/schema checks (for logs/QA, not the owner). */
  dropped: number;
  model: string;
}

export type ApiErrorCode =
  | 'bad_request'
  | 'bad_passcode'
  | 'not_configured'
  | 'rate_limited'
  | 'daily_cap'
  | 'ai_unavailable'
  | 'ai_invalid'
  | 'not_implemented';

export interface ApiError {
  error: { code: ApiErrorCode; message: string; retryAfterSec?: number };
}
