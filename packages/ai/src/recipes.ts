// Recipe writer: typed ingredient list + diet -> recipes that passed our own
// checks. Order of trust: schema validation -> drop already-shown ->
// packages/core matchRecipes (diet check, recomputed "missing", >2 missing
// dropped). Nothing reaches the caller without passing all three.
import { matchRecipes, type RecipesRequest, type RecipesResponse } from '@lemmecook/core';
import { generateValidated, parseRecipesText } from './parse.js';
import { RECIPES_SYSTEM_PROMPT, buildRecipesPrompt } from './prompts.js';
import { RECIPES_RESPONSE_SCHEMA } from './schemas.js';
import { DEFAULT_GEMINI_MODEL, type GeminiTransport } from './types.js';

/** The UI shows 6–10 recipes. */
export const MAX_RECIPES_SHOWN = 10;

export interface RecipesOptions {
  model?: string;
}

export async function writeRecipes(
  transport: GeminiTransport,
  request: RecipesRequest,
  options: RecipesOptions = {},
): Promise<RecipesResponse> {
  const model = options.model || DEFAULT_GEMINI_MODEL;
  const { value } = await generateValidated(
    transport,
    {
      task: 'recipes',
      model,
      systemInstruction: RECIPES_SYSTEM_PROMPT,
      parts: [{ text: buildRecipesPrompt(request) }],
      responseSchema: RECIPES_RESPONSE_SCHEMA,
      temperature: 0.9,
      maxOutputTokens: 8192,
    },
    parseRecipesText,
  );
  const excluded = new Set(request.exclude);
  const fresh = value.recipes.filter((r) => !excluded.has(r.id));
  const { ranked, dropped } = matchRecipes(fresh, request.ingredients, request.staples, request.diet);
  return {
    recipes: ranked.slice(0, MAX_RECIPES_SHOWN),
    dropped: value.invalid + dropped.length,
    model,
  };
}
