// Formatting for the bake-off screen and the "Copy results" text. Numbers come
// from packages/core's scorer; this file only prints them.
import type { RoundReader, SavedRound } from '../state/reducer';
import { combineScores } from './food';

export function formatMb(mb: number): string {
  if (mb >= 1000) return `${(mb / 1000).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

export function formatPercent(fraction: number): string {
  if (!Number.isFinite(fraction)) return '–';
  return `${Math.round(fraction * 100)}%`;
}

export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function readerLine(label: string, r: RoundReader | undefined): string | null {
  if (!r) return null;
  const s = r.score;
  return `| ${label} | ${r.model} | ${formatPercent(s.found)} | ${formatPercent(s.wrong)} | ${formatSeconds(r.ms)} | ${s.truePositives} | ${s.falsePositives} | ${s.falseNegatives} |`;
}

/** Markdown the owner pastes into the demo PR. One table row per reader per photo. */
export function formatResults(rounds: SavedRound[]): string {
  if (rounds.length === 0) return '';
  const lines = [
    `Bake-off results (${rounds.length} photo${rounds.length === 1 ? '' : 's'})`,
    '',
    '| Photo | Reader | Model | Found | Wrong | Speed | Right | Wrong items | Missed |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  rounds.forEach((round, i) => {
    const when = round.date.slice(0, 16).replace('T', ' ');
    for (const [label, r] of [
      ['On-device', round.onDevice],
      ['Gemini', round.cloud],
    ] as const) {
      const line = readerLine(label, r);
      if (line) lines.push(`| ${i + 1} (${when}) ${line}`);
    }
  });
  if (rounds.length > 1) {
    for (const [label, pick] of [
      ['On-device', (r: SavedRound) => r.onDevice],
      ['Gemini', (r: SavedRound) => r.cloud],
    ] as const) {
      const runs = rounds.map(pick).filter((r): r is RoundReader => r !== undefined);
      if (runs.length === 0) continue;
      const models = [...new Set(runs.map((r) => r.model))].join(', ');
      const ms = runs.reduce((sum, r) => sum + r.ms, 0) / runs.length;
      const line = readerLine(label, { model: models, ms, items: [], ticks: [], score: combineScores(runs.map((r) => r.score)) });
      lines.push(`| All photos (average speed) ${line}`);
    }
  }
  const missed = rounds.flatMap((r) => r.missed);
  if (missed.length > 0) lines.push('', `Both missed: ${missed.join(', ')}`);
  return lines.join('\n');
}
