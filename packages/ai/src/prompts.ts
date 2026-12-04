// Prompts. Recipe prompts contain only the typed ingredient list and diet
// settings — never a photo. Bump PROMPT_VERSION when a prompt changes (and
// re-record fixtures deliberately, docs/TESTING.md §3).
import { DIET_LABELS, type DietId, type RecipesRequest } from '@lemmecook/core';
import type { GeminiRequest } from './types.js';

export const PROMPT_VERSION = 'v2';

export const SCAN_SYSTEM_PROMPT = [
  'You list the food in a photo of a fridge, freezer, pantry or kitchen counter.',
  'List only edible foods and drinks that are actually visible. Ignore people, pets, hands, shelves, containers that look empty, cleaning products, medicine and anything that is not food.',
  'Use short, generic English names a home cook would use ("eggs", "cheddar", "green onions"), not brand names or label text.',
  'Give a rough amount only when you can see it ("6", "half a carton", "1 bunch").',
  'confidence is 0 to 1: how sure you are the item is there and correctly named. Use below 0.6 when partly hidden, blurry or a guess.',
  'Each item once. At most 60 items. Answer only with JSON that matches the schema.',
].join('\n');

export function buildScanParts(base64Jpeg: string): GeminiRequest['parts'] {
  return [
    { text: 'List the food you can see in this photo.' },
    { inlineData: { mimeType: 'image/jpeg', data: base64Jpeg } },
  ];
}

/** What each diet means to the recipe writer, including hidden ingredients. Core still checks every recipe. */
export const DIET_PROMPT_RULES: Readonly<Record<DietId, string>> = {
  vegetarian:
    'no meat, poultry, fish or shellfish, and none of: gelatin, lard, suet, meat or fish stock or stock cubes, gravy, fish sauce, Worcestershire sauce, anchovies, oyster sauce, shrimp paste, Thai curry paste, Parmesan, pecorino, Gruyère or other cheeses made with animal rennet, pesto, Caesar dressing. Use vegetable stock.',
  vegan:
    'no animal products at all: no meat, fish, shellfish, dairy (milk, butter, cream, cheese, yogurt, whey, casein, ghee), eggs (including mayonnaise), honey, gelatin, or stock cubes. Use plant milks, vegan butter, vegetable stock.',
  pescatarian:
    'fish and shellfish are fine; no meat or poultry, and none of: gelatin, lard, suet, meat stock, chicken stock, gravy, or cheeses made with animal rennet (Parmesan, pecorino, Gruyère).',
  'gluten-free':
    'no wheat, barley, rye, spelt, semolina, couscous, bulgur, regular oats, bread, pasta, noodles (except rice noodles), flour (use "gluten-free flour", "rice flour" or "cornstarch"), breadcrumbs, beer, malt, regular soy sauce (use "gluten-free tamari"), teriyaki, hoisin, miso, oyster sauce, Worcestershire sauce, stock cubes. Gluten-free versions must be named "gluten-free …".',
  'dairy-free':
    'no milk, butter, cream, cheese, yogurt, ghee, whey, casein, milk chocolate, chocolate, pesto, puff pastry or stock cubes. Use plant milks, olive oil, "dairy-free chocolate".',
  'nut-free':
    'no tree nuts (almonds, walnuts, cashews, pecans, pistachios, hazelnuts, pine nuts…), no peanuts, and none of: nut butters, nut milks, almond flour, pesto, marzipan, Nutella, satay sauce, peanut oil, granola.',
  'peanut-free': 'no peanuts, peanut butter, peanut oil, satay or peanut sauce, or mixed nuts.',
  'egg-free':
    'no eggs or egg whites/yolks, and none of: mayonnaise, aioli, egg noodles, fresh pasta, filled pasta, brioche, meringue, custard, hollandaise, cake, pancakes.',
  'shellfish-free':
    'no shrimp, prawns, crab, lobster, scallops, mussels, clams, oysters, squid or octopus, and none of: oyster sauce, shrimp paste, Thai curry paste, dried shrimp, imitation crab.',
  'soy-free':
    'no tofu, tempeh, edamame, soy milk, soy sauce, tamari, miso, teriyaki, hoisin, oyster sauce, soy lecithin, chocolate (it often contains soy lecithin), or plant-based meat.',
};

export const RECIPES_SYSTEM_PROMPT = [
  'You are a home-cooking assistant. You suggest recipes someone can cook from what is already in their kitchen.',
  'Rules:',
  '- Use the listed ingredients and kept staples. Each recipe may need at most 2 other non-optional ingredients; name them in "missing".',
  '- Never use anything the diet rules or the "never use" list forbid — not even as an optional garnish, a stock, a sauce or a topping.',
  '- Ingredient "name" is a plain generic name only (e.g. "green onions", "cheddar", "olive oil"), no brands, no amounts, no preparation words. Put amounts in "quantity" (e.g. "2", "1 cup", "200 g").',
  '- Prefer recipes that use more of the listed ingredients. Make them varied (different dishes and cooking styles). Realistic home cooking, clear steps.',
  '- In the title, summary and steps, refer to each ingredient by its exact listed name (say "gluten-free pasta", "coconut milk", "vegetable stock" — never just "the pasta", "the milk", "the stock"). Never use brand names. Every food the steps use must be in "ingredients".',
  '- Do not repeat any recipe in the "already shown" list.',
  '- Answer only with JSON that matches the schema: 8 recipes.',
].join('\n');

export function buildRecipesPrompt(request: RecipesRequest): string {
  const lines: string[] = [];
  lines.push(`Ingredients I have: ${request.ingredients.join(', ')}.`);
  lines.push(
    request.staples.length > 0
      ? `Staples I have: ${request.staples.join(', ')}.`
      : 'Staples: none — every ingredient counts.',
  );
  if (request.diet.diets.length > 0) {
    lines.push('Diet rules (strict):');
    for (const diet of request.diet.diets) lines.push(`- ${DIET_LABELS[diet]}: ${DIET_PROMPT_RULES[diet]}`);
  } else {
    lines.push('Diet rules: none.');
  }
  if (request.diet.avoid.length > 0) lines.push(`Never use: ${request.diet.avoid.join(', ')}.`);
  if (request.exclude.length > 0) lines.push(`Already shown (do not repeat): ${request.exclude.join(', ')}.`);
  lines.push('Write 8 recipes.');
  return lines.join('\n');
}
