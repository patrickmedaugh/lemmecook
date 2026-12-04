import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STAPLES,
  checkRecipe,
  keepDietSafe,
  matchRecipes,
  normalizeName,
  parseIngredientList,
  type DietProfile,
  type Recipe,
} from './index.js';

const NONE: DietProfile = { diets: [], avoid: [] };

function recipe(title: string, ingredients: (string | { name: string; optional?: boolean })[]): Recipe {
  return {
    id: title.toLowerCase().replace(/\s+/g, '-'),
    title,
    timeMinutes: 15,
    difficulty: 'easy',
    servings: 2,
    ingredients: ingredients.map((i) => (typeof i === 'string' ? { name: i } : i)),
    steps: ['Cook.'],
    tags: [],
  };
}

const HAVE = parseIngredientList('eggs, milk, 2 onions, scallions, cheddar', 't');
const STAPLES = [...DEFAULT_STAPLES];

describe('matchRecipes (S-00-5)', () => {
  it('groups make-now / missing-1 / missing-2 and names the missing items', () => {
    const { ranked, dropped } = matchRecipes(
      [
        recipe('Omelette', ['eggs', 'scallions', 'cheese', 'salt', 'black pepper', 'olive oil']),
        recipe('Quiche', ['eggs', 'milk', 'cheddar cheese', 'pie crust']),
        recipe('Onion soup', ['onions', 'beef stock', 'baguette', 'gruyere']),
        recipe('Pancakes', ['all-purpose flour', 'milk', 'eggs', 'butter', 'baking powder']),
      ],
      HAVE,
      STAPLES,
      NONE,
    );
    expect(ranked.map((r) => [r.recipe.title, r.group, r.missing])).toEqual([
      ['Omelette', 'make-now', []],
      ['Quiche', 'missing-1', ['pie crust']],
      ['Pancakes', 'missing-2', ['butter', 'baking powder']],
    ]);
    expect(dropped.map((d) => [d.recipe.title, d.reason, d.missing])).toEqual([
      ['Onion soup', 'too-many-missing', ['beef stock', 'baguette', 'gruyere']],
    ]);
  });

  it('AC2: every ingredient of a make-now recipe is on the list or a kept staple', () => {
    const recipes = [
      recipe('A', ['eggs', 'milk', 'salt']),
      recipe('B', ['scallions', 'eggs', 'extra virgin olive oil', 'kosher salt', 'ground black pepper']),
      recipe('C', ['green onion', 'onion', 'egg', 'water', 'sugar', 'plain flour']),
      recipe('D', ['eggs', 'bacon']),
    ];
    const { ranked } = matchRecipes(recipes, HAVE, STAPLES, NONE);
    const makeNow = ranked.filter((r) => r.group === 'make-now');
    expect(makeNow.map((r) => r.recipe.title).sort()).toEqual(['A', 'B', 'C']);
    const listNames = new Set(HAVE.map((h) => h.name));
    for (const r of makeNow) {
      for (const ing of r.recipe.ingredients) {
        const n = normalizeName(ing.name);
        const ok = listNames.has(n) || STAPLES.some((s) => n === s || n === 'olive oil');
        expect(ok, `${ing.name} in ${r.recipe.title}`).toBe(true);
      }
    }
  });

  it('a staple the user unticked becomes missing', () => {
    const r = [recipe('Fried eggs', ['eggs', 'oil', 'salt'])];
    expect(matchRecipes(r, HAVE, STAPLES, NONE).ranked[0]?.group).toBe('make-now');
    const noOil = STAPLES.filter((s) => s !== 'oil');
    expect(matchRecipes(r, HAVE, noOil, NONE).ranked[0]).toMatchObject({ group: 'missing-1', missing: ['oil'] });
  });

  it('staple "pepper" does not cover bell peppers; staple "oil" does not cover sesame oil', () => {
    const { ranked } = matchRecipes([recipe('Stir fry', ['eggs', 'bell pepper', 'sesame oil'])], HAVE, STAPLES, NONE);
    expect(ranked[0]?.missing).toEqual(['bell peppers', 'sesame oil']);
  });

  it('optional ingredients are never missing', () => {
    const { ranked } = matchRecipes(
      [recipe('Eggs', ['eggs', { name: 'chives', optional: true }, { name: 'truffle', optional: true }])],
      HAVE,
      STAPLES,
      NONE,
    );
    expect(ranked[0]).toMatchObject({ group: 'make-now', missing: [] });
  });

  it('"salt and pepper" needs both; "butter or oil" needs either', () => {
    const { ranked } = matchRecipes(
      [recipe('X', ['eggs', 'salt and pepper', 'butter or oil'])],
      HAVE,
      ['salt', 'oil'],
      NONE,
    );
    expect(ranked[0]?.missing).toEqual(['pepper']);
  });

  it('"uses your" lists the list items the recipe uses, as written on the list', () => {
    const { ranked } = matchRecipes([recipe('Omelette', ['eggs', 'scallions', 'cheese', 'salt'])], ['eggs', 'green onions', 'cheddar', 'jam'], STAPLES, NONE);
    expect(ranked[0]?.uses).toEqual(['eggs', 'green onions', 'cheddar']);
  });

  it('a general list item covers a specific recipe item and vice versa', () => {
    const { ranked } = matchRecipes(
      [recipe('Mac', ['macaroni', 'cheddar cheese']), recipe('Cheese toast', ['bread', 'cheese'])],
      ['pasta', 'cheese', 'sourdough'],
      [],
      NONE,
    );
    expect(ranked.every((r) => r.group === 'make-now')).toBe(true);
  });

  it('within a group, recipes that use more of your list come first', () => {
    const { ranked } = matchRecipes(
      [recipe('Few', ['eggs', 'salt']), recipe('Many', ['eggs', 'milk', 'onions', 'cheddar'])],
      HAVE,
      STAPLES,
      NONE,
    );
    expect(ranked.map((r) => r.recipe.title)).toEqual(['Many', 'Few']);
  });

  it('drops duplicates by id', () => {
    const r = recipe('Same', ['eggs']);
    const { ranked, dropped } = matchRecipes([r, r], HAVE, STAPLES, NONE);
    expect(ranked).toHaveLength(1);
    expect(dropped[0]?.reason).toBe('duplicate');
  });

  it('accepts plain names as the list', () => {
    expect(matchRecipes([recipe('E', ['egg'])], ['Eggs'], [], NONE).ranked[0]?.group).toBe('make-now');
  });
});

