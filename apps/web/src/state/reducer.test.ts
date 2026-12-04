import { describe, expect, it } from 'vitest';
import type { RankedRecipe, ReaderResult, RecipesResponse } from '@lemmecook/core';
import { buildRecipesRequest, ingredientStatus } from '../lib/present';
import type { Action } from './actions';
import { initialState, reducer, type AppState } from './reducer';

const start = (passcode: string | null = 'pc'): AppState =>
  initialState({ passcode, diet: { diets: [], avoid: [] }, staplesOff: [], rounds: [], modelsDownloaded: [] });

const run = (state: AppState, ...actions: Action[]) => actions.reduce(reducer, state);

const result = (names: [string, number][], ms = 1000): ReaderResult => ({
  items: names.map(([name, confidence]) => ({ name, confidence })),
  ms,
  readerId: 'fake',
  model: 'fake-model',
});

describe('passcode gate (S-00-1)', () => {
  it('starts on the passcode screen without one, and returns where you were going', () => {
    let s = start(null);
    expect(s.screen).toBe('passcode');
    s = run(s, { type: 'navigate', screen: 'diet' });
    expect(s.screen).toBe('passcode');
    s = run(s, { type: 'passcodeAccepted', passcode: 'x' });
    expect(s.screen).toBe('diet');
  });

  it('a rejected passcode is forgotten and asked again', () => {
    const s = run(start('old'), { type: 'navigate', screen: 'recipes' }, { type: 'passcodeRejected', message: 'again' });
    expect(s.passcode).toBeNull();
    expect(s.screen).toBe('passcode');
    expect(run(s, { type: 'passcodeAccepted', passcode: 'new' }).screen).toBe('recipes');
  });
});

describe('ingredient list (S-00-3)', () => {
  it('adds pasted lists through core, without duplicates', () => {
    const s = run(start(), { type: 'addText', text: 'eggs, milk' }, { type: 'addText', text: 'eggs, rice' });
    expect(s.ingredients.map((i) => i.name)).toEqual(['eggs', 'milk', 'rice']);
    expect(new Set(s.ingredients.map((i) => i.id)).size).toBe(3);
  });

  it('editing renames via core and clears "check this"', () => {
    let s = run(start(), { type: 'addDetected', source: 'cloud', items: [{ name: 'scallions', confidence: 0.3 }] });
    const [item] = s.ingredients;
    expect(ingredientStatus(item!, s.diet).checkThis).toBe(true);
    s = run(s, { type: 'updateIngredient', id: item!.id, name: 'leeks', amount: ' 2 ' });
    expect(s.ingredients[0]).toMatchObject({ rawName: 'leeks', amount: '2', source: 'cloud' });
    expect(ingredientStatus(s.ingredients[0]!, s.diet).checkThis).toBe(false);
  });

  it('remove and staples toggle', () => {
    let s = run(start(), { type: 'addText', text: 'eggs, milk' });
    s = run(s, { type: 'removeIngredient', id: s.ingredients[0]!.id }, { type: 'toggleStaple', name: 'sugar' });
    expect(s.ingredients.map((i) => i.name)).toEqual(['milk']);
    expect(s.staplesOff).toEqual(['sugar']);
    expect(run(s, { type: 'toggleStaple', name: 'sugar' }).staplesOff).toEqual([]);
  });
});

describe('diet (S-00-4)', () => {
  it('toggles diets and keeps a de-duplicated never-use list', () => {
    const s = run(
      start(),
      { type: 'toggleDiet', diet: 'vegan' },
      { type: 'addAvoid', text: 'cilantro, mushrooms' },
      { type: 'addAvoid', text: 'cilantro' },
    );
    expect(s.diet).toEqual({ diets: ['vegan'], avoid: ['cilantro', 'mushrooms'] });
    expect(run(s, { type: 'toggleDiet', diet: 'vegan' }, { type: 'removeAvoid', name: 'cilantro' }).diet).toEqual({
      diets: [],
      avoid: ['mushrooms'],
    });
  });

  it('the recipe request leaves out clashing items and unticked staples, and carries no photo', () => {
    const s = run(
      start(),
      { type: 'toggleDiet', diet: 'vegan' },
      { type: 'addText', text: 'bacon, rice' },
      { type: 'toggleStaple', name: 'flour' },
    );
    const req = buildRecipesRequest(s.ingredients, s.staplesOff, s.diet, ['a']);
    expect(Object.keys(req).sort()).toEqual(['diet', 'exclude', 'ingredients', 'staples']);
    expect(req.ingredients).toEqual(['rice']);
    expect(req.staples).not.toContain('flour');
    expect(req.exclude).toEqual(['a']);
  });
});

