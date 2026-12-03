import { describe, expect, it } from 'vitest';
import {
  ALLERGY_DIETS,
  DIET_IDS,
  checkIngredient,
  checkRecipe,
  hasAllergy,
  type DietId,
  type DietProfile,
  type Recipe,
} from './index.js';

const only = (diet: DietId): DietProfile => ({ diets: [diet], avoid: [] });

// Shared groups, reused across diets.
const MEAT = [
  'bacon', 'ham', 'chicken', 'chicken breasts', 'chicken thighs', 'ground beef', 'beef mince', 'steak', 'pork chops',
  'lamb', 'turkey', 'duck', 'sausages', 'chorizo', 'salami', 'pepperoni', 'prosciutto', 'pancetta', 'hot dogs',
  'meatballs', 'venison', 'veal', 'spam', 'black pudding', 'smoked bacon', 'rotisserie chicken', 'pulled pork',
  'beef jerky', 'chicken wings', 'lardons', 'corned beef', 'roast beef',
];
const HIDDEN_ANIMAL = [
  'gelatin', 'gelatine', 'gelatin sheets', 'lard', 'suet', 'beef dripping', 'chicken stock', 'beef broth',
  'stock cubes', 'chicken bouillon', 'bone broth', 'gravy', 'marshmallows', 'gummy bears', 'jello', 'rennet',
  'parmesan', 'parmigiano reggiano', 'pecorino romano', 'gruyere', 'caesar dressing', 'pesto', 'schmaltz',
  'duck fat', 'stock',
  // QA B2
  'isinglass', 'carmine', 'cochineal', 'e120', 'bone char sugar', 'shellac', "confectioner's glaze", 'l-cysteine',
  'collagen', 'castoreum', 'pepsin',
];
const FISH = [
  'salmon', 'smoked salmon', 'tuna', 'canned tuna', 'cod', 'anchovies', 'sardines', 'mackerel', 'trout', 'sea bass',
  'haddock', 'fish fingers', 'fish', 'white fish', 'tilapia', 'caviar',
];
const HIDDEN_FISH = [
  'fish sauce', 'nam pla', 'worcestershire sauce', 'lea & perrins', 'anchovy paste', 'bonito flakes', 'dashi',
  'caesar dressing', 'imitation crab', 'barbecue sauce', 'thai red curry paste', 'ponzu',
  // QA B2
  'kimchi', 'isinglass', 'fish oil',
];
const SHELLFISH = [
  'shrimp', 'prawns', 'king prawns', 'crab', 'lobster', 'crayfish', 'scallops', 'mussels', 'clams', 'oysters',
  'squid', 'calamari', 'octopus', 'langoustines', 'mixed seafood',
];
const HIDDEN_SHELLFISH = ['shrimp paste', 'oyster sauce', 'green curry paste', 'xo sauce', 'imitation crab', 'dried shrimp', 'kimchi'];
const DAIRY = [
  'milk', 'whole milk', 'skimmed milk', 'butter', 'unsalted butter', 'ghee', 'cream', 'heavy cream', 'double cream',
  'sour cream', 'creme fraiche', 'cream cheese', 'philadelphia', 'cheese', 'cheddar', 'mozzarella', 'feta',
  'goat cheese', 'ricotta', 'mascarpone', 'halloumi', 'paneer', 'yogurt', 'greek yogurt', 'buttermilk',
  'ice cream', 'condensed milk', 'evaporated milk', 'parmesan', 'half and half', 'kefir', 'brie',
];
const HIDDEN_DAIRY = [
  'whey', 'whey protein', 'casein', 'sodium caseinate', 'lactose', 'milk powder', 'milk chocolate',
  'white chocolate', 'chocolate', 'chocolate chips', 'pesto', 'custard', 'bechamel', 'caramel', 'toffee',
  'nutella', 'puff pastry', 'brioche', 'croissants', 'stock cubes', 'alfredo sauce', 'tzatziki', 'ranch dressing',
];
const EGG = ['eggs', 'egg', 'large eggs', 'egg whites', 'egg yolks', 'quail eggs', 'hard-boiled eggs', 'free-range eggs', 'duck eggs'];
const HIDDEN_EGG = [
  'mayonnaise', 'mayo', "hellmann's", 'aioli', 'meringue', 'egg noodles', 'fresh pasta', 'custard', 'hollandaise',
  'brioche', 'tartar sauce', 'quorn', 'challah', 'cake', 'pancakes', 'ladyfingers', 'tortellini', 'meatballs',
];
const HONEY = ['honey', 'manuka honey', 'honeycomb', 'bee pollen'];
const GLUTEN = [
  'flour', 'plain flour', 'all-purpose flour', 'bread flour', 'self-raising flour', 'whole wheat flour', 'bread',
  'sourdough', 'baguette', 'pita', 'naan', 'tortillas', 'flour tortillas', 'pasta', 'spaghetti', 'penne',
  'macaroni', 'lasagne sheets', 'noodles', 'udon', 'ramen noodles', 'couscous', 'bulgur', 'barley', 'rye',
  'semolina', 'spelt', 'farro', 'seitan', 'breadcrumbs', 'panko', 'crackers', 'croutons', 'beer', 'cookies',
  'cake', 'pizza dough', 'pie crust', 'filo pastry', 'gnocchi', 'oats', 'rolled oats', 'granola', 'wheat',
];
const HIDDEN_GLUTEN = [
  'soy sauce', 'light soy sauce', 'kikkoman', 'teriyaki sauce', 'hoisin sauce', 'tamari', 'miso', 'gochujang',
  'worcestershire sauce', 'malt vinegar', 'malt extract', 'marmite', 'stock cubes', 'chicken stock', 'gravy',
  'sausages', 'meatballs', 'oyster sauce', 'barbecue sauce', 'taco seasoning', 'oat milk', 'fish fingers',
  'imitation crab', 'bechamel', 'quorn', 'egg noodles', 'seitan', 'stuffing',
];
const TREE_NUTS = [
  'almonds', 'ground almonds', 'walnuts', 'pecans', 'cashews', 'pistachios', 'hazelnuts', 'macadamia nuts',
  'brazil nuts', 'pine nuts', 'chestnuts', 'almond milk', 'almond butter', 'almond flour', 'mixed nuts',
];
const HIDDEN_TREE_NUTS = ['pesto', 'marzipan', 'nutella', 'praline', 'frangipane', 'amaretti', 'granola', 'baklava', 'vegan cheese', 'almond extract', 'nougat'];
const PEANUTS = ['peanuts', 'peanut butter', 'roasted peanuts', 'groundnuts'];
const HIDDEN_PEANUTS = ['peanut oil', 'groundnut oil', 'satay sauce', 'mixed nuts', 'skippy'];
const SOY = ['tofu', 'silken tofu', 'tempeh', 'edamame', 'soybeans', 'soy milk', 'soya milk'];
const HIDDEN_SOY = [
  'soy sauce', 'tamari', 'miso', 'teriyaki sauce', 'hoisin sauce', 'soy lecithin', 'textured vegetable protein',
  'gochujang', 'oyster sauce', 'chocolate', 'nutella', 'plant-based burger', 'black bean sauce', 'vegan cheese',
  'worcestershire sauce',
];

