// packages/ai over recorded/hand-written fixtures only (docs/TESTING.md §3). No network.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { checkRecipe, type DietProfile, type RecipesRequest } from '@lemmecook/core';
import {
  DEFAULT_GEMINI_MODEL,
  GeminiError,
  RECIPES_RESPONSE_SCHEMA,
  SCAN_RESPONSE_SCHEMA,
  buildRecipesPrompt,
  createFixtureTransport,
  createRestTransport,
  parseRecipesText,
  parseScanText,
  scanPhoto,
  writeRecipes,
} from './index.js';
import { toGenerateContentBody } from './transport.js';

const fixture = (path: string) => readFileSync(new URL(`../../../fixtures/ai/${path}`, import.meta.url), 'utf8');
const SCAN = { image: { mimeType: 'image/jpeg' as const, base64: 'AAAA' } };
const clock = () => {
  let t = 1000;
  return () => (t += 250);
};

function request(overrides: Partial<RecipesRequest> = {}, diet: DietProfile = { diets: [], avoid: [] }): RecipesRequest {
  return {
    ingredients: ['eggs', 'milk', 'onions', 'green onions', 'cheddar', 'rice', 'pasta'],
    staples: ['salt', 'pepper', 'oil', 'water', 'sugar', 'flour'],
    diet,
    exclude: [],
    ...overrides,
  };
}

describe('scanPhoto (cloud reader) over fixtures', () => {
  it('good response -> validated items, model and time', async () => {
    const t = createFixtureTransport([fixture('scan/good-fridge.json')]);
    const res = await scanPhoto(t, SCAN, { now: clock() });
    expect(res.model).toBe(DEFAULT_GEMINI_MODEL);
    expect(res.ms).toBe(250);
    expect(res.items.map((i) => i.name)).toEqual([
      'eggs', 'milk', 'cheddar', 'butter', 'tomatoes', 'green onions', 'plain yogurt', 'lemons', 'spinach',
    ]);
    expect(res.items.find((i) => i.name === 'spinach')?.confidence).toBe(0.45);
    expect(t.calls).toHaveLength(1);
  });

  it('sends the photo once, as inline JPEG, with the food-only prompt and schema', async () => {
    const t = createFixtureTransport([fixture('scan/good-fridge.json')]);
    await scanPhoto(t, SCAN, { model: 'gemini-flash-latest' });
    const req = t.calls[0]!;
    expect(req.task).toBe('scan');
    expect(req.model).toBe('gemini-flash-latest');
    expect(req.parts).toContainEqual({ inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } });
    expect(req.systemInstruction).toMatch(/only edible foods/i);
    expect(req.systemInstruction).toMatch(/Ignore people/);
    expect(req.responseSchema).toBe(SCAN_RESPONSE_SCHEMA);
    expect(req.temperature).toBe(0.2);
  });

  it('partial response: bad items dropped, good kept, duplicates merged', async () => {
    const res = await scanPhoto(createFixtureTransport([fixture('scan/partial.json')]), SCAN);
    expect(res.items).toEqual([
      { name: 'eggs', confidence: 0.95 },
      { name: 'apples', amount: '3', confidence: 0.8 },
    ]);
  });

  it('non-food items are dropped', async () => {
    const res = await scanPhoto(createFixtureTransport([fixture('scan/non-food.json')]), SCAN);
    expect(res.items.map((i) => i.name)).toEqual(['orange juice', 'jar of pickles']);
  });

  it('JSON inside a code fence is accepted', async () => {
    const res = await scanPhoto(createFixtureTransport([fixture('scan/fenced.txt')]), SCAN);
    expect(res.items.map((i) => i.name)).toEqual(['Scallions', 'courgette']);
  });

  it('empty list is a valid answer (no retry)', async () => {
    const t = createFixtureTransport([fixture('scan/empty.json')]);
    expect((await scanPhoto(t, SCAN)).items).toEqual([]);
    expect(t.calls).toHaveLength(1);
  });

  it('malformed JSON -> retried once -> good answer used', async () => {
    const t = createFixtureTransport([fixture('scan/malformed.txt'), fixture('scan/good-fridge.json')]);
    const res = await scanPhoto(t, SCAN);
    expect(t.calls).toHaveLength(2);
    expect(res.items.length).toBe(9);
  });

  it.each(['scan/malformed.txt', 'scan/wrong-shape.json', 'scan/prose.txt'])('%s twice -> bad_response, no third call', async (name) => {
    const t = createFixtureTransport([fixture(name)]);
    await expect(scanPhoto(t, SCAN)).rejects.toMatchObject({ kind: 'bad_response' });
    expect(t.calls).toHaveLength(2);
  });

  it('quota errors are not retried', async () => {
    const generate = vi.fn().mockRejectedValue(new GeminiError('quota', 'limit'));
    await expect(scanPhoto({ generate }, SCAN)).rejects.toMatchObject({ kind: 'quota' });
    expect(generate).toHaveBeenCalledTimes(1);
  });
});

