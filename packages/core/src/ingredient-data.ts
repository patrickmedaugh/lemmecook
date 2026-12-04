// The ingredient knowledge base: canonical names, synonyms (regional names,
// brands), "is a kind of" parents, and diet tags — including hidden ones
// (gelatin, whey, fish sauce, Worcestershire, soy sauce has wheat...). Pure data.
//
// Line format inside a block:  [*]canonical | synonym, synonym > parent
//   *        = common item (ranked first in suggestions)
//   parent   = a more general item it can stand in for ("cheddar" > "cheese")
// Plural/singular forms are handled by the lookup, so list each word once.
//
// When unsure what something contains, tag it with everything it often
// contains: a wrongly hidden recipe is an annoyance, a wrongly shown one can
// hurt someone (CLAUDE.md rule 6). See DECISIONS.md for the judgement calls.

/** Diet-relevant contents. */
export type FoodTag =
  | 'meat' // flesh of land animals and birds
  | 'fish'
  | 'shellfish' // crustaceans and molluscs
  | 'animal' // non-flesh animal products vegetarians avoid: gelatin, lard, rennet, meat stock
  | 'dairy'
  | 'egg'
  | 'honey'
  | 'gluten'
  | 'tree-nut'
  | 'peanut'
  | 'soy';

export const FOOD_TAGS: readonly FoodTag[] = [
  'meat', 'fish', 'shellfish', 'animal', 'dairy', 'egg', 'honey', 'gluten', 'tree-nut', 'peanut', 'soy',
];

export interface FoodEntry {
  name: string;
  aka: string[];
  parent?: string;
  tags: FoodTag[];
  /** Extra words a "never use" item can match, e.g. bacon -> "pork". */
  groups: string[];
  /** Why a tag applies when it isn't obvious from the name. */
  notes: Partial<Record<FoodTag, string>>;
  common: boolean;
}

interface BlockOptions {
  tags?: FoodTag[];
  groups?: string[];
  notes?: Partial<Record<FoodTag, string>>;
}

const ENTRIES: FoodEntry[] = [];

function block(options: BlockOptions, lines: string): void {
  for (const raw of lines.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    const common = line.startsWith('*');
    const body = common ? line.slice(1) : line;
    const [left = '', parent] = body.split('>').map((s) => s.trim());
    const [name = '', akaText] = left.split('|').map((s) => s.trim());
    ENTRIES.push({
      name,
      aka: akaText ? akaText.split(',').map((s) => s.trim()).filter(Boolean) : [],
      ...(parent ? { parent } : {}),
      tags: [...(options.tags ?? [])],
      groups: [...(options.groups ?? [])],
      notes: { ...(options.notes ?? {}) },
      common,
    });
  }
}

/** One entry with its own tags/notes (for compound foods). */
function item(line: string, tags: FoodTag[], notes: Partial<Record<FoodTag, string>> = {}, groups: string[] = []): void {
  block({ tags, notes, groups }, line);
}

// ---------------------------------------------------------------------------
// Meat (land animals, birds)
// ---------------------------------------------------------------------------
block({ tags: ['meat'], groups: ['meat', 'beef', 'red meat'] }, `
  *beef | beef meat
  steak | beef steak, sirloin, sirloin steak, ribeye, rib eye, rib-eye, t-bone, filet mignon, flank steak, skirt steak, rump steak, porterhouse, striploin, fillet steak > beef
  *ground beef | minced beef, beef mince, mince, hamburger meat, minced meat, ground meat > beef
  stewing beef | beef chuck, chuck, braising steak, stew meat, diced beef, beef cubes > beef
  brisket | beef brisket > beef
  corned beef > beef
  roast beef > beef
  short ribs | beef short ribs > beef
  oxtail > beef
  veal
  beef jerky | jerky > beef
  pastrami > beef
  bresaola > beef
  burger patties | burgers, burger, hamburger patties, beef patties > ground beef
  beef extract | bovril > beef
`);
block({ tags: ['meat'], groups: ['meat', 'pork', 'pig'] }, `
  *pork
  pork chops > pork
  pork belly > pork
  pork tenderloin | pork loin, pork fillet > pork
  pork shoulder | pork butt, boston butt > pork
  ground pork | minced pork, pork mince > pork
  pulled pork > pork
  spare ribs | pork ribs, baby back ribs, ribs > pork
  *bacon | streaky bacon, back bacon, bacon rashers, rashers, bacon bits, bacon strips > pork
  pancetta > pork
  lardons > bacon
  guanciale > pork
  *ham | gammon, ham hock, deli ham, sliced ham, cooked ham > pork
  prosciutto | parma ham, serrano ham, jamon, jamon serrano > ham
  speck > ham
  chorizo > pork
  salami | salame, genoa salami > pork
  pepperoni > pork
  mortadella > pork
  nduja | 'nduja > pork
  hot dogs | frankfurters, frankfurter, wieners, wiener, franks, hot dog sausages
  spam | luncheon meat > pork
`);
block({ tags: ['meat', 'gluten'], groups: ['meat', 'pork'], notes: { gluten: 'sausages often contain wheat rusk' } }, `
  *sausages | sausage, bangers, pork sausages, breakfast sausage, italian sausage, bratwurst, kielbasa, chipolatas, sausage meat
`);
block({ tags: ['meat'], groups: ['meat', 'lamb', 'red meat'] }, `
  *lamb
  lamb chops | lamb cutlets > lamb
  ground lamb | lamb mince, minced lamb > lamb
  leg of lamb | lamb leg > lamb
  lamb shoulder > lamb
  lamb shanks > lamb
  mutton
  goat | goat meat
`);
block({ tags: ['meat'], groups: ['meat', 'poultry', 'chicken'] }, `
  *chicken | chicken meat
  *chicken breast | chicken breasts, chicken breast fillets, chicken fillets > chicken
  chicken thighs | chicken thigh fillets, boneless chicken thighs > chicken
  chicken wings | wings > chicken
  chicken drumsticks | drumsticks, chicken legs > chicken
  whole chicken > chicken
  ground chicken | chicken mince, minced chicken > chicken
  rotisserie chicken | roast chicken, cooked chicken > chicken
  chicken livers | chicken liver
  chicken nuggets > chicken
`);
block({ tags: ['meat'], groups: ['meat', 'poultry'] }, `
  *turkey
  ground turkey | turkey mince, minced turkey > turkey
  turkey breast > turkey
  turkey bacon > turkey
  duck
  duck breast > duck
  goose
  quail
  foie gras
`);
block({ tags: ['meat'], groups: ['meat'] }, `
  venison
  rabbit
  bison | buffalo meat
  liver | calf liver, lamb liver, pig liver
  kidneys
  bone marrow
  game | game meat
  pheasant
  meat
  meatloaf
  black pudding | blood sausage, morcilla, boudin noir
  deli meat | cold cuts, lunch meat, sliced meat
`);
item('meatballs', ['meat', 'gluten', 'egg', 'dairy'], {
  gluten: 'meatballs usually contain breadcrumbs',
  egg: 'meatballs usually contain egg',
  dairy: 'meatballs often contain cheese or milk',
}, ['meat']);

