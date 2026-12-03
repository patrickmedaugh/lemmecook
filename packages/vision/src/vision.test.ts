import { describe, expect, it, vi } from 'vitest';
import { PLAIN_LIST_CONFIDENCE, type ReadProgress, type ResizedPhoto } from '@lemmecook/core';
import {
  DEFAULT_ON_DEVICE_MODEL,
  FAKE_ON_DEVICE_ITEMS,
  ON_DEVICE_MODELS,
  chooseModel,
  createFakeOnDeviceReader,
  createOnDeviceReader,
  detectWebGpu,
  isModelCached,
  isOnDeviceModelId,
  parseOnDeviceOutput,
  type ReadMessage,
  type WorkerLike,
  type WorkerReply,
} from './index';
import { DownloadTracker, describeFoods, type TransformersLike } from './vlm';
import { chooseOrtWasm, isSafariBelow26 } from './transformers-loader';

const photo = (): ResizedPhoto => ({ bytes: new Uint8Array([0xff, 0xd8, 1, 2, 3]), mimeType: 'image/jpeg', width: 800, height: 600 });

describe('model shortlist', () => {
  it('default model is on the shortlist and within the 1.5 GB pass mark', () => {
    expect(ON_DEVICE_MODELS[DEFAULT_ON_DEVICE_MODEL].approxDownloadMb).toBeLessThanOrEqual(1500);
    for (const m of Object.values(ON_DEVICE_MODELS)) expect(m.approxDownloadMb).toBeLessThanOrEqual(1500);
  });
  it('isOnDeviceModelId', () => {
    expect(isOnDeviceModelId('smolvlm-500m')).toBe(true);
    expect(isOnDeviceModelId('florence-2')).toBe(false);
    expect(isOnDeviceModelId('toString')).toBe(false);
  });
  it.each([
    ['lfm2.5-vl-1.6b', true, { modelId: 'lfm2.5-vl-1.6b', device: 'webgpu', fellBack: false }],
    ['lfm2.5-vl-1.6b', false, { modelId: 'lfm2.5-vl-450m', device: 'wasm', fellBack: true }],
    ['lfm2.5-vl-450m', false, { modelId: 'lfm2.5-vl-450m', device: 'wasm', fellBack: false }],
    ['smolvlm-500m', false, { modelId: 'smolvlm-500m', device: 'wasm', fellBack: false }],
    ['smolvlm-500m', true, { modelId: 'smolvlm-500m', device: 'webgpu', fellBack: false }],
  ] as const)('chooseModel(%s, webgpu=%s)', (id, gpu, expected) => {
    expect(chooseModel(id, gpu)).toEqual(expected);
  });
});

describe('parseOnDeviceOutput (same validation as the cloud reader)', () => {
  it('plain comma list', () => {
    const items = parseOnDeviceOutput('eggs, milk, cheddar cheese, green onions.');
    expect(items.map((i) => i.name)).toEqual(['eggs', 'milk', 'cheddar cheese', 'green onions']);
    expect(items.every((i) => i.confidence === PLAIN_LIST_CONFIDENCE)).toBe(true);
  });
  it('JSON with confidences', () => {
    expect(parseOnDeviceOutput('{"items":[{"name":"eggs","confidence":0.4}]}')).toEqual([{ name: 'eggs', confidence: 0.4 }]);
  });
  it('JSON array of names', () => {
    expect(parseOnDeviceOutput('["eggs", "milk"]').map((i) => i.name)).toEqual(['eggs', 'milk']);
  });
  it('drops non-food and duplicates', () => {
    expect(parseOnDeviceOutput('eggs, person, shelf, Eggs, egg, milk').map((i) => i.name)).toEqual(['eggs', 'milk']);
  });
  it('bullets and new lines', () => {
    expect(parseOnDeviceOutput('- eggs\n- milk\n* butter').map((i) => i.name)).toEqual(['eggs', 'milk', 'butter']);
  });
  it('empty answer -> empty list', () => {
    expect(parseOnDeviceOutput('')).toEqual([]);
  });
});