// Things most diets allow; each diet table picks what applies.
const VEG = [
  'onions', 'green onions', 'scallions', 'garlic', 'tomatoes', 'cherry tomatoes', 'potatoes', 'sweet potatoes',
  'carrots', 'celery', 'bell peppers', 'broccoli', 'cauliflower', 'spinach', 'kale', 'lettuce', 'cucumber',
  'zucchini', 'courgette', 'eggplant', 'aubergine', 'mushrooms', 'avocado', 'corn', 'peas', 'green beans',
  'butternut squash', 'cabbage', 'leeks', 'asparagus', 'water chestnuts', 'cauliflower steak',
];
const FRUIT = ['apples', 'bananas', 'lemons', 'lemon juice', 'limes', 'oranges', 'strawberries', 'blueberries', 'mango', 'coconut', 'raisins'];
const PANTRY_PLAIN = [
  'salt', 'pepper', 'black pepper', 'olive oil', 'vegetable oil', 'water', 'sugar', 'brown sugar', 'rice',
  'basmati rice', 'quinoa', 'chickpeas', 'black beans', 'lentils', 'red lentils', 'cumin', 'paprika',
  'smoked paprika', 'cinnamon', 'nutmeg', 'oregano', 'basil', 'cilantro', 'parsley', 'vinegar', 'balsamic vinegar',
  'ketchup', 'mustard', 'dijon mustard', 'maple syrup', 'coconut milk', 'cornstarch', 'baking powder',
  'baking soda', 'vanilla extract', 'cocoa powder', 'vegetable stock', 'cream of tartar', 'rice noodles',
  'corn tortillas', 'polenta', 'hummus', 'tahini', 'canned tomatoes', 'tomato paste', 'hot sauce', 'salsa',
];

