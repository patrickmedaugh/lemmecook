import { describe, expect, it, vi } from 'vitest';
import { PASSCODE_HEADER, type RecipesRequest } from '@lemmecook/core';
import { DEFAULT_GUARD_CONFIG, QuotaGuard } from './guard.js';
import { createRoutes, type ApiDeps } from './handlers.js';

const PASS = 'basil';

function routes(extra: Partial<ApiDeps> = {}) {
  return createRoutes({ guard: new QuotaGuard({ ...DEFAULT_GUARD_CONFIG, passcode: PASS }), ...extra });
}

function post(path: string, body: unknown, passcode: string | null = PASS, ip = '203.0.113.7'): Request {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-forwarded-for': ip };
  if (passcode !== null) headers[PASSCODE_HEADER] = passcode;
  return new Request(`http://localhost${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
}

const validRecipes: RecipesRequest = {
  ingredients: ['eggs', 'green onion'],
  staples: ['salt'],
  diet: { diets: ['vegetarian'], avoid: [] },
  exclude: [],
};
const validScan = { image: { mimeType: 'image/jpeg', base64: 'AAAA' } };

describe('API routes: passcode gate (S-00-1)', () => {
  it.each(['/api/passcode', '/api/scan', '/api/recipes'])('%s refuses a missing or wrong passcode', async (path) => {
    const r = routes({ scan: vi.fn(), recipes: vi.fn() });
    const body = path === '/api/scan' ? validScan : validRecipes;
    expect((await r[path]!(post(path, body, null))).status).toBe(401);
    const res = await r[path]!(post(path, body, 'parsley'));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: 'bad_passcode' } });
  });

  it('never calls the AI without the right passcode', async () => {
    const scan = vi.fn();
    const recipes = vi.fn();
    const r = routes({ scan, recipes });
    await r['/api/scan']!(post('/api/scan', validScan, 'wrong'));
    await r['/api/recipes']!(post('/api/recipes', validRecipes, null));
    expect(scan).not.toHaveBeenCalled();
    expect(recipes).not.toHaveBeenCalled();
  });

  it('/api/passcode answers 204 for the right passcode', async () => {
    const res = await routes()['/api/passcode']!(post('/api/passcode', {}));
    expect(res.status).toBe(204);
  });

  it('rejects non-POST', async () => {
    const res = await routes()['/api/scan']!(new Request('http://localhost/api/scan'));
    expect(res.status).toBe(405);
  });
});

describe('API routes: request shape', () => {
  it('recipes request with a photo attached is rejected and never reaches the AI (S-00-5)', async () => {
    const recipes = vi.fn();
    const r = routes({ recipes });
    const res = await r['/api/recipes']!(post('/api/recipes', { ...validRecipes, image: validScan.image }));
    expect(res.status).toBe(400);
    expect(recipes).not.toHaveBeenCalled();
  });

  it('recipes request with unknown diet is rejected', async () => {
    const res = await routes({ recipes: vi.fn() })['/api/recipes']!(
      post('/api/recipes', { ...validRecipes, diet: { diets: ['carnivore'], avoid: [] } }),
    );
    expect(res.status).toBe(400);
  });

  it('scan request must be a JPEG in base64', async () => {
    const r = routes({ scan: vi.fn() });
    expect((await r['/api/scan']!(post('/api/scan', { image: { mimeType: 'image/png', base64: 'AAAA' } }))).status).toBe(400);
    expect((await r['/api/scan']!(post('/api/scan', { image: { mimeType: 'image/jpeg', base64: 'not base64!' } }))).status).toBe(400);
  });

  it('valid requests reach the injected AI and return its JSON', async () => {
    const recipes = vi.fn().mockResolvedValue({ recipes: [], dropped: 0, model: 'fixture' });
    const res = await routes({ recipes })['/api/recipes']!(post('/api/recipes', validRecipes));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(recipes).toHaveBeenCalledWith(validRecipes);
  });

  it('returns 501 while the AI is not wired', async () => {
    const res = await routes()['/api/scan']!(post('/api/scan', validScan));
    expect(res.status).toBe(501);
  });
});
