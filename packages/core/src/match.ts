// Recipe matching and ranking (S-00-5): which recipes you can make now, which
// need one or two more items. Core computes "missing" itself — the AI's own
// list is never trusted. Pure.
import { checkRecipe } from './diets.js';
import { ancestorsOf, findEntry, normalizeName } from './names.js';
import { unlistedMentions } from './steps.js';
import type { DietProfile, DietViolation, MatchGroup, RankedRecipe, Recipe } from './types.js';

export const MAX_MISSING = 2;

export interface DroppedRecipe {
  recipe: Recipe;
  reason: 'diet' | 'too-many-missing' | 'duplicate';
  violations: DietViolation[];
  missing: string[];
}

export interface MatchResult {
  ranked: RankedRecipe[];
  dropped: DroppedRecipe[];
}

interface HaveItem {
  /** Name as shown on the list. */
  label: string;
  canon: string;
  /** The item and everything more general it covers. */
  names: Set<string>;
}

function toHave(name: string): HaveItem {
  return { label: name, canon: normalizeName(name), names: new Set(ancestorsOf(name)) };
}

/**
 * Does one list item cover what the recipe asks for? Same item, or one is a
 * kind of the other ("cheddar" covers "cheese"; "cheese" covers "cheddar";
 * the staple "oil" covers "olive oil").
 */
function covers(have: HaveItem, needAncestors: string[]): boolean {
  const needName = needAncestors[0];
  if (needName !== undefined && have.names.has(needName)) return true;
  return needAncestors.includes(have.canon);
}

/** "salt and pepper" needs both; "butter or oil" needs either. Known names ("half and half") stay whole. */
function alternatives(name: string): { all: string[] } | { any: string[] } {
  if (findEntry(name)) return { all: [name] };
  if (/\sor\s/i.test(name)) return { any: name.split(/\s+or\s+/i).map((s) => s.trim()).filter(Boolean) };
  if (/\s(?:and|&)\s/i.test(name)) return { all: name.split(/\s+(?:and|&)\s+/i).map((s) => s.trim()).filter(Boolean) };
  return { all: [name] };
}

function findCover(items: HaveItem[], need: string): HaveItem | undefined {
  const needAncestors = ancestorsOf(need);
  return items.find((h) => covers(h, needAncestors));
}

const GROUP_ORDER: Record<MatchGroup, number> = { 'make-now': 0, 'missing-1': 1, 'missing-2': 2 };

/**
 * Diet-check, group and rank recipes against what the user has.
 * - Any recipe that fails checkRecipe is dropped (never shown).
 * - Missing = non-optional ingredients not on the list and not a kept staple.
 * - More than 2 missing: dropped.
 * - Order: make-now, missing-1, missing-2; within a group, recipes that use
 *   more of your list first, then fewer total ingredients, then title.
 * `have` is the list (names or list items); `staples` are the staples kept ticked.
 */
export function matchRecipes(
  recipes: readonly Recipe[],
  have: ReadonlyArray<string | { name: string }>,
  staples: readonly string[],
  profile: DietProfile,
): MatchResult {
  const haveItems = have.map((h) => toHave(typeof h === 'string' ? h : h.name));
  const stapleItems = staples.map(toHave);
  const ranked: RankedRecipe[] = [];
  const dropped: DroppedRecipe[] = [];
  const seenIds = new Set<string>();

  for (const recipe of recipes) {
    if (seenIds.has(recipe.id)) {
      dropped.push({ recipe, reason: 'duplicate', violations: [], missing: [] });
      continue;
    }
    seenIds.add(recipe.id);

    const diet = checkRecipe(recipe, profile);
    if (!diet.ok) {
      dropped.push({ recipe, reason: 'diet', violations: diet.violations, missing: [] });
      continue;
    }

    const missing: string[] = [];
    const uses: string[] = [];
    const noteUse = (item: HaveItem | undefined) => {
      if (item && !uses.includes(item.label)) uses.push(item.label);
    };
    for (const ingredient of recipe.ingredients) {
      const alt = alternatives(ingredient.name);
      const parts = 'all' in alt ? alt.all : alt.any;
      const found = parts.map((part) => findCover(haveItems, part) ?? findCover(stapleItems, part));
      for (const part of parts) {
        const fromList = findCover(haveItems, part);
        if (fromList) noteUse(fromList);
      }
      if (ingredient.optional) continue;
      if ('all' in alt) {
        parts.forEach((part, i) => {
          if (!found[i]) {
            const name = normalizeName(part);
            if (!missing.includes(name)) missing.push(name);
          }
        });
      } else if (!found.some(Boolean)) {
        const name = normalizeName(parts[0] ?? ingredient.name);
        if (!missing.includes(name)) missing.push(name);
      }
    }

    // Foods the steps use but the list leaves out ("serve with lemon wedges")
    // are needed too, so "Make it now" stays truthful.
    for (const mention of unlistedMentions(recipe)) {
      if (mention.generic) continue;
      const fromList = findCover(haveItems, mention.name);
      if (fromList) {
        noteUse(fromList);
        continue;
      }
      if (findCover(stapleItems, mention.name)) continue;
      if (!missing.includes(mention.name)) missing.push(mention.name);
    }

    if (missing.length > MAX_MISSING) {
      dropped.push({ recipe, reason: 'too-many-missing', violations: [], missing });
      continue;
    }
    const group: MatchGroup = missing.length === 0 ? 'make-now' : missing.length === 1 ? 'missing-1' : 'missing-2';
    ranked.push({ recipe, group, missing, uses });
  }

  ranked.sort(
    (a, b) =>
      GROUP_ORDER[a.group] - GROUP_ORDER[b.group] ||
      b.uses.length - a.uses.length ||
      a.recipe.ingredients.length - b.recipe.ingredients.length ||
      a.recipe.title.localeCompare(b.recipe.title),
  );
  return { ranked, dropped };
}

/**
 * Re-check already-ranked recipes against the current diet profile. The app
 * calls this when recipes arrive and whenever diet settings change, so a list
 * fetched under looser settings is never shown under stricter ones.
 */
export function keepDietSafe(ranked: readonly RankedRecipe[], profile: DietProfile): RankedRecipe[] {
  return ranked.filter((r) => checkRecipe(r.recipe, profile).ok);
}
