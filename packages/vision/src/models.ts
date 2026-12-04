// On-device model shortlist (tech plan, Sprint 0). Sizes and licences are
// UNVERIFIED: huggingface.co is blocked from the team session; the bake-off
// measures the real numbers. The Transformers.js call shapes (model class,
// processor argument order) were checked against the installed 4.3.2 types.

export type Device = 'webgpu' | 'wasm';

export interface OnDeviceModel {
  /** Hugging Face repo id of the ONNX export (downloaded by the browser at runtime). */
  repo: string;
  label: string;
  /** Rough one-time download in MB for the chosen precision. UNVERIFIED until measured. */
  approxDownloadMb: number;
  licence: string;
  /** Transformers.js model class to load. */
  modelClass: 'AutoModelForImageTextToText' | 'AutoModelForVision2Seq';
  /** Processor call order: processor(image, text) or processor(text, [image]). */
  processorCall: 'image-text' | 'text-images';
  /** Per-file precision (Transformers.js `dtype`). */
  dtype: Record<string, string>;
  /** Needs WebGPU to be usable on a phone (too slow on WASM). */
  needsWebGpu: boolean;
}

/** Bake-off shortlist. Sizes are estimates — huggingface.co was blocked from the team session. */
export const ON_DEVICE_MODELS = {
  'lfm2.5-vl-1.6b': {
    repo: 'onnx-community/LFM2.5-VL-1.6B-ONNX',
    label: 'LFM2.5-VL 1.6B (default, needs WebGPU)',
    approxDownloadMb: 1200,
    licence: 'LFM Open License v1.0',
    modelClass: 'AutoModelForImageTextToText',
    processorCall: 'image-text',
    dtype: { embed_tokens: 'fp16', vision_encoder: 'fp16', decoder_model_merged: 'q4' },
    needsWebGpu: true,
  },
  'lfm2.5-vl-450m': {
    repo: 'onnx-community/LFM2.5-VL-450M-ONNX',
    label: 'LFM2.5-VL 450M (fallback without WebGPU)',
    approxDownloadMb: 450,
    licence: 'LFM Open License v1.0',
    modelClass: 'AutoModelForImageTextToText',
    processorCall: 'image-text',
    dtype: { embed_tokens: 'fp16', vision_encoder: 'fp16', decoder_model_merged: 'q4' },
    needsWebGpu: false,
  },
  'smolvlm-500m': {
    repo: 'HuggingFaceTB/SmolVLM-500M-Instruct',
    label: 'SmolVLM 500M (comparison)',
    approxDownloadMb: 550,
    licence: 'Apache-2.0',
    modelClass: 'AutoModelForVision2Seq',
    processorCall: 'text-images',
    dtype: { embed_tokens: 'fp16', vision_encoder: 'q4', decoder_model_merged: 'q4' },
    needsWebGpu: false,
  },
} as const satisfies Record<string, OnDeviceModel>;

export type OnDeviceModelId = keyof typeof ON_DEVICE_MODELS;
export const DEFAULT_ON_DEVICE_MODEL: OnDeviceModelId = 'lfm2.5-vl-1.6b';
/** Used instead of a WebGPU-only model when the browser has no WebGPU. */
export const WASM_FALLBACK_MODEL: OnDeviceModelId = 'lfm2.5-vl-450m';

export function isOnDeviceModelId(value: string): value is OnDeviceModelId {
  return Object.hasOwn(ON_DEVICE_MODELS, value);
}

/**
 * Which model and device actually run. Without WebGPU, a WebGPU-only model
 * falls back to the small one on WASM; others run on WASM as chosen.
 */
export function chooseModel(requested: OnDeviceModelId, hasWebGpu: boolean): { modelId: OnDeviceModelId; device: Device; fellBack: boolean } {
  if (hasWebGpu) return { modelId: requested, device: 'webgpu', fellBack: false };
  const model: OnDeviceModel = ON_DEVICE_MODELS[requested];
  if (model.needsWebGpu) return { modelId: WASM_FALLBACK_MODEL, device: 'wasm', fellBack: true };
  return { modelId: requested, device: 'wasm', fellBack: false };
}
