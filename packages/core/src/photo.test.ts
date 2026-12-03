import { describe, expect, it } from 'vitest';
import { fitWithin, MAX_PHOTO_EDGE } from './index.js';

describe('fitWithin', () => {
  it.each([
    [4032, 3024, { width: 1600, height: 1200 }],
    [3024, 4032, { width: 1200, height: 1600 }],
    [1600, 900, { width: 1600, height: 900 }],
    [800, 600, { width: 800, height: 600 }],
    [10000, 10, { width: 1600, height: 2 }],
    [10000, 1, { width: 1600, height: 1 }],
  ])('%i x %i -> %o', (w, h, expected) => {
    expect(fitWithin(w, h)).toEqual(expected);
  });

  it('never exceeds the max edge', () => {
    for (const [w, h] of [[1601, 1601], [3000, 2999], [5000, 1]] as const) {
      const out = fitWithin(w, h);
      expect(Math.max(out.width, out.height)).toBeLessThanOrEqual(MAX_PHOTO_EDGE);
    }
  });

  it('rejects non-positive sizes', () => {
    expect(() => fitWithin(0, 10)).toThrow(RangeError);
    expect(() => fitWithin(10, Number.NaN)).toThrow(RangeError);
  });
});
