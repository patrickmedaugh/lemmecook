// Picks the on-device reader. In fake-AI mode (Playwright, local dev) it is the
// fixture reader from packages/vision; otherwise the real in-browser model.
// packages/vision is loaded lazily so model code isn't in the first page load.
import type { IngredientReader } from '@lemmecook/core';
import type { OnDeviceModelId } from '@lemmecook/vision';
import { FAKE_AI } from '../config';

const vision = () => import('@lemmecook/vision');
const cache = new Map<OnDeviceModelId, Promise<IngredientReader>>();

export function getOnDeviceReader(modelId: OnDeviceModelId): Promise<IngredientReader> {
  let reader = cache.get(modelId);
  if (!reader) {
    reader = vision().then((v) =>
      FAKE_AI ? v.createFakeOnDeviceReader({ model: modelId }) : v.createOnDeviceReader({ model: modelId }),
    );
    reader.catch(() => cache.delete(modelId));
    cache.set(modelId, reader);
  }
  return reader;
}

/** Can this browser use WebGPU? (Fake mode: yes, so tests see the chosen model.) */
export async function hasWebGpu(): Promise<boolean> {
  if (FAKE_AI) return true;
  return (await vision()).detectWebGpu();
}

/** Is the model already in this browser's cache (no download needed)? */
export async function isCached(modelId: OnDeviceModelId): Promise<boolean> {
  if (FAKE_AI) return false;
  return (await vision()).isModelCached(modelId);
}
