// Gemini responseSchema objects (OpenAPI subset). Gemini follows them closely
// but not perfectly, so every response is validated again in our code
// (packages/core validateDetectedItems / validateRecipe).

export const SCAN_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      maxItems: 60,
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'Generic food name, max 60 characters' },
          amount: { type: 'STRING', description: 'Rough visible amount, optional' },
          confidence: { type: 'NUMBER', minimum: 0, maximum: 1 },
        },
        required: ['name', 'confidence'],
        propertyOrdering: ['name', 'amount', 'confidence'],
      },
    },
  },
  required: ['items'],
} as const;

export const RECIPES_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    recipes: {
      type: 'ARRAY',
      minItems: 6,
      maxItems: 10,
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          summary: { type: 'STRING' },
          timeMinutes: { type: 'INTEGER', minimum: 1, maximum: 300 },
          difficulty: { type: 'STRING', enum: ['easy', 'medium', 'hard'] },
          servings: { type: 'INTEGER', minimum: 1, maximum: 12 },
          ingredients: {
            type: 'ARRAY',
            minItems: 1,
            maxItems: 30,
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                quantity: { type: 'STRING' },
                optional: { type: 'BOOLEAN' },
              },
              required: ['name', 'quantity', 'optional'],
              propertyOrdering: ['name', 'quantity', 'optional'],
            },
          },
          steps: { type: 'ARRAY', minItems: 1, maxItems: 15, items: { type: 'STRING' } },
          tags: { type: 'ARRAY', maxItems: 12, items: { type: 'STRING' } },
          missing: { type: 'ARRAY', maxItems: 2, items: { type: 'STRING' } },
        },
        required: ['title', 'summary', 'timeMinutes', 'difficulty', 'servings', 'ingredients', 'steps', 'tags', 'missing'],
        propertyOrdering: ['title', 'summary', 'timeMinutes', 'difficulty', 'servings', 'ingredients', 'steps', 'tags', 'missing'],
      },
    },
  },
  required: ['recipes'],
} as const;