describe('writeRecipes over fixtures', () => {
  it('good response -> grouped, ranked, missing recomputed by core', async () => {
    const t = createFixtureTransport([fixture('recipes/good.json')]);
    const res = await writeRecipes(t, request());
    expect(res.model).toBe(DEFAULT_GEMINI_MODEL);
    const byTitle = Object.fromEntries(res.recipes.map((r) => [r.recipe.title, [r.group, r.missing]]));
    expect(byTitle).toEqual({
      'Green Onion Omelette': ['make-now', []],
      'Cheesy Rice Bake': ['make-now', []],
      'Simple Pancakes': ['missing-1', ['baking powder']],
      'Fried Rice': ['missing-1', ['soy sauce']],
      'Pasta with Peas': ['missing-1', ['peas']],
      'Spinach Frittata': ['missing-1', ['spinach']],
      'Onion Fritters': ['missing-2', ['cumin', 'chili flakes']],
    });
    // Mushroom risotto needs 4 more -> dropped.
    expect(res.dropped).toBe(1);
    const groups = res.recipes.map((r) => r.group);
    expect(groups).toEqual([...groups].sort());
  });

  it('sends text only: the typed list, staples, diet and exclusions — never an image', async () => {
    const t = createFixtureTransport([fixture('recipes/good.json')]);
    await writeRecipes(t, request({ exclude: ['fried-rice'] }, { diets: ['vegetarian', 'nut-free'], avoid: ['cilantro'] }));
    const req = t.calls[0]!;
    expect(req.task).toBe('recipes');
    expect(req.parts).toHaveLength(1);
    expect(req.parts.every((p) => 'text' in p)).toBe(true);
    expect(JSON.stringify(req)).not.toMatch(/inlineData|image\/jpeg|base64/);
    const text = (req.parts[0] as { text: string }).text;
    expect(text).toContain('eggs, milk, onions, green onions, cheddar, rice, pasta');
    expect(text).toMatch(/vegetarian: .*gelatin.*fish sauce.*Worcestershire/);
    expect(text).toMatch(/nut-free: /);
    expect(text).toContain('Never use: cilantro.');
    expect(text).toContain('Already shown (do not repeat): fried-rice.');
    expect(req.responseSchema).toBe(RECIPES_RESPONSE_SCHEMA);
  });

  it('"More ideas": already-shown recipes are dropped even if the AI repeats them', async () => {
    const t = createFixtureTransport([fixture('recipes/good.json')]);
    const res = await writeRecipes(t, request({ exclude: ['green-onion-omelette', 'cheesy-rice-bake'] }));
    expect(res.recipes.map((r) => r.recipe.id)).not.toContain('green-onion-omelette');
    expect(res.recipes.map((r) => r.recipe.id)).not.toContain('cheesy-rice-bake');
  });

  it('partial response: schema-invalid recipes dropped and counted', async () => {
    const res = await writeRecipes(createFixtureTransport([fixture('recipes/partial.json')]), request());
    expect(res.recipes.map((r) => r.recipe.title).sort()).toEqual(['Cheesy Rice Bake', 'Green Onion Omelette']);
    expect(res.dropped).toBe(4);
  });

  it('fenced JSON accepted', async () => {
    const res = await writeRecipes(createFixtureTransport([fixture('recipes/fenced.txt')]), request());
    expect(res.recipes[0]).toMatchObject({ group: 'make-now', missing: [] });
  });

  it.each(['recipes/malformed.txt', 'recipes/not-json.txt', 'recipes/all-invalid.json', 'recipes/wrong-shape.json'])(
    '%s then good -> retried once and used',
    async (bad) => {
      const t = createFixtureTransport([fixture(bad), fixture('recipes/good.json')]);
      const res = await writeRecipes(t, request());
      expect(t.calls).toHaveLength(2);
      expect(res.recipes.length).toBeGreaterThan(0);
    },
  );

  it.each(['recipes/malformed.txt', 'recipes/not-json.txt', 'recipes/all-invalid.json'])('%s twice -> bad_response', async (bad) => {
    const t = createFixtureTransport([fixture(bad)]);
    await expect(writeRecipes(t, request())).rejects.toBeInstanceOf(GeminiError);
    expect(t.calls).toHaveLength(2);
  });

  it('the AI\'s own "missing" list is never trusted', async () => {
    const res = await writeRecipes(createFixtureTransport([fixture('recipes/wrong-missing.json')]), request());
    expect(res.recipes.map((r) => [r.recipe.title, r.group, r.missing])).toEqual([
      ['Claims Missing Two But Has All', 'make-now', []],
      ['Claims Missing One But Needs Two', 'missing-2', ['coconut milk', 'mangoes']],
    ]);
    expect(res.dropped).toBe(1);
  });

  it('shows at most 10 recipes', async () => {
    const many = JSON.parse(fixture('recipes/good.json')) as { recipes: { title: string }[] };
    const recipes = Array.from({ length: 14 }, (_, i) => ({ ...many.recipes[0], title: `Omelette number ${i + 1}` }));
    const res = await writeRecipes(createFixtureTransport([JSON.stringify({ recipes })]), request());
    expect(res.recipes).toHaveLength(10);
  });
});

