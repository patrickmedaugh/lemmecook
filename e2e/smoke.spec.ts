import { expect, test } from '@playwright/test';
import { E2E_PASSCODE } from './env';

test('app loads in fake-AI mode with the test hook', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('LemmeCook', { exact: true })).toBeVisible();
  const state = await page.evaluate(() => window.__lemmecook?.getState());
  expect(state).toMatchObject({ screen: 'passcode', fakeAi: true, hasPasscode: false });
});

test('dev API enforces the passcode (S-00-1)', async ({ request }) => {
  const wrong = await request.post('/api/passcode', { headers: { 'x-lemmecook-passcode': 'nope' } });
  expect(wrong.status()).toBe(401);
  const none = await request.post('/api/scan', { data: { image: { mimeType: 'image/jpeg', base64: 'AAAA' } } });
  expect(none.status()).toBe(401);
  const right = await request.post('/api/passcode', { headers: { 'x-lemmecook-passcode': E2E_PASSCODE } });
  expect(right.status()).toBe(204);
});
