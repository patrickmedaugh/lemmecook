// Ingredient names: normalization (plural/singular, synonyms, regional names,
// brands), "kind of" relations, suggestions, and token analysis used by the
// diet rules. Pure.
import { FOOD_ENTRIES, type FoodEntry, type FoodTag } from './ingredient-data.js';
import { cleanName, singularizePhrase, singularizeWord } from './text.js';

/** Lookup key: cleaned, last word singular. */
function keyOf(phrase: string): string {
  return singularizePhrase(phrase);
}

/** Names exactly as written (cleaned). Checked first, so "peppers" and "pepper" can differ. */
const EXACT = new Map<string, FoodEntry>();
/** Names with the last word singular. */
const INDEX = new Map<string, FoodEntry>();
/**
 * Singular keys claimed by more than one entry where the exact spelling
 * doesn't settle it (first entry wins). Exposed for tests.
 */
export const NAME_CONFLICTS: string[] = [];

for (const entry of FOOD_ENTRIES) {
  for (const name of [entry.name, ...entry.aka]) {
    const cleaned = cleanName(name);
    if (!cleaned) continue;
    const exact = EXACT.get(cleaned);
    if (exact && exact !== entry) NAME_CONFLICTS.push(`${cleaned}: ${exact.name} / ${entry.name}`);
    else EXACT.set(cleaned, entry);
  }
}
for (const entry of FOOD_ENTRIES) {
  for (const name of [entry.name, ...entry.aka]) {
    const key = keyOf(cleanName(name));
    if (!key) continue;
    const existing = INDEX.get(key);
    if (existing && existing !== entry) {
      // Fine when the exact spellings route each form to its own entry.
      if (EXACT.get(key) !== existing) NAME_CONFLICTS.push(`${key}: ${existing.name} / ${entry.name}`);
      continue;
    }
    if (!existing) INDEX.set(key, EXACT.get(key) ?? entry);
  }
}

const BY_NAME = new Map<string, FoodEntry>(FOOD_ENTRIES.map((e) => [e.name, e]));

/** Longest phrase (in words) of any known name; bounds the phrase scan. */
const MAX_PHRASE_WORDS = Math.max(...[...EXACT.keys()].map((k) => k.split(' ').length));

/**
 * Words that describe state, size or preparation and don't change what an
 * ingredient is or what it contains. Diet-relevant words must never be here.
 */