describe('diet-unsafe AI responses are dropped by packages/core (S-00-4 AC3)', () => {
  it('vegetarian: gelatin, fish sauce, Worcestershire, chicken stock, Parmesan, lard and optional anchovies are dropped', async () => {
    const profile: DietProfile = { diets: ['vegetarian'], avoid: [] };
    const res = await writeRecipes(createFixtureTransport([fixture('recipes/unsafe-vegetarian.json')]), request({}, profile));
    expect(res.recipes.map((r) => r.recipe.title).sort()).toEqual(['Green Onion Omelette', 'Pasta Carbonara']);
    expect(res.dropped).toBe(6);
    for (const r of res.recipes) expect(checkRecipe(r.recipe, profile).ok).toBe(true);
  });

  it('gluten-free: soy sauce, flour, stock cubes, teriyaki, oats are dropped; gluten-free tamari is fine', async () => {
    const profile: DietProfile = { diets: ['gluten-free'], avoid: [] };
    const res = await writeRecipes(
      createFixtureTransport([fixture('recipes/unsafe-gluten-free.json')]),
      request({ staples: ['salt', 'pepper', 'oil', 'water'] }, profile),
    );
    expect(res.recipes.map((r) => r.recipe.title).sort()).toEqual(['Green Onion Omelette', 'Safe Fried Rice']);
    expect(res.dropped).toBe(5);
  });

  it.each([
    ['dairy-free', 'Protein Pancakes'],
    ['nut-free', 'Pesto Rice'],
    ['egg-free', 'Egg-Free Potato Salad'],
    ['shellfish-free', 'Thai Rice'],
    ['peanut-free', 'Satay Noodles'],
    ['soy-free', 'Miso Rice'],
  ] as const)('%s drops %s (hidden allergen) and the unknown-ingredient recipe', async (diet, title) => {
    const res = await writeRecipes(
      createFixtureTransport([fixture('recipes/unsafe-allergens.json')]),
      request({}, { diets: [diet], avoid: [] }),
    );
    const titles = res.recipes.map((r) => r.recipe.title);
    expect(titles).not.toContain(title);
    expect(titles).not.toContain('Mystery Bowl');
  });

  it('QA B1 repro: fish sauce only in the steps -> not returned to a vegetarian', async () => {
    const body = JSON.stringify({
      recipes: [
        {
          title: 'Savory Onion Rice', summary: 'Rice with onion.', timeMinutes: 20, difficulty: 'easy', servings: 2,
          ingredients: [{ name: 'rice', quantity: '1 cup', optional: false }, { name: 'onion', quantity: '1', optional: false }],
          steps: ['Cook the rice.', 'Fry the onion, then stir in 1 tbsp fish sauce.'], tags: [], missing: [],
        },
      ],
    });
    const veg = await writeRecipes(createFixtureTransport([body, body]), {
      ingredients: ['rice', 'onion', 'eggs', 'cheddar'], staples: ['salt', 'oil'], diet: { diets: ['vegetarian'], avoid: [] }, exclude: [],
    });
    expect(veg.recipes).toEqual([]);
    expect(veg.dropped).toBe(1);
  });

  it('unsafe-steps-only.json: hidden-in-steps ingredients are dropped per diet; safe recipes kept', async () => {
    const run = async (diets: DietProfile['diets']) =>
      (await writeRecipes(createFixtureTransport([fixture('recipes/unsafe-steps-only.json')]), request({}, { diets, avoid: [] }))).recipes.map((r) => r.recipe.title);
    const veg = await run(['vegetarian']);
    expect(veg).not.toContain('Savory Onion Rice');
    expect(veg).not.toContain('Creamy Rice Pudding');
    expect(veg).not.toContain('Golden Onion Soup');
    expect(veg).toContain('Plain Onion Rice');
    const gf = await run(['gluten-free']);
    expect(gf).not.toContain('Soy Scrambled Eggs');
    expect(gf).toContain('Plain Onion Rice');
    expect(await run(['nut-free'])).not.toContain('Cheesy Rice');
    // No diet: shown, with the step-only items named as missing.
    const none = await writeRecipes(
      createFixtureTransport([fixture('recipes/unsafe-steps-only.json')]),
      request({ ingredients: [...request().ingredients, 'butter'] }),
    );
    const byTitle = Object.fromEntries(none.recipes.map((r) => [r.recipe.title, r.missing]));
    expect(byTitle['Savory Onion Rice']).toEqual(['fish sauce']);
    expect(byTitle['Lemony Rice']).toEqual(['lemons', 'parsley']);
    expect(byTitle['Plain Onion Rice']).toEqual(['vegetable stock']);
  });

  it('every diet: nothing returned ever fails checkRecipe, across every recipe fixture', async () => {
    const files = ['good.json', 'fake-1.json', 'fake-2.json', 'unsafe-vegetarian.json', 'unsafe-gluten-free.json', 'unsafe-allergens.json', 'unsafe-steps-only.json', 'partial.json'];
    const { DIET_IDS } = await import('@lemmecook/core');
    for (const diet of DIET_IDS) {
      const profile: DietProfile = { diets: [diet], avoid: ['cilantro'] };
      for (const file of files) {
        const res = await writeRecipes(createFixtureTransport([fixture(`recipes/${file}`)]), request({}, profile));
        for (const r of res.recipes) expect(checkRecipe(r.recipe, profile).ok, `${diet} ${file} ${r.recipe.title}`).toBe(true);
      }
    }
  });
});

