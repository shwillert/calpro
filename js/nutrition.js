export const LB = 0.45359237;
export const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };

export function bmr({ sex, weightKg, heightCm, age }) {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}
export const bmi = p => p.weightKg / (p.heightCm / 100) ** 2;

// Reasons the app will not prescribe a calorie deficit.
export function deficitBlockers(p) {
  const out = [];
  if (p.age < 18) out.push('under 18');
  if (p.pregnant) out.push('pregnant or breastfeeding');
  if (p.edHistory) out.push('history of an eating disorder');
  if (bmi(p) < 18.5) out.push('BMI below 18.5');
  return out;
}

// goal: lose | maintain | gain. ratePct = % body weight per week.
export function targets(p, tdeeOverride) {
  const maintenance = tdeeOverride || bmr(p) * ACTIVITY[p.activity];
  const blockers = deficitBlockers(p);
  const goal = p.goal === 'lose' && blockers.length ? 'maintain' : p.goal;
  const notes = [];
  if (goal !== p.goal) notes.push(`Weight-loss target turned off (${blockers.join(', ')}). Please talk to a doctor or dietitian.`);
  let kcal = maintenance;
  if (goal === 'lose') {
    const rate = Math.min(Math.max(p.ratePct || 0.5, 0.25), 1);
    kcal -= p.weightKg * rate / 100 * 7700 / 7; // 7700 kcal/kg is a planning approximation
  }
  if (goal === 'gain') kcal += maintenance * 0.08;
  // App safety floor (a conservative design choice, not a research threshold).
  const floor = p.sex === 'male' ? 1500 : 1200;
  if (kcal < floor) { kcal = floor; notes.push(`Held at a ${floor} kcal safety floor, so loss will be slower than chosen.`); }
  // Protein per kg, using the weight at BMI 27.5 for heavier people so grams stay realistic.
  const refKg = Math.min(p.weightKg, 27.5 * (p.heightCm / 100) ** 2);
  const perKg = goal === 'lose' ? 2.0 : 1.6;
  const protein = Math.round(refKg * perKg);
  const fat = Math.round(kcal * 0.28 / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal: Math.round(kcal / 10) * 10, protein, fat, carbs, fiber: Math.round(kcal / 1000 * 14), maintenance: Math.round(maintenance), goal, perKg, notes };
}

// Estimate real maintenance calories from logged intake and the weight trend.
// Needs 14+ days spanning weigh-ins and 10+ days of food logs.
export function adaptiveTdee(weights, intakeByDay, today = new Date()) {
  const day = d => Math.floor(new Date(d + 'T12:00:00Z').getTime() / 864e5);
  const end = Math.floor(today.getTime() / 864e5), start = end - 28;
  const w = weights.filter(x => day(x.date) >= start).map(x => [day(x.date), x.kg]);
  const food = Object.entries(intakeByDay).filter(([d, k]) => day(d) >= start && day(d) < end && k > 800).map(e => e[1]);
  if (w.length < 6 || food.length < 10 || Math.max(...w.map(x => x[0])) - Math.min(...w.map(x => x[0])) < 14) return null;
  const mx = w.reduce((s, x) => s + x[0], 0) / w.length, my = w.reduce((s, x) => s + x[1], 0) / w.length;
  const slope = w.reduce((s, x) => s + (x[0] - mx) * (x[1] - my), 0) / w.reduce((s, x) => s + (x[0] - mx) ** 2, 0);
  const tdee = food.reduce((a, b) => a + b, 0) / food.length - slope * 7700;
  return tdee > 1000 && tdee < 5500 ? Math.round(tdee / 10) * 10 : null;
}