// Non-flesh animal products vegetarians avoid
item('gelatin | gelatine, gelatin powder, gelatin sheets, leaf gelatin, gelatine leaves, powdered gelatin', ['animal'], {
  animal: 'gelatin is made from animal bones and skin',
});
item('jello | jell-o, jelly crystals, gelatin dessert', ['animal'], { animal: 'jelly desserts are set with gelatin' });
item('jelly', ['animal'], { animal: 'jelly (as in jelly dessert) is usually set with gelatin' });
item('marshmallows', ['animal'], { animal: 'marshmallows are usually made with gelatin' });
item('gummy bears | gummies, gummy sweets, jelly babies, wine gums', ['animal'], { animal: 'gummy sweets are usually made with gelatin' });
item('lard | pork fat', ['animal'], { animal: 'lard is pork fat' }, ['pork']);
item('suet | beef suet', ['animal'], { animal: 'suet is beef fat' }, ['beef']);
item('tallow | beef tallow, beef dripping, dripping', ['animal'], { animal: 'tallow is beef fat' }, ['beef']);
item('duck fat | goose fat', ['animal'], { animal: 'made from duck or goose' });
item('schmaltz | chicken fat', ['animal'], { animal: 'made from chicken' }, ['chicken']);
item('rennet | animal rennet', ['animal'], { animal: 'rennet comes from calves’ stomachs' });
item('chicken stock | chicken broth, chicken bouillon, chicken stock cube, chicken stock cubes', ['animal', 'gluten'], {
  animal: 'chicken stock is made from chicken',
  gluten: 'stock cubes and ready-made stock often contain wheat',
}, ['chicken']);
item('beef stock | beef broth, beef bouillon, beef stock cube, beef consomme, consomme', ['animal', 'gluten'], {
  animal: 'beef stock is made from beef',
  gluten: 'stock cubes and ready-made stock often contain wheat',
}, ['beef']);
item('bone broth', ['animal'], { animal: 'bone broth is made from animal bones' });
item('stock | broth, stock pot, stock pots, bouillon, better than bouillon, swanson, swanson broth, knorr stock pot', ['animal', 'gluten', 'dairy'], {
  animal: 'stock is often made from meat; ask for vegetable stock',
  gluten: 'stock cubes often contain wheat',
  dairy: 'stock cubes often contain milk',
});
item('stock cubes | stock cube, bouillon cubes, bouillon cube, oxo, oxo cube, knorr stock cube, knorr, maggi cube, maggi stock cube', ['animal', 'gluten', 'dairy'], {
  animal: 'stock cubes are often made from meat',
  gluten: 'stock cubes often contain wheat',
  dairy: 'stock cubes often contain milk',
});
item('vegetable stock cubes | vegetable stock cube, vegetable bouillon cube, vegetable bouillon, veggie stock cube', ['gluten', 'dairy'], {
  gluten: 'stock cubes often contain wheat',
  dairy: 'stock cubes often contain milk',
});
item('*vegetable stock | vegetable broth, veggie stock, veg stock, veggie broth', []);
item('gravy | gravy granules, bisto, bisto gravy, gravy mix', ['animal', 'gluten'], {
  animal: 'gravy is usually made from meat juices',
  gluten: 'gravy is usually thickened with wheat flour',
});

// ---------------------------------------------------------------------------
// Fish
// ---------------------------------------------------------------------------
block({ tags: ['fish'], groups: ['fish', 'seafood'] }, `
  *fish | fish fillets, white fish
  *salmon | salmon fillets, salmon fillet > fish
  smoked salmon | lox > salmon
  *tuna | canned tuna, tinned tuna, tuna fish, tuna steak, ahi tuna > fish
  cod | cod fillets > white fish
  haddock > white fish
  halibut > white fish
  pollock | pollack, alaska pollock > white fish
  tilapia > white fish
  hake > white fish
  sea bass | branzino, seabass, bass > fish
  snapper | red snapper > fish
  trout > fish
  mackerel > fish
  sardines > fish
  *anchovies | anchovy fillets, anchovy, anchovy paste > fish
  herring | kippers, rollmops > fish
  sole | lemon sole, dover sole > white fish
  plaice > white fish
  swordfish > fish
  catfish > fish
  monkfish > fish
  mahi mahi | mahi-mahi > fish
  eel > fish
  caviar | fish roe, roe, salmon roe > fish
  bonito flakes | katsuobushi, bonito
  fish stock | fish broth
  dashi | dashi stock, hondashi
`);
item('fish sauce | nam pla, nuoc mam, patis, red boat, red boat fish sauce, three crabs, squid brand, squid brand fish sauce, tiparos, megachef fish sauce', ['fish'], { fish: 'fish sauce is made from fermented fish' }, ['fish']);
item('worcestershire sauce | worcester sauce, worcestershire, lea and perrins', ['fish', 'gluten', 'soy'], {
  fish: 'Worcestershire sauce contains anchovies',
  gluten: 'Worcestershire sauce often contains malt vinegar (barley)',
  soy: 'some Worcestershire sauces contain soy',
}, ['fish']);
item('caesar dressing', ['fish', 'egg', 'dairy', 'animal'], {
  fish: 'Caesar dressing contains anchovies',
  egg: 'Caesar dressing contains egg',
  dairy: 'Caesar dressing contains Parmesan',
  animal: 'Caesar dressing contains Parmesan, made with animal rennet',
}, ['fish']);
item('fish sticks | fish fingers', ['fish', 'gluten'], { gluten: 'fish fingers are coated in breadcrumbs' }, ['fish']);
item('imitation crab | surimi, crab sticks, seafood sticks, crabsticks', ['fish', 'shellfish', 'gluten', 'egg'], {
  shellfish: 'imitation crab often contains crab extract',
  gluten: 'imitation crab usually contains wheat starch',
  egg: 'imitation crab usually contains egg white',
}, ['fish']);