describe('fake-AI fixtures fit the e2e list', () => {
  const list = ['eggs', 'rice', 'green onions', 'soy sauce', 'garlic', 'chicken', 'tomatoes', 'onions', 'cheese', 'pasta', 'butter', 'milk'];
  const staples = ['salt', 'pepper', 'oil', 'water', 'sugar', 'flour'];

  it('fake-1: 6-10 recipes in all three groups, no diet', async () => {
    const res = await writeRecipes(createFixtureTransport([fixture('recipes/fake-1.json')]), { ingredients: list, staples, diet: { diets: [], avoid: [] }, exclude: [] });
    expect(res.recipes.length).toBeGreaterThanOrEqual(6);
    expect(res.recipes.length).toBeLessThanOrEqual(10);
    expect(new Set(res.recipes.map((r) => r.group))).toEqual(new Set(['make-now', 'missing-1', 'missing-2']));
  });

  it('fake-1: still 6+ for a vegetarian without chicken on the list', async () => {
    const res = await writeRecipes(createFixtureTransport([fixture('recipes/fake-1.json')]), {
      ingredients: list.filter((i) => i !== 'chicken'),
      staples,
      diet: { diets: ['vegetarian'], avoid: [] },
      exclude: [],
    });
    expect(res.recipes.length).toBeGreaterThanOrEqual(6);
    expect(res.recipes.map((r) => r.recipe.title)).not.toContain('Caesar-Style Pasta Salad');
  });

  it('fake-2 ("More ideas"): 6+ for a vegetarian without chicken on the list', async () => {
    const res = await writeRecipes(createFixtureTransport([fixture('recipes/fake-2.json')]), {
      ingredients: list.filter((i) => i !== 'chicken'),
      staples,
      diet: { diets: ['vegetarian'], avoid: [] },
      exclude: [],
    });
    expect(res.recipes.length).toBeGreaterThanOrEqual(6);
  });

  it('fake-2 ("More ideas") shares no recipe with fake-1', async () => {
    const one = await writeRecipes(createFixtureTransport([fixture('recipes/fake-1.json')]), { ingredients: list, staples, diet: { diets: [], avoid: [] }, exclude: [] });
    const ids = one.recipes.map((r) => r.recipe.id);
    const two = await writeRecipes(createFixtureTransport([fixture('recipes/fake-2.json')]), { ingredients: list, staples, diet: { diets: [], avoid: [] }, exclude: ids });
    expect(two.recipes.length).toBeGreaterThan(0);
    expect(two.recipes.filter((r) => ids.includes(r.recipe.id))).toEqual([]);
  });
});

