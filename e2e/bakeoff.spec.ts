import { expect, test, type Page } from '@playwright/test';
import { goTo, pickPhoto, signIn, viewState } from './helpers';

// S-00-2 (UI parts, AC1–AC3) and S-00-3 AC5 (photo items join the list).
// Fake-AI mode: the on-device reader answers from fixtures in the browser;
// "Gemini" answers from fixtures through the real /api/scan handler.

async function readOnDevice(page: Page) {
  await signIn(page);
  await goTo(page, 'Bake-off');
  await pickPhoto(page, 2400, 1800);
  await expect.poll(async () => (await viewState(page)).bakeoff.onDevice.status, { timeout: 15_000 }).toBe('done');
}

test('on-device reader runs on the phone: no upload, list + time, first-run download size and progress (AC1)', async ({
  page,
}) => {
  const uploads: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST') uploads.push(r.url());
  });
  await signIn(page);
  await goTo(page, 'Bake-off');

  const before = await viewState(page);
  expect(before.bakeoff.firstRun).toBe(true);
  await expect(page.getByTestId('download-note')).toContainText('one-time download of about');
  await expect(page.getByTestId('download-note')).toContainText(/\d(\.\d)? (GB|MB)/);

  // Record every progress stage the reader reports.
  await page.evaluate(() => {
    const w = window as unknown as { __stages: string[] };
    w.__stages = [];
    const tick = () => {
      const p = window.__lemmecook?.getState().bakeoff.onDevice.progress;
      if (p && w.__stages.at(-1) !== p.stage) w.__stages.push(p.stage);
      requestAnimationFrame(tick);
    };
    tick();
  });

  await pickPhoto(page, 2400, 1800);
  await expect.poll(async () => (await viewState(page)).bakeoff.onDevice.status, { timeout: 15_000 }).toBe('done');

  const state = await viewState(page);
  // Resized in the browser before reading: longest edge <= 1600.
  expect(Math.max(state.bakeoff.photo!.width, state.bakeoff.photo!.height)).toBeLessThanOrEqual(1600);
  expect(state.bakeoff.onDevice.items.length).toBeGreaterThan(0);
  expect(state.bakeoff.onDevice.ms).toBeGreaterThanOrEqual(0);
  const col = page.getByRole('region', { name: 'On this phone' });
  await expect(col.getByTestId('onDevice-time')).toContainText(/Took \d+\.\d s/);
  for (const name of state.bakeoff.onDevice.items) await expect(col.getByText(name, { exact: true })).toBeVisible();

  const stages = await page.evaluate(() => (window as unknown as { __stages: string[] }).__stages);
  expect(stages).toContain('downloading');
  // The photo never left the phone: no POST at all (not /api/scan, not anything else).
  expect(uploads.filter((u) => !u.endsWith('/api/passcode'))).toEqual([]);

  // Second time: no download note.
  expect(state.bakeoff.firstRun).toBe(false);
  await expect(page.getByTestId('download-note')).toContainText('Already downloaded');
});

test('Compare with Gemini: Google note first, then lists side by side (AC2)', async ({ page }) => {
  await readOnDevice(page);
  const note = page.getByTestId('google-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText('This photo goes to Google');
  await expect(note).toContainText('may use free-tier photos to improve its products');

  const scans: string[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/api/scan')) scans.push(r.postData() ?? '');
  });
  await page.getByRole('button', { name: 'Compare with Gemini' }).click();
  await expect.poll(async () => (await viewState(page)).bakeoff.cloud.status, { timeout: 15_000 }).toBe('done');
  expect(scans).toHaveLength(1);
  expect(Object.keys(JSON.parse(scans[0]!))).toEqual(['image']);

  const state = await viewState(page);
  expect(state.bakeoff.cloud.items.length).toBeGreaterThan(0);
  const left = await page.getByRole('region', { name: 'On this phone' }).boundingBox();
  const right = await page.getByRole('region', { name: 'Gemini (Google)' }).boundingBox();
  // Side by side: same row, cloud to the right.
  expect(right!.x).toBeGreaterThan(left!.x + left!.width - 1);
  expect(Math.abs(right!.y - left!.y)).toBeLessThan(2);
  for (const name of state.bakeoff.cloud.items) {
    await expect(page.getByRole('region', { name: 'Gemini (Google)' }).getByText(name, { exact: true })).toBeVisible();
  }
});

