// Dietary rule tables and checks (S-00-4). These are safety rules: a recipe
// that fails is never shown (CLAUDE.md rule 6). Pure.
import type { FoodTag } from './ingredient-data.js';
import { analyzeName, ancestorsOf, groupsOf, normalizeName } from './names.js';
import { dietMentions } from './steps.js';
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
    // Every known food inside the name ("fish-sauce", "chicken and leek pie").
    ...analyzeName(name).entries.flatMap((e) => ancestorsOf(e.name).map((n) => singularWords(cleanName(n)))),
  ]);
  if (candidates.has(avoidKey) || candidates.has(avoidRawKey)) return true;
  const family = TAG_WORDS[avoidRawKey] ?? TAG_WORDS[avoidKey];
  if (family && family.some((t) => tags.has(t))) return true;
  const nameKey = singularWords(cleanName(name).replace(/-/g, ' '));
  const canonKey = singularWords(cleanName(normalizeName(name)));
  return (
    containsPhrase(nameKey, avoidRawKey) ||
    containsPhrase(nameKey, avoidKey) ||
    containsPhrase(canonKey, avoidKey)
  );
}

/** Diets that aren't allergies: vegetarian, vegan, pescatarian. */
const LIFESTYLE_DIETS: readonly DietId[] = ['vegetarian', 'vegan', 'pescatarian'];

interface CheckMode {
  /** Hide names we can't fully place (ingredients: yes; titles: no). */
  unknowns: boolean;
  /** Free-from claims we can't verify fail the diets they claim to suit (ingredients: yes; titles: no). */
  claims: boolean;
}

function checkName(name: string, profile: DietProfile, mode: CheckMode): DietViolation[] {
  const analysis = analyzeName(name);
  const violations: DietViolation[] = [];
  const label = name.trim();
  const unknown = analysis.entries.length === 0 || analysis.unknownWords.length > 0;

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
    } else if (mode.claims && analysis.unverifiedClaim && rule.some((t) => analysis.claimedAbsent.has(t))) {
      violations.push({
        ingredient: label,
        rule: diet,
        message: `skipped — we can’t check that "${analysis.claimWords.join(' ')}" is ${DIET_LABELS[diet]}`,
      });
    } else if (mode.unknowns && unknown && LIFESTYLE_DIETS.includes(diet)) {
      violations.push({
        ingredient: label,
        rule: diet,
        message: `skipped — we can’t check this one is ${DIET_LABELS[diet]}`,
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

  if (mode.unknowns && (unknown || analysis.unverifiedClaim) && hasAllergy(profile) && violations.length === 0) {
    violations.push({
      ingredient: label,
      rule: 'unknown-with-allergy',
      message: 'skipped — we can’t check this one for your allergies',
    });
  }
  return violations;
}

/**
 * Check one ingredient against a diet profile. ok=false means it must not be
 * used: the list greys it out, and any recipe containing it is never shown.
 * Hide, don't guess: an ingredient we can't fully place is hidden for any
 * allergy and for vegetarian/vegan/pescatarian, and a free-from claim we
 * can't verify ("anchovy-free caesar") never makes a diet pass.
 */
export function checkIngredient(name: string, profile: DietProfile): DietCheckResult {
  const violations = checkName(name, profile, { unknowns: true, claims: true });
  return { ok: violations.length === 0, violations };
}

/**
 * Check a recipe. ok=false means never show it. Checked:
 * - every listed ingredient, optional ones too (they're shown);
 * - foods named in the title, summary or steps but not on the list ("stir in
 *   fish sauce", "Bacon carbonara" with bacon left off) — any that breaks a
 *   diet or the never-use list fails the recipe. A word that refers to a
 *   listed item ("the pasta" for "gluten-free pasta") is that item.
 */
export function checkRecipe(recipe: Recipe, profile: DietProfile): DietCheckResult {
  const violations: DietViolation[] = [];
  for (const ingredient of recipe.ingredients) {
    violations.push(...checkIngredient(ingredient.name, profile).violations);
  }
  // Title, summary and steps: every food they name is checked on its own
  // tags (QA S1/S2): "add the butter" is butter even if peanut butter is listed.
  for (const mention of dietMentions(recipe)) {
    for (const diet of profile.diets) {
      const hit = DIET_RULES[diet]?.find((tag) => mention.entry.tags.includes(tag) && !mention.excused.has(tag));
      if (hit) {
        const note = mention.entry.notes[hit];
        violations.push({
          ingredient: mention.phrase,
          rule: diet,
          message: `skipped — you're ${DIET_LABELS[diet]} (the recipe uses ${mention.phrase}${note ? `: ${note}` : ''})`,
        });
      }
    }
    for (const avoid of profile.avoid) {
      if (avoid.trim() && matchesAvoid(mention.entry.name, avoid, new Set(mention.entry.tags))) {
        violations.push({ ingredient: mention.phrase, rule: 'avoid', message: `skipped — "${avoid.trim()}" is on your never-use list` });
        break;
      }
    }
  }
  // Never-use words anywhere in the steps or summary, even ones our tables don't know.
  const text = singularWords(cleanText([recipe.title, recipe.summary ?? '', ...recipe.steps].join(' ')));
  for (const avoid of profile.avoid) {
    const key = singularWords(cleanText(avoid));
    if (key && containsPhrase(text, key) && !violations.some((v) => v.rule === 'avoid')) {
      violations.push({ ingredient: avoid.trim(), rule: 'avoid', message: `skipped — "${avoid.trim()}" is on your never-use list` });
    }
  }
  return { ok: violations.length === 0, violations };
}

function cleanText(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
