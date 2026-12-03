import { describe, expect, it } from 'vitest';
import { DEFAULT_GEMINI_MODEL, GeminiError } from './index.js';

describe('packages/ai scaffold', () => {
  it('defaults to a free-tier Gemini model', () => {
    expect(DEFAULT_GEMINI_MODEL).toMatch(/^gemini-/);
  });

  it('GeminiError carries a kind', () => {
    const err = new GeminiError('quota', 'daily limit');
    expect(err.kind).toBe('quota');
    expect(err).toBeInstanceOf(Error);
  });
});
