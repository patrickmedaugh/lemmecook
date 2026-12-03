// Mounted by the Vite dev server (apps/web/vite.config.ts) so Playwright and
// local dev hit the same handlers as production. With LEMMECOOK_FAKE_AI=1 the
// AI calls are answered from recorded fixtures (fixtures/ai/) — never Google.
import { QuotaGuard, guardConfigFromEnv } from './guard.js';
import { createRoutes, type ApiDeps, type Handler } from './handlers.js';

export interface DevApiOptions {
  env: Record<string, string | undefined>;
}

export function createDevApi({ env }: DevApiOptions): { fakeAi: boolean; routes: Record<string, Handler> } {
  const fakeAi = env.LEMMECOOK_FAKE_AI === '1';
  const deps: ApiDeps = {
    guard: new QuotaGuard(guardConfigFromEnv(env)),
    // food-ai-dev: when fakeAi, wire scan/recipes to packages/ai with a
    // fixture transport reading fixtures/ai/. When not fakeAi and
    // GEMINI_API_KEY is set, use the real transport (local manual testing only).
  };
  return { fakeAi, routes: createRoutes(deps) };
}
