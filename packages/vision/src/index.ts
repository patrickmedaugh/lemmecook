// packages/vision — on-device IngredientReader. Built by food-ai-dev in Sprint 0.
// See docs/sprints/sprint-00-tech-plan.md for the model shortlist.

export interface OnDeviceModel {
  /** Hugging Face repo id of the ONNX export (downloaded by the browser at runtime). */
  repo: string;
  label: string;
  /** Rough one-time download in MB for the chosen precision. UNVERIFIED until measured. */
  approxDownloadMb: number;
  licence: string;
}

/** Bake-off shortlist. Sizes are estimates — huggingface.co was blocked from the team session. */
export const ON_DEVICE_MODELS = {
  'lfm2.5-vl-1.6b': {
    repo: 'onnx-community/LFM2.5-VL-1.6B-ONNX',
    label: 'LFM2.5-VL 1.6B (default, needs WebGPU)',
    approxDownloadMb: 1200,
    licence: 'LFM Open License v1.0',
  },
  'lfm2.5-vl-450m': {
    repo: 'onnx-community/LFM2.5-VL-450M-ONNX',
    label: 'LFM2.5-VL 450M (fallback without WebGPU)',
    approxDownloadMb: 450,
    licence: 'LFM Open License v1.0',
  },
  'smolvlm-500m': {
    repo: 'HuggingFaceTB/SmolVLM-500M-Instruct',
    label: 'SmolVLM 500M (comparison)',
    approxDownloadMb: 550,
    licence: 'Apache-2.0',
  },
} as const satisfies Record<string, OnDeviceModel>;

export type OnDeviceModelId = keyof typeof ON_DEVICE_MODELS;
export const DEFAULT_ON_DEVICE_MODEL: OnDeviceModelId = 'lfm2.5-vl-1.6b';
