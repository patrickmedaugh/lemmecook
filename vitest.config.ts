import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// Unit tests only (Node). Playwright specs live in e2e/ and run via `npm run test:e2e`.
// Workspace packages resolve to their TypeScript source via the "source" export condition.
export default defineConfig({
  resolve: { conditions: ['source', ...defaultServerConditions] },
  ssr: { resolve: { conditions: ['source', ...defaultServerConditions] } },
  test: {
    projects: [
      { extends: true, test: { name: 'core', include: ['packages/core/src/**/*.test.ts'], environment: 'node' } },
      { extends: true, test: { name: 'ai', include: ['packages/ai/src/**/*.test.ts'], environment: 'node' } },
      { extends: true, test: { name: 'vision', include: ['packages/vision/src/**/*.test.ts'], environment: 'node' } },
      { extends: true, test: { name: 'api', include: ['api/**/*.test.ts'], environment: 'node' } },
      { extends: true, test: { name: 'web', include: ['apps/web/src/**/*.test.{ts,tsx}'], environment: 'node' } },
    ],
  },
});