// ---------------------------------------------------------------------------
// Shellfish (crustaceans and molluscs)
// ---------------------------------------------------------------------------
block({ tags: ['shellfish'], groups: ['shellfish', 'seafood', 'crustacean'] }, `
  *shrimp | prawns, king prawns, tiger prawns, jumbo shrimp, prawn > shellfish
  dried shrimp > shrimp
  crab | crab meat, crabmeat, crab claws > shellfish
  lobster | lobster tail > shellfish
  crayfish | crawfish > shellfish
  langoustines | scampi, langoustine > shellfish
  shellfish | seafood mix, mixed seafood, seafood
`);
block({ tags: ['shellfish'], groups: ['shellfish', 'seafood', 'mollusc'] }, `
  scallops > shellfish
  mussels > shellfish
  clams | clam, vongole > shellfish
  oysters > shellfish
  squid | calamari > shellfish
  octopus > shellfish
  cuttlefish > shellfish
  cockles > shellfish
  whelks > shellfish
  snails | escargot
`);
item('shrimp paste | belacan, terasi, kapi', ['shellfish'], { shellfish: 'shrimp paste is made from shrimp' }, ['shellfish']);
item('oyster sauce', ['shellfish', 'gluten', 'soy'], {
  shellfish: 'oyster sauce is made from oysters',
  gluten: 'oyster sauce often contains wheat',
  soy: 'oyster sauce often contains soy',
}, ['shellfish']);
item('xo sauce', ['shellfish', 'fish', 'meat'], { shellfish: 'XO sauce contains dried shrimp and scallops' }, ['shellfish']);
item('thai curry paste | red curry paste, green curry paste, yellow curry paste, massaman curry paste, panang curry paste, curry paste', ['shellfish', 'fish'], {
  shellfish: 'Thai curry paste usually contains shrimp paste',
  fish: 'Thai curry paste often contains fish sauce',
});

// ---------------------------------------------------------------------------
// Dairy
// ---------------------------------------------------------------------------
block({ tags: ['dairy'], groups: ['dairy', 'milk'] }, `
  *milk | whole milk, cow's milk, cows milk, skim milk, skimmed milk, semi-skimmed milk, 2% milk, low-fat milk, full-fat milk, dairy milk, fresh milk
  buttermilk
  *butter | unsalted butter, salted butter, butter block, lurpak, kerrygold, anchor butter, dairy butter, brown butter, beurre noisette
  ghee | clarified butter
  *cream | heavy cream, double cream, single cream, whipping cream, light cream, heavy whipping cream, thickened cream, pouring cream, fresh cream
  whipped cream | squirty cream, cool whip > cream
  *sour cream | soured cream
  creme fraiche
  half and half > cream
  *cream cheese | philadelphia, philly, soft cheese, neufchatel, boursin, laughing cow
  *cheese | cheese slices, grated cheese, shredded cheese
  *cheddar | cheddar cheese, sharp cheddar, mature cheddar, mild cheddar > cheese
  *mozzarella | mozzarella cheese, fresh mozzarella, buffalo mozzarella, mozzarella balls > cheese
  feta | feta cheese > cheese
  goat cheese | goats cheese, goat's cheese, chevre > cheese
  ricotta | ricotta cheese > cheese
  mascarpone > cheese
  cottage cheese > cheese
  halloumi > cheese
  paneer > cheese
  brie > cheese
  camembert > cheese
  blue cheese | stilton, danish blue, roquefort > cheese
  swiss cheese | swiss > cheese
  monterey jack | jack cheese, pepper jack > cheese
  colby > cheese
  provolone > cheese
  gouda > cheese
  edam > cheese
  havarti > cheese
  american cheese | kraft singles, processed cheese, cheese singles, velveeta > cheese
  queso fresco > cheese
  cotija > cheese
  burrata > cheese
  string cheese > cheese
  cheese sauce > cheese
  alfredo sauce
  *yogurt | yoghurt, plain yogurt, natural yogurt, yogurt plain
  greek yogurt | greek yoghurt, greek-style yogurt > yogurt
  kefir
  labneh
  evaporated milk > milk
  condensed milk | sweetened condensed milk > milk
  milk powder | powdered milk, dried milk, dry milk > milk
  white chocolate
  milk chocolate
  tzatziki
  quark
  skyr
  dulce de leche
  ranch dressing
  queso | queso dip
`);
item('whey | whey protein, whey powder', ['dairy'], { dairy: 'whey comes from milk' }, ['dairy', 'milk']);
item('casein | caseinate, sodium caseinate, calcium caseinate', ['dairy'], { dairy: 'casein comes from milk' }, ['dairy', 'milk']);
item('lactose', ['dairy'], { dairy: 'lactose is milk sugar' }, ['dairy', 'milk']);
// Cheeses traditionally made with animal rennet (see DECISIONS.md)
block({
  tags: ['dairy', 'animal'],
  groups: ['dairy', 'cheese'],
  notes: { animal: 'traditionally made with animal rennet' },
}, `
  *parmesan | parmigiano reggiano, parmigiano-reggiano, parmigiano, parmesan cheese, grana padano > cheese
  pecorino | pecorino romano, romano cheese > cheese
  gruyere | gruyere cheese, comte > cheese
  emmental | emmenthal, emmentaler > cheese
  gorgonzola > blue cheese
  manchego > cheese
`);
item('pesto | basil pesto, pesto sauce, pesto genovese, pesto alla trapanese, trapanese pesto, pesto rosso, red pesto, sun-dried tomato pesto', ['dairy', 'tree-nut', 'animal'], {
  dairy: 'pesto contains cheese',
  'tree-nut': 'pesto contains pine nuts (sometimes other nuts)',
  animal: 'pesto contains Parmesan, made with animal rennet',
});
item('chocolate | dark chocolate, chocolate bar, baking chocolate, plain chocolate, semi-sweet chocolate, bittersweet chocolate, hershey\'s, hersheys, lindt, ghirardelli, toblerone, cadbury, dairy milk chocolate', ['dairy', 'soy'], {
  dairy: 'chocolate often contains milk',
  soy: 'chocolate often contains soy lecithin',
});
item('dairy-free chocolate | vegan chocolate, dairy-free chocolate chips, vegan chocolate chips', ['soy'], { soy: 'chocolate often contains soy lecithin' });
item('chocolate chips | chocolate chunks, choc chips', ['dairy', 'soy'], {
  dairy: 'chocolate chips often contain milk',
  soy: 'chocolate chips often contain soy lecithin',
});
item('ice cream', ['dairy', 'egg'], { egg: 'ice cream often contains egg' });
item('custard', ['dairy', 'egg'], { egg: 'custard is made with egg' });
item('bechamel | white sauce, bechamel sauce', ['dairy', 'gluten'], { gluten: 'white sauce is thickened with flour' });
item('hollandaise | hollandaise sauce', ['egg', 'dairy'], { egg: 'hollandaise is made with egg yolk' });
item('caramel | caramel sauce, toffee, butterscotch', ['dairy'], { dairy: 'caramel and toffee usually contain butter or cream' });

