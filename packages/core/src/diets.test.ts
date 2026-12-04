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
  // QA B8
  'lardo', 'sobrasada', 'char siu', "'nduja",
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
  // QA B8
  'furikake', 'boquerones', 'garum', 'colatura', 'bottarga', 'mojama',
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
  // QA B8
  'kecap manis', 'romesco', 'furikake', 'char siu sauce',
];
const TREE_NUTS = [
  'almonds', 'ground almonds', 'walnuts', 'pecans', 'cashews', 'pistachios', 'hazelnuts', 'macadamia nuts',
  'brazil nuts', 'pine nuts', 'chestnuts', 'almond milk', 'almond butter', 'almond flour', 'mixed nuts',
];
const HIDDEN_TREE_NUTS = ['pesto', 'marzipan', 'nutella', 'praline', 'frangipane', 'amaretti', 'granola', 'baklava', 'vegan cheese', 'almond extract', 'nougat', 'dukkah', 'gianduja', 'romesco', 'pesto alla trapanese'];
const PEANUTS = ['peanuts', 'peanut butter', 'roasted peanuts', 'groundnuts'];
const HIDDEN_PEANUTS = ['peanut oil', 'groundnut oil', 'satay sauce', 'mixed nuts', 'skippy'];
const SOY = ['tofu', 'silken tofu', 'tempeh', 'edamame', 'soybeans', 'soy milk', 'soya milk'];
const HIDDEN_SOY = [
  'soy sauce', 'tamari', 'miso', 'teriyaki sauce', 'hoisin sauce', 'soy lecithin', 'textured vegetable protein',
  'gochujang', 'oyster sauce', 'chocolate', 'nutella', 'plant-based burger', 'black bean sauce', 'vegan cheese',
  'worcestershire sauce',
  // QA B8
  'kecap manis', 'furikake', 'natto', 'char siu sauce',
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

describe('mixes, condiments and cured foods (QA B8)', () => {
  it.each([
    ['furikake', ['vegetarian', 'vegan', 'soy-free', 'gluten-free']],
    ['boquerones', ['vegetarian', 'vegan']],
    ['dukkah', ['nut-free']],
    ['garum', ['vegetarian', 'vegan']],
    ['colatura di alici', ['vegetarian']],
    ['bottarga', ['vegetarian', 'vegan']],
    ['mojama', ['vegetarian']],
    ['katsuobushi', ['vegetarian']],
    ['bonito flakes', ['vegan']],
    ['dashi', ['vegetarian']],
    ['hondashi', ['vegetarian']],
    ['lardo', ['vegetarian', 'pescatarian']],
    ['pancetta', ['pescatarian']],
    ['speck', ['vegetarian']],
    ['chorizo', ['vegetarian']],
    ['sobrasada', ['vegetarian']],
    ['nduja', ['vegetarian']],
    ["'nduja", ['vegetarian']],
    ['praline', ['nut-free']],
    ['marzipan', ['nut-free']],
    ['frangipane', ['nut-free']],
    ['nougat', ['nut-free', 'vegan']],
    ['gianduja', ['nut-free', 'dairy-free']],
    ['amaretti', ['nut-free']],
    ['pesto alla trapanese', ['nut-free', 'vegetarian']],
    ['romesco', ['nut-free', 'gluten-free']],
    ['satay', ['peanut-free']],
    ['miso', ['soy-free']],
    ['natto', ['soy-free']],
    ['tempeh', ['soy-free']],
    ['kecap manis', ['soy-free', 'gluten-free']],
    ['hoisin', ['soy-free', 'gluten-free']],
    ['char siu', ['vegetarian']],
    ['char siu sauce', ['vegan', 'gluten-free']],
    ['gelatine', ['vegetarian']],
    ['ghee', ['vegan', 'dairy-free']],
    ['paneer', ['dairy-free']],
    ['labneh', ['dairy-free']],
    ['halloumi', ['vegan']],
    ['quark', ['dairy-free']],
    ['schmaltz', ['vegetarian']],
    ['suet', ['vegetarian']],
    ['tallow', ['vegetarian']],
    ['lard', ['vegetarian', 'pescatarian']],
  ] as [string, DietId[]][])('%s fails %j, as an ingredient and in a step', (name, diets) => {
    for (const diet of diets) {
      expect(checkIngredient(name, only(diet)).ok, `${name} / ${diet}`).toBe(false);
      expect(checkRecipe({ ...recipe(['rice']), steps: [`Add the ${name}.`] }, only(diet)).ok, `step ${name} / ${diet}`).toBe(false);
    }
  });

  it.each([
    ["za'atar", ['vegan', 'nut-free', 'gluten-free', 'soy-free']],
    ['tahini', ['vegan', 'nut-free', 'peanut-free', 'gluten-free']],
    ['shichimi togarashi', ['vegan', 'nut-free', 'gluten-free']],
    ['agar agar', ['vegan', 'vegetarian']],
    ['paneer', ['vegetarian']],
    ['halloumi', ['vegetarian']],
    ['ghee', ['vegetarian']],
    ['boquerones', ['pescatarian']],
    ['dukkah', ['vegan', 'peanut-free']],
  ] as [string, DietId[]][])('%s is fine for %j', (name, diets) => {
    for (const diet of diets) {
      expect(checkIngredient(name, only(diet)).ok, `${name} / ${diet}`).toBe(true);
      expect(checkRecipe({ ...recipe(['rice']), steps: [`Add the ${name}.`] }, only(diet)).ok, `step ${name} / ${diet}`).toBe(true);
    }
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
      ['vegetarian', ['rice', 'onions', 'vegetable stock'], ['Add the rice and the vegetable stock and simmer.'], 'Onion rice'],
      ['vegan', ['pasta', 'coconut milk', 'garlic'], ['Pour in the coconut milk and simmer.'], 'Creamy garlic noodles'],
      ['gluten-free', ['gluten-free pasta', 'tomatoes'], ['Boil the gluten-free pasta in salted water.'], 'Tomato gluten-free pasta'],
      ['gluten-free', ['rice noodles', 'green onions'], ['Soak the rice noodles.'], 'Rice noodle bowl'],
      ['gluten-free', ['gluten-free flour', 'eggs', 'milk', 'sugar'], ['Whisk the gluten-free flour, eggs and milk into a batter.', 'Bake the cake for 30 minutes.'], 'Gluten-free sponge cake'],
      ['vegan', ['margarine', 'sugar', 'flour'], ['Cream the margarine and sugar.', 'Fold in the flour.'], 'Shortbread'],
      ['vegan', ['sesame seeds', 'rice'], ['Toast the sesame seeds in a dry pan.'], 'Sesame rice'],
      ['egg-free', ['bell peppers', 'onions'], ['Soften the onion and pepper.'], 'Pepper stew'],
      ['vegetarian', ['eggs', 'cheddar'], ['Whisk the egg yolks.', 'Grate the cheddar.'], 'Omelette'],
    ] as [DietId, string[], string[], string][])('%s: steps naming listed items exactly are fine (%#)', (diet, ingredients, steps, title) => {
      expect(checkRecipe(withSteps(ingredients, steps, title), only(diet)).violations).toEqual([]);
    });

    // QA round 3 (S1/S2): a bare or different name is checked on its own, even
    // if a safe item with a similar name is listed. Safe direction on purpose;
    // the recipe prompt asks the AI to use exact listed names.
    it.each([
      ['vegetarian', ['rice', 'vegetable stock'], 'Add the stock.'],
      ['vegetarian', ['rice', 'vegetable stock'], 'Add the broth.'],
      ['vegetarian', ['rice', 'vegetable stock'], 'Crumble in an oxo cube.'],
      ['vegetarian', ['rice'], 'Stir in a stock pot.'],
      ['dairy-free', ['rice', 'coconut milk'], 'Add the milk.'],
      ['dairy-free', ['rice', 'coconut milk'], 'Add whole milk.'],
      ['dairy-free', ['rice', 'oat milk'], "Add a splash of cow's milk."],
      ['dairy-free', ['bread', 'peanut butter'], 'Add the butter.'],
      ['dairy-free', ['bread', 'peanut butter'], 'Spread with salted butter.'],
      ['vegetarian', ['vegan sausages'], 'Fry the pork sausages.'],
      ['gluten-free', ['rice flour', 'eggs'], 'Add plain flour.'],
      ['gluten-free', ['corn tortillas'], 'Warm the flour tortillas.'],
      ['gluten-free', ['gluten-free soy sauce', 'rice'], 'Add a dash of Kikkoman.'],
      ['egg-free', ['vegan mayonnaise', 'potatoes'], "Stir in Hellmann's."],
      ['soy-free', ['white chocolate'], 'Melt the dark chocolate.'],
      ['vegetarian', ['cheese', 'pasta'], 'Grate over parmesan.'],
      ['vegetarian', ['cheese', 'pasta'], 'Add pecorino romano.'],
      ['vegetarian', ['blue cheese', 'pasta'], 'Crumble in gorgonzola.'],
      ['gluten-free', ['gluten-free pasta'], 'Boil the pasta.'],
      ['vegan', ['vegan cheese', 'pasta'], 'Sprinkle with cheese.'],
    ] as [DietId, string[], string][])('%s: listed %j, step "%s" fails', (diet, ingredients, step) => {
      expect(checkRecipe(withSteps(ingredients, ['Cook.', step], 'Quick dish'), only(diet)).ok).toBe(false);
    });

    it('a dish named in the title is the dish; an ingredient named in the title is still checked', () => {
      expect(checkRecipe(withSteps(['noodles', 'green onions'], ['Add the fish sauce.'], 'Vegan fish sauce noodles'), only('vegan')).ok).toBe(false);
    });

    it.each([
      [['gluten-free pasta', 'tomatoes'], 'Creamy tomato gluten-free pasta', 'gluten-free'],
      [['gluten-free tamari', 'rice', 'eggs'], 'Gluten-free tamari eggs on rice', 'gluten-free'],
      [['vegan cheese', 'pasta'], 'Pasta with vegan cheese', 'vegan'],
    ] as [string[], string, DietId][])('titles that use the listed names are fine: %j / %s', (ingredients, title, diet) => {
      expect(checkRecipe(withSteps(ingredients, ['Cook.'], title), only(diet)).violations).toEqual([]);
    });

    it.each([
      [['gluten-free pasta', 'tomatoes'], 'Creamy tomato pasta', 'gluten-free'],
      [['vegan cheese', 'pasta'], 'Mac and cheese', 'vegan'],
    ] as [string[], string, DietId][])('titles with a bare unsafe word are hidden (safe direction): %j / %s', (ingredients, title, diet) => {
      expect(checkRecipe(withSteps(ingredients, ['Cook.'], title), only(diet)).ok).toBe(false);
    });

    it('conservative: an unlisted meat word in the title fails ("Tofu chicken rice")', () => {
      expect(checkRecipe(withSteps(['tofu', 'rice'], ['Cook.'], 'Tofu "chicken" rice'), only('pescatarian')).ok).toBe(false);
    });

    it('"butter" in the steps never hides behind "butter beans"', () => {
      expect(checkRecipe(withSteps(['butter beans', 'garlic'], ['Fry the garlic in butter.'], 'Garlicky beans'), only('vegan')).ok).toBe(false);
    });
  });

  describe('QA round 3 repros', () => {
    const R = (ingredients: string[], steps: string[], title = 'Quick dish'): Recipe => ({ ...recipe(ingredients, title), steps });

    it.each([
      // S3: a dish named in the title doesn't excuse itself
      ['vegetarian', ['bread rolls', 'passata'], ['Warm the meatballs in the sauce.', 'Fill the rolls.'], 'Meatball subs'],
      ['nut-free', ['pasta'], ['Stir in 3 tbsp jarred pesto.'], 'Pesto pasta'],
      ['vegetarian', ['pasta'], ['Stir in pesto.'], 'Pesto pasta'],
      ['egg-free', ['potatoes'], ['Serve with aioli.'], 'Fries with aioli'],
      ['egg-free', ['potatoes'], ['Stir in mayonnaise.'], 'Potato salad with mayonnaise'],
      ['dairy-free', ['strawberries'], ['Top with ice cream.'], 'Strawberries and ice cream'],
      ['egg-free', ['maple syrup'], ['Toast the brioche.'], 'Brioche French toast'],
      ['peanut-free', ['tofu'], ['Serve with satay sauce.'], 'Tofu with satay sauce'],
      ['vegetarian', ['potatoes'], ['Pour over the gravy.'], 'Mash and gravy'],
      ['egg-free', ['apples'], ['Serve with custard.'], 'Apple crumble with custard'],
      ['gluten-free', ['chickpeas'], ['Serve with naan.'], 'Chickpea curry with naan'],
      ['vegetarian', ['rice'], ['Simmer in stock.'], 'Rice cooked in stock'],
      // S4: tool/verb handling never erases a food
      ['dairy-free', ['strawberries', 'sugar'], ['Whip the cream until soft peaks form.'], 'Quick dish'],
      ['dairy-free', ['pasta'], ['Stir in cream until glossy.'], 'Quick dish'],
      ['gluten-free', ['eggs'], ['Serve the eggs on toast for breakfast.'], 'Quick dish'],
      ['gluten-free', ['avocado'], ['Spread avocado on toast until covered.'], 'Quick dish'],
      ['gluten-free', ['passata'], ['Layer the pasta sheets with sauce.'], 'Quick dish'],
      ['gluten-free', ['cheddar'], ['Top the bread slices with cheddar.'], 'Quick dish'],
      ['dairy-free', ['bread'], ['Lay the cheese slices on top.'], 'Quick dish'],
      ['vegan', ['oats'], ['Warm the milk in a pan.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Stir in a stock pot.'], 'Quick dish'],
      // S5: hyphens and joined words
      ['peanut-free', ['bread'], ['Spread peanut-butter.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Splash in fish-sauce.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Splash in fish‑sauce.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Splash in fishsauce.'], 'Quick dish'],
      ['soy-free', ['rice'], ['Add soy-sauce.'], 'Quick dish'],
      ['gluten-free', ['rice', 'eggs'], ['Add soy-sauce.'], 'Quick dish'],
      ['nut-free', ['rice'], ['Top with pine-nuts.'], 'Quick dish'],
      ['shellfish-free', ['rice'], ['Add shrimp-paste.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Add chicken-stock.'], 'Quick dish'],
      ['shellfish-free', ['rice'], ['Add oyster-sauce.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Add Parmigiano-Reggiano.'], 'Quick dish'],
      // B7: gluten carriers
      ['gluten-free', ['tomatoes', 'onion'], ['Simmer.', 'Thicken with a roux.'], 'Quick dish'],
      ['gluten-free', ['rice', 'eggs'], ['Coat in panko.'], 'Quick dish'],
      ['gluten-free', ['rice', 'eggs'], ['Serve with couscous.'], 'Quick dish'],
      ['gluten-free', ['broccoli'], ['Dip in tempura batter and fry.'], 'Quick dish'],
      ['gluten-free', ['onions'], ['Dip in batter and fry.'], 'Onion rings'],
      ['gluten-free', ['tofu'], ['Toss with seitan.'], 'Quick dish'],
      ['gluten-free', ['tomatoes'], ['Stir in bulgur.'], 'Quick dish'],
      ['gluten-free', ['apples'], ['Top with crumble.'], 'Quick dish'],
      // S6: brands
      ['vegetarian', ['rice'], ['Add a dash of Red Boat.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Add Lea & Perrins.'], 'Quick dish'],
      ['vegetarian', ['rice'], ['Crumble in a Knorr stock cube.'], 'Quick dish'],
      ['vegetarian', ['potatoes'], ['Make up the Bisto.'], 'Quick dish'],
      ['egg-free', ['potatoes'], ['Stir in Best Foods.'], 'Quick dish'],
      ['nut-free', ['bread'], ['Spread with Nutella.'], 'Quick dish'],
      ['gluten-free', ['bread'], ['Spread with Marmite.'], 'Quick dish'],
      ['peanut-free', ['oats'], ["Top with chopped Reese's."], 'Quick dish'],
    ] as [DietId, string[], string[], string][])('%s: %j / %j / %s is hidden', (diet, ingredients, steps, title) => {
      expect(checkRecipe(R(ingredients, steps, title), only(diet)).ok).toBe(false);
    });

    it.each([
      ['gluten-free', ['gluten-free flour', 'eggs', 'milk'], ['Whisk into a batter.', 'Cook the pancakes.'], 'Gluten-free pancakes'],
      ['vegan', ['oats', 'bananas', 'oat milk'], ['Mash the bananas with the oats and oat milk.', 'Bake the cookies.'], 'Vegan banana cookies'],
      ['vegetarian', ['rice', 'onion'], ['Fry the onion.', 'Season with nutmeg.'], 'Quick dish'],
      ['nut-free', ['rice', 'onion'], ['Season with nutmeg.'], 'Quick dish'],
      ['vegan', ['sesame seeds', 'rice'], ['Toast the sesame seeds.'], 'Sesame rice'],
    ] as [DietId, string[], string[], string][])('%s: %j / %j / %s is shown', (diet, ingredients, steps, title) => {
      expect(checkRecipe(R(ingredients, steps, title), only(diet)).violations).toEqual([]);
    });

    it('never-use check handles hyphens too', () => {
      expect(checkRecipe(R(['rice'], ['Add fish-sauce.']), { diets: [], avoid: ['fish sauce'] }).ok).toBe(false);
      expect(checkIngredient('fish-sauce', { diets: [], avoid: ['fish sauce'] }).ok).toBe(false);
    });

    it('hyphenated ingredient names are read as their words', () => {
      expect(checkIngredient('peanut-butter', only('peanut-free')).violations[0]?.rule).toBe('peanut-free');
      expect(checkIngredient('chicken-stock', only('vegetarian')).violations[0]?.message).toMatch(/chicken stock is made from chicken/);
      expect(checkIngredient('free-range eggs', only('vegetarian')).ok).toBe(true);
    });
  });

  it('never-use items fail the recipe', () => {
    expect(checkRecipe(recipe(['rice', 'fresh coriander']), { diets: [], avoid: ['cilantro'] }).ok).toBe(false);
  });
});
