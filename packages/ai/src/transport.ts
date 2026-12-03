// Gemini transports. The REST one is used only by production/dev functions
// with a real key; tests and fake-AI mode use the fixture transport.
// Never log or echo request bodies: they can contain photos.
import { GeminiError, type GeminiRequest, type GeminiTransport } from './types.js';

export interface RestTransportOptions {
  apiKey: string;
  /** Injected in tests; defaults to global fetch. */
  fetch?: typeof fetch;
  timeoutMs?: number;
  baseUrl?: string;
}

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

interface GenerateContentResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}

/** Builds the generateContent body. Exported for tests (request-shape checks). */
export function toGenerateContentBody(request: GeminiRequest): unknown {
  return {
    systemInstruction: { parts: [{ text: request.systemInstruction }] },
    contents: [{ role: 'user', parts: request.parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: request.responseSchema,
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
      thinkingConfig: { thinkingBudget: 0 },
    },
  };
}

/** Gemini REST (generateContent) over fetch. The key goes in a header, never the URL. */
export function createRestTransport(options: RestTransportOptions): GeminiTransport {
  const doFetch = options.fetch ?? fetch;
  const base = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 25_000;
  if (!options.apiKey) throw new GeminiError('unavailable', 'Gemini API key is not set.');

  return {
    async generate(request) {
      const url = `${base}/models/${encodeURIComponent(request.model)}:generateContent`;
      let response: Response;
      try {
        response = await doFetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': options.apiKey },
          body: JSON.stringify(toGenerateContentBody(request)),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new GeminiError('unavailable', 'Could not reach Gemini.');
      }
      if (response.status === 429) throw new GeminiError('quota', 'Gemini free-tier limit reached.');
      if (!response.ok) throw new GeminiError('unavailable', `Gemini answered HTTP ${response.status}.`);
      let data: GenerateContentResponse;
      try {
        data = (await response.json()) as GenerateContentResponse;
      } catch {
        throw new GeminiError('bad_response', 'Gemini sent a response that is not JSON.');
      }
      if (data.promptFeedback?.blockReason) {
        throw new GeminiError('bad_response', `Gemini blocked the request (${data.promptFeedback.blockReason}).`);
      }
      const candidate = data.candidates?.[0];
      const text = (candidate?.content?.parts ?? [])
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('');
      // Empty or cut-off text is handed back as-is; the caller's validation
      // rejects it and retries once.
      return text;
    },
  };
}

/**
 * Answers from recorded response texts, in order (cycling). Used by tests
 * and fake-AI mode — never touches the network.
 */
export function createFixtureTransport(texts: readonly string[] | ((request: GeminiRequest, call: number) => string)): GeminiTransport & { calls: GeminiRequest[] } {
  const calls: GeminiRequest[] = [];
  return {
    calls,
    async generate(request) {
      const call = calls.length;
      calls.push(request);
      if (typeof texts === 'function') return texts(request, call);
      if (texts.length === 0) throw new GeminiError('unavailable', 'No fixture response.');
      return texts[call % texts.length] ?? '';
    },
  };
}
