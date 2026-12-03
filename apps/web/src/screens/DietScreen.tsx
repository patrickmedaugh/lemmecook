import { useState, type FormEvent } from 'react';
import { DIET_IDS, DIET_LABELS, type DietId, type DietProfile } from '@lemmecook/core';
import { AllergyNote } from '../components/AllergyNote';
import { CloseIcon } from '../components/Icons';
import type { Action } from '../state/actions';

/** Extra plain-language hints next to core's diet names. */
const DIET_HINTS: Partial<Record<DietId, string>> = { 'nut-free': 'tree nuts' };

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function DietScreen({ diet, dispatch }: { diet: DietProfile; dispatch: (a: Action) => void }) {
  const [avoid, setAvoid] = useState('');

  function addAvoid(e: FormEvent) {
    e.preventDefault();
    dispatch({ type: 'addAvoid', text: avoid });
    setAvoid('');
  }

  return (
    <main className="content" data-screen="diet">
      <header className="screen-head">
        <h1>Your diet and allergies</h1>
        <p>We only show recipes that fit. Saved on this device.</p>
      </header>
      <AllergyNote diet={diet} />
      <section className="card">
        <fieldset className="checks">
          <legend>I eat…</legend>
          {DIET_IDS.map((id) => (
            <label key={id} className="check">
              <input
                type="checkbox"
                checked={diet.diets.includes(id)}
                onChange={() => dispatch({ type: 'toggleDiet', diet: id })}
              />
              {capitalize(DIET_LABELS[id])}
              {DIET_HINTS[id] ? ` (${DIET_HINTS[id]})` : ''}
            </label>
          ))}
        </fieldset>
      </section>
      <section className="card" aria-labelledby="avoid-title">
        <h2 id="avoid-title">Never use</h2>
        <p className="muted">Anything you never want in a recipe, like cilantro or mushrooms.</p>
        <form className="inline-form" onSubmit={addAvoid}>
          <label htmlFor="avoid-input" className="sr-only">
            Add something you never use
          </label>
          <input
            id="avoid-input"
            type="text"
            placeholder="e.g. cilantro"
            value={avoid}
            onChange={(e) => setAvoid(e.target.value)}
          />
          <button className="btn btn-primary" type="submit">
            Add
          </button>
        </form>
        {diet.avoid.length > 0 ? (
          <ul className="chips" aria-label="Never use list">
            {diet.avoid.map((name) => (
              <li key={name} className="chip">
                {name}
                <button
                  type="button"
                  className="btn btn-icon"
                  aria-label={`Remove ${name} from never use`}
                  onClick={() => dispatch({ type: 'removeAvoid', name })}
                >
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </main>
  );
}
