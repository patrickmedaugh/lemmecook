// packages/ai — Gemini free tier (server-side only). Built by food-ai-dev in Sprint 0.
// See docs/sprints/sprint-00-tech-plan.md for the contract.

/** Default free-tier model with image input. Override with GEMINI_MODEL. Verify in AI Studio at setup. */
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

/**
 * The only thing that talks to Gemini. Tests and fake-AI mode use a fixture
 * transport instead; CI never uses the real one.
 */
export interface GeminiTransport {
  /** Returns the model's raw text (expected to be JSON). Throws GeminiError on HTTP/quota errors. */
  generate(request: GeminiRequest): Promise<string>;
}

export interface GeminiRequest {
  model: string;
  systemInstruction: string;
  /** Text parts and at most one inline JPEG (scan only). */
  parts: Array<{ text: string } | { inlineData: { mimeType: 'image/jpeg'; data: string } }>;
  /** JSON schema passed as responseSchema (responseMimeType application/json). */
  responseSchema: unknown;
}

export type GeminiErrorKind = 'quota' | 'unavailable' | 'bad_response';

export class GeminiError extends Error {
  constructor(
    readonly kind: GeminiErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'GeminiError';
  }
}
