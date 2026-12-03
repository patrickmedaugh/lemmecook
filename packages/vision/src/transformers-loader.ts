// The one place that loads Transformers.js.
//
// BLOCKED (2026-12-03): `npm install @huggingface/transformers` fails in the
// team session — its dependency onnxruntime-node downloads binaries from
// api.nuget.org in an install script, and that host is blocked. Until the
// dependency is installed, the import below is a runtime lookup that fails
// with a clear message (the Bake-off screen shows "couldn't read that photo"),
// and the app still builds. Once installed, replace the body with:
//   return (await import('@huggingface/transformers')) as unknown as TransformersLike;
// so Vite bundles it into the worker.
import type { TransformersLike } from './vlm';

const MODULE_NAME = '@huggingface/transformers';

export class ModelLibraryMissingError extends Error {
  constructor() {
    super('The on-device model library is not installed in this build yet.');
    this.name = 'ModelLibraryMissingError';
  }
}

export async function loadTransformers(): Promise<TransformersLike> {
  try {
    return (await import(/* @vite-ignore */ MODULE_NAME)) as TransformersLike;
  } catch {
    throw new ModelLibraryMissingError();
  }
}
