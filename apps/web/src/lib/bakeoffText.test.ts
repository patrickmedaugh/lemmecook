import { describe, expect, it } from 'vitest';
import type { SavedRound } from '../state/reducer';
import { formatMb, formatPercent, formatResults, formatSeconds } from './bakeoffText';

describe('bake-off formatting', () => {
  it('prints sizes, percentages and seconds plainly', () => {
    expect(formatMb(450)).toBe('450 MB');
    expect(formatMb(1200)).toBe('1.2 GB');
    expect(formatPercent(0.857)).toBe('86%');
    expect(formatPercent(Number.NaN)).toBe('–');
    expect(formatSeconds(4210)).toBe('4.2 s');
  });

  it('is empty with no results', () => {
    expect(formatResults([])).toBe('');
  });

  it('makes one markdown row per reader per photo, plus items both missed', () => {
    const rounds: SavedRound[] = [
      {
        id: 'r1',
        date: '2026-12-03T18:04:05.000Z',
        missed: ['butter'],
        onDevice: {
          model: 'LFM2.5-VL-1.6B q4 (webgpu)',
          ms: 12_340,
          items: ['eggs', 'milk', 'ham'],
          ticks: ['right', 'right', 'wrong'],
          score: { found: 2 / 3, wrong: 1 / 3, truePositives: 2, falsePositives: 1, falseNegatives: 1 },
        },
        cloud: {
          model: 'gemini-2.5-flash',
          ms: 2_100,
          items: ['eggs', 'milk'],
          ticks: ['right', 'right'],
          score: { found: 2 / 3, wrong: 0, truePositives: 2, falsePositives: 0, falseNegatives: 1 },
        },
      },
    ];
    const text = formatResults(rounds);
    const lines = text.split('\n');
    expect(lines[0]).toBe('Bake-off results (1 photo)');
    expect(lines).toContain(
      '| 1 (2026-12-03 18:04) | On-device | LFM2.5-VL-1.6B q4 (webgpu) | 67% | 33% | 12.3 s | 2 | 1 | 1 |',
    );
    expect(lines).toContain('| 1 (2026-12-03 18:04) | Gemini | gemini-2.5-flash | 67% | 0% | 2.1 s | 2 | 0 | 1 |');
    expect(text).toContain('Both missed: butter');
    // Every table row has the same number of columns as the header.
    const cols = (l: string) => l.split('|').length;
    const table = lines.filter((l) => l.startsWith('|'));
    expect(new Set(table.map(cols)).size).toBe(1);
  });
});

describe('bake-off totals', () => {
  it('adds an "All photos" row per reader with core-combined counts when there are several photos', () => {
    const score = (tp: number, fp: number, fn: number) => ({
      found: tp / (tp + fn),
      wrong: fp / (tp + fp),
      truePositives: tp,
      falsePositives: fp,
      falseNegatives: fn,
    });
    const round = (id: string, tp: number, fp: number, fn: number, ms: number): SavedRound => ({
      id,
      date: '2026-12-03T10:00:00.000Z',
      missed: [],
      onDevice: { model: 'm', ms, items: [], ticks: [], score: score(tp, fp, fn) },
    });
    const text = formatResults([round('a', 3, 1, 1, 10_000), round('b', 5, 0, 1, 20_000)]);
    // 8 right of 10 real = 80% found; 1 wrong of 9 listed = 11%; average 15.0 s.
    expect(text).toContain('| All photos (average speed) | On-device | m | 80% | 11% | 15.0 s | 8 | 1 | 2 |');
    expect(text).not.toContain('All photos (average speed) | Gemini');
  });
});
