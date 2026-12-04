// The real handlers + packages/ai + packages/core, with fixture transports (no network).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { PASSCODE_HEADER, checkRecipe, type RecipesRequest, type RecipesResponse, type ScanResponse } from '@lemmecook/core';
import { GeminiError, createFixtureTransport } from '@lemmecook/ai';
import { MISSING_KEY_TRANSPORT, aiDeps, geminiModel, geminiTransportFromEnv } from './ai.js';
import { createDevApi } from './dev.js';
import { DEFAULT_GUARD_CONFIG, QuotaGuard } from './guard.js';
import { aiErrorResponse, createRoutes } from './handlers.js';

const PASS = 'basil';
const fixture = (path: string) => readFileSync(new URL(`../../fixtures/ai/${path}`, import.meta.url), 'utf8');

function post(path: string, body: unknown, passcode = PASS): Request {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.4', [PASSCODE_HEADER]: passcode },
    body: JSON.stringify(body),
  });
}

const guard = () => new QuotaGuard({ ...DEFAULT_GUARD_CONFIG, passcode: PASS });
const LIST = ['eggs', 'rice', 'green onions', 'soy sauce', 'garlic', 'chicken', 'tomatoes', 'onions', 'cheese', 'pasta', 'butter', 'milk'];
const STAPLES = ['salt', 'pepper', 'oil', 'water', 'sugar', 'flour'];
const recipesBody = (over: Partial<RecipesRequest> = {}): RecipesRequest => ({
  ingredients: LIST,
  staples: STAPLES,
  diet: { diets: [], avoid: [] },
  exclude: [],
  ...over,
});
const scanBody = { image: { mimeType: 'image/jpeg', base64: 'AAAA' } };

describe('/api/recipes with packages/ai + core (S-00-5, S-00-4)', () => {
  it('returns only grouped, diet-checked recipes', async () => {
    const t = createFixtureTransport([fixture('recipes/unsafe-vegetarian.json')]);
    const routes = createRoutes({ guard: guard(), ...aiDeps(t, t, 'fixture') });
    const diet = { diets: ['vegetarian' as const], avoid: [] };
    const res = await routes['/api/recipes']!(post('/api/recipes', recipesBody({ diet, ingredients: ['eggs', 'milk', 'rice', 'pasta', 'cheddar', 'green onions'] })));
    expect(res.status).toBe(200);
    const body = (await res.json()) as RecipesResponse;
    expect(body.recipes.map((r) => r.recipe.title).sort()).toEqual(['Green Onion Omelette', 'Pasta Carbonara']);
    expect(body.dropped).toBe(6);
    for (const r of body.recipes) expect(checkRecipe(r.recipe, diet).ok).toBe(true);
  });

  it('the AI only ever sees text (the request validator already refuses images)', async () => {
    const t = createFixtureTransport([fixture('recipes/good.json')]);
    const routes = createRoutes({ guard: guard(), ...aiDeps(t, t, 'fixture') });
    await routes['/api/recipes']!(post('/api/recipes', recipesBody()));
    expect(JSON.stringify(t.calls)).not.toMatch(/inlineData|image\/jpeg/);
    const bad = await routes['/api/recipes']!(post('/api/recipes', { ...recipesBody(), image: scanBody.image }));
    expect(bad.status).toBe(400);
    expect(t.calls).toHaveLength(1);
  });

  it('malformed twice -> 502 ai_invalid with a plain message', async () => {
    const t = createFixtureTransport([fixture('recipes/malformed.txt')]);
    const routes = createRoutes({ guard: guard(), ...aiDeps(t, t, 'fixture') });
    const res = await routes['/api/recipes']!(post('/api/recipes', recipesBody()));
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: { code: 'ai_invalid' } });
    expect(t.calls).toHaveLength(2);
  });
});

describe('/api/scan with packages/ai', () => {
  it('returns validated items', async () => {
    const t = createFixtureTransport([fixture('scan/non-food.json')]);
    const routes = createRoutes({ guard: guard(), ...aiDeps(t, t, 'fixture') });
    const res = await routes['/api/scan']!(post('/api/scan', scanBody));
    expect(res.status).toBe(200);
    const body = (await res.json()) as ScanResponse;
    expect(body.items.map((i) => i.name)).toEqual(['orange juice', 'jar of pickles']);
    expect(body.model).toBe('fixture');
  });
});

