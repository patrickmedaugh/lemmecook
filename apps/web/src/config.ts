// Build-time flags. Only VITE_* variables reach the browser; the Gemini key
// never does (it is not VITE_-prefixed and lives only in Vercel's env).

/** Fake-AI mode (Playwright, local dev): readers answer from fixtures, nothing leaves the machine. */
export const FAKE_AI = import.meta.env.VITE_FAKE_AI === '1';

/** The window.__lemmecook test hook is installed only in dev or fake-AI mode. */
export const TEST_HOOK_ENABLED = FAKE_AI || import.meta.env.DEV;
