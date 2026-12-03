// The editable ingredient list (S-00-3): parsing typed/pasted text, turning
// photo-reader output into list items, and validating reader output. Pure.
import { isKnownPhrase, normalizeName } from './names.js';
import { cleanName, singularizeWord } from './text.js';
import { LOW_CONFIDENCE, type DetectedIngredient, type Ingredient, type IngredientSource } from './types.js';

/** Label the UI shows next to unsure photo items. */
export const CHECK_THIS_LABEL = 'check this';

const UNIT_WORDS = [
  'kg', 'g', 'gram', 'grams', 'mg', 'ml', 'l', 'litre', 'litres', 'liter', 'liters', 'cl', 'dl',
  'oz', 'ounce', 'ounces', 'lb', 'lbs', 'pound', 'pounds',
  'cup', 'cups', 'tbsp', 'tbs', 'tablespoon', 'tablespoons', 'tsp', 'teaspoon', 'teaspoons',
  'can', 'cans', 'tin', 'tins', 'jar', 'jars', 'bottle', 'bottles', 'pack', 'packs', 'packet', 'packets',
  'bag', 'bags', 'box', 'boxes', 'carton', 'cartons', 'tub', 'tubs', 'block', 'blocks', 'bunch', 'bunches',
  'head', 'heads', 'clove', 'cloves', 'slice', 'slices', 'loaf', 'loaves', 'stick', 'sticks', 'sprig', 'sprigs',
  'handful', 'handfuls', 'pinch', 'dozen', 'piece', 'pieces', 'fillet', 'fillets', 'rasher', 'rashers',
  'punnet', 'punnets', 'pint', 'pints', 'quart', 'quarts', 'gallon', 'gallons', 'stalk', 'stalks',
];
const UNIT_RE = UNIT_WORDS.join('|');
const NUMBER_RE = String.raw`(?:\d+\s+\d\/\d|\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[¼-¾⅐-⅞]|(?:half\s+an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|some|a\s+few|a\s+couple\s+of)\b)`;
const LEADING_AMOUNT = new RegExp(
  String.raw`^(${NUMBER_RE}(?:\s*(?:-|to)\s*${NUMBER_RE})?(?:\s*(?:${UNIT_RE})\b\.?)?)\s+(?:of\s+)?(.+)$`,
  'i',
);
const TRAILING_AMOUNT = new RegExp(String.raw`^(.+?)\s*(?:x\s*(\d+)|\((\d+[^)]*)\)|:\s*(\d+.*))$`, 'i');

function splitAmount(piece: string): { name: string; amount?: string } {
  const text = piece.trim();
  // Trailing amounts first: "eggs x 6", "milk (2 litres)", "milk: 2 litres".
  const trail = TRAILING_AMOUNT.exec(text);
  if (trail && trail[1]) {
    const amount = trail[2] ?? trail[3] ?? trail[4];
    return { name: trail[1].trim(), ...(amount ? { amount: amount.trim() } : {}) };
  }
  // A known name that starts like an amount ("half and half") stays whole.
  if (isKnownPhrase(text)) return { name: text };
  const lead = LEADING_AMOUNT.exec(text);
  if (lead && lead[1] && lead[2]) {
    const amount = lead[1].trim();
    const rest = lead[2].trim();
    // "a" / "an" alone isn't an amount worth keeping ("an onion" -> onion).
    const keep = !/^(a|an|some)$/i.test(amount);
    if (rest.length > 0 && /[a-z]/i.test(rest)) {
      return { name: rest, ...(keep ? { amount: amount.replace(/\s+/g, ' ') } : {}) };
    }
  }
  return { name: text };
}

function splitPieces(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[,;\n\r\t•·]+/)) {
    const piece = part.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim();
    if (!piece) continue;
    // "salt and pepper" is two items, but "half and half" or "mac and cheese" may be one.
    if (/\s(?:and|&)\s/i.test(piece) && !isKnownPhrase(piece)) {
      out.push(...piece.split(/\s(?:and|&)\s/i).map((s) => s.trim()).filter(Boolean));
    } else {
      out.push(piece);
    }
  }
  return out;
}

