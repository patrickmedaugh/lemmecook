import { useEffect, useState } from 'react';
import type { DietProfile, MatchGroup, RankedRecipe } from '@lemmecook/core';
import { AllergyNote } from '../components/AllergyNote';
import { RecipeArt } from '../components/RecipeArt';
import { DIFFICULTY } from '../lib/present';
import type { RecipesState } from '../state/reducer';

const GROUPS: { id: MatchGroup; title: string; hint: string }[] = [
  { id: 'make-now', title: 'Make it now', hint: 'You have everything.' },
  { id: 'missing-1', title: 'Missing 1 item', hint: 'One quick shop away.' },
  { id: 'missing-2', title: 'Missing 2 items', hint: 'Worth a trip?' },
];

interface Props {
  recipes: RecipesState;
  hasIngredients: boolean;
  diet: DietProfile;
  onFind: () => void;
  onMore: () => void;
  onOpen: (id: string) => void;
  onGoKitchen: () => void;
}

function SlowHint() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, []);
  return slow ? <p className="muted">Still cooking up ideas… this can take up to 15 seconds.</p> : null;
}

export function RecipesScreen({ recipes, hasIngredients, diet, onFind, onMore, onOpen, onGoKitchen }: Props) {
  const loading = recipes.status === 'loading';
  return (
    <main className="content" data-screen="recipes">
      <header className="screen-head">
        <h1>Recipes you can make</h1>
        <p>Written from your typed list only. Photos are never sent for this.</p>
      </header>
      <AllergyNote diet={diet} />

      {!hasIngredients ? (
        <section className="card">
          <p>Add a few things you have first, then we’ll find recipes.</p>
          <button type="button" className="btn btn-primary" onClick={onGoKitchen}>
            Go to my kitchen
          </button>
        </section>
      ) : null}

      {hasIngredients && recipes.status === 'idle' ? (
        <button type="button" className="btn btn-primary btn-big btn-block" onClick={onFind}>
          Find recipes
        </button>
      ) : null}

      {loading ? (
        <div className="card" role="status" aria-live="polite">
          <div className="loading">
            <span className="spinner" aria-hidden="true" />
            <div>
              <strong>Finding recipes you can make…</strong>
              <SlowHint />
            </div>
          </div>
        </div>
      ) : null}

      {recipes.status === 'error' && recipes.error ? (
        <div role="alert">
          <p className="error">{recipes.error.message}</p>
          {hasIngredients ? (
            <button type="button" className="btn btn-primary" onClick={onFind}>
              Try again
            </button>
          ) : null}
        </div>
      ) : null}

      {recipes.status === 'done' && recipes.list.length === 0 ? (
        <section className="card">
          <p>No recipes fit your list and diet this time. Add a few more items, or try again.</p>
          <button type="button" className="btn btn-primary" onClick={onFind}>
            Try again
          </button>
        </section>
      ) : null}

      {recipes.status === 'done' || (loading && recipes.list.length > 0)
        ? GROUPS.map((g) => {
            const list = recipes.list.filter((r) => r.group === g.id);
            if (list.length === 0) return null;
            return (
              <section key={g.id} className="group" aria-labelledby={`group-${g.id}`} data-group={g.id}>
                <div className="group-head">
                  <h2 id={`group-${g.id}`}>{g.title}</h2>
                  <span className="muted">{g.hint}</span>
                </div>
                <ul className="recipe-grid">
                  {list.map((r) => (
                    <li key={r.recipe.id}>
                      <RecipeCard ranked={r} onOpen={() => onOpen(r.recipe.id)} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        : null}

      {recipes.status === 'done' && recipes.list.length > 0 ? (
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-big" onClick={onMore}>
            More ideas
          </button>
          <button type="button" className="btn btn-big" onClick={onFind}>
            Start over
          </button>
        </div>
      ) : null}
    </main>
  );
}

function RecipeCard({ ranked, onOpen }: { ranked: RankedRecipe; onOpen: () => void }) {
  const { recipe, missing, uses } = ranked;
  return (
    <button type="button" className="recipe-card" onClick={onOpen} data-recipe-id={recipe.id}>
      <RecipeArt id={recipe.id} />
      <span className="recipe-body">
        <span className="recipe-title">{recipe.title}</span>
        <span className="meta">
          <span>{recipe.timeMinutes} min</span>
          <span>{DIFFICULTY[recipe.difficulty] ?? recipe.difficulty}</span>
          <span>Serves {recipe.servings}</span>
        </span>
        {uses.length > 0 ? (
          <span className="uses">
            <strong>Uses your:</strong> {uses.join(', ')}
          </span>
        ) : null}
        {missing.length > 0 ? <span className="missing">You need: {missing.join(', ')}</span> : null}
      </span>
    </button>
  );
}
