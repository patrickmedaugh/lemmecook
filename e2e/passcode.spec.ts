import { expect, test } from '@playwright/test';
import { E2E_PASSCODE } from './env';
import { signIn, viewState } from './helpers';

// S-00-1 AC2: asks for the passcode once and remembers it on that phone.
test('asks for the passcode once, then remembers it after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Passcode')).toBeVisible();
  expect((await viewState(page)).screen).toBe('passcode');

  await page.getByLabel('Passcode').fill('wrong-one');
  await page.getByRole('button', { name: 'Start cooking' }).click();
  await expect(page.getByRole('alert')).toContainText('not right');
  expect((await viewState(page)).hasPasscode).toBe(false);

  await page.getByLabel('Passcode').fill(E2E_PASSCODE);
  await page.getByRole('button', { name: 'Start cooking' }).click();
  await expect(page.locator('[data-screen="ingredients"]')).toBeVisible();

  await page.reload();
  await expect(page.locator('[data-screen="ingredients"]')).toBeVisible();
  await expect(page.getByLabel('Passcode')).toHaveCount(0);
  const state = await viewState(page);
  expect(state.hasPasscode).toBe(true);
  expect(state.screen).toBe('ingredients');
});

test('asks again if the saved passcode stops working', async ({ page }) => {
  await signIn(page);
  // The owner changed APP_PASSCODE in Vercel: the old one saved on the phone is now wrong.
  await page.evaluate(() => localStorage.setItem('lemmecook.passcode', JSON.stringify('old-passcode')));
  await page.reload();
  await page.getByRole('combobox', { name: /Add an ingredient/ }).fill('eggs');
  await page.getByRole('combobox', { name: /Add an ingredient/ }).press('Enter');
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect(page.getByLabel('Passcode')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('type it again');
});
