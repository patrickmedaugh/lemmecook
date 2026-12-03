// window.__lemmecook — the Playwright test hook. View state + dispatch ONLY:
// no access to secrets, storage internals or network. frontend-dev grows
// ViewState/Action as screens are built; keep it serializable.

export type Screen = 'home' | 'passcode' | 'bakeoff' | 'ingredients' | 'diet' | 'recipes' | 'recipe';

export interface ViewState {
  screen: Screen;
  fakeAi: boolean;
}

export type Action = { type: 'navigate'; screen: Screen };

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