describe('parse helpers', () => {
  it('parseScanText / parseRecipesText reject non-JSON', () => {
    expect(parseScanText('eggs')).toBeUndefined();
    expect(parseRecipesText('{"recipes": []}')).toBeUndefined();
  });
});

describe('prompt', () => {
  it('no diet, no staples', () => {
    const text = buildRecipesPrompt({ ingredients: ['eggs'], staples: [], diet: { diets: [], avoid: [] }, exclude: [] });
    expect(text).toContain('Diet rules: none.');
    expect(text).toContain('Staples: none');
    expect(text).not.toContain('Never use');
    expect(text).not.toContain('Already shown');
  });
});

describe('REST transport (fetch faked with recorded HTTP envelopes)', () => {
  const req = {
    task: 'scan' as const,
    model: 'gemini-2.5-flash',
    systemInstruction: 'sys',
    parts: [{ text: 'hi' }, { inlineData: { mimeType: 'image/jpeg' as const, data: 'AAAA' } }],
    responseSchema: SCAN_RESPONSE_SCHEMA,
    temperature: 0.2,
    maxOutputTokens: 100,
  };
  const respond = (status: number, body: string) => vi.fn().mockResolvedValue(new Response(body, { status, headers: { 'content-type': 'application/json' } }));

  it('posts to generateContent with the key in a header (never the URL), JSON mode and thinking off', async () => {
    const fetchMock = respond(200, fixture('rest/success.json'));
    const t = createRestTransport({ apiKey: 'test-key-not-real', fetch: fetchMock });
    const text = await t.generate(req);
    expect(text).toBe('{"items": [{"name": "eggs", "confidence": 0.9}]}');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
    expect(url).not.toContain('test-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key-not-real');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual(toGenerateContentBody(req));
    expect(body.generationConfig).toMatchObject({ responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 }, temperature: 0.2 });
    expect(body.contents[0].parts[1]).toEqual({ inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } });
  });

  it('429 -> quota', async () => {
    const t = createRestTransport({ apiKey: 'k', fetch: respond(429, fixture('rest/quota-429.json')) });
    await expect(t.generate(req)).rejects.toMatchObject({ kind: 'quota' });
  });

  it.each([400, 403, 404, 500, 503])('HTTP %i -> unavailable, without echoing the key', async (status) => {
    const t = createRestTransport({ apiKey: 'secret-key', fetch: respond(status, '{}') });
    const err = await t.generate(req).catch((e: unknown) => e);
    expect(err).toMatchObject({ kind: 'unavailable' });
    expect(String((err as Error).message)).not.toContain('secret-key');
  });

  it('network failure -> unavailable', async () => {
    const t = createRestTransport({ apiKey: 'k', fetch: vi.fn().mockRejectedValue(new TypeError('fetch failed')) });
    await expect(t.generate(req)).rejects.toMatchObject({ kind: 'unavailable' });
  });

  it('blocked prompt -> bad_response', async () => {
    const t = createRestTransport({ apiKey: 'k', fetch: respond(200, fixture('rest/blocked.json')) });
    await expect(t.generate(req)).rejects.toMatchObject({ kind: 'bad_response' });
  });

  it('cut-off answer (MAX_TOKENS) is returned as text and then fails validation -> retried', async () => {
    const fetchMock = respond(200, fixture('rest/max-tokens.json'));
    fetchMock.mockImplementation(async () => new Response(fixture('rest/max-tokens.json'), { status: 200 }));
    const t = createRestTransport({ apiKey: 'k', fetch: fetchMock });
    await expect(writeRecipes(t, request())).rejects.toMatchObject({ kind: 'bad_response' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('refuses to start without a key', () => {
    expect(() => createRestTransport({ apiKey: '' })).toThrow(GeminiError);
  });
});
