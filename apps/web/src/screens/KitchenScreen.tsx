import type { DietProfile, Ingredient } from '@lemmecook/core';
import { AddIngredient } from '../components/AddIngredient';
import { AllergyNote } from '../components/AllergyNote';
import { IngredientRow } from '../components/IngredientRow';
import { DEFAULT_STAPLES } from '../lib/food';
import { ingredientStatus } from '../lib/present';
import type { Action } from '../state/actions';

interface Props {
  ingredients: Ingredient[];
  staplesOff: string[];
  diet: DietProfile;
  dispatch: (a: Action) => void;
  onFindRecipes: () => void;
  onGoBakeoff: () => void;
}

export function KitchenScreen({ ingredients, staplesOff, diet, dispatch, onFindRecipes, onGoBakeoff }: Props) {
  return (
    <main className="content" data-screen="ingredients">
      <header className="screen-head">
        <h1>What’s in your kitchen?</h1>
        <p>Type what you have, paste a list, or read a photo on the Bake-off tab.</p>
      </header>
      <AllergyNote diet={diet} />
      <div className="two-col">
        <div>
          <section className="card" aria-labelledby="list-title">
            <h2 id="list-title">Your list</h2>
            <AddIngredient onAdd={(text) => dispatch({ type: 'addText', text })} />
            {ingredients.length === 0 ? (
              <p className="muted" style={{ marginTop: 16 }}>
                Nothing here yet. Try typing “eggs”, or{' '}
                <button type="button" className="btn" onClick={onGoBakeoff} style={{ minHeight: 36 }}>
                  read a photo
                </button>
              </p>
            ) : (
              <ul className="items" aria-label="Your ingredients" style={{ marginTop: 16 }}>
                {ingredients.map((item) => (
                  <IngredientRow
                    key={item.id}
                    item={item}
                    status={ingredientStatus(item, diet)}
                    onSave={(name, amount) => dispatch({ type: 'updateIngredient', id: item.id, name, amount })}
                    onRemove={() => dispatch({ type: 'removeIngredient', id: item.id })}
                  />
                ))}
              </ul>
            )}
          </section>
          <div className="sticky-action">
            <button type="button" className="btn btn-primary btn-big btn-block" onClick={onFindRecipes}>
              Find recipes
            </button>
          </div>
        </div>
        <div>
          <section className="card">
            <fieldset className="checks">
              <legend>Pantry staples we assume you have</legend>
              {DEFAULT_STAPLES.map((name) => (
                <label key={name} className="check">
                  <input
                    type="checkbox"
                    checked={!staplesOff.includes(name)}
                    onChange={() => dispatch({ type: 'toggleStaple', name })}
                  />
                  {name}
                </label>
              ))}
            </fieldset>
            <p className="muted" style={{ marginTop: 10, marginBottom: 0 }}>
              Untick anything you’ve run out of.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
