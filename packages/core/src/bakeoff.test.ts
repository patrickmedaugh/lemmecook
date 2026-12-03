import { describe, expect, it } from 'vitest';
import { formatEvalRow, insertEvalRow, scoreBakeoff, validateLabels, type BakeoffRun, type PhotoLabels } from './index.js';

const labels: Record<string, PhotoLabels> = {
  'fridge-1': { items: ['eggs', 'milk', 'cheddar', 'lemons'], source: 'generated', licence: 'generated' },
  'pantry-1': { items: ['rice', 'pasta', 'canned tomatoes', 'olive oil'], source: 'https://example.org/x', licence: 'CC0 1.0' },
};

describe('validateLabels', () => {
  it('accepts the documented format', () => {
    expect(validateLabels({ items: ['eggs', ' milk '], source: 'https://x', licence: 'CC0 1.0', author: 'A' })).toEqual({
      items: ['eggs', 'milk'],
      source: 'https://x',
      licence: 'CC0 1.0',
      author: 'A',
    });
  });
  it.each([
    [null, /object/],
    [{ items: [], source: 's', licence: 'CC0' }, /items/],
    [{ items: [''], source: 's', licence: 'CC0' }, /items/],
    [{ items: ['eggs'], licence: 'CC0' }, /source/],
    [{ items: ['eggs'], source: 's', licence: 'CC BY-NC 4.0' }, /licence/],
    [{ items: ['eggs'], source: 's' }, /licence/],
  ])('rejects %j', (value, message) => {
    expect(validateLabels(value)).toMatch(message);
  });
});

describe('scoreBakeoff', () => {
  const run: BakeoffRun = {
    reader: 'on-device',
    model: 'LFM2.5-VL 450M',
    device: 'wasm',
    downloadMb: 450,
    photos: {
      'fridge-1': { items: ['eggs', 'milk', 'cheese', 'ketchup'], ms: 8000 },
      'pantry-1': { items: ['rice', 'spaghetti', 'chopped tomatoes'], ms: 12000 },
    },
  };

  it('sums counts over photos and takes the median time', () => {
    const r = scoreBakeoff(labels, run);
    expect(r.photos).toBe(2);
    expect(r.score).toMatchObject({ truePositives: 6, falsePositives: 1, falseNegatives: 2 });
    expect(r.score.found).toBeCloseTo(6 / 8);
    expect(r.score.wrong).toBeCloseTo(1 / 7);
    expect(r.medianSeconds).toBe(10);
    expect(r.missing).toEqual([]);
    expect(r.meetsPassMark).toBe(false);
  });

  it('a photo with no answer counts as nothing found', () => {
    const r = scoreBakeoff(labels, { ...run, photos: { 'fridge-1': run.photos['fridge-1']! } });
    expect(r.missing).toEqual(['pantry-1']);
    expect(r.score.falseNegatives).toBe(5);
  });

  it('cloud runs have no pass mark', () => {
    expect(scoreBakeoff(labels, { ...run, reader: 'cloud', downloadMb: undefined }).meetsPassMark).toBeUndefined();
  });
});

describe('VISION_EVAL.md rows', () => {
  const doc = [
    '# Photo-reading accuracy',
    '',
    '## Results',
    '| Date | Reader (model) | Photos | Found | Wrong | Speed | Download | Notes |',
    '|---|---|---|---|---|---|---|---|',
    '| | | | | | | | |',
    '',
    '## Owner\'s own photos',
    '| Date | Photo | Reader | Found | Wrong | Speed |',
    '|---|---|---|---|---|---|',
    '| | | | | | |',
  ].join('\n');
  const run: BakeoffRun = { reader: 'cloud', model: 'gemini-2.5-flash', device: 'cloud', photos: { 'fridge-1': { items: ['eggs'], ms: 4000 } } };
  const row = formatEvalRow('2026-12-03', run, scoreBakeoff(labels, run), 'first run');

  it('formats a row', () => {
    expect(row).toBe('| 2026-12-03 | cloud (gemini-2.5-flash, cloud) | 2 | 13% | 0% | 4.0 s | — | 1 photo(s) unanswered; first run |');
  });

  it('replaces the placeholder row, then appends', () => {
    const once = insertEvalRow(doc, row);
    expect(once).toContain(`|---|---|---|---|---|---|---|---|\n${row}\n\n## Owner`);
    const twice = insertEvalRow(once, row.replace('first run', 'second'));
    expect(twice).toContain(`${row}\n${row.replace('first run', 'second')}\n\n## Owner`);
    // The owner's table is untouched.
    expect(twice).toContain('|---|---|---|---|---|---|\n| | | | | | |');
  });

  it('fails loudly without a Results table', () => {
    expect(() => insertEvalRow('# nothing', row)).toThrow(/Results/);
  });
});
