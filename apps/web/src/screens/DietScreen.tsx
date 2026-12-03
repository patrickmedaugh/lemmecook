import { useState, type FormEvent } from 'react';
import { DIET_IDS, type DietId, type DietProfile } from '@lemmecook/core';
import { AllergyNote } from '../components/AllergyNote';
import { CloseIcon } from '../components/Icons';
import type { Action } from '../state/actions';

/** Display labels only; what each diet means lives in packages/core's rule tables. */
export const DIET_LABELS: Record<DietId, string> = {
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  pescatarian: 'Pescatarian',
  'gluten-free': 'Gluten-free',
  'dairy-free': 'Dairy-free',
  'nut-free': 'Nut-free (tree nuts)',
  'peanut-free': 'Peanut-free',
  'egg-free': 'Egg-free',
  'shellfish-free': 'Shellfish-free',
  'soy-free': 'Soy-free',
};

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
              {DIET_LABELS[id]}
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
