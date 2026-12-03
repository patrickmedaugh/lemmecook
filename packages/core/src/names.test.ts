import { describe, expect, it } from 'vitest';
import { NAME_CONFLICTS, singularizeWord } from './names.js';
import { ancestorsOf, cleanName, isKnownIngredient, normalizeName, slugify, suggestIngredients } from './index.js';

describe('normalizeName: synonyms, regional names, brands (S-00-3)', () => {
  it.each([
    ['scallions', 'green onions'],
    ['Scallion', 'green onions'],
    ['spring onions', 'green onions'],
    ['green onion', 'green onions'],
    ['cilantro', 'cilantro'],
    ['coriander', 'cilantro'],
    ['fresh coriander', 'cilantro'],
    ['courgette', 'zucchini'],
    ['courgettes', 'zucchini'],
    ['aubergine', 'eggplant'],
    ['capsicum', 'bell peppers'],
    ['red pepper', 'bell peppers'],
    ['peppers', 'bell peppers'],
    ['rocket', 'arugula'],
    ['garbanzo beans', 'chickpeas'],
    ['beetroot', 'beets'],
    ['swede', 'rutabaga'],
    ['mangetout', 'snow peas'],
    ['pak choi', 'bok choy'],
    ['prawns', 'shrimp'],
    ['king prawns', 'shrimp'],
    ['icing sugar', 'powdered sugar'],
    ['caster sugar', 'sugar'],
    ['cornflour', 'cornstarch'],
    ['bicarbonate of soda', 'baking soda'],
    ['double cream', 'cream'],
    ['heavy cream', 'cream'],
    ['plain flour', 'flour'],
    ['all purpose flour', 'flour'],
    ['beef mince', 'ground beef'],
    ['minced beef', 'ground beef'],
    ['Philadelphia', 'cream cheese'],
    ['philly', 'cream cheese'],
    ["Hellmann's", 'mayonnaise'],
    ['Kikkoman', 'soy sauce'],
    ['Lea & Perrins', 'worcestershire sauce'],
    ['Nutella', 'nutella'],
    ['Marmite', 'yeast extract'],
    ['Tabasco', 'hot sauce'],
    ['Oxo', 'stock cubes'],
    ['Skippy', 'peanut butter'],
    ['Crisco', 'vegetable shortening'],
    ['coke', 'cola'],
    ['evoo', 'olive oil'],
    ['extra virgin olive oil', 'olive oil'],
    ['black pepper', 'pepper'],
    ['kosher salt', 'salt'],
    ['sea salt', 'salt'],
    ['garlic cloves', 'garlic'],
    ['2 cloves of garlic', 'garlic'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });
});

describe('normalizeName: plural/singular and descriptions', () => {
  it.each([
    ['eggs', 'eggs'],
    ['egg', 'eggs'],
    ['EGGS', 'eggs'],
    ['large free-range eggs', 'eggs'],
    ['2 large eggs, beaten', 'eggs'],
    ['onion', 'onions'],
    ['2 onions', 'onions'],
    ['tomato', 'tomatoes'],
    ['potato', 'potatoes'],
    ['cherries', 'cherries'],
    ['cherry', 'cherries'],
    ['strawberry', 'strawberries'],
    ['cookie', 'cookies'],
    ['leaf gelatine', 'gelatin'],
    ['bay leaf', 'bay leaves'],
    ['chili', 'chili peppers'],
    ['chilies', 'chili peppers'],
    ['jalapeños (2), sliced', 'jalapenos'],
    ['crème fraîche', 'creme fraiche'],
    ['chopped fresh parsley', 'parsley'],
    ['frozen peas', 'peas'],
    ['canned chickpeas, drained', 'chickpeas'],
    ['boneless skinless chicken thighs', 'chicken thighs'],
    ['chicken breast', 'chicken breast'],
    ['chicken breasts', 'chicken breast'],
    ['hummus', 'hummus'],
    ['asparagus', 'asparagus'],
    ['couscous', 'couscous'],
    ['molasses', 'molasses'],
    ['kiwis', 'kiwi'],
    ['mangoes', 'mangoes'],
    ['mango', 'mangoes'],
    ['peaches', 'peaches'],
    ['peach', 'peaches'],
    ['radish', 'radishes'],
    ['half and half', 'half and half'],
    ['half & half', 'half and half'],
    ['gluten free pasta', 'gluten-free pasta'],
    ['cream of tartar', 'cream of tartar'],
    ['xo sauce', 'xo sauce'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });

  it('unknown items come back clean and singular', () => {
    expect(normalizeName('Dragonfruits')).toBe('dragonfruit');
    expect(normalizeName('dragonfruit')).toBe('dragonfruit');
    expect(normalizeName('  Fresh  Dragonfruits ')).toBe('dragonfruit');
    expect(isKnownIngredient('dragonfruit')).toBe(false);
    expect(isKnownIngredient('scallions')).toBe(true);
  });

  it('pepper the spice and peppers the vegetable stay apart', () => {
    expect(normalizeName('pepper')).toBe('pepper');
    expect(normalizeName('peppers')).toBe('bell peppers');
    expect(normalizeName('ground black pepper')).toBe('pepper');
  });

  it('is idempotent on canonical names', () => {
    for (const name of ['green onions', 'eggs', 'cream cheese', 'bell peppers', 'chicken breast', 'dragonfruit']) {
      expect(normalizeName(normalizeName(name))).toBe(normalizeName(name));
    }
  });

  it('no name maps to two different foods', () => {
    expect(NAME_CONFLICTS).toEqual([]);
  });
});

describe('ancestorsOf ("is a kind of")', () => {
  it.each([
    ['cheddar', ['cheddar', 'cheese']],
    ['extra virgin olive oil', ['olive oil', 'oil']],
    ['basmati rice', ['basmati rice', 'rice']],
    ['spaghetti', ['spaghetti', 'pasta']],
    ['smoked salmon', ['smoked salmon', 'salmon', 'fish']],
    ['cherry tomatoes', ['cherry tomatoes', 'tomatoes']],
    ['sesame oil', ['sesame oil']],
    ['bell peppers', ['bell peppers']],
    ['heirloom zorblax carrots', ['zorblax carrot', 'carrots']],
  ])('%s -> %j', (name, expected) => {
    expect(ancestorsOf(name)).toEqual(expected);
  });
});

describe('suggestIngredients (S-00-3 AC1)', () => {
  it('"eg" suggests eggs first', () => {
    expect(suggestIngredients('eg')[0]).toBe('eggs');
  });

  it('regression (QA B4): "eg" does not offer unrelated foods through a synonym ("egg pasta" -> fresh pasta)', () => {
    const s = suggestIngredients('eg', 20);
    expect(s).not.toContain('fresh pasta');
    expect(s).not.toContain('vegan mayonnaise');
    expect(s.slice(0, 2)).toEqual(['eggs', 'eggplant']);
  });

  it('synonyms that are the same food still work', () => {
    expect(suggestIngredients('scall')).toContain('green onions');
    expect(suggestIngredients('aube')).toContain('eggplant');
    expect(suggestIngredients('phil')).toContain('cream cheese');
  });

  it.each([
    ['mil', 'milk'],
    ['chick', 'chicken'],
    ['tom', 'tomatoes'],
    ['onio', 'onions'],
    ['butt', 'butter'],
    ['scall', 'green onions'],
    ['courg', 'zucchini'],
    ['ch', 'cheese'],
  ])('"%s" includes %s', (prefix, expected) => {
    expect(suggestIngredients(prefix)).toContain(expected);
  });

  it('respects the limit and handles empty input', () => {
    expect(suggestIngredients('c', 5)).toHaveLength(5);
    expect(suggestIngredients('')).toEqual([]);
    expect(suggestIngredients('   ')).toEqual([]);
    expect(suggestIngredients('zzzzqq')).toEqual([]);
  });

  it('returns unique canonical names', () => {
    const s = suggestIngredients('s', 50);
    expect(new Set(s).size).toBe(s.length);
  });
});

describe('text helpers', () => {
  it.each([
    ['eggs', 'egg'],
    ['tomatoes', 'tomato'],
    ['berries', 'berry'],
    ['peaches', 'peach'],
    ['leaves', 'leaf'],
    ['olives', 'olive'],
    ['cookies', 'cookie'],
    ['hummus', 'hummus'],
    ['glass', 'glass'],
    ['molasses', 'molasses'],
    ['peas', 'pea'],
    ['sauces', 'sauce'],
  ])('singular of %s is %s', (plural, single) => {
    expect(singularizeWord(plural)).toBe(single);
  });

  it('cleanName', () => {
    expect(cleanName('Jalapeños (sliced), drained')).toBe('jalapenos');
    expect(cleanName('Gluten Free  Pasta')).toBe('gluten-free pasta');
    expect(cleanName('salt & pepper')).toBe('salt and pepper');
  });

  it('slugify', () => {
    expect(slugify('Green Onion Omelette!')).toBe('green-onion-omelette');
    expect(slugify('Crème brûlée & co.')).toBe('creme-brulee-and-co');
  });
});