describe('AI failures become plain API errors', () => {
  it.each([
    [new GeminiError('quota', 'x'), 429, 'daily_cap'],
    [new GeminiError('unavailable', 'x'), 503, 'ai_unavailable'],
    [new GeminiError('bad_response', 'x'), 502, 'ai_invalid'],
    [new Error('boom'), 503, 'ai_unavailable'],
    ['weird', 503, 'ai_unavailable'],
  ])('%s -> %i %s', async (err, status, code) => {
    const res = aiErrorResponse(err);
    expect(res.status).toBe(status);
    const body = (await res.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe(code);
    expect(body.error.message).not.toMatch(/boom|x$/);
  });

  it("Google's own limit says 'for now', not only 'tomorrow' (it can be per-minute)", async () => {
    const body = (await aiErrorResponse(new GeminiError('quota', 'x')).json()) as { error: { message: string } };
    expect(body.error.message).toMatch(/for now/);
  });

  it('a throwing AI dependency never escapes the handler', async () => {
    const scan = vi.fn().mockRejectedValue(new GeminiError('quota', 'limit'));
    const res = await createRoutes({ guard: guard(), scan })['/api/scan']!(post('/api/scan', scanBody));
    expect(res.status).toBe(429);
  });
});

describe('Gemini key handling', () => {
  it('no GEMINI_API_KEY -> 503 ai_unavailable, nothing sent anywhere', async () => {
    expect(geminiTransportFromEnv({})).toBe(MISSING_KEY_TRANSPORT);
    expect(geminiTransportFromEnv({ GEMINI_API_KEY: '   ' })).toBe(MISSING_KEY_TRANSPORT);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const routes = createRoutes({ guard: guard(), ...aiDeps(MISSING_KEY_TRANSPORT, MISSING_KEY_TRANSPORT, 'm') });
    const res = await routes['/api/scan']!(post('/api/scan', scanBody));
    expect(res.status).toBe(503);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('with a key -> the REST transport', () => {
    expect(geminiTransportFromEnv({ GEMINI_API_KEY: 'k' })).not.toBe(MISSING_KEY_TRANSPORT);
  });

  it('model from GEMINI_MODEL, else the default', () => {
    expect(geminiModel({})).toBe('gemini-2.5-flash');
    expect(geminiModel({ GEMINI_MODEL: 'gemini-flash-latest' })).toBe('gemini-flash-latest');
  });
});

describe('dev server fake-AI mode', () => {
  const dev = () => createDevApi({ env: { LEMMECOOK_FAKE_AI: '1', APP_PASSCODE: PASS } });

  it('scan answers from scan/fake.json', async () => {
    const api = dev();
    expect(api.fakeAi).toBe(true);
    const res = await api.routes['/api/scan']!(post('/api/scan', scanBody));
    const body = (await res.json()) as ScanResponse;
    expect(body.items.map((i) => i.name)).toContain('eggs');
    expect(body.items.some((i) => i.confidence < 0.6)).toBe(true);
  });

  it('recipes: first search vs "More ideas" give different recipes, through the real checks', async () => {
    const api = dev();
    const first = (await (await api.routes['/api/recipes']!(post('/api/recipes', recipesBody()))).json()) as RecipesResponse;
    expect(first.recipes.length).toBeGreaterThanOrEqual(6);
    expect(first.recipes.length).toBeLessThanOrEqual(10);
    const shown = first.recipes.map((r) => r.recipe.id);
    const more = (await (await api.routes['/api/recipes']!(post('/api/recipes', recipesBody({ exclude: shown })))).json()) as RecipesResponse;
    expect(more.recipes.length).toBeGreaterThan(0);
    expect(more.recipes.filter((r) => shown.includes(r.recipe.id))).toEqual([]);
  });

  it('still needs the passcode', async () => {
    const res = await dev().routes['/api/recipes']!(post('/api/recipes', recipesBody(), 'wrong'));
    expect(res.status).toBe(401);
  });

  it('without the fake flag and without a key, AI calls answer 503', async () => {
    const api = createDevApi({ env: { APP_PASSCODE: PASS } });
    expect(api.fakeAi).toBe(false);
    expect((await api.routes['/api/scan']!(post('/api/scan', scanBody))).status).toBe(503);
  });
});