/**
 * Parse typed or pasted text into list items. Splits on commas, semicolons,
 * new lines and bullets (and "and" between two items), keeps a rough amount,
 * and normalizes names. "eggs, milk, 2 onions, scallions" -> 4 items, with
 * "scallions" as "green onions". Ids are `${idPrefix}${index}`. Duplicates
 * (same canonical name) are kept once.
 */
export function parseIngredientList(text: string, idPrefix: string): Ingredient[] {
  const out: Ingredient[] = [];
  const seen = new Set<string>();
  for (const piece of splitPieces(text)) {
    const { name: rawName, amount } = splitAmount(piece);
    if (!/[a-z]/i.test(rawName)) continue;
    const name = normalizeName(rawName);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({
      id: `${idPrefix}${out.length}`,
      name,
      rawName: piece,
      ...(amount ? { amount } : {}),
      source: 'typed',
    });
  }
  return out;
}

/** True when a photo item is unsure and the UI should say "check this". */
export function needsCheck(ingredient: Pick<Ingredient, 'confidence'>): boolean {
  return ingredient.confidence !== undefined && ingredient.confidence < LOW_CONFIDENCE;
}

/**
 * Turn a photo reader's output into list items. Names are normalized,
 * duplicates merged (highest confidence wins), confidence clamped to 0..1.
 * Items below LOW_CONFIDENCE are "check this" (see needsCheck).
 */
export function detectedToIngredients(
  items: readonly DetectedIngredient[],
  source: Exclude<IngredientSource, 'typed'>,
  idPrefix: string,
): Ingredient[] {
  const byName = new Map<string, Ingredient>();
  for (const item of items) {
    if (typeof item.name !== 'string') continue;
    const name = normalizeName(item.name);
    if (!name || !/[a-z]/.test(name)) continue;
    const confidence = Number.isFinite(item.confidence) ? Math.min(1, Math.max(0, item.confidence)) : 0;
    const existing = byName.get(name);
    if (existing && (existing.confidence ?? 0) >= confidence) continue;
    byName.set(name, {
      id: '',
      name,
      rawName: item.name.trim(),
      ...(item.amount && item.amount.trim() ? { amount: item.amount.trim() } : {}),
      confidence,
      source,
    });
  }
  return [...byName.values()].map((ing, i) => ({ ...ing, id: `${idPrefix}${i}` }));
}

/**
 * Add items to a list, skipping any whose canonical name is already there
 * (so a photo doesn't duplicate what was typed).
 */
export function mergeIngredients(list: readonly Ingredient[], incoming: readonly Ingredient[]): Ingredient[] {
  const names = new Set(list.map((i) => i.name));
  const out = [...list];
  for (const item of incoming) {
    if (names.has(item.name)) continue;
    names.add(item.name);
    out.push(item);
  }
  return out;
}

export const DETECTED_LIMITS = { maxItems: 60, nameMax: 60, amountMax: 40 } as const;

/**
 * Things photo readers sometimes list that are not food. Readers are asked
 * for food only; this is the backstop (whole names only, after cleaning).
 */
const NON_FOOD = new Set([
  'person', 'people', 'man', 'woman', 'child', 'baby', 'hand', 'face', 'cat', 'dog', 'pet',
  'shelf', 'shelve', 'fridge', 'refrigerator', 'freezer', 'door', 'drawer', 'light', 'wall', 'window',
  'counter', 'countertop', 'table', 'cupboard', 'cabinet', 'pantry',
  'plate', 'bowl', 'cup', 'mug', 'glass', 'jar', 'container', 'box', 'bag', 'bottle', 'can', 'tin', 'carton',
  'tray', 'lid', 'pot', 'pan', 'knife', 'fork', 'spoon', 'chopstick', 'cutting board', 'chopping board',
  'label', 'sticker', 'magnet', 'phone', 'paper', 'paper towel', 'towel', 'napkin', 'foil', 'aluminum foil',
  'plastic wrap', 'cling film', 'plastic bag', 'tupperware', 'soap', 'dish soap', 'detergent', 'bleach',
  'cleaning spray', 'cleaner', 'medicine', 'pill', 'battery', 'ice pack', 'water filter', 'filter', 'candle',
]);

