import { describe, expect, it } from 'vitest';
import {
  CHECK_THIS_LABEL,
  DEFAULT_STAPLES,
  LOW_CONFIDENCE,
  PLAIN_LIST_CONFIDENCE,
  detectedToIngredients,
  extractJson,
  isNonFood,
  mergeIngredients,
  needsCheck,
  normalizeName,
  parseIngredientList,
  plainListToDetected,
  validateDetectedItems,
} from './index.js';

describe('parseIngredientList (S-00-3 AC2)', () => {
  it('"eggs, milk, 2 onions, scallions" -> four items, scallions understood as green onions', () => {
    const items = parseIngredientList('eggs, milk, 2 onions, scallions', 't0-');
    expect(items).toEqual([
      { id: 't0-0', name: 'eggs', rawName: 'eggs', source: 'typed' },
      { id: 't0-1', name: 'milk', rawName: 'milk', source: 'typed' },
      { id: 't0-2', name: 'onions', rawName: '2 onions', amount: '2', source: 'typed' },
      { id: 't0-3', name: 'green onions', rawName: 'scallions', source: 'typed' },
    ]);
  });

  it.each([
    ['500g chicken thighs', 'chicken thighs', '500g'],
    ['500 g chicken thighs', 'chicken thighs', '500 g'],
    ['1 bunch of scallions', 'green onions', '1 bunch'],
    ['a dozen eggs', 'eggs', 'a dozen'],
    ['2 cans of chopped tomatoes', 'canned tomatoes', '2 cans'],
    ['1.5 kg potatoes', 'potatoes', '1.5 kg'],
    ['1/2 cup milk', 'milk', '1/2 cup'],
    ['½ lemon', 'lemons', '½'],
    ['2-3 carrots', 'carrots', '2-3'],
    ['three apples', 'apples', 'three'],
    ['eggs x 6', 'eggs', '6'],
    ['eggs x6', 'eggs', '6'],
    ['milk (2 litres)', 'milk', '2 litres'],
    ['milk: 2 litres', 'milk', '2 litres'],
    ['3 garlic cloves', 'garlic', '3'],
  ])('%s -> %s (%s)', (text, name, amount) => {
    const [item] = parseIngredientList(text, 'x');
    expect(item).toMatchObject({ name, amount });
  });

  it.each([
    ['an onion', 'onions'],
    ['apples', 'apples'],
    ['avocado', 'avocado'],
    ['onions', 'onions'],
    ['oats', 'oats'],
    ['half and half', 'half and half'],
  ])('%s has no amount and keeps its name (%s)', (text, name) => {
    const [item] = parseIngredientList(text, 'x');
    expect(item?.name).toBe(name);
    expect(item?.amount).toBeUndefined();
  });

  it('splits lines, semicolons, bullets and "salt and pepper"', () => {
    const items = parseIngredientList('- eggs\n* milk; butter\n• cheddar\n1. rice\nsalt and pepper', 'p');
    expect(items.map((i) => i.name)).toEqual(['eggs', 'milk', 'butter', 'cheddar', 'rice', 'salt', 'pepper']);
    expect(items.map((i) => i.id)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
  });

  it('keeps each item once and ignores empty bits', () => {
    const items = parseIngredientList('eggs, , Eggs, egg,,\n\n milk ', 'a-');
    expect(items.map((i) => i.name)).toEqual(['eggs', 'milk']);
  });

  it('returns nothing for empty or number-only text', () => {
    expect(parseIngredientList('', 'a')).toEqual([]);
    expect(parseIngredientList(' , ; \n', 'a')).toEqual([]);
    expect(parseIngredientList('2, 3', 'a')).toEqual([]);
  });
});

describe('DEFAULT_STAPLES (S-00-3 AC4)', () => {
  it('are salt, pepper, oil, water, sugar, flour', () => {
    expect([...DEFAULT_STAPLES]).toEqual(['salt', 'pepper', 'oil', 'water', 'sugar', 'flour']);
  });
  it('are canonical names', () => {
    for (const s of DEFAULT_STAPLES) expect(normalizeName(s)).toBe(s);
  });
});

describe('detectedToIngredients (S-00-3 AC5)', () => {
  it('normalizes names, keeps amounts and marks unsure items "check this"', () => {
    const items = detectedToIngredients(
      [
        { name: 'Eggs', amount: 'about 6', confidence: 0.95 },
        { name: 'scallions', confidence: 0.4 },
        { name: 'milk', confidence: LOW_CONFIDENCE },
      ],
      'cloud',
      'p1-',
    );
    expect(items).toEqual([
      { id: 'p1-0', name: 'eggs', rawName: 'Eggs', amount: 'about 6', confidence: 0.95, source: 'cloud' },
      { id: 'p1-1', name: 'green onions', rawName: 'scallions', confidence: 0.4, source: 'cloud' },
      { id: 'p1-2', name: 'milk', rawName: 'milk', confidence: LOW_CONFIDENCE, source: 'cloud' },
    ]);
    expect(items.map(needsCheck)).toEqual([false, true, false]);
    expect(CHECK_THIS_LABEL).toBe('check this');
  });

  it('merges duplicates, keeping the most confident, and clamps confidence', () => {
    const items = detectedToIngredients(
      [
        { name: 'egg', confidence: 0.3 },
        { name: 'Eggs', confidence: 0.9 },
        { name: 'butter', confidence: 7 },
        { name: 'jam', confidence: -1 },
        { name: '   ', confidence: 0.9 },
      ],
      'on-device',
      'd',
    );
    expect(items.map((i) => [i.name, i.confidence, i.source])).toEqual([
      ['eggs', 0.9, 'on-device'],
      ['butter', 1, 'on-device'],
      ['jam', 0, 'on-device'],
    ]);
  });

  it('typed items never need checking', () => {
    expect(needsCheck({ confidence: undefined })).toBe(false);
  });
});

describe('mergeIngredients', () => {
  it('skips items already on the list', () => {
    const typed = parseIngredientList('eggs, milk', 't');
    const photo = detectedToIngredients([{ name: 'egg', confidence: 0.9 }, { name: 'butter', confidence: 0.9 }], 'cloud', 'p');
    expect(mergeIngredients(typed, photo).map((i) => i.name)).toEqual(['eggs', 'milk', 'butter']);
  });
});

describe('validateDetectedItems (shared by both readers)', () => {
  it('accepts {items} or a bare array', () => {
    expect(validateDetectedItems({ items: [{ name: 'eggs', confidence: 0.9 }] })).toEqual([{ name: 'eggs', confidence: 0.9 }]);
    expect(validateDetectedItems([{ name: 'eggs', confidence: 0.9, amount: '6' }])).toEqual([{ name: 'eggs', confidence: 0.9, amount: '6' }]);
  });

  it('rejects a wrong shape', () => {
    expect(validateDetectedItems(null)).toBeUndefined();
    expect(validateDetectedItems('eggs')).toBeUndefined();
    expect(validateDetectedItems({ foods: [] })).toBeUndefined();
    expect(validateDetectedItems({ items: 'eggs' })).toBeUndefined();
  });

  it('drops bad items and keeps good ones', () => {
    const out = validateDetectedItems({
      items: [
        { name: 'eggs', confidence: 0.9 },
        { name: '', confidence: 0.9 },
        { name: 'milk' },
        { name: 'butter', confidence: '0.9' },
        { name: 'cheese', confidence: 1.5 },
        { name: 'x'.repeat(61), confidence: 0.5 },
        { name: 'jam', confidence: 0.5, amount: 3 },
        'carrots',
        { name: 'Egg', confidence: 0.95 },
      ],
    });
    expect(out).toEqual([
      { name: 'Egg', confidence: 0.95 },
      { name: 'jam', confidence: 0.5 },
    ]);
  });

  it('caps at 60 items', () => {
    const many = Array.from({ length: 80 }, (_, i) => ({ name: `food${String.fromCharCode(97 + (i % 26))}${i}`, confidence: 0.9 }));
    expect(validateDetectedItems({ items: many })).toHaveLength(60);
  });
});

describe('non-food backstop', () => {
  it.each(['person', 'People', 'shelf', 'shelves', 'fridge door', 'an empty jar', 'plastic containers', 'dish soap', 'paper towels', 'cat', 'bottles'])(
    '%s is not food',
    (name) => {
      expect(isNonFood(name)).toBe(true);
    },
  );
  it.each(['eggs', 'jar of pickles', 'canned tomatoes', 'milk', 'bottle of ketchup', 'cup cakes', 'glass noodles', 'sponge cake', 'cabbage'])(
    '%s is food',
    (name) => {
      expect(isNonFood(name)).toBe(false);
    },
  );
  it('validateDetectedItems drops non-food', () => {
    expect(
      validateDetectedItems({ items: [{ name: 'person', confidence: 0.99 }, { name: 'shelf', confidence: 0.9 }, { name: 'eggs', confidence: 0.9 }] }),
    ).toEqual([{ name: 'eggs', confidence: 0.9 }]);
  });
});

describe('extractJson', () => {
  it.each([
    ['{"items":[]}', { items: [] }],
    ['```json\n{"items":[1]}\n```', { items: [1] }],
    ['Here you go: {"a":1} hope that helps', { a: 1 }],
    ['[1,2]', [1, 2]],
  ])('%s', (text, expected) => {
    expect(extractJson(text)).toEqual(expected);
  });

  it.each(['', 'eggs, milk', '{"items": [', '{items: []}'])('no JSON in %j', (text) => {
    expect(extractJson(text)).toBeUndefined();
  });
});

describe('plainListToDetected (small on-device models)', () => {
  it('turns a plain list into items with a fixed confidence', () => {
    const out = plainListToDetected('Eggs, milk and butter.\n- 2 lemons\n- cheddar cheese');
    expect(out.map((i) => i.name)).toEqual(['Eggs', 'milk', 'butter', '2 lemons', 'cheddar cheese']);
    expect(out.every((i) => i.confidence === PLAIN_LIST_CONFIDENCE)).toBe(true);
  });

  it('ignores sentences that are too long to be an item', () => {
    expect(plainListToDetected('I can see a fridge with a lot of different things inside it')).toEqual([]);
  });
});
