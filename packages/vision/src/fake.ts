// Fake on-device reader for Playwright and local fake-AI mode: answers from a
// fixed list, with the same progress stages as the real one (download on the
// first read only). Nothing is downloaded and the photo isn't looked at.
import type { DetectedIngredient, IngredientReader, ReadOptions, ReadProgress, ReaderResult } from '@lemmecook/core';
import { validateDetectedItems } from '@lemmecook/core';
import { DEFAULT_ON_DEVICE_MODEL, ON_DEVICE_MODELS, type OnDeviceModelId } from './models';

/** What the fake "sees". Unique names; two below 0.6 so "check this" shows. */
export const FAKE_ON_DEVICE_ITEMS: readonly DetectedIngredient[] = [
  { name: 'eggs', amount: '6', confidence: 0.91 },
  { name: 'milk', confidence: 0.88 },
  { name: 'butter', confidence: 0.8 },
  { name: 'cheddar', confidence: 0.74 },
  { name: 'carrots', amount: '4', confidence: 0.69 },
  { name: 'ketchup', confidence: 0.63 },
  { name: 'lettuce', confidence: 0.48 },
  { name: 'orange juice', confidence: 0.41 },
];

export interface FakeOnDeviceReaderOptions {
  model?: OnDeviceModelId;
  items?: readonly DetectedIngredient[];
  /** Delay between progress steps (ms). Small, so the UI can show progress. */
  stepMs?: number;
  /** Start as if the model were already downloaded. */
  cached?: boolean;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createFakeOnDeviceReader(options: FakeOnDeviceReaderOptions = {}): IngredientReader {
  const modelId = options.model ?? DEFAULT_ON_DEVICE_MODEL;
  const model = ON_DEVICE_MODELS[modelId];
  const items = validateDetectedItems([...(options.items ?? FAKE_ON_DEVICE_ITEMS)]) ?? [];
  const stepMs = options.stepMs ?? 40;
  let downloaded = options.cached ?? false;

  return {
    id: 'on-device',
    label: 'On this phone',
    sendsPhotoOffDevice: false,
    async read(_photo, readOptions: ReadOptions = {}): Promise<ReaderResult> {
      const { onProgress, signal } = readOptions;
      const step = async (progress: ReadProgress) => {
        if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
        onProgress?.(progress);
        await wait(stepMs);
      };
      if (!downloaded) {
        const total = model.approxDownloadMb * 1024 * 1024;
        for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
          await step({ stage: 'downloading', loadedBytes: Math.round(total * fraction), totalBytes: total });
        }
        downloaded = true;
      }
      await step({ stage: 'loading' });
      const started = performance.now();
      await step({ stage: 'reading' });
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      return {
        items: items.map((i) => ({ ...i })),
        ms: Math.max(1, Math.round(performance.now() - started)),
        readerId: 'on-device',
        model: `${model.label.replace(/\s*\(.*\)$/, '')} (fake)`,
      };
    },
  };
}
