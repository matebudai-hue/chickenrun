// These keys and values are also used in the participant's locally saved order.
export const roles = [
  { id: 'Kérő', action: 'Vendég', question: 'Milyen kávé esne most jól?' },
  { id: 'Adó', action: 'Barista', question: 'Milyen kávét adnál neki?' },
  { id: 'Megfigyelő', action: 'Megfigyelő', question: 'Mit adnál a hallottak alapján?' }
];

export const categoryNames = ['Klasszikusok', 'Tejes kávék', 'Különlegességek'];
export const drinks = {
  ristretto: { name: 'Ristretto', description: 'Nagyon rövid, koncentrált presszó.', category: 0, milk: 'optional' },
  espresso: { name: 'Espresso', description: 'Rövid fekete, a tetején cremával.', category: 0, milk: 'optional' },
  doppio: { name: 'Doppio', description: 'Dupla adag eszpresszó.', category: 0, milk: 'optional' },
  lungo: { name: 'Lungo', description: 'Hosszabban csapolt eszpresszó.', category: 0, milk: 'optional' },
  americano: { name: 'Americano', description: 'Eszpresszó forró vízzel felöntve.', category: 0, milk: 'optional' },
  'espresso-macchiato': { name: 'Espresso macchiato', description: 'Presszó egy kanálnyi tejhabbal.', category: 1, milk: 'required' },
  cortado: { name: 'Cortado', description: 'Presszó és nagyjából ugyanannyi tej.', category: 1, milk: 'required' },
  cappuccino: { name: 'Cappuccino', description: 'Presszó tejjel és sűrű tejhabbal.', category: 1, milk: 'required' },
  latte: { name: 'Latte', description: 'Lágy, tejes kávé vékony habbal.', category: 1, milk: 'required', scoop: true, cream: true },
  'latte-macchiato': { name: 'Latte macchiato', description: 'Réteges ital tejjel, presszóval és tejhabbal.', category: 1, milk: 'required', cream: true },
  'flat-white': { name: 'Flat white', description: 'Határozott kávéíz, vékony, selymes tejhab.', category: 1, milk: 'required' },
  'espresso-tonik': { name: 'Espresso-tonik', description: 'Eszpresszó hideg tonikkal.', category: 2, ice: true },
  'melange-becsi': { name: 'Bécsi melange', description: 'Lágy, habos bécsi tejeskávé.', category: 2, milk: 'required' },
  'ir-kave': { name: 'Ír kávé', description: 'Whiskys kávé tejszínnel a tetején.', category: 2 }
};

export const menuExtras = [
  [
    "Kávébab",
    "Kolumbiai, etiópiai vagy mindegy. Koffeinmentes változat is kérhető."
  ],
  [
    "Tej",
    "Tehéntej, laktózmentes tej, illetve szója-, mandula-, rizs-, zab- vagy kókuszital. Hidegen, langyosan vagy forrón. A klasszikusokat feketén is kérheted."
  ],
  [
    "Édesítés",
    "Fehér vagy barna cukorból 1 vagy 2 kocka. Méz, pötyi vagy édesítés nélkül is kérhető."
  ],
  [
    "Szirupok",
    "Karamell, vanília vagy mogyoró."
  ],
  [
    "A tetejére",
    "Minden kávéra kérhetsz fahéjat vagy kakaót. Lattéhoz és latte macchiatóhoz tejszínhabot is kérhetsz."
  ],
  [
    "Jég és fagylalt",
    "Az espresso-tonikhoz jég, a lattéhoz egy gombóc vaníliafagyi kérhető."
  ],
  [
    "Tálalás",
    "Helyben vagy elvitelre. Az elviteles poharat tetővel vagy tető nélkül kérheted."
  ]
];

const milkTypes = ['Normál tej', 'Laktózmentes tej', 'Szójaital', 'Mandulaital', 'Rizsital', 'Zabital', 'Kókuszital'];
export const fieldNames = {
  drink: 'Ital', caf: 'Koffein', bean: 'Kávébab', milk: 'Tej', temp: 'A tej hőmérséklete',
  sweet: 'Édesítés', qty: 'Cukor mennyisége', dust: 'Szórás', ice: 'Jég', syrup: 'Szirup',
  scoop: 'Fagylalt', cream: 'Tejszínhab', where: 'Fogyasztás', lid: 'Pohártető'
};
export const sugarTypes = ['Fehér cukor', 'Barna cukor'];

export function fields(order) {
  const values = { drink: Object.keys(drinks) };
  const drink = drinks[order.drink];
  if (!drink) return values;
  values.caf = ['Normál', 'Koffeinmentes'];
  if (order.caf === 'Normál') values.bean = ['Kolumbiai', 'Etiópiai', 'Mindegy'];
  if (drink.milk) {
    values.milk = drink.milk === 'optional' ? ['Tej nélkül', ...milkTypes] : milkTypes;
    if (milkTypes.includes(order.milk)) {
      values.temp = ['Forró', 'Langyos', 'Hideg'];
    }
  }
  values.dust = ['Szórás nélkül', 'Fahéj', 'Kakaó'];
  values.sweet = ['Édesítés nélkül', ...sugarTypes, 'Méz', 'Pötyi'];
  if (sugarTypes.includes(order.sweet)) values.qty = ['1 adag', '2 adag'];
  if (drink.ice) values.ice = ['Jég nélkül', 'Jéggel'];
  values.syrup = ['Szirup nélkül', 'Karamell', 'Vanília', 'Mogyoró'];
  if (drink.scoop) values.scoop = ['Fagylalt nélkül', 'Egy gombóc vanília'];
  if (drink.cream) values.cream = ['Tejszínhab nélkül', 'Tejszínhabbal'];
  values.where = ['Helyben', 'Elvitelre'];
  if (order.where === 'Elvitelre') values.lid = ['Tető nélkül', 'Tetővel'];
  return values;
}

export function cleanOrder(order) {
  const clean = {};
  // Parents (drink, caffeine, milk, sugar, serving) precede their dependent fields.
  for (const key of Object.keys(fieldNames)) {
    if (fields(clean)[key]?.includes(order[key])) clean[key] = order[key];
  }
  return clean;
}

export const stepFields = {
  drink: ['drink'], brew: ['caf', 'bean'], milk: ['milk', 'temp'], sweet: ['sweet', 'qty'],
  extras: ['dust', 'ice', 'syrup', 'scoop', 'cream'], serve: ['where', 'lid']
};

export function stepsFor(order) {
  const available = fields(order);
  return Object.keys(stepFields).filter(step => stepFields[step].some(key => available[key]));
}

export function readyFor(step, order) {
  const available = fields(order);
  return stepFields[step].every(key => !available[key] || available[key].includes(order[key]));
}

export function sweetLine(order) {
  if (sugarTypes.includes(order.sweet)) return parseInt(order.qty, 10) + ' kocka ' + order.sweet.toLocaleLowerCase('hu');
  return order.sweet === 'Édesítés nélkül' ? 'Cukor nélkül' : order.sweet;
}

export function photoFor(order) {
  if (order.where !== 'Elvitelre') return order.drink || 'espresso';
  const cold = order.drink === 'espresso-tonik';
  if (order.lid === 'Tetővel') return cold ? 'hideg-teto' : 'papir-teto';
  return cold ? 'hideg-pohar' : 'papirpohar';
}
