// Web Worker: runs the on-device model off the main thread so the page stays
// responsive. The photo never leaves the device.
import { describeFoods } from './vlm';
import { loadTransformers } from './transformers-loader';
import type { ReadMessage, WorkerReply } from './protocol';

interface WorkerScope {
  postMessage(message: WorkerReply): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<ReadMessage>) => void): void;
}

const scope = self as unknown as WorkerScope;

/** Reads are handled one at a time (one model in memory, one photo at a time). */
let queue: Promise<void> = Promise.resolve();

async function handle(message: ReadMessage): Promise<void> {
  const reply = (r: WorkerReply) => scope.postMessage(r);
  try {
    const tf = await loadTransformers();
    const { RawImage } = tf as unknown as { RawImage: { fromBlob(blob: Blob): Promise<unknown> } };
    const image = await RawImage.fromBlob(new Blob([message.jpeg], { type: 'image/jpeg' }));
    let readingStarted = 0;
    const text = await describeFoods(tf, message.modelId, message.device, image, (progress) => {
      if (progress.stage === 'reading') readingStarted = performance.now();
      reply({ type: 'progress', id: message.id, progress });
    });
    reply({ type: 'result', id: message.id, text, ms: Math.round(performance.now() - readingStarted) });
  } catch (err) {
    reply({ type: 'error', id: message.id, message: err instanceof Error ? err.message : 'The on-device reader failed.' });
  }
}

scope.addEventListener('message', (event) => {
  if (event.data?.type !== 'read') return;
  queue = queue.then(() => handle(event.data));
});
