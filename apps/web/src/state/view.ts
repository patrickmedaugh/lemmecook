// Builds the JSON-safe snapshot for window.__lemmecook (Playwright).
import { ON_DEVICE_MODELS } from '@lemmecook/vision';
import { formatResults } from '../lib/bakeoffText';
import { DEFAULT_STAPLES, hasAllergy } from '../lib/food';
import { ingredientStatus } from '../lib/present';
import type { ReaderRunView, ViewState } from '../testHook';
import type { AppState, ReaderRun, RoundReader } from './reducer';

function runView(run: ReaderRun, saved: RoundReader | undefined): ReaderRunView {
  return {
    status: run.status,
    progress: run.progress,
    items: run.result?.items.map((i) => i.name) ?? [],
    ms: run.result?.ms,
    model: run.result?.model,
    error: run.error?.message,
    ticks: run.ticks,
    score: saved?.score,
  };
}

export function buildViewState(state: AppState, fakeAi: boolean): ViewState {
  const b = state.bakeoff;
  const current = b.rounds.find((r) => r.id === b.roundId);
  return {
    screen: state.screen,
    fakeAi,
    hasPasscode: state.passcode !== null,
    ingredients: state.ingredients.map((item) => {
      const status = ingredientStatus(item, state.diet);
      return {
        id: item.id,
        name: item.name,
        rawName: item.rawName,
        amount: item.amount,
        source: item.source,
        checkThis: status.checkThis,
        skipped: status.skipped,
      };
    }),
    staples: DEFAULT_STAPLES.map((name) => ({ name, kept: !state.staplesOff.includes(name) })),
    diet: { diets: [...state.diet.diets], avoid: [...state.diet.avoid] },
    showAllergyNote: true,
    allergyTicked: hasAllergy(state.diet),
    recipes: {
      status: state.recipes.status,
      error: state.recipes.error?.message,
      items: state.recipes.list.map((r) => ({
        id: r.recipe.id,
        title: r.recipe.title,
        group: r.group,
        missing: r.missing,
        uses: r.uses,
      })),
      shownIds: state.recipes.shownIds,
      lastRequest: state.recipes.lastRequest,
    },
    openRecipeId: state.openRecipeId,
    bakeoff: {
      modelId: b.modelId,
      downloadMb: ON_DEVICE_MODELS[b.modelId].approxDownloadMb,
      firstRun: !b.modelsDownloaded.includes(b.modelId),
      photo: b.photo,
      onDevice: runView(b.onDevice, current?.onDevice),
      cloud: runView(b.cloud, current?.cloud),
      missed: b.missed,
      savedRounds: b.rounds.length,
      resultsText: formatResults(b.rounds),
    },
  };
}
