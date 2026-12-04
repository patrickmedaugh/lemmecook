// Assembles one photo's bake-off result from the owner's ticks. All the
// scoring and name matching is packages/core's (scoreFromTicks, scoreReader).
import type { ReaderResult } from '@lemmecook/core';
import type { RoundReader, SavedRound } from '../state/reducer';
import { scoreFromTicks, scoreReader } from './food';

type Ticks = ('right' | 'wrong' | null)[];

interface RunInput {
  result?: ReaderResult;
  ticks: Ticks;
}

export interface RoundInput {
  id: string;
  date: string;
  missed: string[];
  onDevice?: RunInput;
  cloud?: RunInput;
}

function rightNames(run: RunInput | undefined): string[] {
  if (!run?.result) return [];
  return run.result.items.filter((_, i) => run.ticks[i] === 'right').map((item) => item.name);
}

/**
 * Real items in the photo = everything either reader got right + what both missed.
 * Each reader: found/wrong straight from its own ticks; how many real items it
 * missed is counted by core's name matching (so "scallions" = "green onions").
 */
export function scoreRound(input: RoundInput): SavedRound {
  const truth = [...rightNames(input.onDevice), ...rightNames(input.cloud), ...input.missed];
  const one = (run: RunInput | undefined): RoundReader | undefined => {
    if (!run?.result) return undefined;
    const missed = scoreReader(rightNames(run), truth).falseNegatives;
    return {
      model: run.result.model,
      ms: run.result.ms,
      items: run.result.items.map((i) => i.name),
      ticks: [...run.ticks],
      score: scoreFromTicks(run.ticks, missed),
    };
  };
  return {
    id: input.id,
    date: input.date,
    missed: [...input.missed],
    onDevice: one(input.onDevice),
    cloud: one(input.cloud),
  };
}
