// Strict request validation for the API boundary. Unknown fields are rejected,
// so a recipe request can never carry a photo.
import { DIET_IDS, type DietId, type RecipesRequest, type ScanRequest } from '@lemmecook/core';

const MAX_ITEMS = 100;
const MAX_NAME = 80;
/** ~3 MB of base64 = ~2.2 MB JPEG; a 1600 px photo at q0.85 is far below this. */
const MAX_BASE64 = 3 * 1024 * 1024;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function hasOnlyKeys(obj: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(obj).every((k) => allowed.includes(k));
}

function isNameList(v: unknown, max = MAX_ITEMS): v is string[] {
  return (
    Array.isArray(v) &&
    v.length <= max &&
    v.every((s) => typeof s === 'string' && s.trim().length > 0 && s.length <= MAX_NAME)
  );
}

export function parseScanRequest(body: unknown): ScanRequest | undefined {
  if (!isPlainObject(body) || !hasOnlyKeys(body, ['image'])) return undefined;
  const image = body.image;
  if (!isPlainObject(image) || !hasOnlyKeys(image, ['mimeType', 'base64'])) return undefined;
  if (image.mimeType !== 'image/jpeg') return undefined;
  if (typeof image.base64 !== 'string' || image.base64.length === 0 || image.base64.length > MAX_BASE64) {
    return undefined;
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image.base64)) return undefined;
  return { image: { mimeType: 'image/jpeg', base64: image.base64 } };
}

export function parseRecipesRequest(body: unknown): RecipesRequest | undefined {
  if (!isPlainObject(body) || !hasOnlyKeys(body, ['ingredients', 'staples', 'diet', 'exclude'])) {
    return undefined;
  }
  const { ingredients, staples, diet, exclude } = body;
  if (!isNameList(ingredients) || ingredients.length === 0) return undefined;
  if (!isNameList(staples, 30)) return undefined;
  if (!isNameList(exclude, 200)) return undefined;
  if (!isPlainObject(diet) || !hasOnlyKeys(diet, ['diets', 'avoid'])) return undefined;
  const diets = diet.diets;
  if (!Array.isArray(diets) || !diets.every((d) => (DIET_IDS as readonly unknown[]).includes(d))) {
    return undefined;
  }
  if (!isNameList(diet.avoid, 50)) return undefined;
  return {
    ingredients,
    staples,
    exclude,
    diet: { diets: diets as DietId[], avoid: diet.avoid },
  };
}