/** True for obvious non-food a reader might list ("shelf", "person", "dish soap"). */
export function isNonFood(name: string): boolean {
  const words = cleanName(name)
    .split(' ')
    .filter((w) => w && !/^(a|an|the|of|empty|some|plastic|glass|metal|white|clear|small|large)$/.test(w))
    .map(singularizeWord);
  if (words.length === 0) return true;
  return NON_FOOD.has(words.join(' ')) || words.every((w) => NON_FOOD.has(w));
}

/**
 * Validate a photo reader's parsed output — the same rules for the cloud and
 * on-device readers. Accepts `{items: [...]}` or a bare array. Returns
 * undefined if the shape is wrong (caller retries once), otherwise the valid
 * items (bad items dropped, duplicates merged, at most 60).
 */
export function validateDetectedItems(value: unknown): DetectedIngredient[] | undefined {
  const list: unknown = Array.isArray(value)
    ? value
    : typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>).items
      : undefined;
  if (!Array.isArray(list)) return undefined;
  const out: DetectedIngredient[] = [];
  const index = new Map<string, number>();
  for (const raw of list) {
    if (typeof raw !== 'object' || raw === null) continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.name !== 'string') continue;
    const name = r.name.replace(/\s+/g, ' ').trim();
    if (!name || name.length > DETECTED_LIMITS.nameMax || !/[a-z]/i.test(name)) continue;
    if (isNonFood(name)) continue;
    if (typeof r.confidence !== 'number' || !Number.isFinite(r.confidence)) continue;
    if (r.confidence < 0 || r.confidence > 1) continue;
    const item: DetectedIngredient = { name, confidence: r.confidence };
    if (typeof r.amount === 'string' && r.amount.trim() && r.amount.trim().length <= DETECTED_LIMITS.amountMax) {
      item.amount = r.amount.trim();
    }
    const key = normalizeName(name);
    const at = index.get(key);
    if (at !== undefined) {
      const prev = out[at];
      if (prev && prev.confidence < item.confidence) out[at] = item;
      continue;
    }
    if (out.length >= DETECTED_LIMITS.maxItems) break;
    index.set(key, out.length);
    out.push(item);
  }
  return out;
}

/**
 * Pull a JSON value out of model text: tolerates ```json fences and prose
 * around one object/array. Returns undefined if there is no valid JSON.
 */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const attempts = [trimmed];
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1]) attempts.push(fenced[1].trim());
  const firstObj = trimmed.indexOf('{');
  const lastObj = trimmed.lastIndexOf('}');
  if (firstObj >= 0 && lastObj > firstObj) attempts.push(trimmed.slice(firstObj, lastObj + 1));
  const firstArr = trimmed.indexOf('[');
  const lastArr = trimmed.lastIndexOf(']');
  // Only a top-level array: never an array pulled out of a broken object.
  if (firstArr >= 0 && lastArr > firstArr && (firstObj < 0 || firstArr < firstObj)) {
    attempts.push(trimmed.slice(firstArr, lastArr + 1));
  }
  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // try the next candidate
    }
  }
  return undefined;
}

/** Used when a reader gives a plain list without confidences (see DECISIONS.md). */
export const PLAIN_LIST_CONFIDENCE = 0.7;

/**
 * Parse a plain "eggs, milk, butter" style answer (small on-device models
 * often ignore JSON instructions). Each item gets PLAIN_LIST_CONFIDENCE.
 */
export function plainListToDetected(text: string): DetectedIngredient[] {
  const items = text
    .replace(/```[a-z]*|```/gi, ' ')
    .split(/[,;\n]+|\s+and\s+/i)
    .map((s) => s.replace(/^\s*(?:[-*+•]|\d+[.)])\s*/, '').replace(/[.:!]+$/, '').trim())
    .filter((s) => s.length > 0 && s.length <= DETECTED_LIMITS.nameMax && /[a-z]/i.test(s))
    .filter((s) => cleanName(s).split(' ').length <= 6);
  return validateDetectedItems(items.map((name) => ({ name, confidence: PLAIN_LIST_CONFIDENCE }))) ?? [];
}
