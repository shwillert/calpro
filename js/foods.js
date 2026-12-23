// Food search, typed-entry parsing and macro math. All values per 100 g.
export const toFood = r => ({ name: r[0], kcal: r[1], p: r[2], c: r[3], f: r[4], fib: r[5], src: 'USDA' });

// Everyday words mapped to a sensible reference food, with typical portion weights (grams).
export const STAPLES = [
  ['egg', 'Egg, whole, raw, fresh', { each: 50 }],
  ['boiled egg|hard boiled egg', 'Egg, whole, cooked, hard-boiled', { each: 50 }],
  ['egg white', 'Egg, white, raw, fresh', { each: 33, cup: 243 }],
  ['chicken|chicken breast', 'Chicken, breast, meat only, cooked, roasted', { each: 170, cup: 140 }],
  ['chicken thigh', 'Chicken, thigh, meat only, cooked, roasted', { each: 85 }],
  ['rice|white rice', 'Rice, white, long-grain, cooked', { cup: 158 }],
  ['brown rice', 'Rice, brown, long-grain, cooked', { cup: 195 }],
  ['pasta|spaghetti', 'Pasta, cooked, without added salt', { cup: 140 }],
  ['oats|oatmeal', 'Cereals, oats, regular and quick, not fortified, dry', { cup: 81 }],
  ['bread|toast|white bread', 'Bread, white', { slice: 28 }],
  ['wheat bread|whole wheat bread|whole wheat toast', 'Bread, whole-wheat', { slice: 32 }],
  ['banana', 'Bananas, raw', { each: 118 }],
  ['apple', 'Apples, raw, with skin', { each: 182 }],
  ['orange', 'Oranges, raw', { each: 130 }],
  ['strawberry|strawberries', 'Strawberries, raw', { cup: 152, each: 12 }],
  ['blueberry|blueberries', 'Blueberries, raw', { cup: 148 }],
  ['avocado', 'Avocados, raw', { each: 150 }],
  ['milk|2% milk', 'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D', { cup: 244 }],
  ['whole milk', 'Milk, whole, 3.25% milkfat, with added vitamin D', { cup: 244 }],
  ['skim milk', 'Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)', { cup: 245 }],
  ['greek yogurt|yogurt', 'Yogurt, Greek, plain, nonfat', { cup: 227 }],
  ['cottage cheese', 'Cheese, cottage, lowfat, 1% milkfat', { cup: 226 }],
  ['cheese|cheddar', 'Cheese, cheddar', { slice: 21, cup: 113 }],
  ['butter', 'Butter, salted', { tbsp: 14, tsp: 5 }],
  ['olive oil|oil', 'Oil, olive, salad or cooking', { tbsp: 14, tsp: 4.5 }],
  ['peanut butter', 'Peanut butter, smooth style, without salt', { tbsp: 16 }],
  ['almonds', 'Nuts, almonds', { cup: 143, each: 1.2 }],
  ['potato', 'Potatoes, baked, flesh and skin, without salt', { each: 173 }],
  ['sweet potato', 'Sweet potato, cooked, baked in skin, flesh, without salt', { each: 114, cup: 200 }],
  ['broccoli', 'Broccoli, cooked, boiled, drained, without salt', { cup: 156 }],
  ['spinach', 'Spinach, raw', { cup: 30 }],
  ['salmon', 'Fish, salmon, Atlantic, farmed, cooked', { each: 170 }],
  ['tuna', 'Fish, tuna, light, canned in water, drained solids', { each: 140 }],
  ['ground beef|beef', 'Beef, ground, 90% lean meat / 10% fat, patty, cooked', { each: 85 }],
  ['ground turkey', 'Turkey, ground, 93% lean, 7% fat, pan-broiled crumbles', { each: 85 }],
  ['whey|protein powder|protein shake|whey protein', 'Beverages, Protein powder whey based', { scoop: 30 }],
  ['tofu', 'Tofu, raw, firm, prepared with calcium sulfate', { cup: 252 }],
  ['black beans|beans', 'Beans, black, mature seeds, cooked, boiled', { cup: 172 }],
  ['lentils', 'Lentils, mature seeds, cooked, boiled, without salt', { cup: 198 }],
  ['steak|sirloin', 'Beef, top sirloin, steak, cooked, broiled', { each: 170 }],
  ['bacon', 'Pork, cured, bacon, cooked, baked', { slice: 8, each: 8 }],
  ['tortilla|flour tortilla|wrap', 'Tortillas, ready-to-bake or -fry, flour, shelf stable', { each: 45 }],
  ['coffee|black coffee', 'Beverages, coffee, brewed, prepared with tap water', { cup: 237 }],
  ['coke|cola|soda', 'Beverages, carbonated, cola', { each: 368, cup: 248 }],
  ['pizza|cheese pizza', 'Pizza, cheese topping, regular crust, frozen, cooked', { slice: 107 }],
  ['pepperoni pizza', 'Pizza, pepperoni topping, regular crust, frozen, cooked', { slice: 111 }],
  ['hamburger|burger', 'Fast foods, hamburger, single, regular patty, with condiments', { each: 110 }],
  ['ice cream', 'Ice creams, vanilla', { cup: 132 }],
  ['orange juice|oj', 'Orange juice, chilled', { cup: 248 }],
  ['ranch|salad dressing', 'Salad dressing, ranch dressing', { tbsp: 15 }],
  ['beer', 'Alcoholic beverage, beer, all', { each: 356 }],
];
const GENERIC_UNITS = { g: 1, gram: 1, oz: 28.35, ounce: 28.35, lb: 453.6, pound: 453.6, kg: 1000, ml: 1 };
const NUMBER_WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, half: 0.5 };

