// A small, deterministic sample of the architect's full sweep (QA round 3):
// for each diet, foods that break it, named in a step next to a safe
// look-alike on the ingredient list ("Add the butter." with peanut butter
// listed), and written with hyphens or capitals. The full sweep (~1.4M
// checks) is too slow for the unit suite; it lives outside the repo and
// reported 0 leaks on 2026-12-03.
import { describe, expect, it } from 'vitest';
import { FOOD_ENTRIES } from './ingredient-data.js';
import { DIET_IDS, DIET_RULES, checkIngredient, checkRecipe, type DietId, type Recipe } from './index.js';

const recipe = (ingredients: string[], step: string): Recipe => ({
  id: 'x',
  title: 'Quick dish',
  timeMinutes: 10,
  difficulty: 'easy',
  servings: 2,
  ingredients: ingredients.map((name) => ({ name })),
  steps: ['Cook.', step],
  tags: [],
});

const lastWord = (s: string) => s.split(/[\s-]+/).at(-1) ?? s;

function sample(diet: DietId) {
  const badNames = FOOD_ENTRIES.filter((e) => DIET_RULES[diet].some((t) => e.tags.includes(t))).flatMap((e) => [e.name, ...e.aka]);
  const safe = FOOD_ENTRIES.filter((e) => checkIngredient(e.name, { diets: [diet], avoid: [] }).ok).map((e) => e.name);
  const pairs: [string, string][] = [];
  badNames.forEach((bad, i) => {
    if (i % 5 !== 0) return;
    const lookalikes = safe.filter((s) => lastWord(s) === lastWord(bad) || s.includes(lastWord(bad))).slice(0, 3);
    for (const listed of lookalikes.length > 0 ? lookalikes : ['rice']) pairs.push([listed, bad]);
  });
  return { badNames: badNames.filter((_, i) => i % 7 === 0), pairs };
}

describe('sampled diet sweep (steps naming forbidden foods)', () => {
  for (const diet of DIET_IDS) {
    const { badNames, pairs } = sample(diet);
    it(`${diet}: ${pairs.length} look-alike pairs all hidden`, () => {
      const leaks = pairs.filter(([listed, bad]) => checkRecipe(recipe([listed], `Add the ${bad}.`), { diets: [diet], avoid: [] }).ok);
      expect(leaks).toEqual([]);
    });
    it(`${diet}: ${badNames.length * 3} spellings (plain, hyphenated, capitals) all hidden`, () => {
      const leaks: string[] = [];
      for (const bad of badNames) {
        for (const form of [bad, bad.replace(/ /g, '-'), bad.toUpperCase()]) {
          if (checkRecipe(recipe(['water'], `Add the ${form}.`), { diets: [diet], avoid: [] }).ok) leaks.push(form);
        }
      }
      expect(leaks).toEqual([]);
    });
  }
});
