// The UI's single doorway to food meaning. Every rule here is packages/core's;
// components import from this file so the boundary is easy to see and review.
export {
  ALLERGY_NOTE,
  CHECK_THIS_LABEL,
  DEFAULT_STAPLES,
  ON_DEVICE_PASS_MARK,
  checkIngredient,
  combineScores,
  detectedToIngredients,
  hasAllergy,
  keepDietSafe,
  meetsPassMark,
  mergeIngredients,
  needsCheck,
  normalizeName,
  parseIngredientList,
  scoreFromTicks,
  scoreReader,
  suggestIngredients,
} from '@lemmecook/core';