const singular = w => w.length > 3 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
const tokens = s => s.toLowerCase().replace(/[^a-z0-9% ]+/g, ' ').split(/\s+/).filter(Boolean).map(singular);
const key = s => tokens(s).join(' ');

export function staple(query) {
  const k = key(query);
  return STAPLES.find(s => s[0].split('|').some(a => key(a) === k));
}

export function search(db, query, limit = 25) {
  const q = tokens(query);
  if (!q.length) return [];
  const st = staple(query);
  const scored = [];
  for (const f of db) {
    const t = f._t || (f._t = tokens(f.name));
    let score = 0;
    for (const w of q) {
      const i = t.findIndex(x => x.startsWith(w));
      if (i < 0) { score = -1; break; }
      score += (t[i] === w ? 10 : 6) - Math.min(i, 5);
    }
    if (score < 0) continue;
    score -= t.length * 0.3 + (/[A-Z]{3,}/.test(f.name) ? 4 : 0); // prefer plain over branded
    if (st && f.name === st[1]) score += 100;
    if (/meatless|substitute/i.test(f.name) && !/meatless|substitute|veg/i.test(query)) score -= 12;
    if (f.mine) score += 50;
    scored.push([score, f]);
  }
  const out = scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
  if (st) {
    const ref = db.find(f => f.name === st[1]);
    if (ref && !out.includes(ref)) out.unshift(ref);
  }
  return out;
}

// "2 eggs", "150g chicken breast", "1 1/2 cup rice", "a banana"
export function parseEntry(text) {
  let s = text.trim().toLowerCase().replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').trim();
  let qty = null;
  const m = s.match(/^(\d+\s+\d\/\d|\d+\/\d+|\d*\.?\d+)\s*/);
  if (m) {
    qty = m[1].split(/\s+/).reduce((sum, p) => { const [a, b] = p.split('/'); return sum + (b ? a / b : +a); }, 0);
    s = s.slice(m[0].length);
  } else {
    const w = s.split(/\s+/)[0];
    if (w in NUMBER_WORDS) { qty = NUMBER_WORDS[w]; s = s.slice(w.length).trim().replace(/^(a|an) /, ''); }
  }
  let unit = null;
  const u = s.match(/^(grams?|g|ounces?|oz|pounds?|lbs?|kg|ml|cups?|tbsp|tablespoons?|tsp|teaspoons?|slices?|scoops?)\b\s*(of\s+)?/);
  if (u) {
    unit = singular(u[1]).replace('tablespoon', 'tbsp').replace('teaspoon', 'tsp').replace(/^lbs$/, 'lb');
    s = s.slice(u[0].length);
  }
  return { qty, unit, name: s.trim() };
}

// Returns { grams, assumed } for a parsed entry against a food.
export function gramsFor(parsed, food) {
  const { qty, unit } = parsed;
  const st = STAPLES.find(s => s[1] === food.name);
  const units = { ...(st && st[2]), ...(food.serving ? { serving: food.serving } : {}) };
  if (unit && GENERIC_UNITS[unit]) return { grams: (qty ?? 1) * GENERIC_UNITS[unit], assumed: false };
  if (unit && units[unit]) return { grams: (qty ?? 1) * units[unit], assumed: true };
  const each = units.each ?? units.serving ?? units.slice ?? units.scoop ?? units.tbsp ?? units.cup;
  if (!unit && each) return { grams: (qty ?? 1) * each, assumed: true };
  return { grams: 100, assumed: true, unknown: true };
}

export function scale(food, grams) {
  const k = grams / 100;
  return { kcal: Math.round(food.kcal * k), p: +(food.p * k).toFixed(1), c: +(food.c * k).toFixed(1), f: +(food.f * k).toFixed(1), fib: +((food.fib || 0) * k).toFixed(1) };
}

// Open Food Facts product -> food. Missing macros are filled from similar reference foods.
export function fromOff(product, db) {
  const n = product.nutriments || {};
  const name = [product.product_name, product.brands && product.brands.split(',')[0]].filter(Boolean).join(' - ') || 'Scanned product';
  const num = v => v === undefined || v === '' || !isFinite(+v) ? null : +v;
  const food = {
    name, src: 'Open Food Facts',
    kcal: num(n['energy-kcal_100g']) ?? (num(n.energy_100g) === null ? null : Math.round(n.energy_100g / 4.184)),
    p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g), fib: num(n.fiber_100g) ?? 0,
  };
  const serving = num(product.serving_quantity);
  if (serving > 0) food.serving = serving;
  if (['kcal', 'p', 'c', 'f'].some(k => food[k] === null)) {
    const est = average(db, product.product_name || '');
    for (const k of ['kcal', 'p', 'c', 'f']) if (food[k] === null) food[k] = est ? est[k] : 0;
    food.estimated = est ? `Some values were missing and are averaged from ${est.n} similar foods.` : 'Some values are missing. Check the label.';
  }
  return food;
}

export function average(db, name) {
  const words = tokens(name);
  for (let len = words.length; len > 0; len--) {
    const hits = search(db, words.slice(-len).join(' '), 8).filter(f => !f.mine);
    if (hits.length) {
      const avg = k => +(hits.reduce((s, f) => s + f[k], 0) / hits.length).toFixed(1);
      return { kcal: Math.round(avg('kcal')), p: avg('p'), c: avg('c'), f: avg('f'), n: hits.length };
    }
  }
  return null;
}
