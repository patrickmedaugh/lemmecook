import { expect, test } from '@playwright/test';
import { addIngredients, goTo, signIn, viewState } from './helpers';

// S-00-4: your diet and allergies.
const DIETS = [
  'Vegetarian',
  'Vegan',
  'Pescatarian',
  'Gluten-free',
  'Dairy-free',
  'Nut-free',
  'Peanut-free',
  'Egg-free',
  'Shellfish-free',
  'Soy-free',
];

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('all ten diets and a "never use" list can be set, and are saved on the device (AC1)', async ({ page }) => {
  await goTo(page, 'Diet');
  const group = page.getByRole('group', { name: 'I eat…' });
  await expect(group.getByRole('checkbox')).toHaveCount(10);
  for (const label of DIETS) await group.getByRole('checkbox', { name: new RegExp(`^${label}`) }).check();

  await page.getByLabel('Add something you never use').fill('cilantro');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Never use list' }).getByText('cilantro')).toBeVisible();

  await page.reload();
  await goTo(page, 'Diet');
  for (const label of DIETS) {
    await expect(group.getByRole('checkbox', { name: new RegExp(`^${label}`) })).toBeChecked();
  }
  const state = await viewState(page);
  expect(state.diet.diets).toHaveLength(10);
  expect(state.diet.avoid).toEqual(['cilantro']);

  // Untick one and remove the never-use item: also saved.
  await group.getByRole('checkbox', { name: /^Vegan/ }).uncheck();
  await page.getByRole('button', { name: 'Remove cilantro from never use' }).click();
  await page.reload();
  const after = await viewState(page);
  expect(after.diet.diets).not.toContain('vegan');
  expect(after.diet.avoid).toEqual([]);
});

test('vegan + bacon on the list: bacon is greyed out with "skipped — you\'re vegan" (AC2)', async ({ page }) => {
  await goTo(page, 'Diet');
  await page.getByRole('checkbox', { name: /^Vegan/ }).check();
  await goTo(page, 'My kitchen');
  await addIngredients(page, 'bacon, rice');
  const bacon = page.locator('.item', { hasText: 'bacon' });
  await expect(bacon).toHaveClass(/skipped/);
  await expect(bacon).toContainText("skipped — you're vegan");
  await expect(page.locator('.item', { hasText: 'rice' })).not.toHaveClass(/skipped/);
  const items = (await viewState(page)).ingredients;
  expect(items.find((i) => i.name === 'bacon')?.skipped).toBe("skipped — you're vegan");
  expect(items.find((i) => i.name === 'rice')?.skipped).toBeUndefined();
});

test('a "never use" item on the list is greyed out too', async ({ page }) => {
  await goTo(page, 'Diet');
  await page.getByLabel('Add something you never use').fill('cilantro');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await goTo(page, 'My kitchen');
  await addIngredients(page, 'cilantro');
  await expect(page.locator('.item', { hasText: 'cilantro' })).toHaveClass(/skipped/);
});

test('allergy reminder: check labels, photo reading can be wrong (AC4)', async ({ page }) => {
  await goTo(page, 'Diet');
  await page.getByRole('checkbox', { name: /^Peanut-free/ }).check();
  for (const tab of ['Diet', 'My kitchen', 'Recipes'] as const) {
    await goTo(page, tab);
    const note = page.getByRole('complementary', { name: 'Allergy reminder' });
    await expect(note, tab).toBeVisible();
    await expect(note).toContainText('Photo reading can be wrong');
    await expect(note).toContainText('check the labels');
  }
});
