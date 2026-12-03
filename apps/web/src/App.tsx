import { useEffect, useState } from 'react';
import { FAKE_AI, TEST_HOOK_ENABLED } from './config';
import { installTestHook, type Screen, type ViewState } from './testHook';

// Placeholder shell. frontend-dev replaces this with the real screens.
export function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const view: ViewState = { screen, fakeAi: FAKE_AI };

  useEffect(() => {
    if (!TEST_HOOK_ENABLED) return;
    return installTestHook({
      version: 1,
      getState: () => ({ screen, fakeAi: FAKE_AI }),
      dispatch: (action) => {
        if (action.type === 'navigate') setScreen(action.screen);
      },
    });
  }, [screen]);

  return (
    <main className="shell" data-screen={view.screen}>
      <h1>LemmeCook</h1>
      <p>What can you cook with what you have? Coming together in Sprint 0.</p>
      {view.fakeAi && <p className="badge">Test mode: no real AI</p>}
    </main>
  );
}
