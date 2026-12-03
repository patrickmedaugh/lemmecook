// ESLint flat config. The purity rules for packages/core are architecture
// rules (CLAUDE.md §2) — do not loosen them without a DECISIONS.md entry.
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Globals that mean network, DOM, timers, storage or the environment. */
const IMPURE_GLOBALS = [
  'window', 'document', 'navigator', 'location', 'self', 'globalThis',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Request', 'Response', 'Headers',
  'setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'clearImmediate',
  'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask',
  'localStorage', 'sessionStorage', 'indexedDB', 'caches',
  'performance', 'crypto', 'process', 'Buffer', 'require',
].map((name) => ({ name, message: 'packages/core is pure: no network, DOM, timers, storage or environment.' }));

/** Server-only code must never reach the browser bundle. */
const SERVER_ONLY_IMPORTS = {
  patterns: [
    { group: ['@lemmecook/ai', '@lemmecook/ai/*'], message: 'packages/ai is server-side only (it holds the Gemini client).' },
    { regex: '(^|/)api(/|$)', message: 'Browser code must not import api/ (server code).' },
    { regex: '^node:', message: 'No Node built-ins in browser code.' },
  ],
};

export default defineConfig(
  {
    ignores: [
      '**/node_modules/**', '**/dist/**', '.vercel/**',
      'playwright-report/**', 'test-results/**', 'coverage/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      // Logs on Vercel are visible; a stray console.log could leak a photo or a prompt.
      'no-console': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },

  // ---- packages/core: pure food logic -------------------------------------
  {
    files: ['packages/core/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-globals': ['error', ...IMPURE_GLOBALS],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'No randomness in packages/core: pass ids/seeds in.' },
        { object: 'Date', property: 'now', message: 'No clock in packages/core: pass the date in.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: 'No clock in packages/core: pass the date in.' },
        { selector: "CallExpression[callee.name='Date']", message: 'No clock in packages/core: pass the date in.' },
        { selector: 'ImportExpression', message: 'No dynamic imports in packages/core.' },
      ],
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\.{1,2}/)', message: 'packages/core has no dependencies: relative imports only.' }] },
      ],
    },
  },
  {
    // Core tests may import vitest; everything else above still applies.
    files: ['packages/core/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '^(?!\\.{1,2}/|vitest$)', message: 'Core tests: relative imports and vitest only.' }] },
      ],
    },
  },

  // ---- server: packages/ai and api/ ----------------------------------------
  {
    files: ['packages/ai/**/*.ts', 'api/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['@lemmecook/vision', '@lemmecook/web'], message: 'Server code must not import browser packages.' },
          ],
        },
      ],
    },
  },

  // ---- browser: apps/web and packages/vision ------------------------------
  {
    files: ['apps/web/src/**/*.{ts,tsx}', 'packages/vision/**/*.ts'],
    languageOptions: { globals: { ...globals.browser } },
    rules: { 'no-restricted-imports': ['error', SERVER_ONLY_IMPORTS] },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },

  // ---- tooling: configs, e2e -----------------------------------------------
  {
    files: ['*.{js,ts}', 'apps/web/vite.config.ts', 'e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
);
