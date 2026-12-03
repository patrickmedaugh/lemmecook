// The one place that loads Transformers.js (bundled by Vite into the worker).
//
// The ONNX Runtime WebAssembly files are served from our own build (Vite `?url`
// assets) instead of Transformers.js's default, cdn.jsdelivr.net — no third-party
// host for code, and the wasm always matches the bundled JS. Model files still
// download from huggingface.co on first use and are cached by the browser.
// Decision: docs/DECISIONS.md, 2026-12-03 "on-device library installed".
import ortAsyncifyMjs from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import ortAsyncifyWasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import ortPlainMjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import ortPlainWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import type { TransformersLike } from './vlm';

export interface OrtWasmPaths {
  mjs: string;
  wasm: string;
}

export interface BrowserInfo {
  userAgent: string;
  vendor: string;
  hasWebGpu: boolean;
}

/** Same rule as Transformers.js 4.x (isSafariBelow26 in its env setup). */
export function isSafariBelow26(userAgent: string, vendor: string): boolean {
  const isSafari =
    vendor.includes('Apple') &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|mercury|brave/i.test(userAgent) &&
    !userAgent.includes('Chrome') &&
    !userAgent.includes('Android');
  if (!isSafari) return false;
  const match = /Version\/(\d+)/.exec(userAgent);
  return match ? Number.parseInt(match[1] ?? '', 10) < 26 : false;
}

/**
 * Which ONNX Runtime build to load. Transformers.js uses the "asyncify" build,
 * except on Safari < 26 without WebGPU where it uses the plain one.
 */
export function chooseOrtWasm(info: BrowserInfo): 'asyncify' | 'plain' {
  return isSafariBelow26(info.userAgent, info.vendor) && !info.hasWebGpu ? 'plain' : 'asyncify';
}

export const ORT_WASM_URLS: Record<'asyncify' | 'plain', OrtWasmPaths> = {
  asyncify: { mjs: ortAsyncifyMjs, wasm: ortAsyncifyWasm },
  plain: { mjs: ortPlainMjs, wasm: ortPlainWasm },
};

function browserInfo(): BrowserInfo {
  const nav = globalThis.navigator as (Navigator & { gpu?: unknown }) | undefined;
  return { userAgent: nav?.userAgent ?? '', vendor: nav?.vendor ?? '', hasWebGpu: nav?.gpu != null };
}

/** What the worker needs: the model steps plus RawImage to decode the JPEG. */
export type BrowserTransformers = TransformersLike & {
  RawImage: { fromBlob(blob: Blob): Promise<unknown> };
};

let loading: Promise<BrowserTransformers> | undefined;

/** Loads the library once per worker and points it at our own wasm files. */
export function loadTransformers(): Promise<BrowserTransformers> {
  if (!loading) {
    const attempt = import('@huggingface/transformers').then((tf): BrowserTransformers => {
      const wasm = tf.env.backends.onnx.wasm;
      if (wasm) wasm.wasmPaths = { ...ORT_WASM_URLS[chooseOrtWasm(browserInfo())] };
      return tf satisfies BrowserTransformers;
    });
    attempt.catch(() => {
      loading = undefined;
    });
    loading = attempt;
  }
  return loading;
}