// ---------------------------------------------------------------------------
// Eggs
// ---------------------------------------------------------------------------
block({ tags: ['egg'], groups: ['egg', 'eggs'] }, `
  *eggs | egg, large eggs, free-range eggs, hen eggs, chicken eggs, medium eggs, whole eggs
  egg whites | egg white > eggs
  egg yolks | egg yolk > eggs
  quail eggs
  hard-boiled eggs | boiled eggs, hard boiled eggs > eggs
  meringue
`);
item('*mayonnaise | mayo, hellmanns, hellmann\'s, best foods, duke\'s, dukes mayonnaise, miracle whip, kewpie, regular mayonnaise', ['egg'], { egg: 'mayonnaise is made with egg' });
item('aioli', ['egg'], { egg: 'aioli is made with egg' });
item('tartar sauce | tartare sauce', ['egg'], { egg: 'tartar sauce is made with mayonnaise (egg)' });
item('egg noodles', ['egg', 'gluten'], {}, ['noodles']);
item('tortellini | ravioli, filled pasta', ['gluten', 'egg', 'dairy'], {
  egg: 'filled pasta is usually made with egg',
  dairy: 'filled pasta usually contains cheese',
});
item('fresh pasta | egg pasta', ['egg', 'gluten'], { egg: 'fresh pasta is usually made with egg' });
item('quorn | mycoprotein, quorn mince, quorn pieces', ['egg', 'gluten'], {
  egg: 'most Quorn products contain egg',
  gluten: 'many Quorn products contain wheat',
});


// Hidden animal products (QA B2). Made from animals or insects; vegetarians
// and vegans avoid them, so they're tagged 'animal' (and fish where it is fish).
item('isinglass', ['animal', 'fish'], { animal: 'isinglass is made from fish bladders', fish: 'isinglass is made from fish' });
item('carmine | cochineal, carminic acid, e120, natural red 4, crimson lake', ['animal'], { animal: 'carmine (cochineal) is made from insects' });
item('bone char sugar | bone char', ['animal'], { animal: 'bone char is made from animal bones' });
item('shellac | confectioner\'s glaze, confectioners glaze, e904', ['animal'], { animal: 'shellac is made by insects' });
item('l-cysteine | cysteine, e920', ['animal'], { animal: 'L-cysteine is often made from feathers or hair' });
item('collagen | collagen powder, collagen peptides', ['animal'], { animal: 'collagen is made from animal skin and bones' });
item('fish oil | cod liver oil, omega-3 fish oil', ['fish'], { fish: 'fish oil is made from fish' }, ['fish']);
item('castoreum', ['animal'], { animal: 'castoreum comes from beavers' });
item('pepsin', ['animal'], { animal: 'pepsin comes from pig stomachs' });
item('bee pollen | beeswax', ['honey'], { honey: 'made by bees' });
item('kimchi | kimchee, napa cabbage kimchi', ['shellfish', 'fish'], {
  shellfish: 'kimchi is traditionally made with salted shrimp',
  fish: 'kimchi is usually made with fish sauce',
});
item('vegan kimchi', []);
item('duck eggs | goose eggs', ['egg'], {}, ['egg', 'eggs']);

// ---------------------------------------------------------------------------
// Honey (vegan only)
// ---------------------------------------------------------------------------
block({ tags: ['honey'], groups: ['honey'] }, `
  *honey | raw honey, runny honey, manuka honey
  royal jelly
  honeycomb
`);

