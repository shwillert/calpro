// Meal planner: builds meals from whole-food ingredients, then solves portion sizes for the targets.
// [key, label, reference food, min g, max g, tags]
const I = (label, ref, min, max, tags = '') => ({ label, ref, min, max, tags: tags.split(' ').filter(Boolean) });
const ING = {
  chicken: I('Chicken breast, cooked', 'Chicken, breast, meat only, cooked, roasted', 60, 280, 'meat'),
  turkey: I('Ground turkey 93% lean, cooked', 'Turkey, ground, 93% lean, 7% fat, pan-broiled crumbles', 60, 250, 'meat'),
  beef: I('Ground beef 90% lean, cooked', 'Beef, ground, 90% lean meat / 10% fat, patty, cooked', 60, 230, 'meat'),
  salmon: I('Salmon, cooked', 'Fish, salmon, Atlantic, farmed, cooked', 70, 230, 'fish'),
  tuna: I('Tuna, canned in water', 'Fish, tuna, light, canned in water, drained solids', 60, 220, 'fish'),
  shrimp: I('Shrimp, cooked', 'Crustaceans, shrimp, cooked', 70, 280, 'shellfish'),
  eggs: I('Eggs', 'Egg, whole, raw, fresh', 50, 200, 'egg'),
  whites: I('Egg whites', 'Egg, white, raw, fresh', 60, 350, 'egg'),
  yogurt: I('Greek yogurt, nonfat', 'Yogurt, Greek, plain, nonfat', 100, 450, 'dairy'),
  cottage: I('Cottage cheese, 1%', 'Cheese, cottage, lowfat, 1% milkfat', 100, 400, 'dairy'),
  whey: I('Whey protein powder', 'Beverages, Protein powder whey based', 15, 60, 'dairy'),
  soypro: I('Soy protein powder', 'Beverages, Protein powder soy based', 15, 70, 'soy'),
  tofu: I('Firm tofu', 'Tofu, raw, firm, prepared with calcium sulfate', 100, 400, 'soy'),
  tempeh: I('Tempeh, cooked', 'Tempeh, cooked', 70, 250, 'soy'),
  lentils: I('Lentils, cooked', 'Lentils, mature seeds, cooked, boiled, without salt', 80, 350),
  blackbeans: I('Black beans, cooked', 'Beans, black, mature seeds, cooked, boiled', 80, 300),
  oats: I('Oats, dry', 'Cereals, oats, regular and quick, not fortified, dry', 25, 120, 'gluten'),
  rice: I('White rice, cooked', 'Rice, white, long-grain, cooked', 50, 400),
  brownrice: I('Brown rice, cooked', 'Rice, brown, long-grain, cooked', 50, 400),
  quinoa: I('Quinoa, cooked', 'Quinoa, cooked', 50, 350),
  pasta: I('Whole-wheat pasta, cooked', 'Pasta, whole-wheat, cooked', 60, 350, 'gluten'),
  potato: I('Baked potato', 'Potatoes, baked, flesh and skin, without salt', 100, 450),
  sweet: I('Sweet potato, baked', 'Sweet potato, cooked, baked in skin, flesh, without salt', 100, 400),
  bread: I('Whole-wheat bread', 'Bread, whole-wheat', 32, 130, 'gluten'),
  banana: I('Banana', 'Bananas, raw', 60, 240),
  berries: I('Blueberries', 'Blueberries, raw', 50, 250),
  apple: I('Apple', 'Apples, raw, with skin', 80, 250),
  broccoli: I('Broccoli, cooked', 'Broccoli, cooked, boiled, drained, without salt', 100, 200),
  spinach: I('Spinach', 'Spinach, raw', 30, 90),
  peppers: I('Red bell pepper', 'Peppers, sweet, red, raw', 80, 180),
  carrots: I('Carrots', 'Carrots, raw', 60, 150),
  tomato: I('Tomatoes', 'Tomatoes, red, ripe, raw', 60, 180),
  oil: I('Olive oil', 'Oil, olive, salad or cooking', 0, 35),
  avocado: I('Avocado', 'Avocados, raw', 0, 150),
  almonds: I('Almonds', 'Nuts, almonds', 0, 50, 'nuts'),
  pb: I('Peanut butter', 'Peanut butter, smooth style, without salt', 0, 45, 'nuts'),
  chia: I('Chia seeds', 'Seeds, chia seeds, dried', 0, 30),
};
// [meal type, name, protein, carb, fat, extras]
const R = [
  ['b', 'Yogurt oat bowl', 'yogurt', 'oats', 'almonds', 'berries'], ['b', 'Eggs on toast', 'eggs', 'bread', 'avocado', 'spinach'],
  ['b', 'Protein oats', 'whey', 'oats', 'pb', 'banana'], ['b', 'Egg-white potato scramble', 'whites', 'potato', 'oil', 'peppers'],
  ['b', 'Vegan protein oats', 'soypro', 'oats', 'chia', 'banana'], ['b', 'Tofu scramble with potatoes', 'tofu', 'potato', 'oil', 'spinach'],
  ['m', 'Chicken rice bowl', 'chicken', 'rice', 'oil', 'broccoli'], ['m', 'Turkey pasta', 'turkey', 'pasta', 'oil', 'tomato'],
  ['m', 'Salmon and potatoes', 'salmon', 'potato', 'oil', 'broccoli'], ['m', 'Beef burrito bowl', 'beef', 'rice', 'avocado', 'peppers'],
  ['m', 'Tuna sandwich', 'tuna', 'bread', 'avocado', 'tomato'], ['m', 'Shrimp stir-fry', 'shrimp', 'brownrice', 'oil', 'peppers'],
  ['m', 'Chicken and sweet potato', 'chicken', 'sweet', 'oil', 'carrots'], ['m', 'Tofu stir-fry', 'tofu', 'rice', 'oil', 'broccoli'],
  ['m', 'Tempeh quinoa bowl', 'tempeh', 'quinoa', 'avocado', 'spinach'], ['m', 'Lentil rice bowl', 'lentils', 'brownrice', 'oil', 'tomato'],
  ['m', 'Black bean sweet potato', 'blackbeans', 'sweet', 'avocado', 'peppers'], ['m', 'Lentil pasta sauce', 'lentils', 'pasta', 'oil', 'spinach'],
  ['s', 'Yogurt and fruit', 'yogurt', 'berries', 'almonds'], ['s', 'Cottage cheese and apple', 'cottage', 'apple', 'almonds'],
  ['s', 'Protein shake and banana', 'whey', 'banana', 'pb'], ['s', 'Soy shake and banana', 'soypro', 'banana', 'pb'],
  ['s', 'Eggs and fruit', 'eggs', 'apple', 'almonds'], ['s', 'Soy shake and berries', 'soypro', 'berries', 'chia'],
];
const DIET_BLOCKS = { omnivore: [], pescatarian: ['meat'], vegetarian: ['meat', 'fish', 'shellfish'], vegan: ['meat', 'fish', 'shellfish', 'egg', 'dairy'] };

