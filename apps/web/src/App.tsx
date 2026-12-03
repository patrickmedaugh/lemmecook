import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { IngredientReader, ResizedPhoto } from '@lemmecook/core';
import { Tabs } from './components/Tabs';
import { FAKE_AI, TEST_HOOK_ENABLED } from './config';
import { ApiCallError, createCloudReader, fetchRecipes, toUiError } from './lib/client';
import { buildRecipesRequest, keptStaples } from './lib/present';
import { getOnDeviceReader } from './lib/readers';
import { resizePhoto } from './lib/resizePhoto';
import {
  loadDiet,
  loadJson,
  loadModelsDownloaded,
  loadPasscode,
  loadStaplesOff,
  saveDiet,
  saveJson,
  saveModelsDownloaded,
  savePasscode,
  saveStaplesOff,
} from './lib/storage';
import type { Action, ReaderSlot } from './state/actions';
import { initialState, reducer, type AppState, type SavedRound } from './state/reducer';
import { buildViewState } from './state/view';
import { installTestHook, type Screen } from './testHook';
import { BakeoffScreen } from './screens/BakeoffScreen';
import { DietScreen } from './screens/DietScreen';
import { KitchenScreen } from './screens/KitchenScreen';
import { PasscodeScreen } from './screens/PasscodeScreen';
import { RecipeDetail } from './screens/RecipeDetail';
import { RecipesScreen } from './screens/RecipesScreen';

const isRoundList = (v: unknown): v is SavedRound[] =>
  Array.isArray(v) &&
  v.every((r) => typeof r === 'object' && r !== null && typeof (r as SavedRound).id === 'string' && Array.isArray((r as SavedRound).missed));

function loadInitial(): AppState {
  return initialState({
    passcode: loadPasscode(),
    diet: loadDiet(),
    staplesOff: loadStaplesOff(),
    rounds: loadJson('bakeoffRounds', isRoundList, []),
    modelsDownloaded: loadModelsDownloaded(),
  });
}

