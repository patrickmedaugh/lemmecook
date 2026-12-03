import { useEffect } from 'react';
import type { RankedRecipe } from '@lemmecook/core';
import { BackIcon } from '../components/Icons';
import { RecipeArt } from '../components/RecipeArt';
import { normalizeName } from '../lib/food';
import { DIFFICULTY } from '../lib/present';

interface Props {
  ranked: RankedRecipe;
  keptStaples: string[];
  onBack: () => void;
}

/** Keeps the screen on while cooking, where the browser supports it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let cancelled = false;
    const request = () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(
        (l) => {
          if (cancelled) void l.release();
          else lock = l;
        },
        () => undefined, // not allowed (battery saver etc.): fine, just no wake lock
      );
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, []);
}

export function RecipeDetail({ ranked, keptStaples, onBack }: Props) {
  useWakeLock();
  const { recipe, missing, uses } = ranked;
  // Core's matchRecipes lists every non-optional ingredient you don't have in
  // `missing`, so anything else is covered by your list or a kept staple.
  // Optional extras are ticked only if they're plainly on your list.
  const have = new Set([...uses, ...keptStaples].map(normalizeName));
  const needed = new Set(missing.map(normalizeName));

  return (
    <main className="content detail" data-screen="recipe">
      <button type="button" className="btn" onClick={onBack} style={{ marginBottom: 12 }}>
        <BackIcon /> All recipes
      </button>
      <RecipeArt id={recipe.id} />
      <h1>{recipe.title}</h1>
      {recipe.summary ? <p>{recipe.summary}</p> : null}
      <ul className="meta" style={{ fontSize: '1rem', marginBottom: 20 }}>
        <li>{recipe.timeMinutes} min</li>
        <li>{DIFFICULTY[recipe.difficulty] ?? recipe.difficulty}</li>
        <li>Serves {recipe.servings}</li>
      </ul>

      <section className="card" aria-labelledby="ing-title">
        <h2 id="ing-title">Ingredients</h2>
        <ul className="detail-ingredients">
          {recipe.ingredients.map((ing, i) => {
            const key = normalizeName(ing.name);
            const isHave = !needed.has(key) && (!ing.optional || have.has(key));
            return (
              <li key={`${ing.name}-${i}`} className={isHave ? 'have' : 'need'} data-have={isHave}>
                <span className="mark" aria-hidden="true">
                  {isHave ? '✓' : ''}
                </span>
                <span>
                  {ing.quantity ? `${ing.quantity} ` : ''}
                  {ing.name}
                  {ing.optional ? ' (optional)' : ''}
                  {isHave ? <span className="sr-only"> — you have this</span> : null}
                  {!isHave && needed.has(key) ? <strong className="missing"> — you need this</strong> : null}
                  {!isHave && !needed.has(key) ? <span className="sr-only"> — not on your list</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="steps-title">
        <h2 id="steps-title">Steps</h2>
        <ol className="steps">
          {recipe.steps.map((step, i) => (
            <li key={i}>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
