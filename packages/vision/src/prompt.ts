// What we ask the on-device model, and how its answer becomes the same
// validated shape as the cloud reader's (packages/core validateDetectedItems).
import {
  extractJson,
  plainListToDetected,
  validateDetectedItems,
  type DetectedIngredient,
} from '@lemmecook/core';

/**
 * Small models follow "comma-separated list" far more reliably than a JSON
 * schema, so we ask for a list and accept JSON if they give it anyway.
 */
export const ON_DEVICE_PROMPT =
  'List every food and drink you can see in this photo of a fridge, pantry or kitchen. ' +
  'Only edible items; ignore people, shelves, containers and anything that is not food. ' +
  'Use short generic names (for example: eggs, milk, cheddar, green onions). ' +
  'Answer with only a comma-separated list.';

export const MAX_NEW_TOKENS = 256;

/** Model text -> validated items. JSON answers keep their confidences; plain lists get PLAIN_LIST_CONFIDENCE. */
export function parseOnDeviceOutput(text: string): DetectedIngredient[] {
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('```')) {
    const value = extractJson(trimmed);
    // A JSON list of plain names: ["eggs", "milk"]
    if (Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === 'string')) {
      return plainListToDetected(value.join(', '));
    }
    const json = validateDetectedItems(value);
    if (json) return json;
  }
  return plainListToDetected(trimmed);
}