interface DietTable {
  mustFail: string[];
  mustPass: string[];
}

const TABLES: Record<DietId, DietTable> = {
  vegetarian: {
    mustFail: [...MEAT, ...HIDDEN_ANIMAL, ...FISH, ...HIDDEN_FISH, ...SHELLFISH, ...HIDDEN_SHELLFISH],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, 'eggs', 'milk', 'butter', 'cheddar', 'mozzarella', 'feta', 'honey', 'tofu', 'yogurt', 'paneer', 'vegetable stock', 'vegan sausages', 'agar agar', 'peanut butter', 'bread', 'pasta', 'mayonnaise'],
  },
  vegan: {
    mustFail: [...MEAT, ...HIDDEN_ANIMAL, ...FISH, ...HIDDEN_FISH, ...SHELLFISH, ...HIDDEN_SHELLFISH, ...DAIRY, ...HIDDEN_DAIRY, ...EGG, ...HIDDEN_EGG, ...HONEY],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, 'tofu', 'tempeh', 'soy milk', 'almond milk', 'oat milk', 'coconut oil', 'margarine', 'vegan cheese', 'vegan mayonnaise', 'nutritional yeast', 'peanut butter', 'bread', 'pasta', 'vegetable stock', 'agave', 'vegan sausages', 'dairy-free chocolate', 'vegan kimchi', 'agar agar'],
  },
  pescatarian: {
    mustFail: [...MEAT, ...HIDDEN_ANIMAL.filter((i) => i !== 'caesar dressing'), 'beef stock', 'chicken broth'],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, ...FISH, ...SHELLFISH, 'fish sauce', 'worcestershire sauce', 'shrimp paste', 'oyster sauce', 'eggs', 'milk', 'cheddar', 'butter', 'dashi', 'fish stock'],
  },
  'gluten-free': {
    mustFail: [...GLUTEN, ...HIDDEN_GLUTEN],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, 'eggs', 'milk', 'butter', 'cheddar', 'chicken', 'salmon', 'shrimp', 'tofu', 'gluten-free pasta', 'gluten-free bread', 'gluten-free oats', 'gluten-free soy sauce', 'rice flour', 'corn tortillas', 'buckwheat', 'potato starch', 'fish sauce', 'gluten-free flour', 'peanut butter', 'almonds'],
  },
  'dairy-free': {
    mustFail: [...DAIRY, ...HIDDEN_DAIRY],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, 'eggs', 'chicken', 'beef', 'salmon', 'bread', 'pasta', 'tofu', 'soy milk', 'almond milk', 'oat milk', 'coconut milk', 'coconut cream', 'margarine', 'olive oil', 'peanut butter', 'cocoa powder', 'dairy-free chocolate', 'mayonnaise', 'cream of tartar'],
  },
  'nut-free': {
    mustFail: [...TREE_NUTS, ...HIDDEN_TREE_NUTS, ...PEANUTS, ...HIDDEN_PEANUTS],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, 'eggs', 'milk', 'butter', 'cheddar', 'chicken', 'bread', 'pasta', 'nutmeg', 'coconut', 'desiccated coconut', 'butternut squash', 'water chestnuts', 'sunflower seeds', 'pumpkin seeds', 'sesame seeds', 'tahini', 'oat milk'],
  },
  'peanut-free': {
    mustFail: [...PEANUTS, ...HIDDEN_PEANUTS],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, ...TREE_NUTS.filter((i) => i !== 'mixed nuts'), 'eggs', 'milk', 'chicken', 'almond butter', 'nutella', 'sunflower seeds', 'vegetable oil', 'olive oil', 'sesame oil'],
  },
  'egg-free': {
    mustFail: [...EGG, ...HIDDEN_EGG],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, 'eggplant', 'milk', 'butter', 'cheddar', 'chicken', 'bread', 'pasta', 'spaghetti', 'rice noodles', 'vegan mayonnaise', 'egg-free mayonnaise', 'tofu', 'flour', 'oats'],
  },
  'shellfish-free': {
    mustFail: [...SHELLFISH, ...HIDDEN_SHELLFISH],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, ...FISH, 'fish sauce', 'eggs', 'milk', 'chicken', 'beef', 'bread', 'pasta', 'tofu', 'anchovies', 'worcestershire sauce', 'cream of tartar'],
  },
  'soy-free': {
    mustFail: [...SOY, ...HIDDEN_SOY],
    mustPass: [...VEG, ...FRUIT, ...PANTRY_PLAIN, 'eggs', 'milk', 'butter', 'cheddar', 'chicken', 'salmon', 'bread', 'pasta', 'olive oil', 'vegetable oil', 'coconut aminos', 'almond milk', 'oat milk', 'cocoa powder', 'fish sauce'],
  },
};

