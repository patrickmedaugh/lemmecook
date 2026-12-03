// Foods a recipe names in its steps or summary but not in its ingredient list
// (QA B1). The AI sometimes writes "stir in 1 tbsp fish sauce" in a step and
// leaves it off the list. These mentions are diet-checked like ingredients,
// and the specific ones count as needed items when matching, so "Make it now"
// stays truthful. Pure.
import type { FoodEntry } from './ingredient-data.js';
import { analyzeName, ancestorsOf, groupsOf, normalizeName, scanText } from './names.js';
import { cleanName, singularizePhrase } from './text.js';
import type { Recipe } from './types.js';

export interface UnlistedMention {
  /** As written in the text, cleaned and singular ("fish sauce"). */
  phrase: string;
  /** Canonical name ("fish sauce"). */
  name: string;
  entry: FoodEntry;
  /**
   * General words ("water", "the vegetables", "the meat", "salad"): they're
   * diet-checked but never counted as a missing item.
   */
  generic: boolean;
}

const GENERIC_PHRASES = new Set([
  'water', 'ice', 'juice', 'fruit', 'vegetable', 'veggie', 'veg', 'salad', 'soup', 'herb', 'spice', 'meat', 'fish',
  'seafood', 'shellfish', 'nut', 'bean', 'berry', 'green', 'game', 'sweetener', 'dried fruit', 'mixed herb',
]);

/** Prepared dishes a recipe makes, as opposed to ingredients it uses. */
const DISHES = new Set([
  'cake', 'cookies', 'pancakes', 'bread', 'pizza dough', 'pie crust', 'dumplings', 'gnocchi', 'tortillas', 'brioche',
  'croissants', 'challah', 'custard', 'meringue', 'ice cream', 'caramel', 'meatballs', 'burger patties',
  'plant-based burger', 'falafel', 'hummus', 'guacamole', 'salsa', 'fresh pasta', 'tortellini', 'stuffing', 'bechamel',
  'hollandaise', 'aioli', 'mayonnaise', 'pesto', 'gravy', 'stock', 'baklava', 'jam', 'apple sauce', 'granola',
  'croutons', 'crackers', 'pretzels', 'naan', 'pita', 'bread rolls', 'pizza dough', 'meatloaf', 'satay sauce',
]);

/*
 * A head-noun mention of a listed item is that item: "add the stock" with
 * "vegetable stock" listed, "the milk" with "coconut milk" listed. See DECISIONS.md.
 */
const words = (s: string) => s.split(' ').map((w) => singularizePhrase(w)).join(' ');

/** Every name a listed ingredient answers to: itself, what it's a kind of, its families, its ending words. */
function listedKeys(name: string): { keys: Set<string>; texts: string[]; tags: Set<string> } {
  const keys = new Set<string>();
  for (const a of ancestorsOf(name)) keys.add(words(cleanName(a)));
  for (const g of groupsOf(name)) keys.add(words(g));
  const texts = [words(cleanName(name)), words(cleanName(normalizeName(name)))];
  for (const t of texts) keys.add(t);
  return { keys, texts, tags: new Set(analyzeName(name).tags) };
}

function endsWithPhrase(text: string, phrase: string): boolean {
  return text === phrase || text.endsWith(` ${phrase}`);
}

function containsPhrase(text: string, phrase: string): boolean {
  return ` ${text} `.includes(` ${phrase} `);
}

/**
 * Foods named in the steps/summary that don't refer to anything on the
 * ingredient list (or to the dish itself, named in the title).
 * "Add the stock" refers to "vegetable stock"; "the cheese" to "cheddar";
 * "egg yolk" to "eggs"; "bake the cake" to the title "Chocolate cake".
 */
export function unlistedMentions(recipe: Recipe, options: { includeTitle?: boolean } = {}): UnlistedMention[] {
  const listed = recipe.ingredients.map((i) => listedKeys(i.name));
  const listedCanon = new Set(recipe.ingredients.map((i) => normalizeName(i.name)));
  const title = words(cleanName(recipe.title.replace(/,/g, ' ')));
  const text = [options.includeTitle ? recipe.title : '', recipe.summary ?? '', ...recipe.steps].join('\n');
  const out: UnlistedMention[] = [];
  const seen = new Set<string>();
  for (const m of scanText(text)) {
    const entryKey = words(cleanName(m.entry.name));
    const refs = [words(m.phrase), entryKey];
    const referenced =
      listedCanon.has(m.entry.name) ||
      // The dish itself ("bake the cake" in "Gluten-free chocolate cake").
      // Only prepared dishes: an ingredient in the title ("Vegan fish sauce
      // noodles") is still checked.
      (DISHES.has(m.entry.name) && refs.some((r) => containsPhrase(title, r))) ||
      listed.some(({ keys, texts }) => refs.some((r) => keys.has(r) || texts.some((t) => endsWithPhrase(t, r)))) ||
      // Part of a listed name ("chili" in "chili flakes"), only when that can't
      // hide anything: "butter" never refers to "butter beans".
      listed.some(
        ({ texts, tags }) =>
          m.entry.tags.every((t) => tags.has(t)) && refs.some((r) => texts.some((t) => containsPhrase(t, r))),
      ) ||
      // A more specific mention of a listed item ("egg yolks" for "eggs").
      ancestorsOf(m.entry.name).some((a) => listedCanon.has(a));
    if (referenced || seen.has(m.entry.name)) continue;
    seen.add(m.entry.name);
    out.push({
      phrase: m.phrase,
      name: m.entry.name,
      entry: m.entry,
      generic: GENERIC_PHRASES.has(words(m.phrase)) || GENERIC_PHRASES.has(entryKey),
    });
  }
  return out;
}