const PASSCODE_AGAIN = 'Your passcode didn’t work any more. Please type it again.';

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadInitial);
  const stateRef = useRef(state);
  const photoRef = useRef<ResizedPhoto | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const recipesAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Saved on this device only.
  useEffect(() => savePasscode(state.passcode), [state.passcode]);
  useEffect(() => saveDiet(state.diet), [state.diet]);
  useEffect(() => saveStaplesOff(state.staplesOff), [state.staplesOff]);
  useEffect(() => saveJson('bakeoffRounds', state.bakeoff.rounds), [state.bakeoff.rounds]);
  useEffect(() => saveModelsDownloaded(state.bakeoff.modelsDownloaded), [state.bakeoff.modelsDownloaded]);

  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [state.screen]);

  const handleError = useCallback((err: unknown): boolean => {
    if (err instanceof ApiCallError && err.code === 'bad_passcode') {
      dispatch({ type: 'passcodeRejected', message: PASSCODE_AGAIN });
      return true;
    }
    return false;
  }, []);

  // ---- recipes (S-00-5) ----------------------------------------------------
  const findRecipes = useCallback(
    async (more: boolean) => {
      const s = stateRef.current;
      if (!s.passcode) return;
      dispatch({ type: 'navigate', screen: 'recipes' });
      if (s.ingredients.length === 0) return;
      const request = buildRecipesRequest(s.ingredients, s.staplesOff, s.diet, more ? s.recipes.shownIds : []);
      if (request.ingredients.length === 0) {
        dispatch({
          type: 'recipesFailed',
          error: { code: 'bad_request', message: 'Everything on your list clashes with your diet. Add a few other things.' },
        });
        return;
      }
      recipesAbort.current?.abort();
      const controller = new AbortController();
      recipesAbort.current = controller;
      dispatch({ type: 'recipesRequested', request, more });
      try {
        const response = await fetchRecipes(s.passcode, request, controller.signal);
        if (!controller.signal.aborted) dispatch({ type: 'recipesLoaded', response, more });
      } catch (err) {
        if (controller.signal.aborted) return;
        if (!handleError(err)) dispatch({ type: 'recipesFailed', error: toUiError(err) });
      }
    },
    [handleError],
  );

  // ---- bake-off (S-00-2) ---------------------------------------------------
  const runReader = useCallback(
    async (slot: ReaderSlot, getReader: () => Promise<IngredientReader>) => {
      const photo = photoRef.current;
      if (!photo) return;
      dispatch({ type: 'readerStarted', slot });
      try {
        const reader = await getReader();
        const result = await reader.read(photo, {
          onProgress: (progress) => dispatch({ type: 'readerProgress', slot, progress }),
        });
        if (photoRef.current === photo) dispatch({ type: 'readerDone', slot, result });
      } catch (err) {
        if (photoRef.current !== photo) return;
        if (handleError(err)) return;
        dispatch({ type: 'readerFailed', slot, error: toUiError(err, slot === 'onDevice' ? 'reader_failed' : 'network') });
      }
    },
    [handleError],
  );

  const runOnDevice = useCallback(
    () => runReader('onDevice', () => getOnDeviceReader(stateRef.current.bakeoff.modelId)),
    [runReader],
  );

  const compare = useCallback(
    () => runReader('cloud', async () => createCloudReader(() => stateRef.current.passcode)),
    [runReader],
  );

  const onPhoto = useCallback(
    async (file: File) => {
      let photo: ResizedPhoto;
      setPhotoError(null);
      try {
        photo = await resizePhoto(file);
      } catch {
        setPhotoError("Couldn't open that photo. Try another one.");
        return;
      }
      photoRef.current = photo;
      setPhotoUrl(URL.createObjectURL(new Blob([photo.bytes as BlobPart], { type: photo.mimeType })));
      const now = new Date();
      dispatch({
        type: 'photoReady',
        width: photo.width,
        height: photo.height,
        roundId: `r${now.getTime()}`,
        date: now.toISOString(),
      });
      void runOnDevice();
    },
    [runOnDevice],
  );

  const addToList = useCallback((slot: ReaderSlot) => {
    const run = stateRef.current.bakeoff[slot];
    const items = (run.result?.items ?? []).filter((_, i) => run.ticks[i] !== 'wrong');
    dispatch({ type: 'addDetected', items, source: slot === 'onDevice' ? 'on-device' : 'cloud' });
    dispatch({ type: 'navigate', screen: 'ingredients' });
  }, []);

  // ---- test hook -----------------------------------------------------------
  useEffect(() => {
    if (!TEST_HOOK_ENABLED) return;
    return installTestHook({
      version: 1,
      getState: () => buildViewState(state, FAKE_AI),
      dispatch: (action: Action) => dispatch(action),
    });
  }, [state]);

  const go = (screen: Screen) => dispatch({ type: 'navigate', screen });
  const openRanked = state.recipes.list.find((r) => r.recipe.id === state.openRecipeId);
  const screen: Screen = state.screen === 'recipe' && !openRanked ? 'recipes' : state.screen;

  if (state.screen === 'passcode') {
    return (
      <PasscodeScreen
        message={state.passcodeMessage}
        onAccepted={(passcode) => dispatch({ type: 'passcodeAccepted', passcode })}
      />
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <p className="brand">LemmeCook</p>
        {FAKE_AI ? <span className="badge">Test mode: no real AI</span> : null}
        <Tabs current={screen} onGo={go} />
      </header>
      {screen === 'ingredients' ? (
        <KitchenScreen
          ingredients={state.ingredients}
          staplesOff={state.staplesOff}
          diet={state.diet}
          dispatch={dispatch}
          onFindRecipes={() => void findRecipes(false)}
          onGoBakeoff={() => go('bakeoff')}
        />
      ) : null}
      {screen === 'diet' ? <DietScreen diet={state.diet} dispatch={dispatch} /> : null}
      {screen === 'recipes' ? (
        <RecipesScreen
          recipes={state.recipes}
          hasIngredients={state.ingredients.length > 0}
          diet={state.diet}
          onFind={() => void findRecipes(false)}
          onMore={() => void findRecipes(true)}
          onOpen={(id) => dispatch({ type: 'openRecipe', id })}
          onGoKitchen={() => go('ingredients')}
        />
      ) : null}
      {screen === 'recipe' && openRanked ? (
        <RecipeDetail
          ranked={openRanked}
          keptStaples={keptStaples(state.staplesOff)}
          onBack={() => dispatch({ type: 'closeRecipe' })}
        />
      ) : null}
      {screen === 'bakeoff' ? (
        <BakeoffScreen
          bakeoff={state.bakeoff}
          photoUrl={photoUrl}
          photoError={photoError}
          dispatch={dispatch}
          onPhoto={(file) => void onPhoto(file)}
          onRetryOnDevice={() => void runOnDevice()}
          onCompare={() => void compare()}
          onAddToList={addToList}
        />
      ) : null}
    </div>
  );
}
