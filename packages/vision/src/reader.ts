// The on-device IngredientReader: same contract and output validation as the
// cloud reader, but the photo is read inside a Web Worker on the phone.
import type { IngredientReader, ReadOptions, ReaderResult, ResizedPhoto } from '@lemmecook/core';
import { ON_DEVICE_MODELS, chooseModel, type Device, type OnDeviceModel, type OnDeviceModelId } from './models';
import { parseOnDeviceOutput } from './prompt';
import type { ReadMessage, WorkerLike, WorkerReply } from './protocol';

/** Minimal navigator shape for WebGPU detection (real navigator fits). */
export interface NavigatorLike {
  gpu?: { requestAdapter(): Promise<unknown> };
}

/** True if the browser exposes WebGPU and can get an adapter. Never throws. */
export async function detectWebGpu(nav: NavigatorLike | undefined = globalThis.navigator as NavigatorLike | undefined): Promise<boolean> {
  try {
    if (!nav?.gpu) return false;
    return (await nav.gpu.requestAdapter()) != null;
  } catch {
    return false;
  }
}

export interface OnDeviceReaderOptions {
  model: OnDeviceModelId;
  /** Injected in tests; defaults to the real module worker. */
  createWorker?: () => WorkerLike;
  detectWebGpu?: () => Promise<boolean>;
  now?: () => number;
}

function defaultWorker(): WorkerLike {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'lemmecook-on-device-reader' }) as unknown as WorkerLike;
}

export interface OnDeviceReader extends IngredientReader {
  /** Which model/device will run (after WebGPU detection). */
  resolve(): Promise<{ modelId: OnDeviceModelId; device: Device; fellBack: boolean; model: OnDeviceModel }>;
}

export function createOnDeviceReader(options: OnDeviceReaderOptions): OnDeviceReader {
  const detect = options.detectWebGpu ?? (() => detectWebGpu());
  const now = options.now ?? (() => performance.now());
  let worker: WorkerLike | undefined;
  let nextId = 1;
  const pending = new Map<number, { onReply: (reply: WorkerReply) => void }>();
  let resolved: ReturnType<OnDeviceReader['resolve']> | undefined;

  const getWorker = (): WorkerLike => {
    if (!worker) {
      worker = (options.createWorker ?? defaultWorker)();
      worker.addEventListener('message', (event: { data: WorkerReply }) => {
        pending.get(event.data.id)?.onReply(event.data);
      });
      worker.addEventListener('error', (event: { message?: string }) => {
        for (const [id, p] of pending) p.onReply({ type: 'error', id, message: event.message || 'The on-device reader stopped.' });
      });
    }
    return worker;
  };

  const resolve: OnDeviceReader['resolve'] = () => {
    resolved ??= detect().then((hasWebGpu) => {
      const choice = chooseModel(options.model, hasWebGpu);
      return { ...choice, model: ON_DEVICE_MODELS[choice.modelId] };
    });
    return resolved;
  };

  return {
    id: 'on-device',
    label: 'On this phone',
    sendsPhotoOffDevice: false,
    resolve,
    async read(photo: ResizedPhoto, readOptions: ReadOptions = {}): Promise<ReaderResult> {
      const { signal, onProgress } = readOptions;
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const { modelId, device, model } = await resolve();
      const id = nextId++;
      const started = now();
      return new Promise<ReaderResult>((done, fail) => {
        const finish = () => pending.delete(id);
        signal?.addEventListener('abort', () => {
          finish();
          fail(new DOMException('Cancelled', 'AbortError'));
        });
        pending.set(id, {
          onReply(reply) {
            if (reply.type === 'progress') {
              onProgress?.(reply.progress);
              return;
            }
            finish();
            if (reply.type === 'error') {
              fail(new Error(reply.message));
              return;
            }
            done({
              items: parseOnDeviceOutput(reply.text),
              // The worker times photo-in to text-out, excluding the one-time download.
              ms: Number.isFinite(reply.ms) && reply.ms >= 0 ? reply.ms : Math.round(now() - started),
              readerId: 'on-device',
              model: `${model.label.replace(/\s*\(.*\)$/, '')} (${device})`,
            });
          },
        });
        // Copy the bytes so the caller's photo stays usable (e.g. for "Compare with Gemini").
        const jpeg = photo.bytes.slice().buffer;
        const message: ReadMessage = { type: 'read', id, modelId, device, jpeg };
        getWorker().postMessage(message, [jpeg]);
      });
    },
  };
}

/** Cache name Transformers.js uses for downloaded model files in the browser. */
export const MODEL_CACHE_NAME = 'transformers-cache';

/** Minimal CacheStorage shape (real `caches` fits). */
export interface CacheStorageLike {
  has(name: string): Promise<boolean>;
  open(name: string): Promise<{ keys(): Promise<ReadonlyArray<{ url: string }>> }>;
}

/**
 * Best effort: has this model been downloaded before? Used to show the
 * one-time download size only on the first run. False when unsure.
 */
export async function isModelCached(
  modelId: OnDeviceModelId,
  cacheStorage: CacheStorageLike | undefined = (globalThis as { caches?: CacheStorageLike }).caches,
): Promise<boolean> {
  try {
    if (!cacheStorage || !(await cacheStorage.has(MODEL_CACHE_NAME))) return false;
    const cache = await cacheStorage.open(MODEL_CACHE_NAME);
    const repo = ON_DEVICE_MODELS[modelId].repo;
    return (await cache.keys()).some((req) => req.url.includes(`/${repo}/`) && /\.onnx/.test(req.url));
  } catch {
    return false;
  }
}
