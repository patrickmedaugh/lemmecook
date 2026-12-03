import { describe, expect, it } from 'vitest';
import { ON_DEVICE_PASS_MARK, combineScores, meetsPassMark, scoreFromTicks, scoreReader } from './index.js';

describe('scoreReader (bake-off, S-00-2)', () => {
  it('perfect list', () => {
    expect(scoreReader(['eggs', 'milk'], ['milk', 'eggs'])).toEqual({
      found: 1,
      wrong: 0,
      truePositives: 2,
      falsePositives: 0,
      falseNegatives: 0,
    });
  });

  it('matches after normalization (plural, synonyms)', () => {
    const s = scoreReader(['egg', 'Scallions', 'courgette'], ['eggs', 'green onions', 'zucchini']);
    expect(s.found).toBe(1);
    expect(s.wrong).toBe(0);
  });

  it('"cheese" for "cheddar" counts as found; "milk" for "yogurt" counts as wrong', () => {
    const s = scoreReader(['cheese', 'milk'], ['cheddar', 'yogurt']);
    expect(s).toEqual({ found: 0.5, wrong: 0.5, truePositives: 1, falsePositives: 1, falseNegatives: 1 });
  });

  it('a specific name for a general label counts too', () => {
    expect(scoreReader(['cheddar'], ['cheese']).found).toBe(1);
  });

  it('each real item is found once', () => {
    const s = scoreReader(['cheese', 'cheddar'], ['cheddar']);
    expect(s).toMatchObject({ truePositives: 1, falsePositives: 1, falseNegatives: 0 });
  });

  it('duplicates in the list count once', () => {
    expect(scoreReader(['eggs', 'egg', 'Eggs'], ['eggs'])).toMatchObject({ truePositives: 1, falsePositives: 0 });
  });

  it('typical mixed result', () => {
    const s = scoreReader(['eggs', 'milk', 'butter', 'ketchup'], ['eggs', 'milk', 'butter', 'lemons', 'spinach']);
    expect(s.found).toBeCloseTo(3 / 5);
    expect(s.wrong).toBeCloseTo(1 / 4);
  });

  it('edge cases: empty list or empty labels', () => {
    expect(scoreReader([], ['eggs'])).toMatchObject({ found: 0, wrong: 0 });
    expect(scoreReader(['eggs'], [])).toMatchObject({ found: 1, wrong: 1 });
    expect(scoreReader([], [])).toMatchObject({ found: 1, wrong: 0 });
  });
});

describe('combineScores', () => {
  it('sums counts across photos', () => {
    const total = combineScores([scoreReader(['eggs'], ['eggs', 'milk']), scoreReader(['jam', 'butter'], ['butter'])]);
    expect(total).toEqual({ found: 2 / 3, wrong: 1 / 3, truePositives: 2, falsePositives: 1, falseNegatives: 1 });
  });
});

describe('scoreFromTicks (owner ticks on the Bake-off screen)', () => {
  it('right/wrong ticks plus missed items', () => {
    expect(scoreFromTicks(['right', 'right', 'wrong', null], 2)).toEqual({
      found: 0.5,
      wrong: 1 / 3,
      truePositives: 2,
      falsePositives: 1,
      falseNegatives: 2,
    });
  });

  it('nothing ticked yet', () => {
    expect(scoreFromTicks([null, null], 0)).toMatchObject({ found: 1, wrong: 0 });
  });

  it('bad missed counts are treated safely', () => {
    expect(scoreFromTicks(['right'], -3).falseNegatives).toBe(0);
    expect(scoreFromTicks(['right'], 2.7).falseNegatives).toBe(2);
  });
});

describe('pass mark (owner chose 85%)', () => {
  const s = (found: number, wrong: number) => ({ found, wrong, truePositives: 0, falsePositives: 0, falseNegatives: 0 });
  it('values', () => {
    expect(ON_DEVICE_PASS_MARK).toEqual({ found: 0.85, wrong: 0.15, seconds: 20, downloadMb: 1500 });
  });
  it.each([
    [s(0.85, 0.15), 19.9, 1500, true],
    [s(0.84, 0.1), 5, 500, false],
    [s(0.9, 0.16), 5, 500, false],
    [s(0.9, 0.1), 20, 500, false],
    [s(0.9, 0.1), 5, 1501, false],
  ])('%j in %ss with %i MB -> %s', (score, seconds, mb, expected) => {
    expect(meetsPassMark(score, seconds, mb)).toBe(expected);
  });
});