// ---------------------------------------------------------------------------
// Gluten (wheat, barley, rye, and things made from them)
// ---------------------------------------------------------------------------
block({ tags: ['gluten'], groups: ['gluten', 'wheat'] }, `
  wheat
  *flour | all-purpose flour, plain flour, white flour, wheat flour, ap flour, all purpose flour
  bread flour | strong flour, strong white flour > flour
  self-raising flour | self-raising
  whole wheat flour | wholemeal flour, whole-wheat flour, wholewheat flour
  cake flour > flour
  pastry flour > flour
  semolina | durum wheat, durum wheat semolina
  spelt | spelt flour
  farro | emmer
  freekeh
  bulgur | bulgur wheat, bulgar, cracked wheat
  *couscous | pearl couscous, israeli couscous
  seitan | wheat gluten, vital wheat gluten
  wheat germ
  wheat bran | bran
  *bread | white bread, sandwich bread, loaf, sliced bread, toast, bread slices
  whole wheat bread | wholemeal bread, brown bread, wholegrain bread, multigrain bread > bread
  sourdough | sourdough bread > bread
  baguette | french bread, french stick > bread
  ciabatta > bread
  focaccia > bread
  pita | pitta, pita bread, pitta bread, pittas > bread
  naan | naan bread > bread
  bread rolls | rolls, dinner rolls, buns, burger buns, hot dog buns, bagels, bagel, english muffins, crumpets > bread
  *tortillas | flour tortillas, wraps, tortilla wraps, burrito wraps
  breadcrumbs | bread crumbs, panko, panko breadcrumbs
  croutons
  crackers | ritz, water crackers, cream crackers, saltines
  *pasta | dried pasta, dry pasta
  *spaghetti > pasta
  penne > pasta
  macaroni | elbow macaroni > pasta
  fusilli | rotini > pasta
  linguine > pasta
  fettuccine | fettucine > pasta
  rigatoni > pasta
  farfalle | bow tie pasta > pasta
  tagliatelle > pasta
  pappardelle > pasta
  orzo | risoni > pasta
  conchiglie | pasta shells, shells > pasta
  lasagne sheets | lasagna noodles, lasagna sheets, lasagne, lasagna > pasta
  orecchiette > pasta
  angel hair | capellini > pasta
  bucatini > pasta
  *noodles
  ramen noodles | ramen, instant noodles > noodles
  udon | udon noodles > noodles
  soba | soba noodles > noodles
  lo mein noodles | chow mein noodles > noodles
  gnocchi
  dumpling wrappers | wonton wrappers, gyoza wrappers, dumpling skins
  pizza dough | pizza base, pizza crust
  pie crust | pastry, shortcrust pastry, pie dough, pastry case
  filo pastry | filo, phyllo, phyllo pastry, phyllo dough
  pretzels
  cereal | breakfast cereal, cornflakes, corn flakes, cheerios, weetabix, bran flakes
  malt vinegar
  malt | malt extract, barley malt, malted barley, malt syrup
  *barley | pearl barley
  rye | rye flour
  rye bread | pumpernickel > bread
  beer | ale, lager, stout, ipa
  stuffing | stuffing mix
  yeast extract | marmite, vegemite
  batter mix | pancake batter mix, bisquick
  matzo | matzah, matzo meal, matzo crackers
  farina | cream of wheat
  kamut | khorasan wheat
  einkorn
  triticale
  wheat berries
  graham flour
  wafers | ice cream wafers, wafer
  bao buns | bao, steamed buns
  rice krispies | rice bubbles
  pringles
  pancake mix
  taco shells | hard taco shells
`);
item('oats | rolled oats, porridge oats, oatmeal, old-fashioned oats, quick oats, steel-cut oats, porridge, jumbo oats, oat flakes', ['gluten'], {
  gluten: 'oats are often mixed with wheat unless labelled gluten-free',
});
item('oat milk | oatly', ['gluten'], { gluten: 'oat milk is not gluten-free unless labelled so' });
item('granola | muesli', ['gluten', 'tree-nut'], {
  gluten: 'granola usually contains oats or wheat',
  'tree-nut': 'granola often contains nuts',
});
item('puff pastry', ['gluten', 'dairy'], { dairy: 'puff pastry usually contains butter' });
item('brioche', ['gluten', 'egg', 'dairy'], { egg: 'brioche contains egg', dairy: 'brioche contains butter and milk' });
item('challah', ['gluten', 'egg'], { egg: 'challah contains egg' });
item('croissants | croissant, pain au chocolat', ['gluten', 'dairy', 'egg'], { dairy: 'croissants contain butter', egg: 'croissants are glazed with egg' });
item('cookies | biscuits, oreos, digestive biscuits, graham crackers', ['gluten', 'dairy', 'egg', 'soy'], {
  dairy: 'cookies often contain butter or milk',
  egg: 'cookies often contain egg',
  soy: 'cookies often contain soy',
});
item('cake | sponge cake, sponge', ['gluten', 'dairy', 'egg'], { dairy: 'cake usually contains butter or milk', egg: 'cake usually contains egg' });
item('ladyfingers | savoiardi, sponge fingers', ['gluten', 'egg'], { egg: 'ladyfingers contain egg' });
item('pancakes | crepes, waffles', ['gluten', 'dairy', 'egg'], { dairy: 'pancakes usually contain milk', egg: 'pancakes usually contain egg' });
item('soy sauce | shoyu, light soy sauce, dark soy sauce, soya sauce, kikkoman, kikkoman soy sauce, lee kum kee soy sauce, pearl river bridge, regular soy sauce', ['soy', 'gluten'], {
  gluten: 'soy sauce is made with wheat',
}, ['soy']);
item('gluten-free soy sauce | gluten-free tamari, tamari gluten-free, gluten-free soya sauce', ['soy'], {}, ['soy']);
item('tamari', ['soy', 'gluten'], { gluten: 'some tamari contains wheat unless labelled gluten-free' }, ['soy']);
item('teriyaki sauce | teriyaki', ['soy', 'gluten'], { gluten: 'teriyaki sauce is made with soy sauce (wheat)' }, ['soy']);
item('hoisin sauce | hoisin', ['soy', 'gluten'], { gluten: 'hoisin sauce often contains wheat' }, ['soy']);
item('black bean sauce', ['soy', 'gluten'], { gluten: 'black bean sauce often contains wheat' }, ['soy']);
item('miso | miso paste, white miso, red miso', ['soy', 'gluten'], { gluten: 'some miso is made with barley' }, ['soy']);
item('gochujang', ['soy', 'gluten'], { gluten: 'gochujang usually contains wheat' }, ['soy']);
item('doenjang | soybean paste', ['soy', 'gluten'], { gluten: 'doenjang often contains wheat' }, ['soy']);
item('ponzu', ['soy', 'gluten', 'fish'], { gluten: 'ponzu is made with soy sauce (wheat)', fish: 'ponzu often contains bonito (fish)' }, ['soy']);
item('maggi | maggi seasoning, seasoning sauce', ['soy', 'gluten'], { gluten: 'Maggi seasoning contains wheat' }, ['soy']);
item('barbecue sauce | bbq sauce', ['gluten', 'fish'], {
  gluten: 'barbecue sauce often contains malt vinegar or wheat',
  fish: 'barbecue sauce often contains Worcestershire sauce (anchovies)',
});
item('steak sauce | brown sauce, hp sauce, a1 sauce', ['gluten', 'fish'], {
  gluten: 'brown sauce often contains malt vinegar',
  fish: 'steak sauce often contains anchovies',
});
item('taco seasoning | fajita seasoning, taco seasoning mix', ['gluten'], { gluten: 'seasoning mixes often contain wheat flour' });


// Gluten carriers that show up in steps (QA B7). Mixtures and baked goods
// also get what they usually contain.
item('dumplings | wontons, gyoza, potstickers, dim sum, dumpling', ['gluten', 'meat', 'shellfish', 'egg'], {
  meat: 'dumplings are often filled with pork',
  shellfish: 'dumplings are often filled with shrimp',
  egg: 'dumpling dough or filling often contains egg',
});
item('roux | white roux, blonde roux, brown roux', ['gluten', 'dairy'], { gluten: 'roux is made with wheat flour', dairy: 'roux is usually made with butter' });
item('batter | pancake batter, tempura, tempura batter, beer batter', ['gluten', 'egg', 'dairy'], {
  gluten: 'batter is usually made with wheat flour',
  egg: 'batter often contains egg',
  dairy: 'batter often contains milk',
});
item('dough | bread dough, pastry dough', ['gluten'], { gluten: 'dough is usually made with wheat flour' });
item('crumble | crumble topping', ['gluten', 'dairy'], { gluten: 'crumble topping is made with flour', dairy: 'crumble topping is made with butter' });
item('scones', ['gluten', 'dairy', 'egg'], { dairy: 'scones contain butter and milk', egg: 'scones often contain egg' });
item('muffins', ['gluten', 'dairy', 'egg'], { dairy: 'muffins usually contain milk or butter', egg: 'muffins usually contain egg' });
item('pizza | pizzas', ['gluten', 'dairy'], { dairy: 'pizza usually has cheese' });
// Brand-name sweets and snacks (QA S6).
item("reese's | reeses, reese's peanut butter cups, peanut butter cups", ['peanut', 'dairy', 'soy'], {}, ['nuts']);
item('snickers', ['peanut', 'dairy', 'soy', 'egg'], {}, ['nuts']);
item("m&m's | m and m's, m&ms, m and ms", ['dairy', 'soy', 'peanut'], { peanut: "M&M's may contain peanuts" });
item('kit kat | kitkat', ['gluten', 'dairy', 'soy'], {});
item('knox gelatin | knox', ['animal'], { animal: 'gelatin is made from animal bones and skin' });
item('gardein | morningstar, morningstar farms, tofurky', ['soy', 'gluten', 'egg'], { egg: 'some of these products contain egg' });