describe('foods used only in the steps (QA B1)', () => {
  const withSteps = (title: string, ingredients: string[], steps: string[]): Recipe => ({ ...recipe(title, ingredients), steps });

  it('QA repro: fish sauce in a step -> dropped for a vegetarian, never "Make it now"', () => {
    const r = withSteps('Savory Onion Rice', ['rice', 'onion'], ['Cook the rice.', 'Fry the onion, then stir in 1 tbsp fish sauce.']);
    const veg = matchRecipes([r], ['rice', 'onion', 'eggs', 'cheddar'], ['salt', 'oil'], { diets: ['vegetarian'], avoid: [] });
    expect(veg.ranked).toEqual([]);
    expect(veg.dropped[0]?.reason).toBe('diet');
    // With no diet it is shown, but fish sauce is named as missing.
    const none = matchRecipes([r], ['rice', 'onion', 'eggs', 'cheddar'], ['salt', 'oil'], NONE);
    expect(none.ranked[0]).toMatchObject({ group: 'missing-1', missing: ['fish sauce'] });
  });

  it('staples and list items named in the steps are not missing; general words never are', () => {
    const r = withSteps('Rice', ['rice'], ['Boil the rice in salted water.', 'Stir in the butter, season with pepper and serve with the vegetables.']);
    expect(matchRecipes([r], ['rice', 'butter'], STAPLES, NONE).ranked[0]).toMatchObject({ group: 'make-now', missing: [], uses: ['rice', 'butter'] });
  });

  it('unlisted step items count toward the >2 limit', () => {
    const r = withSteps('Fancy rice', ['rice'], ['Cook the rice.', 'Top with saffron, lobster and chives.']);
    expect(matchRecipes([r], ['rice'], STAPLES, NONE).dropped[0]).toMatchObject({ reason: 'too-many-missing' });
  });

  it('keepDietSafe drops a shown recipe whose steps break a newly ticked diet', () => {
    const r = withSteps('Savory Onion Rice', ['rice', 'onion'], ['Stir in fish sauce.']);
    const shown = matchRecipes([r], ['rice', 'onion', 'fish sauce'], [], NONE).ranked;
    expect(shown).toHaveLength(1);
    expect(keepDietSafe(shown, { diets: ['vegetarian'], avoid: [] })).toEqual([]);
  });
});

