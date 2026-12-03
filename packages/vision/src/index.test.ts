import { describe, expect, it } from 'vitest';
import { DEFAULT_ON_DEVICE_MODEL, ON_DEVICE_MODELS } from './index.js';

describe('on-device model shortlist', () => {
  it('default model is on the shortlist and within the 1.5 GB pass mark', () => {
    const model = ON_DEVICE_MODELS[DEFAULT_ON_DEVICE_MODEL];
    expect(model).toBeDefined();
    expect(model.approxDownloadMb).toBeLessThanOrEqual(1500);
  });
});