// Mixes, condiments and cured foods with hidden animal or allergen content (QA B8).
item('furikake', ['fish', 'soy', 'gluten'], {
  fish: 'furikake usually contains bonito (fish)',
  soy: 'furikake often contains soy sauce',
  gluten: 'furikake often contains soy sauce made with wheat',
}, ['fish']);
item('boquerones | marinated anchovies, white anchovies', ['fish'], { fish: 'boquerones are anchovies' }, ['fish']);
item('garum | colatura, colatura di alici', ['fish'], { fish: 'garum and colatura are fermented fish sauces' }, ['fish']);
item('bottarga | mojama', ['fish'], { fish: 'bottarga and mojama are cured fish' }, ['fish']);
item('lardo', ['meat', 'animal'], { meat: 'lardo is cured pork fat' }, ['pork', 'meat']);
item('sobrasada | sobrassada', ['meat'], { meat: 'sobrasada is a pork sausage' }, ['pork', 'meat']);
item('dukkah | duqqa, dukka', ['tree-nut'], { 'tree-nut': 'dukkah is made with hazelnuts or other nuts' }, ['nuts']);
item('gianduja | gianduia', ['tree-nut', 'dairy', 'soy'], {
  'tree-nut': 'gianduja is made with hazelnuts',
  dairy: 'gianduja often contains milk',
  soy: 'gianduja often contains soy lecithin',
}, ['nuts']);
item('romesco | romesco sauce', ['tree-nut', 'gluten'], {
  'tree-nut': 'romesco is made with almonds or hazelnuts',
  gluten: 'romesco is usually thickened with bread',
}, ['nuts']);
item('kecap manis | sweet soy sauce, ketjap manis', ['soy', 'gluten'], { gluten: 'kecap manis is usually made with wheat' }, ['soy']);
item('char siu | char siu pork, chinese bbq pork, chinese barbecue pork', ['meat'], {}, ['pork', 'meat']);
item('char siu sauce', ['soy', 'gluten', 'honey'], {
  soy: 'char siu sauce is made with soy sauce',
  gluten: 'char siu sauce usually contains wheat',
  honey: 'char siu sauce often contains honey',
});
item('shichimi togarashi | shichimi, togarashi, japanese seven spice', []);

// ---------------------------------------------------------------------------
// Tree nuts and peanuts
// ---------------------------------------------------------------------------
block({ tags: ['tree-nut'], groups: ['nuts', 'nut', 'tree nuts', 'tree nut'] }, `
  *almonds | flaked almonds, sliced almonds, slivered almonds, ground almonds, whole almonds, blanched almonds
  walnuts | walnut halves
  pecans
  cashews | cashew nuts
  pistachios
  hazelnuts | filberts, cobnuts
  macadamia nuts | macadamias
  brazil nuts
  pine nuts | pignoli, pinoli, pine kernels
  chestnuts
  almond milk
  almond butter
  almond flour | almond meal
  cashew butter
  cashew milk
  marzipan | almond paste
  praline
  amaretti
  walnut oil
  hazelnut oil
  almond extract | almond essence
  frangipane
`);
item('nutella | hazelnut spread, chocolate hazelnut spread, ferrero rocher, kinder bueno', ['tree-nut', 'dairy', 'soy'], { dairy: 'Nutella contains milk', soy: 'Nutella contains soy lecithin' }, ['nuts']);
item('nuts | mixed nuts, nut mix, trail mix', ['tree-nut', 'peanut'], { peanut: 'mixed nuts often include peanuts' }, ['nuts', 'nut']);
item('nougat', ['tree-nut', 'egg', 'honey'], {}, ['nuts']);
item('baklava', ['tree-nut', 'gluten', 'dairy', 'honey'], {}, ['nuts']);
item('vegan cheese | dairy-free cheese, plant-based cheese, cashew cheese, daiya, violife, follow your heart', ['tree-nut', 'soy'], {
  'tree-nut': 'vegan cheese is often made from cashews',
  soy: 'vegan cheese often contains soy',
});
block({ tags: ['peanut'], groups: ['peanuts', 'peanut', 'nuts', 'nut'] }, `
  *peanuts | groundnuts, monkey nuts, roasted peanuts, salted peanuts
  *peanut butter | crunchy peanut butter, smooth peanut butter, skippy, jif
  peanut oil | groundnut oil, arachis oil
  satay sauce | peanut sauce, satay
  peanut flour
`);

// ---------------------------------------------------------------------------
// Soy
// ---------------------------------------------------------------------------
block({ tags: ['soy'], groups: ['soy', 'soya'] }, `
  soybeans | soya beans, soy beans
  edamame | edamame beans
  *tofu | firm tofu, silken tofu, extra-firm tofu, bean curd, smoked tofu
  tempeh
  soy milk | soya milk, alpro soy, silk soy milk
  textured vegetable protein | tvp, soy mince, soya mince, soy chunks
  soybean oil | soy oil, soya oil
  soy lecithin | lecithin, soya lecithin
  natto
  yuba | tofu skin
  soy yogurt | soya yogurt
  impossible burger | impossible meat
`);
item('plant-based burger | veggie burger, vegan burger, beyond burger, beyond meat, vegan mince, plant-based mince, veggie mince', ['soy', 'gluten'], {
  soy: 'plant-based burgers often contain soy',
  gluten: 'plant-based burgers often contain wheat',
});
item('vegan sausages | veggie sausages, vegetarian sausages, plant-based sausages', ['soy', 'gluten'], {
  soy: 'veggie sausages often contain soy',
  gluten: 'veggie sausages often contain wheat',
});

