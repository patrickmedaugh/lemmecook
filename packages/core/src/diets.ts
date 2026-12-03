// Dietary rule tables and checks (S-00-4). These are safety rules: a recipe
// that fails is never shown (CLAUDE.md rule 6). Pure.
import type { FoodTag } from './ingredient-data.js';
import { analyzeName, ancestorsOf, groupsOf, normalizeName } from './names.js';
import { cleanName, singularizePhrase } from './text.js';
import type { DietCheckResult, DietId, DietProfile, DietViolation, Recipe } from './types.js';

/** For each diet, the ingredient families it excludes. */
export const DIET_RULES: Readonly<Record<DietId, readonly FoodTag[]>> = {
  vegetarian: ['meat', 'fish', 'shellfish', 'animal'],
  // Order = which reason is shown first (dairy before rennet for Parmesan).
  vegan: ['meat', 'fish', 'shellfish', 'dairy', 'egg', 'honey', 'animal'],
  pescatarian: ['meat', 'animal'],
  'gluten-free': ['gluten'],
  'dairy-free': ['dairy'],
  'nut-free': ['tree-nut', 'peanut'],
  'peanut-free': ['peanut'],
  'egg-free': ['egg'],
  'shellfish-free': ['shellfish'],
  'soy-free': ['soy'],
};

/** Plain names for the UI ("skipped — you're vegan"). */
export const DIET_LABELS: Readonly<Record<DietId, string>> = {
  vegetarian: 'vegetarian',
  vegan: 'vegan',
  pescatarian: 'pescatarian',
  'gluten-free': 'gluten-free',
  'dairy-free': 'dairy-free',
  'nut-free': 'nut-free',
  'peanut-free': 'peanut-free',
  'egg-free': 'egg-free',
  'shellfish-free': 'shellfish-free',
  'soy-free': 'soy-free',
};

/**
 * Diets that are (or are usually) allergies or intolerances. When any is
 * ticked, unknown ingredients are hidden, and the UI shows the "check labels" note.
 */
export const ALLERGY_DIETS: readonly DietId[] = [
  'gluten-free',
  'dairy-free',
  'nut-free',
  'peanut-free',
  'egg-free',
  'shellfish-free',
  'soy-free',
];

/** The reminder shown whenever an allergy is ticked (S-00-4). */
export const ALLERGY_NOTE =
  'Photo reading can be wrong, and recipes can’t know every brand. Always check the labels of what you use.';

export function hasAllergy(profile: DietProfile): boolean {
  return profile.diets.some((d) => ALLERGY_DIETS.includes(d));
}

/** Words in a "never use" list that mean a whole family. */
const TAG_WORDS: Record<string, FoodTag[]> = {
  meat: ['meat'],
  fish: ['fish'],
  shellfish: ['shellfish'],
  seafood: ['fish', 'shellfish'],
  dairy: ['dairy'],
  milk: ['dairy'],
  lactose: ['dairy'],
  egg: ['egg'],
  honey: ['honey'],
  gluten: ['gluten'],
  wheat: ['gluten'],
  nut: ['tree-nut', 'peanut'],
  'tree nut': ['tree-nut'],
  peanut: ['peanut'],
  soy: ['soy'],
  soya: ['soy'],
};

function containsPhrase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

function singularWords(s: string): string {
  return s
    .split(' ')
    .map((w) => singularizePhrase(w))
    .join(' ');
}

/** Does this ingredient hit a "never use" item? */
function matchesAvoid(name: string, avoid: string, tags: Set<FoodTag>): boolean {
  const avoidCanon = normalizeName(avoid);
  const avoidKey = singularWords(cleanName(avoidCanon));
  const avoidRawKey = singularWords(cleanName(avoid));
  if (!avoidKey) return false;
  const candidates = new Set<string>([
    ...ancestorsOf(name).map((n) => singularWords(cleanName(n))),
    ...groupsOf(name),
  ]);
  if (candidates.has(avoidKey) || candidates.has(avoidRawKey)) return true;
  const family = TAG_WORDS[avoidRawKey] ?? TAG_WORDS[avoidKey];
  if (family && family.some((t) => tags.has(t))) return true;
  const nameKey = singularWords(cleanName(name));
  const canonKey = singularWords(cleanName(normalizeName(name)));
  return (
    containsPhrase(nameKey, avoidRawKey) ||
    containsPhrase(nameKey, avoidKey) ||
    containsPhrase(canonKey, avoidKey)
  );
}

/**
 * Check one ingredient against a diet profile. ok=false means it must not be
 * used: the list greys it out, and any recipe containing it is never shown.
 */
export function checkIngredient(name: string, profile: DietProfile): DietCheckResult {
  const analysis = analyzeName(name);
  const violations: DietViolation[] = [];
  const label = name.trim();

  for (const diet of profile.diets) {
    const rule = DIET_RULES[diet];
    if (!rule) continue;
    const hit = rule.find((tag) => analysis.tags.has(tag));
    if (hit) {
      const note = analysis.notes[hit];
      violations.push({
        ingredient: label,
        rule: diet,
        message: `skipped — you're ${DIET_LABELS[diet]}${note ? ` (${note})` : ''}`,
      });
    }
  }

  for (const avoid of profile.avoid) {
    if (avoid.trim() && matchesAvoid(name, avoid, analysis.tags)) {
      violations.push({
        ingredient: label,
        rule: 'avoid',
        message: `skipped — "${avoid.trim()}" is on your never-use list`,
      });
      break;
    }
  }

  const unknown = analysis.entries.length === 0 || analysis.unknownWords.length > 0 || analysis.unverifiedClaim;
  if (unknown && hasAllergy(profile) && violations.length === 0) {
    violations.push({
      ingredient: label,
      rule: 'unknown-with-allergy',
      message: 'skipped — we can’t check this one for your allergies',
    });
  }

  return { ok: violations.length === 0, violations };
}

/**
 * Check every ingredient of a recipe (optional ones too — they're shown).
 * The recipe title is checked as well, so "Bacon pasta" with bacon left out
 * of the list still fails. ok=false means never show it.
 */
export function checkRecipe(recipe: Recipe, profile: DietProfile): DietCheckResult {
  const violations: DietViolation[] = [];
  for (const ingredient of recipe.ingredients) {
    violations.push(...checkIngredient(ingredient.name, profile).violations);
  }
  // Title: only explicit diet/avoid hits (titles are full of unknown words like "easy").
  const title = checkIngredient(recipe.title, { diets: profile.diets, avoid: profile.avoid });
  violations.push(...title.violations.filter((v) => v.rule !== 'unknown-with-allergy'));
  return { ok: violations.length === 0, violations };
}
