// Parse + validate model text. Invalid -> retry once -> give up.
import { extractJson, validateDetectedItems, validateRecipe, type DetectedIngredient, type Recipe } from '@lemmecook/core';
import { GeminiError, type GeminiRequest, type GeminiTransport } from './types.js';

/** Scan text -> items, or undefined if the response isn't usable. */
export function parseScanText(text: string): DetectedIngredient[] | undefined {
  return validateDetectedItems(extractJson(text));
}

export interface ParsedRecipes {
  recipes: Recipe[];
  /** Recipes in the response that failed the schema (dropped). */
  invalid: number;
}

/**
 * Recipe text -> schema-valid recipes. Undefined (= retry) when the response
 * isn't `{recipes: [...]}` or has no valid recipe at all.
 */
export function parseRecipesText(text: string): ParsedRecipes | undefined {
  const value = extractJson(text);
  const list: unknown =
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>).recipes
      : undefined;
  if (!Array.isArray(list)) return undefined;
  const recipes: Recipe[] = [];
  let invalid = 0;
  for (const raw of list) {
    const result = validateRecipe(raw);
    if (result.ok) recipes.push(result.value);
    else invalid += 1;
  }
  if (recipes.length === 0) return undefined;
  return { recipes, invalid };
}

/**
 * Call the model and validate. One retry on an unusable response; transport
 * errors (quota, network) are not retried, to protect the free quota.
 */
export async function generateValidated<T>(
  transport: GeminiTransport,
  request: GeminiRequest,
  parse: (text: string) => T | undefined,
): Promise<{ value: T; attempts: number }> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const text = await transport.generate(request);
    const value = parse(text);
    if (value !== undefined) return { value, attempts: attempt };
  }
  throw new GeminiError('bad_response', 'The AI sent back something we could not use, twice.');
}
