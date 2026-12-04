// packages/ai — Gemini free tier (server-side only). Turns model calls into
// validated data: every response is parsed and schema-checked (retry once,
// then give up), and recipes are only returned after packages/core's diet
// check and matching. See docs/sprints/sprint-00-tech-plan.md.

export { DEFAULT_GEMINI_MODEL, GeminiError, type GeminiErrorKind, type GeminiRequest, type GeminiTask, type GeminiTransport } from './types.js';
export { createRestTransport, createFixtureTransport, type RestTransportOptions } from './transport.js';
export { PROMPT_VERSION, SCAN_SYSTEM_PROMPT, RECIPES_SYSTEM_PROMPT, buildScanParts, buildRecipesPrompt, DIET_PROMPT_RULES } from './prompts.js';
export { SCAN_RESPONSE_SCHEMA, RECIPES_RESPONSE_SCHEMA } from './schemas.js';
export { generateValidated, parseScanText, parseRecipesText, type ParsedRecipes } from './parse.js';
export { scanPhoto, type ScanOptions } from './scan.js';
export { writeRecipes, MAX_RECIPES_SHOWN, type RecipesOptions } from './recipes.js';