describe('diet rule tables (S-00-4): every diet has must-pass and must-fail tables', () => {
  it('covers every diet offered', () => {
    expect(Object.keys(TABLES).sort()).toEqual([...DIET_IDS].sort());
  });

  for (const diet of DIET_IDS) {
    const { mustFail, mustPass } = TABLES[diet];
    const fail = [...new Set(mustFail)];
    const pass = [...new Set(mustPass)];
    describe(`${diet}: ${fail.length} must fail, ${pass.length} must pass`, () => {
      it.each(fail)(`${diet} rejects %s`, (name) => {
        const result = checkIngredient(name, only(diet));
        expect(result.ok, `${name} should break ${diet}`).toBe(false);
        expect(result.violations.some((v) => v.rule === diet)).toBe(true);
      });
      it.each(pass)(`${diet} allows %s`, (name) => {
        const result = checkIngredient(name, only(diet));
        expect(result.violations, `${name} should be fine for ${diet}`).toEqual([]);
      });
    });
  }
});

describe('diet table totals', () => {
  const totals = DIET_IDS.map((d) => ({
    diet: d,
    fail: new Set(TABLES[d].mustFail).size,
    pass: new Set(TABLES[d].mustPass).size,
  }));
  const summary = totals.map((t) => `${t.diet} ${t.fail}/${t.pass}`).join(', ');
  it(`counts (must fail / must pass): ${summary}`, () => {
    for (const t of totals) {
      expect(t.fail).toBeGreaterThanOrEqual(4);
      expect(t.pass).toBeGreaterThanOrEqual(40);
    }
  });
});

