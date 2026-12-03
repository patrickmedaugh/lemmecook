// App state. Food meaning (names, diets, scores) always comes from packages/core
// via lib/food; this reducer only stores and arranges it.
import type { DietProfile, Ingredient, RankedRecipe, ReadProgress, ReaderResult, ReaderScore } from '@lemmecook/core';
import { DEFAULT_ON_DEVICE_MODEL, type OnDeviceModelId } from '@lemmecook/vision';
import type { UiError } from '../lib/client';
import { detectedToIngredients, keepDietSafe, mergeIngredients, normalizeName, parseIngredientList } from '../lib/food';
import { scoreRound } from '../lib/bakeoffScore';
import type { Screen } from '../testHook';
import type { Action, ReaderSlot, Tick } from './actions';

export interface ReaderRun {
  status: 'idle' | 'running' | 'done' | 'error';
  progress?: ReadProgress;
  result?: ReaderResult;
  error?: UiError;
  ticks: (Tick | null)[];
}

export interface RoundReader {
  model: string;
  ms: number;
  items: string[];
  ticks: (Tick | null)[];
  score: ReaderScore;
}

/** One bake-off photo's results, kept on the phone (no photo stored). */
export interface SavedRound {
  id: string;
  date: string;
  missed: string[];
  onDevice?: RoundReader;
  cloud?: RoundReader;
}

export interface BakeoffState {
  modelId: OnDeviceModelId;
  roundId: string | null;
  roundDate: string | null;
  photo: { width: number; height: number } | null;
  onDevice: ReaderRun;
  cloud: ReaderRun;
  missed: string[];
  rounds: SavedRound[];
  modelsDownloaded: string[];
}

export interface RecipesState {
  status: 'idle' | 'loading' | 'done' | 'error';
  list: RankedRecipe[];
  shownIds: string[];
  error?: UiError;
  lastRequest?: { keys: string[]; ingredients: string[]; staples: string[]; exclude: string[] };
}

export interface AppState {
  screen: Screen;
  /** Where to go after the passcode screen. */
  afterPasscode: Screen;
  passcode: string | null;
  passcodeMessage?: string;
  seq: number;
  ingredients: Ingredient[];
  staplesOff: string[];
  diet: DietProfile;
  recipes: RecipesState;
  openRecipeId: string | null;
  bakeoff: BakeoffState;
}

const idleRun = (): ReaderRun => ({ status: 'idle', ticks: [] });

export interface InitialData {
  passcode: string | null;
  diet: DietProfile;
  staplesOff: string[];
  rounds: SavedRound[];
  modelsDownloaded: string[];
}

export function initialState(data: InitialData): AppState {
  return {
    screen: data.passcode ? 'ingredients' : 'passcode',
    afterPasscode: 'ingredients',
    passcode: data.passcode,
    seq: 1,
    ingredients: [],
    staplesOff: data.staplesOff,
    diet: data.diet,
    recipes: { status: 'idle', list: [], shownIds: [] },
    openRecipeId: null,
    bakeoff: {
      modelId: DEFAULT_ON_DEVICE_MODEL,
      roundId: null,
      roundDate: null,
      photo: null,
      onDevice: idleRun(),
      cloud: idleRun(),
      missed: [],
      rounds: data.rounds,
      modelsDownloaded: data.modelsDownloaded,
    },
  };
}

const uniq = (list: string[]): string[] => [...new Set(list)];

/**
 * New diet settings: recipes already on screen are re-checked by core, so a
 * list fetched under looser settings never shows under stricter ones.
 */
function withDiet(state: AppState, diet: DietProfile): AppState {
  return { ...state, diet, recipes: { ...state.recipes, list: keepDietSafe(state.recipes.list, diet) } };
}

function updateRun(state: AppState, slot: ReaderSlot, patch: Partial<ReaderRun>): AppState {
  const bakeoff = { ...state.bakeoff, [slot]: { ...state.bakeoff[slot], ...patch } };
  return { ...state, bakeoff: saveRound(bakeoff) };
}