export function recipes({ diet = 'omnivore', avoid = [], dislikes = '' }) {
  const blocked = new Set([...DIET_BLOCKS[diet], ...avoid]);
  const hate = dislikes.toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  const ok = k => !ING[k].tags.some(t => blocked.has(t)) && !hate.some(h => ING[k].label.toLowerCase().includes(h));
  return R.filter(r => r.slice(2).every(ok));
}

function solve(keys, target, food) {
  const parts = keys.map((k, i) => {
    const ing = ING[k], f = food(ing.ref);
    return { ing, f, g: (ing.min + ing.max) / (i === 3 ? 2 : 4), fixed: i === 3 };
  });
  // Coordinate descent on weighted squared error of kcal, protein, carbs, fat.
  const w = { kcal: 1 / 100, p: 1 / 6, c: 1 / 14, f: 1 / 7 };
  for (let it = 0; it < 60; it++) for (const x of parts) {
    if (x.fixed) continue;
    let num = 0, den = 0;
    for (const m of Object.keys(w)) {
      const a = x.f[m] / 100 * w[m];
      const rest = parts.reduce((s, y) => s + (y === x ? 0 : y.f[m] / 100 * y.g), 0);
      num += a * (target[m] - rest) * w[m]; den += a * a;
    }
    x.g = Math.min(x.ing.max, Math.max(x.ing.min, num / den));
  }
  return parts.map(x => ({ label: x.ing.label, ref: x.ing.ref, grams: Math.round(x.g / 5) * 5 })).filter(x => x.grams > 0);
}

const sum = (items, food) => items.reduce((t, x) => {
  const f = food(x.ref);
  for (const m of ['kcal', 'p', 'c', 'f', 'fib']) t[m] += (f[m] || 0) * x.grams / 100;
  return t;
}, { kcal: 0, p: 0, c: 0, f: 0, fib: 0 });

export function buildMealPlan(prefs, targets, db, days = 7, rand = Math.random) {
  const byName = new Map(db.map(f => [f.name, f]));
  const food = ref => { const f = byName.get(ref); if (!f) throw new Error('Missing food: ' + ref); return f; };
  const n = Math.min(Math.max(prefs.meals || 4, 3), 5);
  const slots = n === 3 ? [['b', 'Breakfast', .3], ['m', 'Lunch', .35], ['m', 'Dinner', .35]]
    : n === 4 ? [['b', 'Breakfast', .25], ['m', 'Lunch', .3], ['s', 'Snack', .15], ['m', 'Dinner', .3]]
      : [['b', 'Breakfast', .22], ['s', 'Snack', .13], ['m', 'Lunch', .26], ['s', 'Snack 2', .13], ['m', 'Dinner', .26]];
  const pool = recipes(prefs);
  for (const [type] of slots) if (!pool.some(r => r[0] === type)) return { error: 'No meals fit those restrictions. Remove one and try again.' };
  const used = new Map();
  const out = [];
  for (let d = 0; d < days; d++) {
    const today = new Set();
    let left = { kcal: targets.kcal, p: targets.protein, c: targets.carbs, f: targets.fat }, shareLeft = 1;
    const meals = slots.map(([type, label, share]) => {
      const options = pool.filter(r => r[0] === type).map(r => [(used.get(r[1]) || 0) + (today.has(r[1]) ? 10 : 0) + rand(), r]).sort((a, b) => a[0] - b[0]);
      const r = options[0][1];
      used.set(r[1], (used.get(r[1]) || 0) + 1); today.add(r[1]);
      // Each meal aims at its share of what is still left, so later meals correct earlier misses.
      const t = {}; for (const m in left) t[m] = Math.max(0, left[m]) * share / shareLeft;
      const items = solve(r.slice(2), t, food);
      const total = sum(items, food);
      for (const m in left) left[m] -= total[m];
      shareLeft -= share;
      return { slot: label, name: r[1], items, total };
    });
    out.push({ meals, total: sum(meals.flatMap(m => m.items), food) });
  }
  return { days: out };
}

export function groceries(plan) {
  const g = {};
  plan.days.forEach(d => d.meals.forEach(m => m.items.forEach(i => g[i.label] = (g[i.label] || 0) + i.grams)));
  return Object.entries(g).sort((a, b) => a[0].localeCompare(b[0]));
}
