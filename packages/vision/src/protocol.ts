// Messages between the app and the on-device reader's Web Worker.
import type { ReadProgress } from '@lemmecook/core';
import type { Device, OnDeviceModelId } from './models';

export interface ReadMessage {
  type: 'read';
  id: number;
  modelId: OnDeviceModelId;
  device: Device;
  /** The resized JPEG. Stays on the device: it only crosses into the worker. */
  jpeg: ArrayBuffer;
}

export type WorkerReply =
  | { type: 'progress'; id: number; progress: ReadProgress }
  | { type: 'result'; id: number; text: string; ms: number }
  | { type: 'error'; id: number; message: string };

/** The bits of Worker the reader needs (a fake in tests). */
export interface WorkerLike {
  postMessage(message: ReadMessage, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: { data: WorkerReply }) => void): void;
  addEventListener(type: 'error', listener: (event: { message?: string }) => void): void;
}
