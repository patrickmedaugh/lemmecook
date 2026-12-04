import type { DetectedIngredient, DietId, ReadProgress, ReaderResult, RecipesRequest, RecipesResponse } from '@lemmecook/core';
import type { OnDeviceModelId } from '@lemmecook/vision';
import type { UiError } from '../lib/client';
import type { Screen } from '../testHook';

export type ReaderSlot = 'onDevice' | 'cloud';
export type Tick = 'right' | 'wrong';

/** Every change to app state. Serializable, so Playwright can dispatch them too. */
export type Action =
  | { type: 'navigate'; screen: Screen }
  | { type: 'passcodeAccepted'; passcode: string }
  | { type: 'passcodeRejected'; message?: string }
  // ingredient list (S-00-3)
  | { type: 'addText'; text: string }
  | { type: 'removeIngredient'; id: string }
  | { type: 'updateIngredient'; id: string; name: string; amount: string }
  | { type: 'addDetected'; items: DetectedIngredient[]; source: 'on-device' | 'cloud' }
  | { type: 'toggleStaple'; name: string }
  // diet (S-00-4)
  | { type: 'toggleDiet'; diet: DietId }
  | { type: 'addAvoid'; text: string }
  | { type: 'removeAvoid'; name: string }
  // recipes (S-00-5)
  | { type: 'recipesRequested'; request: RecipesRequest; more: boolean }
  | { type: 'recipesLoaded'; response: RecipesResponse; more: boolean }
  | { type: 'recipesFailed'; error: UiError }
  | { type: 'openRecipe'; id: string }
  | { type: 'closeRecipe' }
  // bake-off (S-00-2)
  | { type: 'selectModel'; modelId: OnDeviceModelId }
  | { type: 'photoReady'; width: number; height: number; roundId: string; date: string }
  | { type: 'readerStarted'; slot: ReaderSlot }
  | { type: 'readerProgress'; slot: ReaderSlot; progress: ReadProgress }
  | { type: 'readerDone'; slot: ReaderSlot; result: ReaderResult }
  | { type: 'readerFailed'; slot: ReaderSlot; error: UiError }
  | { type: 'tick'; slot: ReaderSlot; index: number; tick: Tick | null }
  | { type: 'addMissed'; text: string }
  | { type: 'removeMissed'; index: number }
  | { type: 'clearRounds' };
