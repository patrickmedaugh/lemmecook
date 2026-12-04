import { expect, test, type Request } from '@playwright/test';
import { addIngredients, goTo, signIn, viewState } from './helpers';

// S-00-5: recipes you can make (fake AI: fixture recipes through the real api/ handlers + core checks).
const LIST = 'eggs, rice, green onions, soy sauce, garlic, chicken, tomatoes, onion, cheese, pasta, butter, milk';

test.beforeEach(async ({ page }) => {
  await signIn(page);
  await addIngredients(page, LIST);
});

function recipeBodies(page: import('@playwright/test').Page): Request[] {
  const seen: Request[] = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/api/recipes')) seen.push(r);
  });
  return seen;
}

test('Find recipes: loading state, then 6–10 recipes grouped with missing items named (AC1)', async ({ page }) => {
  // Hold the answer briefly so the loading state is observable.
  await page.route('**/api/recipes', async (route) => {
    await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  const started = Date.now();
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect(page.getByRole('status')).toContainText('Finding recipes you can make');
  await expect(page.locator('.recipe-card').first()).toBeVisible({ timeout: 15_000 });
  expect(Date.now() - started).toBeLessThan(15_000);

  const state = await viewState(page);
  expect(state.recipes.status).toBe('done');
  expect(state.recipes.items.length).toBeGreaterThanOrEqual(6);
  expect(state.recipes.items.length).toBeLessThanOrEqual(10);

  const headings = { 'make-now': 'Make it now', 'missing-1': 'Missing 1 item', 'missing-2': 'Missing 2 items' };
  for (const item of state.recipes.items) {
    expect(item.missing.length).toBe({ 'make-now': 0, 'missing-1': 1, 'missing-2': 2 }[item.group]);
    const section = page.locator(`[data-group="${item.group}"]`);
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(headings[item.group]);
    const card = section.locator(`[data-recipe-id="${item.id}"]`);
    await expect(card).toBeVisible();
    for (const m of item.missing) await expect(card).toContainText(m);
  }
  // Groups appear in order: make it now first.
  const order = await page.locator('[data-group]').evaluateAll((els) => els.map((e) => e.getAttribute('data-group')));
  const rank = { 'make-now': 0, 'missing-1': 1, 'missing-2': 2 } as Record<string, number>;
  expect([...order].sort((a, b) => rank[a!]! - rank[b!]!)).toEqual(order);
});

test('cards show time, difficulty, servings and "uses your"; detail has ticked ingredients and large numbered steps (AC3)', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Find recipes' }).click();
  const card = page.locator('.recipe-card').first();
  await expect(card).toBeVisible();
  await expect(card).toContainText(/\d+ min/);
  await expect(card).toContainText(/Easy|Medium|Harder/);
  await expect(card).toContainText(/Serves \d+/);
  await expect(card).toContainText('Uses your:');

  const id = await card.getAttribute('data-recipe-id');
  await card.click();
  await expect(page.locator('[data-screen="recipe"]')).toBeVisible();
  expect((await viewState(page)).openRecipeId).toBe(id);
  // Your ingredients are ticked.
  await expect(page.locator('.detail-ingredients li[data-have="true"]').first()).toBeVisible();
  await expect(page.locator('.detail-ingredients li[data-have="true"] .mark').first()).toHaveText('✓');
  // Numbered steps in large text.
  const steps = page.locator('ol.steps > li');
  expect(await steps.count()).toBeGreaterThan(0);
  const fontPx = await steps.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(fontPx).toBeGreaterThanOrEqual(20);

  await page.getByRole('button', { name: 'All recipes' }).click();
  await expect(page.locator('[data-screen="recipes"]')).toBeVisible();
});

test('"Make it now" recipes show every ingredient as yours (AC2, UI side; matching itself is core match.test.ts)', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect(page.locator('.recipe-card').first()).toBeVisible();
  const makeNow = (await viewState(page)).recipes.items.filter((r) => r.group === 'make-now');
  expect(makeNow.length).toBeGreaterThan(0);
  for (const r of makeNow) {
    expect(r.missing).toEqual([]);
    await page.locator(`[data-recipe-id="${r.id}"]`).click();
    const rows = page.locator('.detail-ingredients li');
    expect(await rows.count()).toBeGreaterThan(0);
    const needed = page.locator('.detail-ingredients li[data-have="false"]', { hasNotText: '(optional)' });
    await expect(needed).toHaveCount(0);
    await page.getByRole('button', { name: 'All recipes' }).click();
  }
});

test('More ideas sends the shown recipes as "exclude" and shows different ones (AC4)', async ({ page }) => {
  const bodies = recipeBodies(page);
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect(page.locator('.recipe-card').first()).toBeVisible();
  const first = (await viewState(page)).recipes.items.map((r) => r.id);

  await page.getByRole('button', { name: 'More ideas' }).click();
  await expect.poll(async () => (await viewState(page)).recipes.status).toBe('done');
  await expect(page.locator('.recipe-card').first()).toBeVisible();
  const second = (await viewState(page)).recipes.items.map((r) => r.id);
  expect(second.length).toBeGreaterThan(0);
  expect(second.filter((id) => first.includes(id))).toEqual([]);

  expect(bodies).toHaveLength(2);
  expect(bodies[0]!.postDataJSON().exclude).toEqual([]);
  expect([...bodies[1]!.postDataJSON().exclude].sort()).toEqual([...first].sort());
});

test('recipe requests carry the typed list only — never a photo (AC5)', async ({ page }) => {
  const bodies = recipeBodies(page);
  await goTo(page, 'My kitchen');
  await page.getByRole('group', { name: /Pantry staples/ }).getByRole('checkbox', { name: /sugar/ }).uncheck();
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect(page.locator('.recipe-card').first()).toBeVisible();
  expect(bodies).toHaveLength(1);
  const raw = bodies[0]!.postData() ?? '';
  const body = JSON.parse(raw) as Record<string, unknown>;
  expect(Object.keys(body).sort()).toEqual(['diet', 'exclude', 'ingredients', 'staples']);
  expect(raw).not.toMatch(/base64|image|data:/i);
  expect(raw.length).toBeLessThan(4000);
  expect(body.staples).not.toContain('sugar');
  expect((body.ingredients as string[]).length).toBeGreaterThan(0);
  expect(bodies[0]!.headers()['content-type']).toContain('application/json');
});

test('diet-clashing list items are left out of the request', async ({ page }) => {
  const bodies = recipeBodies(page);
  await goTo(page, 'Diet');
  await page.getByRole('checkbox', { name: /^Vegetarian/ }).check();
  await goTo(page, 'My kitchen');
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect.poll(() => bodies.length).toBe(1);
  const body = bodies[0]!.postDataJSON() as { ingredients: string[]; diet: { diets: string[] } };
  expect(body.ingredients).not.toContain('chicken');
  expect(body.diet.diets).toEqual(['vegetarian']);
});

test('daily limit reached: a friendly message and a way to try again', async ({ page }) => {
  await page.route('**/api/recipes', (route) =>
    route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'daily_cap', message: "Today's free AI limit is used up." } }),
    }),
  );
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect(page.getByRole('alert')).toContainText("Today's free AI limit is used up");
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  expect((await viewState(page)).recipes.status).toBe('error');
});

test('slow or broken network: a plain error, not a blank screen', async ({ page }) => {
  await page.route('**/api/recipes', (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: 'Find recipes' }).click();
  await expect(page.getByRole('alert')).toContainText("Couldn't reach LemmeCook");
});