/** Upserts the current photo's round into the saved history, with fresh scores from core. */
function saveRound(b: BakeoffState): BakeoffState {
  if (!b.roundId || !b.roundDate) return b;
  const round = scoreRound({
    id: b.roundId,
    date: b.roundDate,
    missed: b.missed,
    onDevice: b.onDevice.status === 'done' ? b.onDevice : undefined,
    cloud: b.cloud.status === 'done' ? b.cloud : undefined,
  });
  if (!round.onDevice && !round.cloud) return b;
  const rest = b.rounds.filter((r) => r.id !== round.id);
  return { ...b, rounds: [...rest, round] };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'navigate':
      if (!state.passcode && action.screen !== 'passcode') {
        return { ...state, screen: 'passcode', afterPasscode: action.screen };
      }
      return { ...state, screen: action.screen };

    case 'passcodeAccepted':
      return {
        ...state,
        passcode: action.passcode,
        passcodeMessage: undefined,
        screen: state.screen === 'passcode' ? state.afterPasscode : state.screen,
      };

    case 'passcodeRejected':
      return {
        ...state,
        passcode: null,
        passcodeMessage: action.message,
        afterPasscode: state.screen === 'passcode' ? state.afterPasscode : state.screen,
        screen: 'passcode',
      };

    case 'addText': {
      const added = parseIngredientList(action.text, `t${state.seq}-`);
      if (added.length === 0) return state;
      return { ...state, seq: state.seq + 1, ingredients: mergeIngredients(state.ingredients, added) };
    }

    case 'removeIngredient':
      return { ...state, ingredients: state.ingredients.filter((i) => i.id !== action.id) };

    case 'updateIngredient': {
      const raw = action.name.trim();
      if (!raw) return state;
      const amount = action.amount.trim();
      return {
        ...state,
        ingredients: state.ingredients.map((i) =>
          i.id === action.id
            ? // The person checked it themselves, so it is no longer "unsure".
              { ...i, name: normalizeName(raw), rawName: raw, amount: amount || undefined, confidence: undefined }
            : i,
        ),
      };
    }

    case 'addDetected': {
      const added = detectedToIngredients(action.items, action.source, `p${state.seq}-`);
      return { ...state, seq: state.seq + 1, ingredients: mergeIngredients(state.ingredients, added) };
    }

    case 'toggleStaple': {
      const off = state.staplesOff.includes(action.name)
        ? state.staplesOff.filter((s) => s !== action.name)
        : [...state.staplesOff, action.name];
      return { ...state, staplesOff: off };
    }

    case 'toggleDiet': {
      const has = state.diet.diets.includes(action.diet);
      const diets = has ? state.diet.diets.filter((d) => d !== action.diet) : [...state.diet.diets, action.diet];
      return withDiet(state, { ...state.diet, diets });
    }

    case 'addAvoid': {
      const names = action.text
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (names.length === 0) return state;
      return withDiet(state, { ...state.diet, avoid: uniq([...state.diet.avoid, ...names]) });
    }

    case 'removeAvoid':
      return withDiet(state, { ...state.diet, avoid: state.diet.avoid.filter((a) => a !== action.name) });

    case 'recipesRequested': {
      const r = action.request;
      return {
        ...state,
        recipes: {
          ...state.recipes,
          status: 'loading',
          error: undefined,
          shownIds: action.more ? state.recipes.shownIds : [],
          lastRequest: {
            keys: Object.keys(r).sort(),
            ingredients: r.ingredients,
            staples: r.staples,
            exclude: r.exclude,
          },
        },
      };
    }

    case 'recipesLoaded': {
      // The server already ran core's checks with the diet sent; re-check with
      // the current one in case it changed while the request was in flight.
      const list = keepDietSafe(action.response.recipes, state.diet);
      const ids = action.response.recipes.map((r) => r.recipe.id);
      return {
        ...state,
        recipes: {
          ...state.recipes,
          status: 'done',
          list,
          shownIds: uniq([...(action.more ? state.recipes.shownIds : []), ...ids]),
        },
      };
    }

    case 'recipesFailed':
      return { ...state, recipes: { ...state.recipes, status: 'error', error: action.error } };

    case 'openRecipe':
      return { ...state, openRecipeId: action.id, screen: 'recipe' };

    case 'closeRecipe':
      return { ...state, openRecipeId: null, screen: 'recipes' };

    case 'selectModel':
      return { ...state, bakeoff: { ...state.bakeoff, modelId: action.modelId } };

    case 'photoReady':
      return {
        ...state,
        bakeoff: {
          ...state.bakeoff,
          roundId: action.roundId,
          roundDate: action.date,
          photo: { width: action.width, height: action.height },
          onDevice: idleRun(),
          cloud: idleRun(),
          missed: [],
        },
      };

    case 'readerStarted':
      return updateRun(state, action.slot, { status: 'running', progress: undefined, error: undefined, result: undefined, ticks: [] });

    case 'readerProgress':
      return updateRun(state, action.slot, { progress: action.progress });

    case 'readerDone': {
      const next = updateRun(state, action.slot, {
        status: 'done',
        progress: undefined,
        result: action.result,
        ticks: action.result.items.map(() => null),
      });
      if (action.slot !== 'onDevice') return next;
      const modelsDownloaded = uniq([...next.bakeoff.modelsDownloaded, next.bakeoff.modelId]);
      return { ...next, bakeoff: { ...next.bakeoff, modelsDownloaded } };
    }

    case 'readerFailed':
      return updateRun(state, action.slot, { status: 'error', progress: undefined, error: action.error });

    case 'tick': {
      const run = state.bakeoff[action.slot];
      if (action.index < 0 || action.index >= run.ticks.length) return state;
      const ticks = run.ticks.map((t, i) => (i === action.index ? action.tick : t));
      return updateRun(state, action.slot, { ticks });
    }

    case 'addMissed': {
      const name = action.text.trim();
      if (!name) return state;
      const bakeoff = { ...state.bakeoff, missed: uniq([...state.bakeoff.missed, name]) };
      return { ...state, bakeoff: saveRound(bakeoff) };
    }

    case 'removeMissed': {
      const bakeoff = { ...state.bakeoff, missed: state.bakeoff.missed.filter((_, i) => i !== action.index) };
      return { ...state, bakeoff: saveRound(bakeoff) };
    }

    case 'clearRounds':
      return { ...state, bakeoff: { ...state.bakeoff, rounds: [] } };
  }
}
