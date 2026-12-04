// Runs a vision-language model with Transformers.js. Shared by the browser
// worker and the Node bake-off runner, so both use the same model files and
// the same steps. The library is passed in (structural type), which keeps this
// file testable in Node without loading the library.
import type { ReadProgress } from '@lemmecook/core';
import { ON_DEVICE_MODELS, type Device, type OnDeviceModel, type OnDeviceModelId } from './models';
import { MAX_NEW_TOKENS, ON_DEVICE_PROMPT } from './prompt';

/**
 * The parts of Transformers.js we use. Checked against the installed 4.x types:
 * transformers-loader.ts asserts the real module `satisfies` this shape.
 */
export interface TransformersLike {
  env: { allowLocalModels: boolean; useBrowserCache?: boolean };
  AutoProcessor: { from_pretrained(repo: string, options?: Record<string, unknown>): Promise<ProcessorLike> };
  AutoModelForImageTextToText?: ModelClassLike;
  AutoModelForVision2Seq?: ModelClassLike;
}

export interface ModelClassLike {
  from_pretrained(repo: string, options: Record<string, unknown>): Promise<ModelLike>;
}

export interface TensorLike {
  dims: number[];
  slice(...ranges: unknown[]): TensorLike;
}

export interface ProcessorLike {
  (...args: unknown[]): Promise<Record<string, unknown> & { input_ids: TensorLike }>;
  /** Returns a string when called with `tokenize: false`. */
  apply_chat_template(messages: unknown[], options: Record<string, unknown>): unknown;
  batch_decode(ids: TensorLike | number[][], options: Record<string, unknown>): string[];
}

export interface ModelLike {
  /** A tensor of token ids (or a ModelOutput object if return_dict_in_generate were set; we never set it). */
  generate(inputs: Record<string, unknown>): Promise<unknown>;
}

function isTensorLike(value: unknown): value is TensorLike {
  return typeof value === 'object' && value !== null && Array.isArray((value as TensorLike).dims) && typeof (value as TensorLike).slice === 'function';
}

/** Transformers.js progress_callback payload (subset). */
export interface LoadProgressEvent {
  status: string;
  file?: string;
  loaded?: number;
  total?: number;
}

/** Sums per-file download progress into one ReadProgress. */
export class DownloadTracker {
  private readonly files = new Map<string, { loaded: number; total: number }>();

  update(event: LoadProgressEvent): ReadProgress | undefined {
    if (event.status !== 'progress' && event.status !== 'download' && event.status !== 'done') return undefined;
    if (!event.file) return undefined;
    const prev = this.files.get(event.file) ?? { loaded: 0, total: 0 };
    const total = event.total ?? prev.total;
    const loaded = event.status === 'done' ? Math.max(total, prev.loaded) : (event.loaded ?? prev.loaded);
    this.files.set(event.file, { loaded, total });
    let sumLoaded = 0;
    let sumTotal = 0;
    for (const f of this.files.values()) {
      sumLoaded += f.loaded;
      sumTotal += f.total;
    }
    return { stage: 'downloading', loadedBytes: sumLoaded, ...(sumTotal > 0 ? { totalBytes: sumTotal } : {}) };
  }
}

interface Loaded {
  processor: ProcessorLike;
  model: ModelLike;
}

const loaded = new Map<string, Promise<Loaded>>();

/** Load (once per model+device; the browser caches the files) and keep in memory. */
export function loadModel(
  tf: TransformersLike,
  modelId: OnDeviceModelId,
  device: Device,
  onProgress: (p: ReadProgress) => void,
): Promise<Loaded> {
  const key = `${modelId}:${device}`;
  let entry = loaded.get(key);
  if (!entry) {
    const config: OnDeviceModel = ON_DEVICE_MODELS[modelId];
    const tracker = new DownloadTracker();
    const progress_callback = (event: LoadProgressEvent) => {
      const p = tracker.update(event);
      if (p) onProgress(p);
    };
    tf.env.allowLocalModels = false;
    tf.env.useBrowserCache = true;
    const ModelClass = tf[config.modelClass] ?? tf.AutoModelForImageTextToText ?? tf.AutoModelForVision2Seq;
    if (!ModelClass) throw new Error('This version of the model library has no image-to-text models.');
    entry = (async () => {
      const [processor, model] = await Promise.all([
        tf.AutoProcessor.from_pretrained(config.repo, { progress_callback }),
        ModelClass.from_pretrained(config.repo, { dtype: config.dtype, device, progress_callback }),
      ]);
      onProgress({ stage: 'loading' });
      return { processor, model };
    })();
    entry.catch(() => loaded.delete(key));
    loaded.set(key, entry);
  }
  return entry;
}

/** One photo -> the model's raw answer text. `image` is a Transformers.js RawImage. */
export async function describeFoods(
  tf: TransformersLike,
  modelId: OnDeviceModelId,
  device: Device,
  image: unknown,
  onProgress: (p: ReadProgress) => void,
): Promise<string> {
  const config: OnDeviceModel = ON_DEVICE_MODELS[modelId];
  const { processor, model } = await loadModel(tf, modelId, device, onProgress);
  onProgress({ stage: 'reading' });
  const messages = [{ role: 'user', content: [{ type: 'image' }, { type: 'text', text: ON_DEVICE_PROMPT }] }];
  const prompt = processor.apply_chat_template(messages, { add_generation_prompt: true, tokenize: false });
  if (typeof prompt !== 'string') throw new Error('The model library returned an unexpected prompt.');
  const inputs =
    config.processorCall === 'image-text'
      ? await processor(image, prompt, { add_special_tokens: false })
      : await processor(prompt, [image], { do_image_splitting: false });
  const output = await model.generate({ ...inputs, max_new_tokens: MAX_NEW_TOKENS, do_sample: false });
  if (!isTensorLike(output)) throw new Error('The model library returned an unexpected answer.');
  const promptLength = inputs.input_ids.dims.at(-1) ?? 0;
  const [text] = processor.batch_decode(output.slice(null, [promptLength, null]), { skip_special_tokens: true });
  return text ?? '';
}
