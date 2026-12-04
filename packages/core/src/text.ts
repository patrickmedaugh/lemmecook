// Low-level text helpers for ingredient names. Pure.

/** Words whose plural form is irregular or that a naive rule gets wrong. plural -> singular. */
const IRREGULAR_SINGULAR: Record<string, string> = {
  cookies: 'cookie',
  brownies: 'brownie',
  pies: 'pie',
  smoothies: 'smoothie',
  veggies: 'veggie',
  chilies: 'chili',
  chillies: 'chilli',
  leaves: 'leaf',
  loaves: 'loaf',
  halves: 'half',
  calves: 'calf',
  knives: 'knife',
  geese: 'goose',
  mice: 'mouse',
  teeth: 'tooth',
  feet: 'foot',
  potatoes: 'potato',
  tomatoes: 'tomato',
  mangoes: 'mango',
  pierogies: 'pierogi',
  ravioli: 'ravioli',
  wontons: 'wonton',
  doughnuts: 'doughnut',
  dates: 'date',
};

/** Words that end in "s" but are singular (or uncountable). Never singularized. */
const UNCOUNTABLE = new Set([
  'hummus', 'houmous', 'couscous', 'asparagus', 'molasses', 'swiss', 'grits', 'brussels', 'citrus',
  'octopus', 'haggis', 'bass', 'series', 'species', 'is', 'us', 'yes', 'this', 'its', 'plus', 'less',
  'hibiscus', 'cactus', 'bitters', 'schnapps', 'swiss', 'grits',
]);

/** Singular form of one word. Deterministic; both sides of a comparison use it. */
export function singularizeWord(word: string): string {
  if (word.length <= 2) return word;
  const irregular = IRREGULAR_SINGULAR[word];
  if (irregular) return irregular;
  if (UNCOUNTABLE.has(word)) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('oes')) return word.slice(0, -2);
  if (/(ches|shes|xes|zzes|sses)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('ss') || word.endsWith('us') || word.endsWith("'s")) return word;
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** Singularize the last word of a phrase ("green onions" -> "green onion"). */
export function singularizePhrase(phrase: string): string {
  const words = phrase.split(' ');
  const last = words.length - 1;
  if (last < 0) return phrase;
  words[last] = singularizeWord(words[last] ?? '');
  return words.join(' ');
}

/** Free-from words written with or without a hyphen ("gluten free" -> "gluten-free"). */
const HYPHEN_JOINS: [RegExp, string][] = [
  [/\b(gluten|dairy|egg|nut|peanut|soy|soya|wheat|lactose|sugar|fat|meat|shellfish|fish|milk)\s+free\b/g, '$1-free'],
  [/\bfree\s+range\b/g, 'free-range'],
  [/\bplant\s+based\b/g, 'plant-based'],
  [/\bextra\s+virgin\b/g, 'extra-virgin'],
  [/\ball\s+purpose\b/g, 'all-purpose'],
  [/\bhalf\s*&\s*half\b/g, 'half and half'],
  [/\bself\s+rais(ing|ed)\b/g, 'self-raising'],
  [/\bself\s+rising\b/g, 'self-raising'],
  [/\bstir\s+fry\b/g, 'stir-fry'],
];

/**
 * Lowercase, strip accents, drop bracketed notes and anything after a comma,
 * unify quotes/hyphens and collapse whitespace. "Jalapeños (2), sliced" -> "jalapenos".
 */
export function cleanName(input: string): string {
  let s = input.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
  s = s.replace(/[’‘`]/g, "'").replace(/[‐‑‒–—]/g, '-');
  s = s.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');
  const comma = s.indexOf(',');
  if (comma >= 0) s = s.slice(0, comma);
  s = s.replace(/&/g, ' and ');
  s = s.replace(/[^a-z0-9'\-/.% ]+/g, ' ');
  s = s.replace(/\s+-\s+|^-+|-+$/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  for (const [re, to] of HYPHEN_JOINS) s = s.replace(re, to);
  s = s.replace(/-/g, (m, offset: number, whole: string) =>
    // keep hyphens only inside words ("free-range"), not dangling ones
    /\w/.test(whole[offset - 1] ?? '') && /\w/.test(whole[offset + 1] ?? '') ? m : ' ',
  );
  return s.replace(/\s+/g, ' ').trim();
}

/** Lowercase slug for ids: "Green Onion Omelette!" -> "green-onion-omelette". */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
