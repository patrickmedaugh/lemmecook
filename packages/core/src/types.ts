// Shared data shapes for LemmeCook. Types only — no behaviour.
// Owned by the architect; changes go through the tech plan / DECISIONS.md.

/** Where an item on the ingredient list came from. */
export type IngredientSource = 'typed' | 'on-device' | 'cloud';

/** One item on the user's editable ingredient list (S-00-3). */
export interface Ingredient {
  /** Stable id within the list. Created by the caller (UI), never by core (no randomness in core). */
  id: string;
  /** Canonical name after normalization, e.g. "green onion" for "scallions". */
  name: string;
  /** What the user typed or the reader said, before normalization. */
  rawName?: string;
  /** Rough, human amount: "2", "about 6", "half a bag". Free text. */
  amount?: string;
  /** 0..1 from a photo reader. Undefined for typed items. */
  confidence?: number;
  source: IngredientSource;
}

/** What a photo reader returns per item (the IngredientReader contract). */
export interface DetectedIngredient {
  name: string;
  amount?: string;
  /** 0..1. Below LOW_CONFIDENCE the UI shows "check this". */
  confidence: number;
}

/** Items below this confidence are marked "check this" in the list. */
export const LOW_CONFIDENCE = 0.6;

/** Diets offered in Sprint 0 (proposal S-00-4). Keto, halal, kosher-style, low-FODMAP come in Sprint 1. */
export const DIET_IDS = [
  'vegetarian',
  'vegan',
  'pescatarian',
  'gluten-free',
  'dairy-free',
  'nut-free',
  'peanut-free',
  'egg-free',
  'shellfish-free',
  'soy-free',
] as const;
export type DietId = (typeof DIET_IDS)[number];

/** The user's diet settings, saved in the browser (localStorage). */
export interface DietProfile {
  diets: DietId[];
  /** Custom "never use" items, e.g. ["cilantro"]. Normalized by core before checking. */
  avoid: string[];
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface RecipeIngredient {
  /** Plain ingredient name, e.g. "green onion". */
  name: string;
  /** Human quantity, e.g. "2 tbsp", "1 cup". */
  quantity?: string;
  optional?: boolean;
}

/** A recipe after schema validation (packages/ai) — not yet diet-checked. */
export interface Recipe {
  /** Stable id: slug of the title (deterministic). */
  id: string;
  title: string;
  summary?: string;
  timeMinutes: number;
  difficulty: Difficulty;
  servings: number;
  ingredients: RecipeIngredient[];
  /** Numbered in the UI; plain sentences here. */
  steps: string[];
  /** Diet/occasion/season tags. Occasion/season are Sprint 1. */
  tags: string[];
}

export type DietRule = DietId | 'avoid' | 'unknown-with-allergy';

export interface DietViolation {
  /** The recipe or list ingredient that broke the rule. */
  ingredient: string;
  rule: DietRule;
  /** Plain-language reason for the UI, e.g. "skipped — you're vegan". */
  message: string;
}

/** Result of packages/core checkRecipe / checkIngredient. ok=false means never show it. */
export interface DietCheckResult {
  ok: boolean;
  violations: DietViolation[];
}

export type MatchGroup = 'make-now' | 'missing-1' | 'missing-2';

/** A recipe that passed the diet check, grouped and annotated by core matching. */
export interface RankedRecipe {
  recipe: Recipe;
  group: MatchGroup;
  /** Ingredients not on the list and not a kept staple (0, 1 or 2 items). */
  missing: string[];
  /** List ingredients the recipe uses ("uses your: …"). */
  uses: string[];
}

/** Bake-off score for one photo or a whole set (S-00-2). Fractions 0..1. */
export interface ReaderScore {
  found: number;
  wrong: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
}