describe('messages', () => {
  it('bacon for a vegan: "skipped — you\'re vegan" (S-00-4 AC2)', () => {
    const r = checkIngredient('bacon', only('vegan'));
    expect(r.ok).toBe(false);
    expect(r.violations[0]?.message).toBe("skipped — you're vegan");
  });

  it('hidden ingredients explain why', () => {
    expect(checkIngredient('gelatin', only('vegetarian')).violations[0]?.message).toMatch(/^skipped — you're vegetarian \(gelatin/);
    expect(checkIngredient('soy sauce', only('gluten-free')).violations[0]?.message).toMatch(/wheat/);
    expect(checkIngredient('worcestershire sauce', only('vegetarian')).violations[0]?.message).toMatch(/anchovies/);
    expect(checkIngredient('whey', only('dairy-free')).violations[0]?.message).toMatch(/milk/);
    expect(checkIngredient('fish sauce', only('vegan')).violations[0]?.message).toMatch(/fish/);
  });

  it('parmesan for a vegan is reported as dairy first', () => {
    expect(checkIngredient('parmesan', only('vegan')).violations[0]?.message).toBe("skipped — you're vegan");
  });

  it('several diets give several reasons', () => {
    const r = checkIngredient('soy sauce', { diets: ['gluten-free', 'soy-free'], avoid: [] });
    expect(r.violations.map((v) => v.rule).sort()).toEqual(['gluten-free', 'soy-free']);
  });
});

describe('words that look like allergens but are not', () => {
  it.each([
    ['eggplant', 'egg-free'],
    ['butternut squash', 'nut-free'],
    ['nutmeg', 'nut-free'],
    ['coconut milk', 'dairy-free'],
    ['peanut butter', 'dairy-free'],
    ['almond milk', 'dairy-free'],
    ['butter beans', 'dairy-free'],
    ['cream of tartar', 'dairy-free'],
    ['water chestnuts', 'nut-free'],
    ['buckwheat', 'gluten-free'],
    ['rice noodles', 'gluten-free'],
    ['butter lettuce', 'dairy-free'],
  ] as [string, DietId][])('%s is fine for %s', (name, diet) => {
    expect(checkIngredient(name, only(diet)).ok).toBe(true);
  });
});

describe('compound and described names', () => {
  it.each([
    ['2 large free-range eggs, beaten', 'vegan'],
    ['Smoked Bacon Lardons', 'vegetarian'],
    ['grated parmesan cheese', 'vegetarian'],
    ['peanut butter cookies', 'peanut-free'],
    ['chicken noodle soup', 'vegetarian'],
    ['egg fried rice', 'egg-free'],
    ['beef and mushroom pie', 'vegetarian'],
    ['prawn crackers', 'shellfish-free'],
    ['milk chocolate digestives', 'dairy-free'],
    ['tuna mayo', 'egg-free'],
    ['soy sauce (low sodium)', 'gluten-free'],
    ['Lea & Perrins Worcestershire Sauce', 'vegetarian'],
    ['Philadelphia', 'dairy-free'],
    ['Nutella', 'nut-free'],
  ] as [string, DietId][])('%s breaks %s', (name, diet) => {
    expect(checkIngredient(name, only(diet)).ok).toBe(false);
  });

  it('"vegan sausages" is fine for a vegan but unknown for allergies unless known', () => {
    expect(checkIngredient('vegan sausages', only('vegan')).ok).toBe(true);
    expect(checkIngredient('vegan sausages', only('gluten-free')).ok).toBe(false);
  });

  it('a "free-from" claim on an unlisted product is hidden for allergy users (hide, don\'t guess)', () => {
    const r = checkIngredient('dairy-free milk', only('nut-free'));
    expect(r.ok).toBe(false);
    expect(r.violations[0]?.rule).toBe('unknown-with-allergy');
  });

  it('"gluten-free soy sauce" is fine for gluten-free but still soy', () => {
    expect(checkIngredient('gluten-free soy sauce', only('gluten-free')).ok).toBe(true);
    expect(checkIngredient('gluten-free soy sauce', only('soy-free')).ok).toBe(false);
  });
});

describe('free-from claims never make a diet pass (QA B2)', () => {
  it.each([
    ['anchovy-free caesar', 'vegetarian'],
    ['anchovy-free caesar dressing', 'pescatarian'],
    ['vegetarian worcestershire sauce', 'vegetarian'],
    ['vegan fish sauce', 'vegan'],
    ['vegan chocolate cake', 'vegan'],
    ['dairy-free cream cheese', 'dairy-free'],
    ['egg-free brioche', 'egg-free'],
    ['pork-free sausages', 'vegetarian'],
  ] as [string, DietId][])('%s fails %s', (name, diet) => {
    expect(checkIngredient(name, only(diet)).ok).toBe(false);
  });

  it('products our tables list explicitly are fine', () => {
    expect(checkIngredient('vegan cheese', only('vegan')).ok).toBe(true);
    expect(checkIngredient('vegan mayonnaise', only('egg-free')).ok).toBe(true);
    expect(checkIngredient('gluten-free pasta', only('gluten-free')).ok).toBe(true);
    expect(checkIngredient('vegan kimchi', only('shellfish-free')).ok).toBe(true);
  });
});

describe('unknown ingredients', () => {
  it('pass with no diet ticked', () => {
    expect(checkIngredient('dragonfruit', { diets: [], avoid: [] }).ok).toBe(true);
  });

  it.each(['vegetarian', 'vegan', 'pescatarian'] as const)(
    'are hidden for %s too (QA B2: hide what we can\'t verify)',
    (diet) => {
      const r = checkIngredient('dragonfruit', only(diet));
      expect(r.ok).toBe(false);
      expect(r.violations[0]).toMatchObject({ rule: diet, message: expect.stringMatching(/^skipped — we can’t check this one is/) });
    },
  );

  it.each(ALLERGY_DIETS)('fail when %s is ticked (hide, don\'t guess)', (diet) => {
    const r = checkIngredient('mystery sauce', only(diet));
    expect(r.ok).toBe(false);
    expect(r.violations).toEqual([
      expect.objectContaining({ rule: 'unknown-with-allergy', message: expect.stringMatching(/^skipped/) }),
    ]);
  });

  it('regression: names starting with "x" are not cut ("xo sauce" was read as "o sauce")', () => {
    expect(checkIngredient('xo sauce', only('shellfish-free')).ok).toBe(false);
  });

  it('a known food with an unknown word is unknown for allergies', () => {
    expect(checkIngredient('zorblax tomatoes', only('egg-free')).ok).toBe(false);
    expect(checkIngredient('ripe tomatoes', only('egg-free')).ok).toBe(true);
  });
});

describe('hasAllergy', () => {
  it.each(DIET_IDS)('%s', (diet) => {
    expect(hasAllergy(only(diet))).toBe(ALLERGY_DIETS.includes(diet));
  });
  it('none ticked', () => expect(hasAllergy({ diets: [], avoid: [] })).toBe(false));
});

describe('custom "never use" list', () => {
  const avoid = (...items: string[]): DietProfile => ({ diets: [], avoid: items });

  it.each([
    ['cilantro', 'cilantro'],
    ['cilantro', 'fresh coriander'],
    ['coriander', 'cilantro leaves'],
    ['cilantro', 'cilantro lime rice'],
    ['mushrooms', 'shiitake mushrooms'],
    ['mushroom', 'portobello'],
    ['pork', 'bacon'],
    ['pork', 'ham'],
    ['pork', 'lard'],
    ['nuts', 'walnuts'],
    ['nuts', 'peanut butter'],
    ['cheese', 'cheddar'],
    ['cheese', 'parmesan'],
    ['dairy', 'whey'],
    ['shellfish', 'oyster sauce'],
    ['seafood', 'tuna'],
    ['olives', 'kalamata olives'],
    ['onions', 'red onion'],
    ['coconut', 'desiccated coconut'],
    ['sesame', 'sesame oil'],
    ['beef', 'ground beef'],
    ['eggplant', 'aubergine'],
    // Conservative: a never-use word anywhere in the name counts.
    ['onions', 'onion powder'],
    ['milk', 'coconut milk'],
  ])('avoiding %s catches %s', (avoided, name) => {
    const r = checkIngredient(name, avoid(avoided));
    expect(r.ok).toBe(false);
    expect(r.violations[0]?.rule).toBe('avoid');
    expect(r.violations[0]?.message).toContain('never-use');
  });

  it.each([
    ['cilantro', 'ground coriander'],
    ['egg', 'eggplant'],
    ['nuts', 'nutmeg'],
    ['nuts', 'butternut squash'],
    ['pork', 'beef'],
    ['ham', 'hamburger buns'],
  ])('avoiding %s does not catch %s', (avoided, name) => {
    expect(checkIngredient(name, avoid(avoided)).ok).toBe(true);
  });
});

function recipe(ingredients: string[], title = 'Test dish'): Recipe {
  return {
    id: 'test',
    title,
    timeMinutes: 20,
    difficulty: 'easy',
    servings: 2,
    ingredients: ingredients.map((name) => ({ name })),
    steps: ['Cook it.'],
    tags: [],
  };
}

describe('checkRecipe', () => {
  it('passes a safe recipe', () => {
    expect(checkRecipe(recipe(['eggs', 'green onions', 'butter', 'salt']), only('vegetarian')).ok).toBe(true);
  });

  it.each(DIET_IDS)('fails on any hidden ingredient for %s', (diet) => {
    const bad = TABLES[diet].mustFail;
    for (const name of bad) {
      const r = checkRecipe(recipe(['rice', 'onions', name]), only(diet));
      expect(r.ok, `${name} should fail ${diet}`).toBe(false);
    }
  });

  it('checks optional ingredients too (they are shown)', () => {
    const r = checkRecipe(
      { ...recipe(['pasta', 'tomatoes']), ingredients: [{ name: 'pasta' }, { name: 'parmesan', optional: true }] },
      only('vegetarian'),
    );
    expect(r.ok).toBe(false);
  });

  it('checks the title, so "Bacon carbonara" without bacon listed still fails', () => {
    expect(checkRecipe(recipe(['pasta', 'eggs'], 'Bacon carbonara'), only('vegetarian')).ok).toBe(false);
  });

  it('unknown words in a title do not hide a recipe', () => {
    expect(checkRecipe(recipe(['rice', 'eggs'], 'Grandma’s cozy weeknight rice'), only('nut-free')).ok).toBe(true);
  });

  it('unknown ingredient + allergy fails the recipe', () => {
    expect(checkRecipe(recipe(['rice', 'mystery spice blend']), only('peanut-free')).ok).toBe(false);
  });

  describe('foods named only in the steps or summary (QA B1)', () => {
    const withSteps = (ingredients: string[], steps: string[], title = 'Savory Onion Rice', summary?: string): Recipe => ({
      ...recipe(ingredients, title),
      steps,
      ...(summary ? { summary } : {}),
    });

    it('QA repro: fish sauce in a step fails vegetarian', () => {
      const r = checkRecipe(withSteps(['rice', 'onion'], ['Cook the rice.', 'Fry the onion, then stir in 1 tbsp fish sauce.']), only('vegetarian'));
      expect(r.ok).toBe(false);
      expect(r.violations[0]?.message).toMatch(/recipe uses fish sauce/);
    });

    it('QA repro: soy sauce in a step fails gluten-free', () => {
      expect(checkRecipe(withSteps(['eggs', 'green onions'], ['Scramble eggs with a dash of soy sauce.']), only('gluten-free')).ok).toBe(false);
    });

    it.each([
      ['vegetarian', 'Stir in a sheet of gelatin.'],
      ['vegetarian', 'Add a splash of Worcestershire.'],
      ['vegan', 'Finish with a knob of butter.'],
      ['vegan', 'Brush with beaten egg.'],
      ['vegan', 'Drizzle with honey.'],
      ['dairy-free', 'Top with grated parmesan.'],
      ['nut-free', 'Scatter over toasted almonds.'],
      ['peanut-free', 'Fry in peanut oil.'],
      ['egg-free', 'Bind with mayonnaise.'],
      ['shellfish-free', 'Add a teaspoon of shrimp paste.'],
      ['soy-free', 'Season with miso.'],
      ['pescatarian', 'Simmer in chicken stock.'],
      ['gluten-free', 'Serve on toast.'],
      ['gluten-free', 'Coat in breadcrumbs.'],
      ['shellfish-free', 'Serve with kimchi.'],
    ] as [DietId, string][])('%s: "%s" fails', (diet, step) => {
      expect(checkRecipe(withSteps(['rice', 'onions'], ['Cook the rice.', step], 'Rice bowl'), only(diet)).ok).toBe(false);
    });

    it('the summary is checked too', () => {
      expect(checkRecipe(withSteps(['onions', 'water'], ['Cook.'], 'Onion soup', 'Finished with Worcestershire sauce.'), only('vegetarian')).ok).toBe(false);
    });

    it('never-use items in the steps fail, even unknown ones', () => {
      expect(checkRecipe(withSteps(['rice'], ['Garnish with fresh coriander.']), { diets: [], avoid: ['cilantro'] }).ok).toBe(false);
      expect(checkRecipe(withSteps(['rice'], ['Top with durian.']), { diets: [], avoid: ['durian'] }).ok).toBe(false);
    });

    it.each([
      ['vegetarian', ['rice', 'onions', 'vegetable stock'], ['Add the rice and the stock and simmer.'], 'Onion rice'],
      ['vegan', ['pasta', 'coconut milk', 'garlic'], ['Pour in the milk and simmer.'], 'Creamy pasta'],
      ['gluten-free', ['gluten-free pasta', 'tomatoes'], ['Boil the pasta in salted water.', 'Reserve some pasta water.'], 'Tomato pasta'],
      ['gluten-free', ['rice noodles', 'green onions'], ['Soak the noodles.'], 'Noodle bowl'],
      ['gluten-free', ['gluten-free flour', 'eggs', 'milk', 'sugar'], ['Whisk the flour, eggs and milk.', 'Bake the cake for 30 minutes.'], 'Gluten-free sponge cake'],
      ['vegan', ['margarine', 'sugar', 'flour'], ['Cream the margarine and sugar.', 'Fold in the flour.'], 'Shortbread'],
      ['vegan', ['sesame seeds', 'rice'], ['Toast the sesame seeds in a dry pan.'], 'Sesame rice'],
      ['vegetarian', ['onions', 'water'], ['Simmer in a large stock pot.'], 'Onion soup'],
      ['egg-free', ['bell peppers', 'onions'], ['Soften the onion and pepper.'], 'Pepper stew'],
      ['dairy-free', ['cheddar', 'rice'], ['Stir in the cheese.'], 'Cheesy rice'],
      ['vegetarian', ['eggs', 'cheddar'], ['Whisk the egg yolks.', 'Grate the cheese with a cheese grater.'], 'Omelette'],
    ] as [DietId, string[], string[], string][])('%s: steps that refer to listed items are fine (%#)', (diet, ingredients, steps, title) => {
      const r = checkRecipe(withSteps(ingredients, steps, title), only(diet));
      if (diet === 'dairy-free') expect(r.ok).toBe(false); // cheddar itself is dairy: the list fails, not the step
      else expect(r.violations).toEqual([]);
    });

    it('a dish named in the title is the dish; an ingredient named in the title is still checked', () => {
      expect(checkRecipe(withSteps(['noodles', 'green onions'], ['Add the fish sauce.'], 'Vegan fish sauce noodles'), only('vegan')).ok).toBe(false);
    });

    it.each([
      [['gluten-free pasta', 'tomatoes'], 'Creamy tomato pasta', 'gluten-free'],
      [['gluten-free tamari', 'rice', 'eggs'], 'Soy sauce eggs on rice', 'gluten-free'],
      [['vegan cheese', 'pasta'], 'Mac and cheese', 'vegan'],
    ] as [string[], string, DietId][])('title words that refer to listed items are fine: %j / %s', (ingredients, title, diet) => {
      expect(checkRecipe(withSteps(ingredients, ['Cook.'], title), only(diet)).violations).toEqual([]);
    });

    it('conservative: an unlisted meat word in the title fails ("Tofu chicken rice")', () => {
      expect(checkRecipe(withSteps(['tofu', 'rice'], ['Cook.'], 'Tofu "chicken" rice'), only('pescatarian')).ok).toBe(false);
    });

    it('"butter" in the steps never hides behind "butter beans"', () => {
      expect(checkRecipe(withSteps(['butter beans', 'garlic'], ['Fry the garlic in butter.'], 'Garlicky beans'), only('vegan')).ok).toBe(false);
    });
  });

  it('never-use items fail the recipe', () => {
    expect(checkRecipe(recipe(['rice', 'fresh coriander']), { diets: [], avoid: ['cilantro'] }).ok).toBe(false);
  });
});
