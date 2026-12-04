import type { DietProfile } from '@lemmecook/core';
import { ALLERGY_NOTE, hasAllergy } from '../lib/food';
import { InfoIcon } from './Icons';

/**
 * Always-visible safety reminder (CLAUDE.md rule 6, S-00-4). Wording is core's;
 * it gets a bold lead-in once an allergy diet is ticked.
 */
export function AllergyNote({ diet }: { diet: DietProfile }) {
  const allergy = hasAllergy(diet);
  return (
    <aside className="note" data-testid="allergy-note" data-allergy={allergy} aria-label="Allergy reminder">
      <InfoIcon />
      <p>
        {allergy ? <strong>You have an allergy ticked. </strong> : null}
        {ALLERGY_NOTE}
      </p>
    </aside>
  );
}
