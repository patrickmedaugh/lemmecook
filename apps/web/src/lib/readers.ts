// Picks the on-device reader. In fake-AI mode (Playwright, local dev) it is the
// fixture reader from packages/vision; otherwise the real in-browser model.
// Loaded lazily so the model code isn't in the first page load.
import type { IngredientReader } from '@lemmecook/core';
import type { OnDeviceModelId } from '@lemmecook/vision';
import { FAKE_AI } from '../config';
import { ApiCallError } from './client';

/** The factories packages/vision provides (tech plan, Sprint 0). */
interface VisionFactories {
  createOnDeviceReader?: (options: { model: OnDeviceModelId }) => IngredientReader;
  createFakeOnDeviceReader?: () => IngredientReader;
}

const cache = new Map<OnDeviceModelId, Promise<IngredientReader>>();

async function load(modelId: OnDeviceModelId): Promise<IngredientReader> {
  const vision = (await import('@lemmecook/vision')) as VisionFactories;
  const reader = FAKE_AI
    ? vision.createFakeOnDeviceReader?.()
    : vision.createOnDeviceReader?.({ model: modelId });
  if (!reader) throw new ApiCallError('reader_failed', 'The on-device reader is not available yet.');
  return reader;
}

export function getOnDeviceReader(modelId: OnDeviceModelId): Promise<IngredientReader> {
  let reader = cache.get(modelId);
  if (!reader) {
    reader = load(modelId);
    reader.catch(() => cache.delete(modelId));
    cache.set(modelId, reader);
  }
  return reader;
}