// ---------------------------------------------------------------------------
// No diet tags: vegetables, fruit, grains, legumes, herbs, spices, pantry.
// ---------------------------------------------------------------------------
block({ groups: ['vegetable', 'vegetables'] }, `
  *onions | onion, brown onion, yellow onion, white onion, cooking onion
  red onion | red onions, purple onion > onions
  *green onions | green onion, scallions, scallion, spring onions, spring onion, salad onions
  shallots | eschalots, french shallots > onions
  leeks
  chives
  *garlic | garlic cloves, garlic clove, clove of garlic, cloves of garlic, garlic bulb, head of garlic
  garlic powder | granulated garlic
  onion powder
  ginger | ginger root, fresh ginger, root ginger
  *tomatoes | tomato, vine tomatoes, beef tomatoes, roma tomatoes, plum tomatoes, beefsteak tomatoes
  cherry tomatoes | grape tomatoes > tomatoes
  canned tomatoes | tinned tomatoes, chopped tomatoes, diced tomatoes, crushed tomatoes, whole peeled tomatoes > tomatoes
  sun-dried tomatoes | sundried tomatoes
  tomato paste | tomato puree, tomato concentrate
  passata | tomato passata, tomato sauce, marinara, marinara sauce, pasta sauce
  *potatoes | potato, russet potatoes, maris piper, yukon gold, new potatoes, baby potatoes, white potatoes, red potatoes, waxy potatoes
  sweet potatoes | sweet potato, yams, kumara
  *carrots | carrot, baby carrots
  celery | celery sticks, celery stalks, celery ribs
  celeriac | celery root
  *bell peppers | bell pepper, capsicum, capsicums, sweet peppers, peppers, red pepper, green pepper, yellow pepper, orange pepper, red bell pepper, green bell pepper, red peppers, green peppers
  chili peppers | chilli peppers, chillies, chilies, chili, chilli, red chili, green chili, red chilli, green chilli, bird's eye chili, thai chili, fresh chili
  jalapenos | jalapeno, jalapeno peppers, pickled jalapenos > chili peppers
  serrano peppers > chili peppers
  habanero > chili peppers
  poblano | poblano peppers
  *broccoli | broccoli florets, tenderstem broccoli, broccolini
  cauliflower | cauliflower florets
  cabbage | white cabbage, green cabbage, savoy cabbage
  red cabbage > cabbage
  napa cabbage | chinese cabbage, chinese leaf
  bok choy | pak choi, pak choy, bok choi
  brussels sprouts | sprouts
  kale | cavolo nero, lacinato kale, tuscan kale
  *spinach | baby spinach, spinach leaves
  lettuce | iceberg lettuce, romaine, romaine lettuce, cos lettuce, little gem, butter lettuce, salad leaves, mixed salad, mixed greens, salad greens, lettuce leaves, salad
  arugula | rocket, roquette
  watercress
  swiss chard | chard, rainbow chard
  collard greens | collards
  *cucumber | cucumbers, english cucumber, persian cucumber
  *zucchini | courgette, courgettes, zucchinis
  eggplant | aubergine, aubergines, eggplants, brinjal
  butternut squash | butternut pumpkin
  squash | winter squash, acorn squash, spaghetti squash
  pumpkin | pumpkin puree
  *mushrooms | mushroom, button mushrooms, white mushrooms, chestnut mushrooms, cremini, crimini, baby bella
  shiitake | shiitake mushrooms, shitake > mushrooms
  portobello | portobello mushrooms, portabella > mushrooms
  oyster mushrooms > mushrooms
  dried mushrooms | porcini > mushrooms
  enoki > mushrooms
  asparagus | asparagus spears
  green beans | string beans, french beans, runner beans, haricots verts
  snow peas | mangetout, sugar snap peas, snap peas, sugar snaps
  *peas | garden peas, frozen peas, petit pois, petits pois
  *corn | sweetcorn, sweet corn, corn kernels, corn on the cob, maize, canned corn
  baby corn
  beets | beetroot, beet, beetroots
  radishes | radish
  daikon | mooli, white radish
  turnips
  rutabaga | swede
  parsnips
  fennel | fennel bulb
  artichokes | artichoke hearts, artichoke
  okra | ladies' fingers, bhindi
  bean sprouts | beansprouts, mung bean sprouts
  water chestnuts
  bamboo shoots
  avocado | avocados, avocadoes, hass avocado
  olives | black olives, green olives, kalamata olives, kalamata
  capers
  pickles | gherkins, dill pickles, cornichons
  sauerkraut
  seaweed | nori, nori sheets, kombu, wakame, kelp
  plantains
  cassava | yuca, manioc
  taro
  jackfruit
  hearts of palm
  cauliflower steak | cauliflower steaks > cauliflower
  frozen vegetables | mixed vegetables, mixed veg, frozen mixed vegetables, stir-fry vegetables, vegetables, veggies, veg
`);
block({ groups: ['fruit'] }, `
  *apples | apple, granny smith, gala apples, bramley apples, cooking apples
  *bananas | banana
  *lemons | lemon
  lemon juice > lemons
  lemon zest > lemons
  *limes | lime
  lime juice > limes
  oranges | orange, navel oranges, blood oranges
  orange juice | oj > oranges
  orange zest > oranges
  clementines | mandarins, satsumas, tangerines, mandarin oranges, cuties
  grapefruit
  *strawberries | strawberry
  blueberries
  raspberries
  blackberries
  cranberries | dried cranberries, craisins
  cherries
  grapes | red grapes, green grapes
  raisins | sultanas, golden raisins, currants
  dates | medjool dates
  figs | dried figs
  prunes
  dried apricots
  apricots
  peaches
  nectarines
  plums
  pears
  mangoes | mango
  pineapple | pineapple chunks
  papaya | pawpaw
  kiwi | kiwis, kiwifruit, kiwi fruit
  watermelon
  melon | cantaloupe, honeydew, honeydew melon, galia melon
  pomegranate | pomegranate seeds
  passion fruit
  lychees | lychee, litchi
  rhubarb
  coconut | fresh coconut
  desiccated coconut | shredded coconut, coconut flakes > coconut
  apple sauce | applesauce
  frozen berries | mixed berries, berries
  jam | preserves, strawberry jam, raspberry jam, marmalade, fruit spread
  dried fruit | mixed dried fruit
  fruit
`);
block({ groups: ['grain', 'grains'] }, `
  *rice | white rice, long grain rice, long-grain rice, cooked rice
  basmati rice | basmati > rice
  jasmine rice | thai rice > rice
  brown rice > rice
  arborio rice | risotto rice, carnaroli > rice
  sushi rice | short grain rice, sticky rice, glutinous rice > rice
  wild rice
  rice noodles | rice vermicelli, rice sticks, pad thai noodles, flat rice noodles > noodles
  glass noodles | cellophane noodles, bean thread noodles, mung bean noodles
  quinoa
  polenta | cornmeal, grits, corn grits
  corn tortillas
  tortilla chips | nachos, doritos
  popcorn
  rice cakes
  rice paper | rice paper wrappers, spring roll wrappers
  millet
  buckwheat | kasha
  amaranth
  teff
  rice flour
  cornstarch | cornflour, corn starch, maize starch, corn flour
  potato starch
  tapioca | tapioca starch, tapioca flour, tapioca pearls
  arrowroot
  chickpea flour | gram flour, besan
  coconut flour
  buckwheat flour
  gluten-free flour | gluten-free plain flour
  gluten-free pasta > pasta
  gluten-free bread > bread
  gluten-free oats > oats
`);
block({ groups: ['legume', 'beans'] }, `
  *chickpeas | garbanzo beans, garbanzos, chick peas, canned chickpeas
  *black beans | turtle beans
  kidney beans | red kidney beans
  cannellini beans | white beans, white kidney beans, great northern beans, navy beans, haricot beans
  pinto beans
  butter beans | lima beans
  broad beans | fava beans
  borlotti beans | cranberry beans
  baked beans
  refried beans
  black-eyed peas | black eyed beans, black-eyed beans
  mung beans
  adzuki beans | aduki beans
  *lentils | lentil, green lentils, brown lentils
  red lentils | split red lentils, masoor dal > lentils
  puy lentils | french lentils, beluga lentils > lentils
  split peas | yellow split peas, chana dal, dal, daal
  beans | canned beans, mixed beans
  hummus | houmous, hummous
  falafel
`);
block({ groups: ['herb', 'herbs'] }, `
  basil | basil leaves, fresh basil, sweet basil
  thai basil
  *parsley | flat-leaf parsley, flat leaf parsley, curly parsley, italian parsley
  cilantro | coriander, coriander leaves, fresh coriander, cilantro leaves, chinese parsley
  mint | mint leaves, fresh mint, spearmint
  dill | dill weed
  rosemary
  thyme | thyme sprigs, fresh thyme, dried thyme
  oregano | dried oregano
  sage
  bay leaves | bay leaf
  tarragon
  marjoram
  lemongrass | lemon grass
  kaffir lime leaves | lime leaves, makrut lime leaves
  curry leaves
  mixed herbs | dried herbs, italian seasoning, herbes de provence, herbs de provence, dried mixed herbs, herbs
`);
block({ groups: ['spice', 'spices'] }, `
  *salt | table salt, sea salt, kosher salt, flaky salt, fine salt, rock salt, himalayan salt, pink salt, salt flakes, maldon salt
  *pepper | black pepper, ground black pepper, cracked black pepper, peppercorns, black peppercorns, white pepper, ground pepper
  paprika | sweet paprika
  smoked paprika | pimenton > paprika
  cayenne pepper | cayenne
  chili powder | chilli powder
  chili flakes | red pepper flakes, crushed red pepper, chilli flakes, dried chili flakes, red chili flakes
  cumin | ground cumin, cumin seeds, jeera
  ground coriander | coriander seeds, coriander powder
  turmeric | ground turmeric
  cinnamon | ground cinnamon, cinnamon sticks, cinnamon stick
  nutmeg | ground nutmeg
  cloves | ground cloves, whole cloves
  allspice
  cardamom | cardamom pods
  star anise
  fennel seeds
  mustard seeds
  ground ginger | dried ginger
  curry powder | madras curry powder
  garam masala
  chinese five spice | five spice, five-spice
  za'atar | zaatar
  sumac
  saffron
  vanilla extract | vanilla, vanilla essence, vanilla bean, vanilla pod, vanilla paste
  baking powder
  baking soda | bicarbonate of soda, bicarb, bicarb soda, sodium bicarbonate
  yeast | dried yeast, active dry yeast, instant yeast, fast-action yeast, fresh yeast
  nutritional yeast | nooch
  cream of tartar
  sesame seeds | toasted sesame seeds
  chia seeds
  flaxseed | flax seeds, linseed, ground flaxseed
  sunflower seeds
  pumpkin seeds | pepitas
  poppy seeds
  hemp seeds
  msg | monosodium glutamate
`);
block({ groups: ['oil'] }, `
  *oil | cooking oil
  *olive oil | extra-virgin olive oil, evoo, light olive oil > oil
  vegetable oil | canola oil, rapeseed oil, sunflower oil, corn oil, neutral oil, grapeseed oil > oil
  sesame oil | toasted sesame oil
  coconut oil
  avocado oil > oil
  cooking spray | oil spray, spray oil > oil
  vegetable shortening | shortening, crisco
  margarine | vegan butter, plant butter, dairy-free spread
`);
block({ groups: ['sweetener'] }, `
  *sugar | white sugar, granulated sugar, caster sugar, superfine sugar, cane sugar, table sugar
  brown sugar | light brown sugar, dark brown sugar, muscovado, demerara, soft brown sugar, turbinado
  powdered sugar | icing sugar, confectioners sugar, confectioners' sugar
  maple syrup | pure maple syrup
  golden syrup
  molasses | treacle, black treacle
  agave | agave syrup, agave nectar
  corn syrup | light corn syrup, glucose syrup
  coconut sugar
  stevia
  sweetener
`);
block({ groups: ['condiment'] }, `
  *ketchup | tomato ketchup, catsup, heinz ketchup
  mustard | yellow mustard, american mustard, english mustard
  dijon mustard | dijon > mustard
  wholegrain mustard | whole grain mustard, grainy mustard > mustard
  hot sauce | tabasco, sriracha, chili sauce, chilli sauce, louisiana hot sauce
  sweet chili sauce | sweet chilli sauce
  chili oil | chilli oil, chili crisp, chilli crisp
  harissa
  salsa | tomato salsa, pico de gallo
  guacamole
  tahini
  *vinegar | white vinegar, distilled vinegar
  apple cider vinegar | cider vinegar > vinegar
  red wine vinegar > vinegar
  white wine vinegar > vinegar
  balsamic vinegar | balsamic, balsamic glaze > vinegar
  rice vinegar | rice wine vinegar > vinegar
  sherry vinegar > vinegar
  mirin
  rice wine | shaoxing wine, sake
  cooking wine
  wine | red wine, white wine, dry white wine
  liquid smoke
  coconut aminos
  agar agar | agar, agar-agar
  vegan mayonnaise | vegan mayo, egg-free mayonnaise
  salad dressing | vinaigrette, french dressing, italian dressing
  chutney | mango chutney
  relish
  horseradish
  wasabi
  tomato soup
  soup
  coconut milk | canned coconut milk, coconut milk can
  coconut cream
  coconut water
  rice milk
  hemp milk
  pea milk
  cocoa powder | cocoa, cacao, cacao powder, unsweetened cocoa
  coffee | instant coffee, espresso, ground coffee
  tea | black tea, green tea, tea bags
  *water | cold water, warm water, hot water, boiling water, tap water, ice water, ice
  sparkling water | soda water, club soda
  cola | coca-cola, coke, pepsi
  lemonade
  apple juice
  juice
  ice cubes
`);

/** All entries (read-only view). */
export const FOOD_ENTRIES: readonly FoodEntry[] = ENTRIES.filter((e) => e.name.length > 0);
