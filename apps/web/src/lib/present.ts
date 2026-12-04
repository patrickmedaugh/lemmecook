// Presentation helpers: turn core's answers into what a row or request shows.
// Every judgement (diet clash, "unsure", staple list) is made by packages/core.
import type { DietProfile, Ingredient, RecipesRequest } from '@lemmecook/core';
import { DEFAULT_STAPLES, checkIngredient, needsCheck } from './food';

export interface IngredientStatus {
  /** Core's reason, e.g. "skipped — you're vegan". Undefined if it fits the diet. */
  skipped?: string;
  checkThis: boolean;
}

export function ingredientStatus(item: Ingredient, diet: DietProfile): IngredientStatus {
  const check = checkIngredient(item.name, diet);
  return {
    skipped: check.ok ? undefined : (check.violations[0]?.message ?? 'skipped — not in your diet'),
    checkThis: needsCheck(item),
  };
}

export function keptStaples(staplesOff: string[]): string[] {
  return DEFAULT_STAPLES.filter((s) => !staplesOff.includes(s));
}

/** The text-only body for /api/recipes. Diet-clashing list items are left out (core decides which). */
export function buildRecipesRequest(
  ingredients: Ingredient[],
  staplesOff: string[],
  diet: DietProfile,
  exclude: string[],
): RecipesRequest {
  const names = ingredients.filter((i) => checkIngredient(i.name, diet).ok).map((i) => i.name);
  return {
    ingredients: [...new Set(names)],
    staples: keptStaples(staplesOff),
    diet: { diets: [...diet.diets], avoid: [...diet.avoid] },
    exclude: [...exclude],
  };
}

export const SOURCE_LABEL: Record<Ingredient['source'], string> = {
  typed: 'typed',
  'on-device': 'from photo',
  cloud: 'from photo (Gemini)',
};

export const DIFFICULTY: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Harder' };
