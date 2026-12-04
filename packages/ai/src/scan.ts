// Cloud reader: photo -> validated ingredient list. The photo is used for
// this one call and never stored or logged.
import type { ScanRequest, ScanResponse } from '@lemmecook/core';
import { generateValidated, parseScanText } from './parse.js';
import { SCAN_SYSTEM_PROMPT, buildScanParts } from './prompts.js';
import { SCAN_RESPONSE_SCHEMA } from './schemas.js';
import { DEFAULT_GEMINI_MODEL, type GeminiTransport } from './types.js';

export interface ScanOptions {
  model?: string;
  /** Clock for timing (ms). Injected in tests. */
  now?: () => number;
}

export async function scanPhoto(
  transport: GeminiTransport,
  request: ScanRequest,
  options: ScanOptions = {},
): Promise<ScanResponse> {
  const model = options.model || DEFAULT_GEMINI_MODEL;
  const now = options.now ?? (() => performance.now());
  const started = now();
  const { value: items } = await generateValidated(
    transport,
    {
      task: 'scan',
      model,
      systemInstruction: SCAN_SYSTEM_PROMPT,
      parts: buildScanParts(request.image.base64),
      responseSchema: SCAN_RESPONSE_SCHEMA,
      temperature: 0.2,
      maxOutputTokens: 2048,
    },
    parseScanText,
  );
  return { items, model, ms: Math.max(0, Math.round(now() - started)) };
}
