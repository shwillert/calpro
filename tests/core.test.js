import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bmr, targets, adaptiveTdee } from '../js/nutrition.js';
import { toFood, search, parseEntry, gramsFor, STAPLES, fromOff } from '../js/foods.js';
import { buildPlan, MUSCLES, EXERCISES } from '../js/training.js';
import { buildMealPlan, recipes } from '../js/meals.js';

const db = JSON.parse(fs.readFileSync(new URL('../data/foods.json', import.meta.url))).map(toFood);
const me = { sex: 'male', age: 30, weightKg: 80, heightCm: 180, activity: 'moderate', goal: 'lose', ratePct: 0.5 };

test('Mifflin-St Jeor', () => {
  assert.equal(bmr(me), 1780);
  assert.equal(bmr({ ...me, sex: 'female' }), 1614);
});
test('targets add up and respect safety rules', () => {
  const t = targets(me);
  assert.ok(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) < 25);
  assert.ok(t.kcal < t.maintenance);
  assert.equal(targets({ ...me, age: 16 }).goal, 'maintain');
  assert.equal(targets({ ...me, weightKg: 55 }).goal, 'maintain');
  assert.equal(targets({ ...me, sex: 'female', weightKg: 48, heightCm: 155, age: 60, activity: 'sedentary', ratePct: 1 }).kcal, 1200);
});
test('adaptive maintenance from flat weight equals intake', () => {
  const today = new Date('2026-03-01T12:00:00Z'), weights = [], intake = {};
  for (let i = 1; i <= 21; i++) { const d = new Date(today - i * 864e5).toISOString().slice(0, 10); weights.push({ date: d, kg: 80 }); intake[d] = 2400; }
  assert.equal(adaptiveTdee(weights, intake, today), 2400);
  assert.equal(adaptiveTdee(weights.slice(0, 3), intake, today), null);
});
test('every staple points at a real food', () => {
  for (const s of STAPLES) assert.ok(db.some(f => f.name === s[1]), s[1]);
});
test('typed entries', () => {
  for (const [text, name, grams] of [['2 eggs', 'Egg, whole, raw, fresh', 100], ['150g chicken breast', 'Chicken, breast, meat only, cooked, roasted', 150],
    ['1 1/2 cups rice', 'Rice, white, long-grain, cooked', 237], ['a banana', 'Bananas, raw', 118], ['2 slices of toast', 'Bread, white', 56], ['1 scoop whey', 'Beverages, Protein powder whey based', 30]]) {
    const p = parseEntry(text), f = search(db, p.name)[0];
    assert.equal(f.name, name, text);
    assert.equal(Math.round(gramsFor(p, f).grams), grams, text);
  }
});
test('common words find a sensible food', () => {
  for (const [q, start] of [['coke', 'Beverages, carbonated, cola'], ['bacon', 'Pork, cured, bacon'], ['steak', 'Beef, top sirloin'], ['coffee', 'Beverages, coffee, brewed'], ['pizza', 'Pizza, cheese']])
    assert.ok(search(db, q)[0].name.startsWith(start), q + ' -> ' + search(db, q)[0].name);
});
test('barcode result with gaps is filled and flagged', () => {
  const f = fromOff({ product_name: 'Peanut butter', nutriments: { 'energy-kcal_100g': 600 } }, db);
  assert.equal(f.kcal, 600); assert.ok(f.p > 10); assert.ok(f.estimated);
});
test('training plans for every option combination', () => {
  for (const goal of ['muscle', 'strength', 'fatloss', 'general'])
    for (const experience of ['beginner', 'intermediate', 'advanced'])
      for (const equipment of ['gym', 'dumbbells', 'bodyweight'])
        for (let days = 2; days <= 6; days++) for (const minutes of [30, 60, 90]) for (const limits of [[], ['knee', 'shoulder', 'back']]) {
          const plan = buildPlan({ goal, experience, equipment, days, minutes, limits });
          assert.equal(plan.days.length, days);
          for (const d of plan.days) {
            assert.ok(d.exercises.length, `${goal} ${equipment} ${days} empty`);
            assert.equal(new Set(d.exercises.map(e => e.name)).size, d.exercises.length);
            for (const e of d.exercises) assert.ok(!limits.some(l => EXERCISES.find(x => x.name === e.name).stress.includes(l)), e.name);
          }
          for (const m of MUSCLES) assert.ok((plan.volume[m] || 0) <= 24, `${m} ${plan.volume[m]}`);
        }
});
test('meal plans obey diet rules and land near targets', () => {
  let seed = 1; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const t = targets(me);
  for (const diet of ['omnivore', 'pescatarian', 'vegetarian', 'vegan']) for (const meals of [3, 4, 5]) {
    const plan = buildMealPlan({ diet, meals, avoid: [] }, t, db, 7, rand);
    const avg = k => plan.days.reduce((s, d) => s + d.total[k], 0) / 7;
    const kcalErr = Math.max(...plan.days.map(d => Math.abs(d.total.kcal / t.kcal - 1)));
    console.log(diet, meals, 'target', t.kcal, t.protein, 'avg', Math.round(avg('kcal')), Math.round(avg('p')), 'worst day', (kcalErr * 100).toFixed(0) + '%');
    assert.ok(kcalErr < 0.12);
    assert.ok(avg('p') > t.protein * 0.85);
  }
  assert.ok(recipes({ diet: 'vegan' }).every(r => !['yogurt', 'eggs', 'whey', 'chicken'].includes(r[2])));
  assert.ok(recipes({ avoid: ['nuts'] }).every(r => !r.includes('almonds') && !r.includes('pb')));
});
