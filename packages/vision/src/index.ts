// packages/vision — the on-device IngredientReader (browser only). A small
// vision-language model runs in a Web Worker with Transformers.js (WebGPU,
// WASM fallback); the model downloads once and the browser caches it.
export {
  ON_DEVICE_MODELS,
  DEFAULT_ON_DEVICE_MODEL,
  WASM_FALLBACK_MODEL,
  chooseModel,
  isOnDeviceModelId,
  type Device,
  type OnDeviceModel,
  type OnDeviceModelId,
} from './models';
export { ON_DEVICE_PROMPT, parseOnDeviceOutput } from './prompt';
export {
  createOnDeviceReader,
  detectWebGpu,
  isModelCached,
  MODEL_CACHE_NAME,
  type OnDeviceReader,
  type OnDeviceReaderOptions,
  type NavigatorLike,
  type CacheStorageLike,
} from './reader';
export { createFakeOnDeviceReader, FAKE_ON_DEVICE_ITEMS, type FakeOnDeviceReaderOptions } from './fake';
export { ModelLibraryMissingError } from './transformers-loader';
export type { ReadMessage, WorkerReply, WorkerLike } from './protocol';
