// Production dependencies for the Vercel functions. One instance per warm
// serverless instance (module scope), so the in-memory guard persists while
// the instance is warm. There is deliberately NO fake-AI switch here: fake
// mode exists only in the Vite dev server (api/_lib/dev.ts).
import { QuotaGuard, guardConfigFromEnv } from './guard.js';
import type { ApiDeps } from './handlers.js';

let deps: ApiDeps | undefined;

export function productionDeps(): ApiDeps {
  if (!deps) {
    deps = {
      guard: new QuotaGuard(guardConfigFromEnv(process.env)),
      // food-ai-dev: wire scan/recipes from packages/ai here using
      // process.env.GEMINI_API_KEY (server-side only; never returned or logged).
    };
  }
  return deps;
}
