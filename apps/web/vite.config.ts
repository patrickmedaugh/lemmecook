import { fileURLToPath } from 'node:url';
import type { IncomingMessage } from 'node:http';
import react from '@vitejs/plugin-react';
import {
  defaultClientConditions,
  defaultServerConditions,
  defineConfig,
  loadEnv,
  type Plugin,
} from 'vite';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const devApiEntry = fileURLToPath(new URL('../../api/_lib/dev.ts', import.meta.url));

type Handler = (request: Request) => Promise<Response>;
interface DevApiModule {
  createDevApi(options: { env: Record<string, string | undefined> }): {
    fakeAi: boolean;
    routes: Record<string, Handler>;
  };
}

async function toRequest(req: IncomingMessage, url: URL): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(', '));
  }
  const method = req.method ?? 'GET';
  const hasBody = method !== 'GET' && method !== 'HEAD' && chunks.length > 0;
  return new Request(url, { method, headers, body: hasBody ? Buffer.concat(chunks) : null });
}

/**
 * Serves api/ handlers from the Vite dev server, so local dev and Playwright
 * use the same passcode / rate limit / daily cap code as Vercel. AI answers
 * come from fixtures when LEMMECOOK_FAKE_AI=1. Dev server only — never built
 * into the app.
 */
function devApi(env: Record<string, string | undefined>): Plugin {
  return {
    name: 'lemmecook-dev-api',
    apply: 'serve',
    configureServer(server) {
      let api: Promise<ReturnType<DevApiModule['createDevApi']>> | undefined;
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        void (async () => {
          api ??= (server.ssrLoadModule(devApiEntry) as Promise<DevApiModule>).then((m) =>
            m.createDevApi({ env }),
          );
          const { routes } = await api;
          const url = new URL(req.url ?? '/', 'http://localhost');
          const handler = routes[url.pathname];
          if (!handler) {
            res.statusCode = 404;
            res.end();
            return;
          }
          const response = await handler(await toRequest(req, url));
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        })().catch(next);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Server-side env for the dev API (may include GEMINI_API_KEY from an
  // untracked .env.local at the repo root). Never exposed to the browser:
  // only VITE_* variables reach client code.
  const env = { ...loadEnv(mode, repoRoot, ''), ...process.env };
  return {
    plugins: [react(), devApi(env)],
    resolve: { conditions: ['source', ...defaultClientConditions] },
    ssr: { resolve: { conditions: ['source', ...defaultServerConditions] } },
    server: { port: 5173, strictPort: true },
    base: '/',
    build: { outDir: 'dist', sourcemap: true },
    // Module worker (reader.ts uses type: 'module'); lets the on-device reader
    // lazy-load Transformers.js as its own chunk.
    worker: { format: 'es' as const },
  };
});
