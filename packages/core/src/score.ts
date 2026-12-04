// Bake-off scoring (S-00-2): compare a reader's list with the correct labels
// after normalization -> found %, wrong %. Pure.
import { ancestorsOf, normalizeName } from './names.js';
import type { ReaderScore } from './types.js';

function unique(names: readonly string[]): string[] {
  const out: string[] = [];
  for (const n of names) {
    const c = normalizeName(n);
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}

function fromCounts(truePositives: number, falsePositives: number, falseNegatives: number): ReaderScore {
  const real = truePositives + falseNegatives;
  const listed = truePositives + falsePositives;
  return {
    found: real === 0 ? 1 : truePositives / real,
    wrong: listed === 0 ? 0 : falsePositives / listed,
    truePositives,
    falsePositives,
    falseNegatives,
  };
}

/**
 * Score one photo. Names match after normalization (plural/singular,
 * synonyms). A general name counts for a specific one and vice versa
 * ("cheese" for "cheddar" is found); a different item ("milk" for "yogurt")
 * is wrong. Each real item can be found once.
 */
export function scoreReader(listed: readonly string[], truth: readonly string[]): ReaderScore {
  const L = unique(listed);
  const T = unique(truth);
  const matchedTruth = new Set<number>();
  const matchedListed = new Set<number>();
  // Pass 1: exact canonical matches.
  L.forEach((l, li) => {
    const ti = T.findIndex((t, i) => !matchedTruth.has(i) && t === l);
    if (ti >= 0) {
      matchedTruth.add(ti);
      matchedListed.add(li);
    }
  });
  // Pass 2: one is a kind of the other.
  L.forEach((l, li) => {
    if (matchedListed.has(li)) return;
    const lAnc = ancestorsOf(l);
    const ti = T.findIndex((t, i) => !matchedTruth.has(i) && (lAnc.includes(t) || ancestorsOf(t).includes(l)));
    if (ti >= 0) {
      matchedTruth.add(ti);
      matchedListed.add(li);
    }
  });
  const tp = matchedListed.size;
  return fromCounts(tp, L.length - tp, T.length - matchedTruth.size);
}

/** Combine per-photo scores into one score for the set (counts are summed). */
export function combineScores(scores: readonly ReaderScore[]): ReaderScore {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (const s of scores) {
    tp += s.truePositives;
    fp += s.falsePositives;
    fn += s.falseNegatives;
  }
  return fromCounts(tp, fp, fn);
}

export type TickMark = 'right' | 'wrong';

/**
 * Score from the owner's ticks on the Bake-off screen: each listed item
 * ticked right or wrong (unticked items are left out), plus how many real
 * items this reader missed.
 */
export function scoreFromTicks(ticks: ReadonlyArray<TickMark | null | undefined>, missed: number): ReaderScore {
  const right = ticks.filter((t) => t === 'right').length;
  const wrong = ticks.filter((t) => t === 'wrong').length;
  return fromCounts(right, wrong, Math.max(0, Math.floor(missed)));
}

/** Pass mark for on-device (owner, 2026-12-03): found >= 85%, wrong <= 15%, < 20 s, <= 1.5 GB. */
export const ON_DEVICE_PASS_MARK = { found: 0.85, wrong: 0.15, seconds: 20, downloadMb: 1500 } as const;

export function meetsPassMark(score: ReaderScore, seconds: number, downloadMb: number): boolean {
  const m = ON_DEVICE_PASS_MARK;
  return score.found >= m.found && score.wrong <= m.wrong && seconds < m.seconds && downloadMb <= m.downloadMb;
}