describe('recipes (S-00-5)', () => {
  const ranked = (id: string): RankedRecipe => ({
    recipe: { id, title: id, timeMinutes: 10, difficulty: 'easy', servings: 2, ingredients: [], steps: ['x'], tags: [] },
    group: 'make-now',
    missing: [],
    uses: [],
  });
  const response = (...ids: string[]): RecipesResponse => ({ recipes: ids.map(ranked), dropped: 0, model: 'm' });
  const req = { ingredients: ['eggs'], staples: [], diet: { diets: [], avoid: [] }, exclude: [] };

  it('"More ideas" accumulates every shown id for the next exclude list; a fresh search resets it', () => {
    let s = run(start(), { type: 'recipesRequested', request: req, more: false }, { type: 'recipesLoaded', response: response('a', 'b'), more: false });
    expect(s.recipes.shownIds).toEqual(['a', 'b']);
    s = run(s, { type: 'recipesRequested', request: req, more: true }, { type: 'recipesLoaded', response: response('c'), more: true });
    expect(s.recipes.list.map((r) => r.recipe.id)).toEqual(['c']);
    expect(s.recipes.shownIds).toEqual(['a', 'b', 'c']);
    s = run(s, { type: 'recipesRequested', request: req, more: false }, { type: 'recipesLoaded', response: response('d'), more: false });
    expect(s.recipes.shownIds).toEqual(['d']);
  });

  it('recipes on screen are re-checked by core when diet settings change, and when they arrive (safety rule)', () => {
    const withIngredients = (id: string, names: string[]): RankedRecipe => ({
      ...ranked(id),
      recipe: { ...ranked(id).recipe, title: id, ingredients: names.map((name) => ({ name })) },
    });
    const loaded: RecipesResponse = {
      recipes: [withIngredients('omelette', ['eggs', 'cheddar']), withIngredients('satay', ['chicken', 'peanut butter']), withIngredients('rice', ['rice'])],
      dropped: 0,
      model: 'm',
    };
    let s = run(start(), { type: 'recipesRequested', request: req, more: false }, { type: 'recipesLoaded', response: loaded, more: false });
    expect(s.recipes.list.map((r) => r.recipe.id)).toEqual(['omelette', 'satay', 'rice']);
    s = run(s, { type: 'toggleDiet', diet: 'vegetarian' });
    expect(s.recipes.list.map((r) => r.recipe.id)).toEqual(['omelette', 'rice']);
    s = run(s, { type: 'addAvoid', text: 'cheese' });
    expect(s.recipes.list.map((r) => r.recipe.id)).toEqual(['rice']);

    // Diet changed while the request was in flight: the late answer is filtered too.
    let t = run(start(), { type: 'recipesRequested', request: req, more: false }, { type: 'toggleDiet', diet: 'peanut-free' });
    t = run(t, { type: 'recipesLoaded', response: loaded, more: false });
    expect(t.recipes.list.map((r) => r.recipe.id)).toEqual(['omelette', 'rice']);
    expect(t.recipes.shownIds).toEqual(['omelette', 'satay', 'rice']);
  });
});

describe('bake-off (S-00-2)', () => {
  it('scores each reader from ticks + items both missed, and saves the round', () => {
    let s = run(
      start(),
      { type: 'photoReady', width: 1600, height: 1200, roundId: 'r1', date: '2026-12-03T10:00:00.000Z' },
      { type: 'readerStarted', slot: 'onDevice' },
      { type: 'readerDone', slot: 'onDevice', result: result([['eggs', 0.9], ['milk', 0.9], ['ham', 0.4]], 8000) },
      { type: 'readerStarted', slot: 'cloud' },
      { type: 'readerDone', slot: 'cloud', result: result([['eggs', 0.9], ['scallions', 0.9]], 2000) },
    );
    expect(s.bakeoff.modelsDownloaded).toEqual([s.bakeoff.modelId]);
    s = run(
      s,
      { type: 'tick', slot: 'onDevice', index: 0, tick: 'right' },
      { type: 'tick', slot: 'onDevice', index: 1, tick: 'right' },
      { type: 'tick', slot: 'onDevice', index: 2, tick: 'wrong' },
      { type: 'tick', slot: 'cloud', index: 0, tick: 'right' },
      { type: 'tick', slot: 'cloud', index: 1, tick: 'right' },
      { type: 'addMissed', text: 'butter' },
    );
    expect(s.bakeoff.rounds).toHaveLength(1);
    const round = s.bakeoff.rounds[0]!;
    // Real items: eggs, milk, green onions, butter.
    expect(round.onDevice?.score).toMatchObject({ truePositives: 2, falsePositives: 1, falseNegatives: 2 });
    expect(round.onDevice?.score.found).toBeCloseTo(0.5);
    expect(round.onDevice?.score.wrong).toBeCloseTo(1 / 3);
    expect(round.cloud?.score).toMatchObject({ truePositives: 2, falsePositives: 0, falseNegatives: 2, wrong: 0 });
    expect(round.missed).toEqual(['butter']);
    expect(round.onDevice?.ms).toBe(8000);

    // Un-ticking and removing the missed item updates the same saved round.
    s = run(s, { type: 'tick', slot: 'onDevice', index: 2, tick: null }, { type: 'removeMissed', index: 0 });
    expect(s.bakeoff.rounds).toHaveLength(1);
    expect(s.bakeoff.rounds[0]!.onDevice?.score.falsePositives).toBe(0);

    // A new photo starts a new round; the old one stays saved.
    s = run(s, { type: 'photoReady', width: 10, height: 10, roundId: 'r2', date: '2026-12-03T11:00:00.000Z' });
    expect(s.bakeoff.onDevice.status).toBe('idle');
    s = run(s, { type: 'readerStarted', slot: 'onDevice' }, { type: 'readerDone', slot: 'onDevice', result: result([['rice', 1]]) });
    expect(s.bakeoff.rounds.map((r) => r.id)).toEqual(['r1', 'r2']);
    expect(run(s, { type: 'clearRounds' }).bakeoff.rounds).toEqual([]);
  });

  it('ignores ticks out of range', () => {
    const s = start();
    expect(run(s, { type: 'tick', slot: 'cloud', index: 3, tick: 'right' })).toBe(s);
  });
});