const MODIFIERS = new Set([
  'fresh', 'frozen', 'dried', 'dry', 'canned', 'tinned', 'jarred', 'raw', 'cooked', 'uncooked', 'leftover',
  'chopped', 'diced', 'minced', 'sliced', 'grated', 'shredded', 'crushed', 'ground', 'whole', 'halved',
  'quartered', 'cubed', 'julienned', 'torn', 'trimmed', 'peeled', 'deseeded', 'seeded', 'pitted', 'cored',
  'rinsed', 'drained', 'washed', 'softened', 'melted', 'beaten', 'whisked', 'sifted', 'mashed', 'zested',
  'juiced', 'squeezed', 'roasted', 'toasted', 'boiled', 'steamed', 'grilled', 'smoked', 'pickled', 'marinated',
  'large', 'small', 'medium', 'big', 'mini', 'baby', 'jumbo', 'extra-large', 'thick', 'thin', 'thinly',
  'finely', 'roughly', 'coarsely', 'freshly', 'lightly', 'loosely', 'firmly', 'packed', 'heaped', 'level',
  'ripe', 'overripe', 'firm', 'soft', 'hard', 'organic', 'free-range', 'wild', 'farmed', 'local', 'seasonal',
  'lean', 'extra-lean', 'skinless', 'boneless', 'bone-in', 'skin-on', 'unsalted', 'salted', 'lightly-salted',
  'sweetened', 'unsweetened', 'plain', 'natural', 'regular', 'low-fat', 'reduced-fat', 'fat-free', 'full-fat',
  'light', 'lite', 'low-sodium', 'reduced-sodium', 'no-salt-added', 'sugar-free', 'extra', 'good', 'quality',
  'good-quality', 'homemade', 'store-bought', 'shop-bought', 'premium', 'cold', 'warm', 'chilled', 'room',
  'temperature', 'optional', 'garnish', 'serving', 'divided', 'assorted', 'mixed', 'various', 'any', 'favorite',
  'favourite', 'your', 'choice', 'more', 'leftovers', 'cut', 'into', 'pieces', 'piece', 'chunks', 'chunk',
  'wedges', 'wedge', 'strips', 'strip', 'rings', 'florets', 'leaves', 'leaf', 'sprigs', 'sprig', 'stalks',
  'stalk', 'stems', 'stem', 'bunch', 'bunches', 'handful', 'handfuls', 'head', 'heads', 'knob', 'thumb',
  'fillet', 'fillets', 'can', 'cans', 'tin', 'tins', 'jar', 'jars', 'bottle', 'bottles', 'pack', 'packs',
  'packet', 'packets', 'bag', 'bags', 'box', 'boxes', 'carton', 'cartons', 'tub', 'tubs', 'block', 'blocks',
  'container', 'pouch', 'portion', 'portions', 'serving', 'servings', 'dash', 'pinch', 'splash', 'drizzle',
  'squeeze', 'sprinkle', 'cup', 'cups', 'tbsp', 'tsp', 'tablespoon', 'tablespoons', 'teaspoon', 'teaspoons',
  'g', 'kg', 'gram', 'grams', 'ml', 'l', 'litre', 'litres', 'liter', 'liters', 'oz', 'ounce', 'ounces', 'lb',
  'lbs', 'pound', 'pounds', 'about', 'approx', 'approximately', 'roughly', 'some', 'few', 'several', 'couple',
  'half', 'quarter', 'dozen', 'bite-size', 'bite-sized', 'small-dice', 'italian', 'french', 'greek',
  'mexican', 'chinese', 'thai', 'indian', 'japanese', 'korean', 'spanish', 'american', 'english', 'british',
  'fine', 'coarse', 'flaky', 'crunchy', 'smooth', 'creamy', 'crispy', 'crisp', 'tender', 'young', 'mature',
  'aged', 'mild', 'sharp', 'strong', 'hot', 'sweet', 'spicy', 'red', 'green', 'yellow', 'white', 'black',
  'brown', 'golden', 'purple', 'orange', 'pink', 'long', 'short', 'round', 'flat', 'curly', 'heirloom',
  'vine-ripened', 'on-the-vine', 'day-old', 'stale', 'instant', 'quick', 'quick-cook', 'microwave', 'ready-to-eat',
  'ready', 'pre-cooked', 'precooked', 'shelled', 'unshelled', 'blanched', 'stewed', 'fried', 'baked', 'refrigerated',
]);

/** Small words that join or pad a phrase. */
const STOPWORDS = new Set(['and', 'or', 'of', 'a', 'an', 'the', 'with', 'for', 'to', 'in', 'on', 'at', 'from', 'as', 'taste', 'needed', 'x']);

/** "free-from" words: they remove tags from whatever they describe. */
const FREE_FROM: Record<string, FoodTag[]> = {
  'gluten-free': ['gluten'],
  'wheat-free': ['gluten'],
  'dairy-free': ['dairy'],
  'milk-free': ['dairy'],
  'lactose-free': [],
  'egg-free': ['egg'],
  eggless: ['egg'],
  'nut-free': ['tree-nut', 'peanut'],
  'peanut-free': ['peanut'],
  'soy-free': ['soy'],
  'soya-free': ['soy'],
  'meat-free': ['meat', 'animal'],
  meatless: ['meat', 'animal'],
  'fish-free': ['fish'],
  'shellfish-free': ['shellfish'],
  vegetarian: ['meat', 'fish', 'shellfish', 'animal'],
  veggie: ['meat', 'fish', 'shellfish', 'animal'],
  vegan: ['meat', 'fish', 'shellfish', 'animal', 'dairy', 'egg', 'honey'],
  'plant-based': ['meat', 'fish', 'shellfish', 'animal', 'dairy', 'egg', 'honey'],
};

