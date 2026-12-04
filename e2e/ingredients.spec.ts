import { expect, test } from '@playwright/test';
import { addIngredients, signIn, viewState } from './helpers';

// S-00-3: type what you have.
test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('typing "eg" suggests eggs; choosing it adds it to the list (AC1)', async ({ page }) => {
  const box = page.getByRole('combobox', { name: /Add an ingredient/ });
  await box.fill('eg');
  const option = page.getByRole('option', { name: 'eggs', exact: true });
  await expect(option).toBeVisible();
  await option.click();
  await expect(box).toHaveValue('');
  const list = page.getByRole('list', { name: 'Your ingredients' });
  await expect(list.getByText('eggs', { exact: true })).toBeVisible();
  expect((await viewState(page)).ingredients.map((i) => i.name)).toEqual(['eggs']);
});

test('arrow keys + Enter pick a suggestion too', async ({ page }) => {
  const box = page.getByRole('combobox', { name: /Add an ingredient/ });
  await box.fill('eg');
  await expect(page.getByRole('option', { name: 'eggs', exact: true })).toBeVisible();
  const options = await page.getByRole('option').allTextContents();
  const index = options.indexOf('eggs');
  for (let i = 0; i <= index; i++) await box.press('ArrowDown');
  await box.press('Enter');
  expect((await viewState(page)).ingredients.map((i) => i.name)).toEqual(['eggs']);
});

test('pasting "eggs, milk, 2 onions, scallions" adds four items; scallions = green onions (AC2)', async ({
  page,
}) => {
  const box = page.getByRole('combobox', { name: /Add an ingredient/ });
  await box.focus();
  // A real paste event, as from the phone's clipboard.
  await box.evaluate((el) => {
    const data = new DataTransfer();
    data.setData('text/plain', 'eggs, milk, 2 onions, scallions');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(page.getByRole('list', { name: 'Your ingredients' }).getByRole('listitem')).toHaveCount(4);
  const items = (await viewState(page)).ingredients;
  expect(items).toHaveLength(4);
  const names = items.map((i) => i.name);
  expect(names.some((n) => /^green onions?$/.test(n))).toBe(true);
  expect(names.some((n) => /scallion/.test(n))).toBe(false);
  expect(names.some((n) => /^onions?$/.test(n))).toBe(true);
  await expect(page.getByText('(you wrote “scallions”)')).toBeVisible();
});

test('✕ removes an item; tapping it renames it and changes the amount (AC3)', async ({ page }) => {
  await addIngredients(page, 'eggs, milk');
  const list = page.getByRole('list', { name: 'Your ingredients' });
  await expect(list.getByRole('listitem')).toHaveCount(2);

  await page.getByRole('button', { name: 'Remove milk' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  expect((await viewState(page)).ingredients.map((i) => i.name)).toEqual(['eggs']);

  await page.getByRole('button', { name: /^Edit eggs/ }).click();
  await page.getByLabel('Name').fill('duck eggs');
  await page.getByLabel('Amount').fill('about 6');
  await page.getByRole('button', { name: 'Save' }).click();
  const [item] = (await viewState(page)).ingredients;
  expect(item?.name).toMatch(/^duck egg/);
  expect(item?.amount).toBe('about 6');
  await expect(list.getByText('about 6')).toBeVisible();
});

test('pantry staples are assumed by default and can be unticked (AC4)', async ({ page }) => {
  const staples = (await viewState(page)).staples;
  for (const name of ['salt', 'pepper', 'oil', 'water', 'sugar', 'flour']) {
    expect(staples.find((s) => s.name.includes(name))?.kept, name).toBe(true);
  }
  const group = page.getByRole('group', { name: /Pantry staples/ });
  const sugar = group.getByRole('checkbox', { name: /sugar/ });
  await expect(sugar).toBeChecked();
  await sugar.click();
  await expect(sugar).not.toBeChecked();
  const after = (await viewState(page)).staples;
  expect(after.find((s) => s.name.includes('sugar'))?.kept).toBe(false);
  expect(after.filter((s) => s.kept).length).toBe(after.length - 1);
});
