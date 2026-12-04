// window.__lemmecook — the Playwright test hook. View state + dispatch ONLY:
// no access to secrets, storage internals or network. Keep it serializable.
import type { DietId, MatchGroup, ReadProgress, ReaderScore } from '@lemmecook/core';
import type { Action as AppAction } from './state/actions';

export type Screen = 'passcode' | 'bakeoff' | 'ingredients' | 'diet' | 'recipes' | 'recipe';

export interface IngredientView {
  id: string;
  name: string;
  rawName?: string;
  amount?: string;
  source: 'typed' | 'on-device' | 'cloud';
  /** Shown as "check this". */
  checkThis: boolean;
  /** Greyed out with this reason (from core), e.g. "skipped — you're vegan". */
  skipped?: string;
}

export interface ReaderRunView {
  status: 'idle' | 'running' | 'done' | 'error';
  progress?: ReadProgress;
  items: string[];
  ms?: number;
  model?: string;
  error?: string;
  ticks: ('right' | 'wrong' | null)[];
  score?: ReaderScore;
}

export interface ViewState {
  screen: Screen;
  fakeAi: boolean;
  hasPasscode: boolean;
  ingredients: IngredientView[];
  staples: { name: string; kept: boolean }[];
  diet: { diets: DietId[]; avoid: string[] };
  showAllergyNote: boolean;
  /** Core's hasAllergy: the note gets a bold lead-in. */
  allergyTicked: boolean;
  recipes: {
    status: 'idle' | 'loading' | 'done' | 'error';
    error?: string;
    items: { id: string; title: string; group: MatchGroup; missing: string[]; uses: string[] }[];
    shownIds: string[];
    /** Keys and ingredient names of the last /api/recipes body (no photo can be in it). */
    lastRequest?: { keys: string[]; ingredients: string[]; staples: string[]; exclude: string[] };
  };
  openRecipeId: string | null;
  bakeoff: {
    modelId: string;
    downloadMb: number;
    firstRun: boolean;
    photo: { width: number; height: number } | null;
    onDevice: ReaderRunView;
    cloud: ReaderRunView;
    missed: string[];
    savedRounds: number;
    resultsText: string;
  };
}

export type Action = AppAction;

export interface LemmeCookTestHook {
  version: 1;
  /** A JSON-safe snapshot of what the UI is showing. */
  getState(): ViewState;
  dispatch(action: Action): void;
}

declare global {
  interface Window {
    __lemmecook?: LemmeCookTestHook;
  }
}

export function installTestHook(hook: LemmeCookTestHook): () => void {
  window.__lemmecook = hook;
  return () => {
    if (window.__lemmecook === hook) delete window.__lemmecook;
  };
}