/** What we know about a name after reading it word by word. */
export interface NameAnalysis {
  /** Cleaned input. */
  cleaned: string;
  /** Known entries found in the name, in order. */
  entries: FoodEntry[];
  /** Diet tags present (after free-from words are applied). */
  tags: Set<FoodTag>;
  /** Tag -> why (for hidden ingredients). */
  notes: Partial<Record<FoodTag, string>>;
  /** Words we couldn't place. Non-empty means we don't fully know what's in it. */
  unknownWords: string[];
  /**
   * A free-from claim ("vegan X", "anchovy-free caesar") on something our
   * tables don't list. We can't verify it, so it never makes a diet pass.
   */
  unverifiedClaim: boolean;
  /** Tags the claim says are absent (what a claim would otherwise remove). */
  claimedAbsent: Set<FoodTag>;
  /** The claim words as written ("vegan", "anchovy-free"). */
  claimWords: string[];
}

function stripLeadingAmount(s: string): string {
  return s
    .replace(/^(\d+([./]\d+)?|\d+\s+\d\/\d|[¼-¾⅐-⅞])(\s*-\s*\d+([./]\d+)?)?\s*/u, '')
    .trim();
}

/** Clean a name for lookup: cleanName + strip a leading count ("2 onions"). */
function prepare(input: string): string {
  return stripLeadingAmount(cleanName(input));
}

function lookupKey(phrase: string): FoodEntry | undefined {
  return EXACT.get(phrase) ?? INDEX.get(keyOf(phrase));
}

/** Drop modifier words anywhere and stopwords at the ends. */
function stripModifiers(words: string[]): string[] {
  const kept = words.filter((w) => !MODIFIERS.has(w));
  while (kept.length > 0 && STOPWORDS.has(kept[0] ?? '')) kept.shift();
  while (kept.length > 0 && STOPWORDS.has(kept[kept.length - 1] ?? '')) kept.pop();
  return kept;
}

/** Find the known entry for a whole name, trying it as-is then without modifiers. */
export function findEntry(input: string): FoodEntry | undefined {
  const cleaned = prepare(input);
  if (!cleaned) return undefined;
  const direct = lookupKey(cleaned);
  if (direct) return direct;
  const stripped = stripModifiers(cleaned.split(' ')).join(' ');
  return stripped ? lookupKey(stripped) : undefined;
}

/**
 * Canonical ingredient name. Synonyms, regional names, brands and
 * plural/singular forms all map to one name: "Scallions" -> "green onions",
 * "courgette" -> "zucchini", "Philadelphia" -> "cream cheese".
 * Unknown items come back cleaned and singular ("Dragonfruits" -> "dragonfruit").
 */
export function normalizeName(input: string): string {
  const entry = findEntry(input);
  if (entry) return entry.name;
  const cleaned = prepare(input);
  const stripped = stripModifiers(cleaned.split(' ').filter(Boolean));
  const words = stripped.length > 0 ? stripped : cleaned.split(' ').filter(Boolean);
  return keyOf(words.join(' '));
}

/** True when the text, exactly as written (no amount or description stripped), is a known name. */
export function isKnownPhrase(input: string): boolean {
  const cleaned = cleanName(input);
  return cleaned.length > 0 && lookupKey(cleaned) !== undefined;
}

/** True when the whole name is a known ingredient. */
export function isKnownIngredient(input: string): boolean {
  return findEntry(input) !== undefined;
}

/**
 * Read a name word by word: which known foods it mentions, which diet tags
 * those carry (hidden ones included), and which words we couldn't place.
 * Longest known phrase wins ("peanut butter" is not "butter").
 */
