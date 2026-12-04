import { describe, expect, it } from 'vitest';
import { validateRecipe } from './index.js';

const good = {
  title: 'Green Onion Omelette',
  summary: 'Fluffy eggs with green onions.',
  timeMinutes: 10,
  difficulty: 'easy',
  servings: 1,
  ingredients: [
    { name: 'eggs', quantity: '3' },
    { name: 'green onions', quantity: '2', optional: false },
    { name: 'chives', optional: true },
  ],
  steps: ['1. Beat the eggs.', 'Cook gently.'],
  tags: ['Breakfast', 'quick', 'quick'],
  missing: ['butter'],
};

describe('validateRecipe', () => {
  it('accepts a good recipe, adds a slug id, drops the AI "missing" field', () => {
    const r = validateRecipe(good);
    expect(r).toEqual({
      ok: true,
      value: {
        id: 'green-onion-omelette',
        title: 'Green Onion Omelette',
        summary: 'Fluffy eggs with green onions.',
        timeMinutes: 10,
        difficulty: 'easy',
        servings: 1,
        ingredients: [
          { name: 'eggs', quantity: '3' },
          { name: 'green onions', quantity: '2' },
          { name: 'chives', optional: true },
        ],
        steps: ['Beat the eggs.', 'Cook gently.'],
        tags: ['breakfast', 'quick'],
      },
    });
  });

  it.each([
    ['not an object', 'recipe'],
    ['no title', { ...good, title: '' }],
    ['title too long', { ...good, title: 'x'.repeat(101) }],
    ['time 0', { ...good, timeMinutes: 0 }],
    ['time 301', { ...good, timeMinutes: 301 }],
    ['time as text', { ...good, timeMinutes: '10' }],
    ['time fraction', { ...good, timeMinutes: 10.5 }],
    ['bad difficulty', { ...good, difficulty: 'trivial' }],
    ['servings 0', { ...good, servings: 0 }],
    ['servings 13', { ...good, servings: 13 }],
    ['no ingredients', { ...good, ingredients: [] }],
    ['ingredients not a list', { ...good, ingredients: 'eggs' }],
    ['ingredient without name', { ...good, ingredients: [{ quantity: '2' }] }],
    ['ingredient as string', { ...good, ingredients: ['eggs'] }],
    ['optional not boolean', { ...good, ingredients: [{ name: 'eggs', optional: 'yes' }] }],
    ['31 ingredients', { ...good, ingredients: Array.from({ length: 31 }, (_, i) => ({ name: `item ${i}` })) }],
    ['no steps', { ...good, steps: [] }],
    ['16 steps', { ...good, steps: Array.from({ length: 16 }, () => 'Stir.') }],
    ['empty step', { ...good, steps: ['Stir.', ''] }],
    ['step not text', { ...good, steps: [{ text: 'Stir.' }] }],
    ['tags not a list', { ...good, tags: 'quick' }],
    ['title with no letters', { ...good, title: '!!!' }],
  ])('rejects: %s', (_label, value) => {
    const r = validateRecipe(value);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
  });

  it('tolerates missing optional fields', () => {
    const { summary: _s, tags: _t, missing: _m, ...minimal } = good;
    const r = validateRecipe(minimal);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.tags).toEqual([]);
      expect(r.value.summary).toBeUndefined();
    }
  });
});