describe('matchRecipes never returns a recipe that breaks the diet (S-00-4 AC3)', () => {
  const unsafe: [DietProfile, Recipe][] = [
    [{ diets: ['vegetarian'], avoid: [] }, recipe('Panna cotta', ['milk', 'cream', 'sugar', 'gelatin'])],
    [{ diets: ['vegetarian'], avoid: [] }, recipe('Pad thai', ['rice noodles', 'eggs', 'fish sauce', 'scallions'])],
    [{ diets: ['vegan'], avoid: [] }, recipe('Protein shake', ['bananas', 'whey', 'oat milk'])],
    [{ diets: ['vegetarian'], avoid: [] }, recipe('Bloody mary eggs', ['eggs', 'worcestershire sauce'])],
    [{ diets: ['gluten-free'], avoid: [] }, recipe('Egg fried rice', ['rice', 'eggs', 'soy sauce', 'scallions'])],
    [{ diets: ['dairy-free'], avoid: [] }, recipe('Protein pancakes', ['eggs', 'casein', 'bananas'])],
    [{ diets: ['nut-free'], avoid: [] }, recipe('Pesto eggs', ['eggs', 'pesto'])],
    [{ diets: ['peanut-free'], avoid: [] }, recipe('Satay', ['chicken', 'satay sauce'])],
    [{ diets: ['egg-free'], avoid: [] }, recipe('Potato salad', ['potatoes', 'mayonnaise', 'scallions'])],
    [{ diets: ['shellfish-free'], avoid: [] }, recipe('Stir fry', ['broccoli', 'oyster sauce', 'rice'])],
    [{ diets: ['soy-free'], avoid: [] }, recipe('Miso soup', ['miso', 'scallions', 'water'])],
    [{ diets: ['pescatarian'], avoid: [] }, recipe('Risotto', ['arborio rice', 'chicken stock', 'onions'])],
    [{ diets: [], avoid: ['cilantro'] }, recipe('Salsa', ['tomatoes', 'onions', 'fresh coriander'])],
  ];

  it.each(unsafe)('%j drops %#', (profile, r) => {
    const { ranked, dropped } = matchRecipes([r], ['eggs', 'milk', 'rice', 'scallions'], STAPLES, profile);
    expect(ranked).toEqual([]);
    expect(dropped[0]).toMatchObject({ reason: 'diet' });
    expect(checkRecipe(r, profile).ok).toBe(false);
  });
});

describe('keepDietSafe: re-check a shown list when diet settings change', () => {
  const list = matchRecipes(
    [
      recipe('Omelette', ['eggs', 'scallions', 'cheddar']),
      recipe('Peanut noodles', ['rice noodles', 'peanut butter', 'scallions']),
      recipe('Rice bowl', ['rice', 'scallions']),
    ],
    ['eggs', 'scallions', 'cheddar', 'rice', 'rice noodles', 'peanut butter'],
    STAPLES,
    NONE,
  ).ranked;

  it('keeps everything with no restrictions, in the same order', () => {
    expect(keepDietSafe(list, NONE)).toEqual(list);
  });

  it('drops recipes that break a newly added diet or allergy', () => {
    const titles = (p: DietProfile) => keepDietSafe(list, p).map((r) => r.recipe.title);
    expect(titles({ diets: ['vegan'], avoid: [] })).toContain('Rice bowl');
    expect(titles({ diets: ['vegan'], avoid: [] })).not.toContain('Omelette');
    expect(titles({ diets: ['peanut-free'], avoid: [] })).not.toContain('Peanut noodles');
    expect(titles({ diets: [], avoid: ['cheese'] })).not.toContain('Omelette');
    expect(titles({ diets: [], avoid: ['cheese'] })).toContain('Rice bowl');
  });
});
