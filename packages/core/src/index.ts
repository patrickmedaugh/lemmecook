export * from './types.js';
export * from './reader.js';
export * from './api-types.js';
export * from './photo.js';
export { cleanName, slugify } from './text.js';
export type { FoodTag } from './ingredient-data.js';
export { FOOD_TAGS } from './ingredient-data.js';
export {
  normalizeName,
  isKnownIngredient,
  analyzeName,
  ancestorsOf,
  suggestIngredients,
  type NameAnalysis,
} from './names.js';
export { DEFAULT_STAPLES } from './staples.js';
export {
  DIET_RULES,
  DIET_LABELS,
  ALLERGY_DIETS,
  ALLERGY_NOTE,
  hasAllergy,
  checkIngredient,
  checkRecipe,
} from './diets.js';
export { validateRecipe, RECIPE_LIMITS, type Validation } from './recipe.js';
export {
  CHECK_THIS_LABEL,
  DETECTED_LIMITS,
  PLAIN_LIST_CONFIDENCE,
  parseIngredientList,
  needsCheck,
  isNonFood,
  detectedToIngredients,
  mergeIngredients,
  validateDetectedItems,
  extractJson,
  plainListToDetected,
} from './list.js';
export { MAX_MISSING, keepDietSafe, matchRecipes, type DroppedRecipe, type MatchResult } from './match.js';
export {
  ON_DEVICE_PASS_MARK,
  scoreReader,
  combineScores,
  scoreFromTicks,
  meetsPassMark,
  type TickMark,
} from './score.js';
export {
  validateLabels,
  scoreBakeoff,
  formatEvalRow,
  insertEvalRow,
  type PhotoLabels,
  type BakeoffRun,
  type BakeoffResult,
} from './bakeoff.js';
