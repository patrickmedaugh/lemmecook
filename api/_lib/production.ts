// Production dependencies for the Vercel functions. One instance per warm
// serverless instance (module scope), so the in-memory guard persists while
// the instance is warm. There is deliberately NO fake-AI switch here: fake
// mode exists only in the Vite dev server (api/_lib/dev.ts).
import { aiDeps, geminiModel, geminiTransportFromEnv } from './ai.js';
import { QuotaGuard, guardConfigFromEnv } from './guard.js';
import type { ApiDeps } from './handlers.js';

let deps: ApiDeps | undefined;

export function productionDeps(env: Record<string, string | undefined> = process.env): ApiDeps {
  if (!deps) {
    // GEMINI_API_KEY is read here, server-side only; never returned or logged.
    const transport = geminiTransportFromEnv(env);
    deps = {
      guard: new QuotaGuard(guardConfigFromEnv(env)),
      ...aiDeps(transport, transport, geminiModel(env)),
    };
  }
  return deps;
}