export function analyzeName(input: string): NameAnalysis {
  const cleaned = prepare(input);
  const result: NameAnalysis = {
    cleaned,
    entries: [],
    tags: new Set(),
    notes: {},
    unknownWords: [],
    unverifiedClaim: false,
    claimedAbsent: new Set(),
    claimWords: [],
  };
  const add = (entry: FoodEntry) => {
    result.entries.push(entry);
    for (const tag of entry.tags) {
      result.tags.add(tag);
      const note = entry.notes[tag];
      if (note && !result.notes[tag]) result.notes[tag] = note;
    }
  };

  const whole = findEntry(cleaned);
  if (whole) {
    add(whole);
    return result;
  }

  const words = cleaned.split(' ').filter(Boolean);
  const removed = new Set<FoodTag>();
  matchWords(
    words,
    (entry) => add(entry),
    (word) => {
      const freeFrom = FREE_FROM[word];
      const genericFree = /^([a-z']+)-free$/.exec(word);
      if (freeFrom) {
        for (const t of freeFrom) removed.add(t);
        result.claimWords.push(word);
      } else if (genericFree?.[1]) {
        // "anchovy-free", "pork-free": a claim about a food we know.
        const claimed = lookupKey(genericFree[1]);
        if (claimed) {
          for (const t of claimed.tags) result.claimedAbsent.add(t);
          result.claimWords.push(word);
          result.unverifiedClaim = true;
        } else {
          result.unknownWords.push(word);
        }
      } else if (!MODIFIERS.has(word) && !STOPWORDS.has(word) && !/^[\d./%-]+$/.test(word)) {
        result.unknownWords.push(word);
      }
    },
    (word) => word in FREE_FROM || /-free$/.test(word) || MODIFIERS.has(word),
  );
  if (removed.size > 0) {
    for (const tag of removed) {
      if (result.tags.delete(tag)) {
        result.claimedAbsent.add(tag);
        delete result.notes[tag];
      }
    }
    // "vegan sausages" (when not in our tables): we don't know what it's made
    // of instead, so the claim can't make any diet or allergy pass.
    if (result.claimedAbsent.size > 0) result.unverifiedClaim = true;
  }
  return result;
}

/** A known food mentioned in free text (recipe steps, summary). */
export interface TextMention {
  /** The words as found, cleaned and singular ("fish sauce"). */
  phrase: string;
  entry: FoodEntry;
}

/**
 * Only verbs at the very start of a sentence ("Toast the seeds", "Cream the
 * sugar and margarine"). Conservative: nothing that could be a food is ever
 * removed — "whip the cream", "eggs on toast", "a stock pot" all still count.
 */
const IMPERATIVE_VERBS = /(^|[.!?;:\n]\s*)(toast|cream)(?= (the|them|it|lightly|gently|briefly|together)\b)/g;

/** Multi-word names written as one word ("fishsauce"). */
const DESPACED = new Map<string, FoodEntry>();
for (const [key, entry] of EXACT) {
  if (!key.includes(' ')) continue;
  const joined = key.replace(/[ -]/g, '');
  if (joined.length >= 6 && !EXACT.has(joined) && !DESPACED.has(joined)) DESPACED.set(joined, entry);
}

/** Every way to read a word's hyphens as hyphens or spaces (at most 4 hyphens). */
function hyphenVariants(word: string): string[] {
  const parts = word.split('-');
  if (parts.length < 2 || parts.length > 5) return [];
  const out: string[] = [];
  for (let mask = 0; mask < 1 << (parts.length - 1); mask++) {
    let v = parts[0] ?? '';
    for (let k = 1; k < parts.length; k++) v += (mask & (1 << (k - 1)) ? ' ' : '-') + (parts[k] ?? '');
    if (v !== word) out.push(v);
  }
  return out;
}

/**
 * Greedy longest-phrase matching over words. A word with a hyphen that isn't
 * itself a known name is retried as separate words ("fish-sauce" ->
 * "fish sauce"); a known compound written as one word is found too.
 */
function matchWords(
  input: string[],
  onEntry: (entry: FoodEntry, phrase: string) => void,
  onOther: (word: string) => void,
  keepHyphenated: (word: string) => boolean,
): void {
  const words = [...input];
  let i = 0;
  while (i < words.length) {
    let matched = false;
    for (let len = Math.min(MAX_PHRASE_WORDS, words.length - i); len >= 1; len--) {
      const phrase = words.slice(i, i + len).join(' ');
      const entry = lookupKey(phrase);
      if (entry) {
        onEntry(entry, phrase);
        i += len;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const word = words[i] ?? '';
    if (word.includes('-')) {
      // "plant-based-burger" -> "plant-based burger": try each hyphen as a space.
      const variant = hyphenVariants(word).map((v) => lookupKey(v)).find(Boolean);
      if (variant) {
        onEntry(variant, word);
        i += 1;
        continue;
      }
    }
    if (word.includes('-') && !keepHyphenated(word)) {
      const parts = word.split('-').filter(Boolean);
      if (parts.length > 1) {
        words.splice(i, 1, ...parts);
        continue;
      }
    }
    const joined = DESPACED.get(word) ?? DESPACED.get(singularizeWord(word));
    if (joined) onEntry(joined, word);
    else onOther(word);
    i += 1;
  }
}

/**
 * Every known food named in a piece of text, longest phrase first
 * ("peanut butter" is one mention, not "peanut" + "butter"). Unknown words
 * are ignored. Phrases never cross punctuation.
 */
export function scanText(text: string): TextMention[] {
  let s = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  s = s.replace(/[’‘`]/g, "'").replace(/[‐‑‒–—]/g, '-').replace(/&/g, ' and ');
  s = s.replace(IMPERATIVE_VERBS, '$1 ');
  s = s.replace(/[.,;:!?()[\]{}"/\n\r]+/g, ' | ').replace(/[^a-z0-9'| -]+/g, ' ');
  const mentions: TextMention[] = [];
  for (const chunk of s.split('|')) {
    const words = chunk.split(/\s+/).map((w) => w.replace(/^-+|-+$/g, '')).filter(Boolean);
    matchWords(
      words,
      (entry, phrase) => mentions.push({ phrase: keyOf(phrase), entry }),
      () => {},
      // "egg-free", "gluten-free" are claims, not foods.
      (word) => /-free$/.test(word),
    );
  }
  return mentions;
}

/**
 * The name and every more general name it can stand in for:
 * "cheddar" -> ["cheddar", "cheese"]; "extra-virgin olive oil" -> ["olive oil", "oil"].
 * Unknown names fall back to their longest known ending ("heirloom carrots" -> "carrots").
 */
export function ancestorsOf(input: string): string[] {
  const out: string[] = [];
  let entry = findEntry(input);
  if (!entry) {
    out.push(normalizeName(input));
    const words = prepare(input).split(' ').filter(Boolean);
    for (let start = 1; start < words.length && !entry; start++) {
      entry = lookupKey(words.slice(start).join(' '));
    }
  }
  const seen = new Set<string>(out);
  while (entry && !seen.has(entry.name)) {
    seen.add(entry.name);
    out.push(entry.name);
    entry = entry.parent ? BY_NAME.get(entry.parent) ?? findEntry(entry.parent) : undefined;
  }
  return out;
}

/** Extra words a "never use" item can match for this name ("bacon" -> pork, meat). */
export function groupsOf(input: string): string[] {
  const groups = new Set<string>();
  for (const entry of analyzeName(input).entries) {
    for (const g of entry.groups) groups.add(singularizePhrase(g));
  }
  return [...groups];
}

interface Suggestion {
  name: string;
  rank: number;
}

/**
 * Autocomplete: known ingredients whose name (or a synonym) starts with what
 * was typed, or has a word that does. Returns canonical names; "eg" -> "eggs" first.
 */
export function suggestIngredients(prefix: string, limit = 8): string[] {
  const p = cleanName(prefix);
  if (p.length === 0) return [];
  const best = new Map<string, Suggestion>();
  const consider = (entry: FoodEntry, label: string, isCanonical: boolean) => {
    const l = cleanName(label);
    let rank: number;
    if (l === p || keyOf(l) === keyOf(p)) rank = 0;
    else if (l.startsWith(p)) rank = 1;
    else if (l.split(' ').some((w) => w.startsWith(p))) rank = 3;
    else return;
    if (!isCanonical && rank > 0) {
      // A synonym only counts when the word typed is about this food, not a
      // different one: "eg" must not offer "fresh pasta" via "egg pasta".
      const word = l.split(' ').find((w) => w.startsWith(p)) ?? '';
      const other = lookupKey(word) ?? lookupKey(word.split('-')[0] ?? '');
      if (other && other !== entry) return;
      rank += 1;
    }
    if (!entry.common) rank += 0.5;
    const current = best.get(entry.name);
    if (!current || rank < current.rank) best.set(entry.name, { name: entry.name, rank });
  };
  for (const entry of FOOD_ENTRIES) {
    consider(entry, entry.name, true);
    for (const aka of entry.aka) consider(entry, aka, false);
  }
  return [...best.values()]
    .sort((a, b) => a.rank - b.rank || a.name.length - b.name.length || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, limit))
    .map((s) => s.name);
}

/** Exposed for tests: the singular form used for matching. */
export { singularizeWord };
