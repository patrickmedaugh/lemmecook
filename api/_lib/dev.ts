// Mounted by the Vite dev server (apps/web/vite.config.ts) so Playwright and
// local dev hit the same handlers as production. With LEMMECOOK_FAKE_AI=1 the
// AI calls are answered from recorded fixtures (fixtures/ai/) — never Google.
import { readFileSync } from 'node:fs';
import { createFixtureTransport } from '@lemmecook/ai';
import { aiDeps, geminiModel, geminiTransportFromEnv } from './ai.js';
import { QuotaGuard, guardConfigFromEnv } from './guard.js';
import { createRoutes, type ApiDeps, type Handler } from './handlers.js';

export interface DevApiOptions {
  env: Record<string, string | undefined>;
}

const FIXTURES = new URL('../../fixtures/ai/', import.meta.url);

function fixture(path: string): string {
  return readFileSync(new URL(path, FIXTURES), 'utf8');
}

/**
 * Fake AI: scan answers from scan/fake.json; recipes from recipes/fake-1.json
 * on a first search and recipes/fake-2.json for "More ideas" (any exclude
 * list). Chosen per request, so parallel Playwright workers don't interfere.
 * Both still go through packages/ai validation and packages/core checks.
 */
export function fakeAiDeps(): Pick<ApiDeps, 'scan' | 'recipes'> {
  const scan = createFixtureTransport([fixture('scan/fake.json')]);
  const first = fixture('recipes/fake-1.json');
  const more = fixture('recipes/fake-2.json');
  return aiDeps(scan, (exclude) => createFixtureTransport([exclude.length > 0 ? more : first]), 'fixture');
}

export function createDevApi({ env }: DevApiOptions): { fakeAi: boolean; routes: Record<string, Handler> } {
  const fakeAi = env.LEMMECOOK_FAKE_AI === '1';
  let ai: Pick<ApiDeps, 'scan' | 'recipes'>;
  if (fakeAi) {
    ai = fakeAiDeps();
  } else {
    // Local manual testing only: real Gemini if GEMINI_API_KEY is in an untracked .env.local.
    const transport = geminiTransportFromEnv(env);
    ai = aiDeps(transport, transport, geminiModel(env));
  }
  const deps: ApiDeps = { guard: new QuotaGuard(guardConfigFromEnv(env)), ...ai };
  return { fakeAi, routes: createRoutes(deps) };
}
