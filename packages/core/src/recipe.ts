// Recipe schema validation: turns untrusted data (an AI response) into a
// Recipe, or explains why not. Pure. Diet checks are separate (checkRecipe).
import { slugify } from './text.js';
import type { Difficulty, Recipe, RecipeIngredient } from './types.js';

export type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export const RECIPE_LIMITS = {
  titleMax: 100,
  summaryMax: 300,
  timeMin: 1,
  timeMax: 300,
  servingsMin: 1,
  servingsMax: 12,
  ingredientsMin: 1,
  ingredientsMax: 30,
  ingredientNameMax: 60,
  quantityMax: 40,
  stepsMin: 1,
  stepsMax: 15,
  stepMax: 600,
  tagsMax: 12,
  tagMax: 30,
} as const;

const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function text(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.replace(/\s+/g, ' ').trim();
  return t.length > 0 && t.length <= max ? t : undefined;
}

function intIn(v: unknown, min: number, max: number): number | undefined {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : undefined;
}

/**
 * Validate one recipe against the strict schema. Unknown fields (like the
 * AI's own "missing" list) are ignored: core recomputes what's missing.
 */
export function validateRecipe(value: unknown): Validation<Recipe> {
  const L = RECIPE_LIMITS;
  const errors: string[] = [];
  if (!isObject(value)) return { ok: false, errors: ['recipe is not an object'] };

  const title = text(value.title, L.titleMax);
  if (!title) errors.push('title missing or too long');
  let summary: string | undefined;
  if (value.summary !== undefined && value.summary !== null && value.summary !== '') {
    summary = text(value.summary, L.summaryMax);
    if (!summary) errors.push('summary not a short string');
  }
  const timeMinutes = intIn(value.timeMinutes, L.timeMin, L.timeMax);
  if (timeMinutes === undefined) errors.push(`timeMinutes must be a whole number ${L.timeMin}-${L.timeMax}`);
  const difficulty = DIFFICULTIES.find((d) => d === value.difficulty);
  if (!difficulty) errors.push('difficulty must be easy, medium or hard');
  const servings = intIn(value.servings, L.servingsMin, L.servingsMax);
  if (servings === undefined) errors.push(`servings must be a whole number ${L.servingsMin}-${L.servingsMax}`);

  const ingredients: RecipeIngredient[] = [];
  if (!Array.isArray(value.ingredients) || value.ingredients.length < L.ingredientsMin || value.ingredients.length > L.ingredientsMax) {
    errors.push(`ingredients must be a list of ${L.ingredientsMin}-${L.ingredientsMax}`);
  } else {
    value.ingredients.forEach((raw: unknown, i) => {
      if (!isObject(raw)) {
        errors.push(`ingredient ${i + 1} is not an object`);
        return;
      }
      const name = text(raw.name, L.ingredientNameMax);
      if (!name) {
        errors.push(`ingredient ${i + 1} has no name`);
        return;
      }
      const ing: RecipeIngredient = { name };
      if (raw.quantity !== undefined && raw.quantity !== null && raw.quantity !== '') {
        const quantity = text(raw.quantity, L.quantityMax);
        if (!quantity) errors.push(`ingredient ${i + 1} quantity not a short string`);
        else ing.quantity = quantity;
      }
      if (raw.optional !== undefined && raw.optional !== null) {
        if (typeof raw.optional !== 'boolean') errors.push(`ingredient ${i + 1} optional must be true/false`);
        else if (raw.optional) ing.optional = true;
      }
      ingredients.push(ing);
    });
  }

  const steps: string[] = [];
  if (!Array.isArray(value.steps) || value.steps.length < L.stepsMin || value.steps.length > L.stepsMax) {
    errors.push(`steps must be a list of ${L.stepsMin}-${L.stepsMax}`);
  } else {
    value.steps.forEach((raw: unknown, i) => {
      const step = text(raw, L.stepMax);
      if (!step) errors.push(`step ${i + 1} is empty or too long`);
      else steps.push(step.replace(/^\d+[.)]\s*/, ''));
    });
  }

  const tags: string[] = [];
  if (value.tags !== undefined && value.tags !== null) {
    if (!Array.isArray(value.tags) || value.tags.length > L.tagsMax) errors.push('tags must be a short list');
    else {
      for (const raw of value.tags) {
        const tag = text(raw, L.tagMax);
        if (!tag) errors.push('tag is empty or too long');
        else if (!tags.includes(tag.toLowerCase())) tags.push(tag.toLowerCase());
      }
    }
  }

  if (errors.length > 0 || !title || timeMinutes === undefined || !difficulty || servings === undefined) {
    return { ok: false, errors };
  }
  const id = slugify(title);
  if (!id) return { ok: false, errors: ['title has no letters or numbers'] };
  return {
    ok: true,
    value: {
      id,
      title,
      ...(summary ? { summary } : {}),
      timeMinutes,
      difficulty,
      servings,
      ingredients,
      steps,
      tags,
    },
  };
}
