// Bake-off harness logic (S-00-2 AC4), pure: validate the labelled photo set,
// score a reader's run over it, and write the result row for
// docs/VISION_EVAL.md. The CLI that reads files and runs readers lives in
// packages/vision/scripts/bakeoff.ts.
import { ON_DEVICE_PASS_MARK, combineScores, meetsPassMark, scoreReader } from './score.js';
import type { ReaderScore } from './types.js';

/** `fixtures/vision/NAME.labels.json` */
export interface PhotoLabels {
  items: string[];
  source: string;
  licence: string;
  author?: string;
}

/** Licences we accept for committed photos (CLAUDE.md rule 7). */
const FREE_LICENCES = /^(cc0|cc0 1\.0|public domain|pdm|generated)/i;

/** Returns the labels, or a plain error message saying what's wrong. */
export function validateLabels(value: unknown): PhotoLabels | string {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'labels must be a JSON object';
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.items) || v.items.length === 0) return '"items" must be a non-empty list';
  if (!v.items.every((i) => typeof i === 'string' && i.trim().length > 0)) return '"items" must be names';
  if (typeof v.source !== 'string' || !v.source.trim()) return '"source" is required (where the photo came from)';
  if (typeof v.licence !== 'string' || !FREE_LICENCES.test(v.licence.trim())) {
    return '"licence" must be CC0, public domain or "generated"';
  }
  return {
    items: v.items.map((i) => (i as string).trim()),
    source: v.source.trim(),
    licence: v.licence.trim(),
    ...(typeof v.author === 'string' && v.author.trim() ? { author: v.author.trim() } : {}),
  };
}

/** One reader's answers for the set: photo name -> listed items + time. */
export interface BakeoffRun {
  reader: 'on-device' | 'cloud' | 'fake';
  model: string;
  /** e.g. "webgpu", "wasm", "cloud". */
  device?: string;
  /** One-time model download (on-device), measured. */
  downloadMb?: number;
  photos: Record<string, { items: string[]; ms: number }>;
}

export interface BakeoffResult {
  score: ReaderScore;
  photos: number;
  /** Median seconds per photo. */
  medianSeconds: number;
  perPhoto: { name: string; score: ReaderScore; seconds: number }[];
  /** Labelled photos the run has no answer for (counted as nothing found). */
  missing: string[];
  /** On-device only: meets the owner's pass mark (speed here is the harness machine, not the phone). */
  meetsPassMark?: boolean;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

export function scoreBakeoff(labels: Readonly<Record<string, PhotoLabels>>, run: BakeoffRun): BakeoffResult {
  const perPhoto: BakeoffResult['perPhoto'] = [];
  const missing: string[] = [];
  for (const name of Object.keys(labels).sort()) {
    const truth = labels[name]?.items ?? [];
    const answer = run.photos[name];
    if (!answer) missing.push(name);
    perPhoto.push({ name, score: scoreReader(answer?.items ?? [], truth), seconds: (answer?.ms ?? 0) / 1000 });
  }
  const score = combineScores(perPhoto.map((p) => p.score));
  const answered = perPhoto.filter((p) => !missing.includes(p.name));
  const medianSeconds = median(answered.map((p) => p.seconds));
  return {
    score,
    photos: perPhoto.length,
    medianSeconds,
    perPhoto,
    missing,
    ...(run.reader === 'on-device' && run.downloadMb !== undefined
      ? { meetsPassMark: meetsPassMark(score, medianSeconds, run.downloadMb) }
      : {}),
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** A row for the "Results" table in docs/VISION_EVAL.md. `date` is passed in (core has no clock). */
export function formatEvalRow(date: string, run: BakeoffRun, result: BakeoffResult, notes = ''): string {
  const reader = `${run.reader} (${run.model}${run.device ? `, ${run.device}` : ''})`;
  const download = run.downloadMb !== undefined ? `${run.downloadMb} MB` : run.reader === 'cloud' ? '—' : '?';
  const extra = [
    result.missing.length > 0 ? `${result.missing.length} photo(s) unanswered` : '',
    result.meetsPassMark !== undefined
      ? `pass mark (≥${pct(ON_DEVICE_PASS_MARK.found)} found, ≤${pct(ON_DEVICE_PASS_MARK.wrong)} wrong): ${result.meetsPassMark ? 'met' : 'not met'}`
      : '',
    notes,
  ]
    .filter(Boolean)
    .join('; ');
  const cells = [
    date,
    reader,
    String(result.photos),
    pct(result.score.found),
    pct(result.score.wrong),
    `${result.medianSeconds.toFixed(1)} s`,
    download,
    extra,
  ].map((c) => c.replace(/\|/g, '/'));
  return `| ${cells.join(' | ')} |`;
}

/**
 * Add a row to the Results table under "## Results" in VISION_EVAL.md,
 * replacing the empty placeholder row if it's still there. Returns the new text.
 */
export function insertEvalRow(markdown: string, row: string): string {
  const lines = markdown.split('\n');
  const heading = lines.findIndex((l) => /^##\s+Results\s*$/.test(l));
  if (heading < 0) throw new Error('VISION_EVAL.md has no "## Results" section');
  let i = heading + 1;
  while (i < lines.length && !lines[i]?.startsWith('|')) i++;
  if (i >= lines.length) throw new Error('VISION_EVAL.md "## Results" has no table');
  // header + separator
  i += 2;
  while (i < lines.length && /^\|(\s*\|)+\s*$/.test(lines[i] ?? '')) lines.splice(i, 1);
  let end = i;
  while (end < lines.length && lines[end]?.startsWith('|')) end++;
  lines.splice(end, 0, row);
  return lines.join('\n');
}