/** A fake Worker that records messages and lets the test reply. */
function fakeWorker() {
  const listeners: { message: ((e: { data: WorkerReply }) => void)[]; error: ((e: { message?: string }) => void)[] } = { message: [], error: [] };
  const sent: { message: ReadMessage; transfer?: Transferable[] }[] = [];
  const worker: WorkerLike = {
    postMessage(message, transfer) {
      sent.push({ message, transfer });
    },
    addEventListener(type: 'message' | 'error', listener: never) {
      (listeners[type] as unknown[]).push(listener);
    },
  };
  return {
    worker,
    sent,
    reply: (data: WorkerReply) => listeners.message.forEach((l) => l({ data })),
    crash: (message: string) => listeners.error.forEach((l) => l({ message })),
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('createOnDeviceReader', () => {
  it('sends the photo to the worker only, relays progress and returns validated items', async () => {
    const fw = fakeWorker();
    const createWorker = vi.fn(() => fw.worker);
    const reader = createOnDeviceReader({ model: 'lfm2.5-vl-1.6b', createWorker, detectWebGpu: async () => true });
    expect(reader.id).toBe('on-device');
    expect(reader.sendsPhotoOffDevice).toBe(false);
    const progress: ReadProgress[] = [];
    const p = photo();
    const pending = reader.read(p, { onProgress: (x) => progress.push(x) });
    await flush();
    expect(fw.sent).toHaveLength(1);
    const { message, transfer } = fw.sent[0]!;
    expect(message).toMatchObject({ type: 'read', modelId: 'lfm2.5-vl-1.6b', device: 'webgpu' });
    expect(new Uint8Array(message.jpeg)).toEqual(p.bytes);
    expect(transfer).toEqual([message.jpeg]);
    // The caller's photo is still intact (copied, not moved).
    expect(p.bytes.byteLength).toBe(5);

    fw.reply({ type: 'progress', id: message.id, progress: { stage: 'downloading', loadedBytes: 10, totalBytes: 100 } });
    fw.reply({ type: 'progress', id: message.id, progress: { stage: 'reading' } });
    fw.reply({ type: 'result', id: message.id, text: 'eggs, milk, shelf', ms: 4321 });
    const result = await pending;
    expect(progress.map((x) => x.stage)).toEqual(['downloading', 'reading']);
    expect(result).toEqual({
      items: [
        { name: 'eggs', confidence: PLAIN_LIST_CONFIDENCE },
        { name: 'milk', confidence: PLAIN_LIST_CONFIDENCE },
      ],
      ms: 4321,
      readerId: 'on-device',
      model: 'LFM2.5-VL 1.6B (webgpu)',
    });
    expect(createWorker).toHaveBeenCalledTimes(1);
  });

  it('without WebGPU the 1.6B model falls back to 450M on WASM', async () => {
    const fw = fakeWorker();
    const reader = createOnDeviceReader({ model: 'lfm2.5-vl-1.6b', createWorker: () => fw.worker, detectWebGpu: async () => false });
    expect(await reader.resolve()).toMatchObject({ modelId: 'lfm2.5-vl-450m', device: 'wasm', fellBack: true });
    const pending = reader.read(photo());
    await flush();
    expect(fw.sent[0]!.message).toMatchObject({ modelId: 'lfm2.5-vl-450m', device: 'wasm' });
    fw.reply({ type: 'result', id: fw.sent[0]!.message.id, text: 'eggs', ms: 10 });
    expect((await pending).model).toBe('LFM2.5-VL 450M (wasm)');
  });

  it('worker errors reject the read', async () => {
    const fw = fakeWorker();
    const reader = createOnDeviceReader({ model: 'smolvlm-500m', createWorker: () => fw.worker, detectWebGpu: async () => true });
    const pending = reader.read(photo());
    await flush();
    fw.reply({ type: 'error', id: fw.sent[0]!.message.id, message: 'Failed to fetch' });
    await expect(pending).rejects.toThrow(/Failed to fetch/);
  });

  it('a crashed worker rejects pending reads', async () => {
    const fw = fakeWorker();
    const reader = createOnDeviceReader({ model: 'smolvlm-500m', createWorker: () => fw.worker, detectWebGpu: async () => true });
    const pending = reader.read(photo());
    await flush();
    fw.crash('out of memory');
    await expect(pending).rejects.toThrow('out of memory');
  });

  it('can be cancelled', async () => {
    const fw = fakeWorker();
    const reader = createOnDeviceReader({ model: 'smolvlm-500m', createWorker: () => fw.worker, detectWebGpu: async () => true });
    const controller = new AbortController();
    const pending = reader.read(photo(), { signal: controller.signal });
    await flush();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    const aborted = new AbortController();
    aborted.abort();
    await expect(reader.read(photo(), { signal: aborted.signal })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('replies for other reads are ignored', async () => {
    const fw = fakeWorker();
    const reader = createOnDeviceReader({ model: 'smolvlm-500m', createWorker: () => fw.worker, detectWebGpu: async () => true });
    const a = reader.read(photo());
    await flush();
    const b = reader.read(photo());
    await flush();
    const [ma, mb] = fw.sent.map((s) => s.message);
    fw.reply({ type: 'result', id: mb!.id, text: 'milk', ms: 1 });
    fw.reply({ type: 'result', id: ma!.id, text: 'eggs', ms: 1 });
    expect((await a).items[0]?.name).toBe('eggs');
    expect((await b).items[0]?.name).toBe('milk');
  });
});

describe('detectWebGpu', () => {
  it.each([
    ['no navigator', undefined, false],
    ['no gpu', {}, false],
    ['no adapter', { gpu: { requestAdapter: async () => null } }, false],
    ['adapter throws', { gpu: { requestAdapter: async () => { throw new Error('x'); } } }, false],
    ['adapter', { gpu: { requestAdapter: async () => ({}) } }, true],
  ])('%s', async (_label, nav, expected) => {
    expect(await detectWebGpu(nav as never)).toBe(expected);
  });
});

describe('isModelCached', () => {
  const storage = (urls: string[] | null) => ({
    has: async () => urls !== null,
    open: async () => ({ keys: async () => (urls ?? []).map((url) => ({ url })) }),
  });
  it('true only when the model files are in the browser cache', async () => {
    const repo = ON_DEVICE_MODELS['lfm2.5-vl-450m'].repo;
    expect(await isModelCached('lfm2.5-vl-450m', storage([`https://huggingface.co/${repo}/resolve/main/onnx/decoder_model_merged_q4.onnx`]))).toBe(true);
    expect(await isModelCached('lfm2.5-vl-1.6b', storage([`https://huggingface.co/${repo}/resolve/main/onnx/decoder_model_merged_q4.onnx`]))).toBe(false);
    expect(await isModelCached('lfm2.5-vl-450m', storage(null))).toBe(false);
    expect(await isModelCached('lfm2.5-vl-450m', undefined)).toBe(false);
  });
});

describe('createFakeOnDeviceReader (e2e)', () => {
  it('first read shows download progress, later reads do not', async () => {
    const reader = createFakeOnDeviceReader({ stepMs: 0 });
    const first: ReadProgress[] = [];
    const r1 = await reader.read(photo(), { onProgress: (p) => first.push(p) });
    expect(first.filter((p) => p.stage === 'downloading').length).toBeGreaterThan(1);
    expect(first.at(-1)?.stage).toBe('reading');
    const total = ON_DEVICE_MODELS[DEFAULT_ON_DEVICE_MODEL].approxDownloadMb * 1024 * 1024;
    expect(first.find((p) => p.stage === 'downloading' && p.loadedBytes === total)?.totalBytes).toBe(total);
    expect(r1.items.map((i) => i.name)).toEqual(FAKE_ON_DEVICE_ITEMS.map((i) => i.name));
    expect(r1.items.some((i) => i.confidence < 0.6)).toBe(true);
    expect(r1.readerId).toBe('on-device');
    expect(r1.ms).toBeGreaterThan(0);
    const second: ReadProgress[] = [];
    await reader.read(photo(), { onProgress: (p) => second.push(p) });
    expect(second.map((p) => p.stage)).toEqual(['loading', 'reading']);
  });

  it('fake items are unique after normalization (so they all join the list)', async () => {
    const { normalizeName } = await import('@lemmecook/core');
    const names = FAKE_ON_DEVICE_ITEMS.map((i) => normalizeName(i.name));
    expect(new Set(names).size).toBe(names.length);
  });

  it('can be cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(createFakeOnDeviceReader({ stepMs: 0 }).read(photo(), { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('model runner (fake Transformers.js)', () => {
  function fakeTf(answer: string) {
    const calls: unknown[][] = [];
    const tensor = { dims: [1, 7], slice: vi.fn(() => tensor) };
    const processor = Object.assign(
      vi.fn(async (...args: unknown[]) => {
        calls.push(args);
        return { input_ids: tensor, pixel_values: {} };
      }),
      {
        apply_chat_template: vi.fn(() => '<prompt>'),
        batch_decode: vi.fn(() => [answer]),
      },
    );
    const model = { generate: vi.fn(async () => tensor) };
    const fromPretrained = vi.fn(async (_repo: string, opts: { progress_callback?: (e: unknown) => void }) => {
      opts.progress_callback?.({ status: 'progress', file: 'onnx/a.onnx', loaded: 50, total: 100 });
      opts.progress_callback?.({ status: 'done', file: 'onnx/a.onnx' });
      return model;
    });
    const tf: TransformersLike = {
      env: { allowLocalModels: true },
      AutoProcessor: { from_pretrained: vi.fn(async () => processor as never) },
      AutoModelForImageTextToText: { from_pretrained: fromPretrained },
      AutoModelForVision2Seq: { from_pretrained: fromPretrained },
    };
    return { tf, calls, model, fromPretrained, processor };
  }

  it('loads the repo with the model dtype/device, reports progress, decodes only new tokens', async () => {
    const f = fakeTf('eggs, milk');
    const progress: ReadProgress[] = [];
    const text = await describeFoods(f.tf, 'lfm2.5-vl-450m', 'wasm', 'IMG', (p) => progress.push(p));
    expect(text).toBe('eggs, milk');
    expect(f.tf.env.allowLocalModels).toBe(false);
    expect(f.fromPretrained).toHaveBeenCalledWith(ON_DEVICE_MODELS['lfm2.5-vl-450m'].repo, expect.objectContaining({ device: 'wasm', dtype: ON_DEVICE_MODELS['lfm2.5-vl-450m'].dtype }));
    expect(f.calls[0]).toEqual(['IMG', '<prompt>', { add_special_tokens: false }]);
    expect(f.model.generate).toHaveBeenCalledWith(expect.objectContaining({ max_new_tokens: 256, do_sample: false }));
    expect(progress.map((p) => p.stage)).toEqual(['downloading', 'downloading', 'loading', 'reading']);
    expect(progress[1]).toEqual({ stage: 'downloading', loadedBytes: 100, totalBytes: 100 });
  });

  it('SmolVLM uses processor(text, [image])', async () => {
    const f = fakeTf('eggs');
    await describeFoods(f.tf, 'smolvlm-500m', 'webgpu', 'IMG', () => {});
    expect(f.calls[0]).toEqual(['<prompt>', ['IMG'], { do_image_splitting: false }]);
  });

  it('DownloadTracker sums files', () => {
    const t = new DownloadTracker();
    expect(t.update({ status: 'initiate', file: 'a' })).toBeUndefined();
    t.update({ status: 'progress', file: 'a', loaded: 10, total: 100 });
    expect(t.update({ status: 'progress', file: 'b', loaded: 5, total: 50 })).toEqual({ stage: 'downloading', loadedBytes: 15, totalBytes: 150 });
  });
});

describe('ONNX Runtime wasm choice (served from our build)', () => {
  const safari18 =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  const safari26 = safari18.replace('Version/18.5', 'Version/26.1');
  const chromeIos = safari18.replace('Version/18.5', 'CriOS/140.0.0.0');
  const chromeAndroid =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

  it('spots Safari older than 26 like Transformers.js does', () => {
    expect(isSafariBelow26(safari18, 'Apple Computer, Inc.')).toBe(true);
    expect(isSafariBelow26(safari26, 'Apple Computer, Inc.')).toBe(false);
    expect(isSafariBelow26(chromeIos, 'Apple Computer, Inc.')).toBe(false);
    expect(isSafariBelow26(chromeAndroid, 'Google Inc.')).toBe(false);
    expect(isSafariBelow26('', '')).toBe(false);
  });

  it('uses the plain build only on old Safari without WebGPU', () => {
    expect(chooseOrtWasm({ userAgent: safari18, vendor: 'Apple Computer, Inc.', hasWebGpu: false })).toBe('plain');
    expect(chooseOrtWasm({ userAgent: safari18, vendor: 'Apple Computer, Inc.', hasWebGpu: true })).toBe('asyncify');
    expect(chooseOrtWasm({ userAgent: safari26, vendor: 'Apple Computer, Inc.', hasWebGpu: false })).toBe('asyncify');
    expect(chooseOrtWasm({ userAgent: chromeAndroid, vendor: 'Google Inc.', hasWebGpu: false })).toBe('asyncify');
  });
});