test('tick ✓/✗, add missed items, see found / wrong / speed scores; results saved and copyable (AC3)', async ({
  page,
  context,
  browserName,
}) => {
  await readOnDevice(page);
  await page.getByRole('button', { name: 'Compare with Gemini' }).click();
  await expect.poll(async () => (await viewState(page)).bakeoff.cloud.status, { timeout: 15_000 }).toBe('done');

  const s0 = await viewState(page);
  // On-device: first item wrong, the rest right. Gemini: all right.
  const od = page.getByRole('region', { name: 'On this phone' });
  for (const [i, name] of s0.bakeoff.onDevice.items.entries()) {
    await od.getByRole('button', { name: `${name} is ${i === 0 ? 'wrong' : 'right'}` }).click();
  }
  const cl = page.getByRole('region', { name: 'Gemini (Google)' });
  for (const name of s0.bakeoff.cloud.items) await cl.getByRole('button', { name: `${name} is right` }).click();
  await expect(od.getByRole('button', { name: `${s0.bakeoff.onDevice.items[0]} is wrong` })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByLabel('Add an item both readers missed').fill('butter');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Items both missed' })).toContainText('butter');

  const s1 = await viewState(page);
  const odScore = s1.bakeoff.onDevice.score!;
  const clScore = s1.bakeoff.cloud.score!;
  expect(odScore.falsePositives).toBe(1);
  expect(odScore.wrong).toBeCloseTo(1 / s0.bakeoff.onDevice.items.length, 5);
  expect(clScore.wrong).toBe(0);
  expect(clScore.found).toBeLessThan(1); // butter was missed by both
  expect(odScore.falseNegatives).toBeGreaterThanOrEqual(1);

  const odScores = page.getByTestId('onDevice-score');
  await expect(odScores).toContainText('Found');
  await expect(odScores).toContainText(`${Math.round(odScore.found * 100)}%`);
  await expect(odScores).toContainText('Wrong');
  await expect(odScores).toContainText(`${Math.round(odScore.wrong * 100)}%`);
  await expect(odScores).toContainText(/Speed\s*\d+\.\d s/);
  await expect(page.getByTestId('cloud-score')).toContainText(`${Math.round(clScore.found * 100)}%`);

  // Kept on the phone across a reload.
  await page.reload();
  await goTo(page, 'Bake-off');
  const s2 = await viewState(page);
  expect(s2.bakeoff.savedRounds).toBe(1);
  const text = page.getByLabel('Results to paste into the demo page');
  await expect(text).toHaveValue(/On-device/);
  await expect(text).toHaveValue(/Gemini/);
  await expect(text).toHaveValue(new RegExp(`${Math.round(odScore.found * 100)}%`));
  await expect(text).toHaveValue(/butter/);

  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy results' }).click();
  await expect(page.getByText(/Copied\.|select the text above/)).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText().catch(() => null));
  if (copied !== null) expect(copied).toBe(s2.bakeoff.resultsText);
});

test('photo items join the editable list, unsure ones marked "check this" (S-00-3 AC5)', async ({ page }) => {
  await readOnDevice(page);
  const s0 = await viewState(page);
  await page.getByRole('region', { name: 'On this phone' }).getByRole('button', { name: 'Add these to my list' }).click();
  await expect(page.locator('[data-screen="ingredients"]')).toBeVisible();
  const s1 = await viewState(page);
  expect(s1.ingredients.length).toBe(s0.bakeoff.onDevice.items.length);
  expect(s1.ingredients.every((i) => i.source === 'on-device')).toBe(true);
  const unsure = s1.ingredients.filter((i) => i.checkThis);
  expect(unsure.length).toBeGreaterThan(0);
  for (const item of unsure) {
    await expect(page.locator(`.item[data-id="${item.id}"]`)).toContainText('check this');
  }
  // Same editable list: remove one.
  const first = s1.ingredients[0]!;
  await page.getByRole('button', { name: `Remove ${first.name}` }).click();
  expect((await viewState(page)).ingredients.length).toBe(s1.ingredients.length - 1);

  // Gemini's items join the same list as well.
  await goTo(page, 'Bake-off');
  await page.getByRole('button', { name: 'Compare with Gemini' }).click();
  await expect.poll(async () => (await viewState(page)).bakeoff.cloud.status, { timeout: 15_000 }).toBe('done');
  await page.getByRole('region', { name: 'Gemini (Google)' }).getByRole('button', { name: 'Add these to my list' }).click();
  const s2 = await viewState(page);
  expect(s2.ingredients.some((i) => i.source === 'cloud')).toBe(true);
  expect(s2.ingredients.some((i) => i.source === 'on-device')).toBe(true);
});

test('reader picker text fits on screen (QA B3): every option readable, details wrap below', async ({ page }) => {
  await signIn(page);
  await goTo(page, 'Bake-off');
  const select = page.getByLabel('On-device reader');
  await expect(select).toBeVisible();
  const values = await select.locator('option').evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
  expect(values.length).toBeGreaterThan(0);
  for (const value of values) {
    await select.selectOption(value);
    // A native <select> never reports overflow via scrollWidth, so measure the shown text in its own font.
    const fit = await select.evaluate((el) => {
      const s = el as HTMLSelectElement;
      const cs = getComputedStyle(s);
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const text = s.selectedOptions[0]!.text;
      const room = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 24; // 24 px: dropdown arrow
      return { text, width: ctx.measureText(text).width, room };
    });
    expect(fit.width, `"${fit.text}" is cut off`).toBeLessThanOrEqual(fit.room);
  }
  await select.selectOption(values[0]!);
  const note = page.getByTestId('model-note');
  await expect(note).toContainText('needs WebGPU');
  const overflow = await note.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
