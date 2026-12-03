import { expect, type Page } from '@playwright/test';
import { E2E_PASSCODE } from './env';

/** Opens the app and types the passcode through the real screen (fake-AI dev server). */
export async function signIn(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByLabel('Passcode').fill(E2E_PASSCODE);
  await page.getByRole('button', { name: 'Start cooking' }).click();
  await expect(page.locator('[data-screen="ingredients"]')).toBeVisible();
}

export async function viewState(page: Page) {
  return page.evaluate(() => {
    const hook = window.__lemmecook;
    if (!hook) throw new Error('test hook missing');
    return hook.getState();
  });
}

export async function goTo(page: Page, tab: 'My kitchen' | 'Diet' | 'Recipes' | 'Bake-off'): Promise<void> {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: tab }).click();
}

/** Types into the add box and presses Enter (core splits and normalizes). */
export async function addIngredients(page: Page, text: string): Promise<void> {
  const box = page.getByRole('combobox', { name: /Add an ingredient/ });
  await box.fill(text);
  await box.press('Enter');
}

/** A small generated JPEG (no real photos in the repo). */
export async function makeJpeg(page: Page, width = 800, height = 600): Promise<Buffer> {
  const base64 = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#f4efe6';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e0603f';
      ctx.beginPath();
      ctx.arc(w / 3, h / 2, h / 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6d07a';
      ctx.fillRect((w * 2) / 3 - 40, h / 3, 80, 160);
      return canvas.toDataURL('image/jpeg', 0.9).split(',')[1]!;
    },
    [width, height] as const,
  );
  return Buffer.from(base64, 'base64');
}

export async function pickPhoto(page: Page, width?: number, height?: number): Promise<void> {
  const buffer = await makeJpeg(page, width, height);
  await page.getByTestId('photo-gallery').setInputFiles({ name: 'fridge.jpg', mimeType: 'image/jpeg', buffer });
}
