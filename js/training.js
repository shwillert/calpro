// Workout plan builder. Dose (sets, frequency, effort, cardio) follows the cited sources.
// Exercise choice and the split layout are app design choices.
// [name, muscle, equipment: g=gym d=dumbbells b=bodyweight, stresses]
const X = (name, muscle, eq, stress = '') => ({ name, muscle, eq, stress });
export const EXERCISES = [
  X('Barbell back squat', 'quads', 'g', 'knee back'), X('Leg press', 'quads', 'g', 'knee'), X('Goblet squat', 'quads', 'gd', 'knee'),
  X('Bulgarian split squat', 'quads', 'gdb', 'knee'), X('Bodyweight squat', 'quads', 'b', 'knee'), X('Spanish squat or wall sit', 'quads', 'gdb'), X('Step-up (low box)', 'quads', 'gdb'),
  X('Romanian deadlift', 'hamstrings', 'gd', 'back'), X('Seated leg curl', 'hamstrings', 'g'), X('Sliding leg curl', 'hamstrings', 'db'), X('Glute bridge', 'hamstrings', 'gdb'),
  X('Barbell hip thrust', 'glutes', 'g'), X('Single-leg hip thrust', 'glutes', 'gdb'), X('Reverse lunge', 'glutes', 'gdb', 'knee'), X('Cable pull-through', 'glutes', 'g'),
  X('Barbell bench press', 'chest', 'g', 'shoulder'), X('Dumbbell bench press (neutral grip)', 'chest', 'gd'), X('Incline dumbbell press', 'chest', 'gd', 'shoulder'), X('Push-up', 'chest', 'gdb'), X('Cable fly', 'chest', 'g'),
  X('Lat pulldown', 'back', 'g'), X('Chest-supported row', 'back', 'gd'), X('One-arm dumbbell row', 'back', 'gd'), X('Pull-up or assisted pull-up', 'back', 'gb'), X('Seated cable row', 'back', 'g'), X('Table (inverted) row', 'back', 'db'),
  X('Dumbbell shoulder press', 'shoulders', 'gd', 'shoulder'), X('Lateral raise', 'shoulders', 'gd'), X('Pike push-up', 'shoulders', 'db', 'shoulder'), X('Rear-delt fly', 'shoulders', 'gd'), X('Prone Y-raise', 'shoulders', 'b'),
  X('Dumbbell curl', 'biceps', 'gd'), X('Cable curl', 'biceps', 'g'), X('Towel curl', 'biceps', 'b'),
  X('Cable triceps pushdown', 'triceps', 'g'), X('Overhead dumbbell extension', 'triceps', 'gd', 'shoulder'), X('Dumbbell skull crusher', 'triceps', 'gd'), X('Close-grip push-up', 'triceps', 'gdb'),
  X('Standing calf raise', 'calves', 'gdb'),
  X('Plank', 'core', 'gdb'), X('Dead bug', 'core', 'gdb'), X('Cable crunch', 'core', 'g', 'back'), X('Side plank', 'core', 'gdb'),
];
export const MUSCLES = ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes', 'biceps', 'triceps', 'calves', 'core'];
const SPLITS = {
  full: [['Full body', ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'glutes', 'biceps', 'triceps', 'core', 'calves']]],
  upper: ['Upper', ['chest', 'back', 'shoulders', 'chest', 'back', 'biceps', 'triceps']],
  lower: ['Lower', ['quads', 'hamstrings', 'glutes', 'quads', 'hamstrings', 'calves', 'core']],
  push: ['Push', ['chest', 'shoulders', 'chest', 'triceps', 'shoulders', 'triceps']],
  pull: ['Pull', ['back', 'back', 'biceps', 'shoulders', 'back', 'biceps']],
  legs: ['Legs', ['quads', 'hamstrings', 'glutes', 'quads', 'calves', 'core']],
};
function split(days) {
  const { full, upper, lower, push, pull, legs } = SPLITS;
  if (days <= 3) return Array.from({ length: days }, (_, i) => [`Full body ${'ABC'[i]}`, full[0][1]]);
  const layout = days === 4 ? [upper, lower, upper, lower] : days === 5 ? [upper, lower, push, pull, legs] : [push, pull, legs, push, pull, legs];
  return layout.map(([n, m]) => [n, m]);
}

export function buildPlan(o) {
  const days = Math.min(Math.max(o.days, 2), 6);
  const eq = { gym: 'g', dumbbells: 'd', bodyweight: 'b' }[o.equipment];
  const limits = o.limits || [];
  const beginner = o.experience === 'beginner';
  // Weekly hard sets per muscle. About 10+ helps growth; returns shrink past roughly 20.
  const base = { muscle: { beginner: 9, intermediate: 12, advanced: 16 }, strength: { beginner: 6, intermediate: 9, advanced: 12 },
    fatloss: { beginner: 8, intermediate: 10, advanced: 12 }, general: { beginner: 6, intermediate: 8, advanced: 10 } }[o.goal][o.experience];
  const want = {};
  for (const m of MUSCLES) want[m] = ['biceps', 'triceps', 'calves', 'core'].includes(m) ? Math.round(base * 0.6) : base;
  if (o.priority && want[o.priority] !== undefined) want[o.priority] += 4;

  const layout = split(days);
  const freq = {};
  layout.forEach(([, ms]) => new Set(ms).forEach(m => freq[m] = (freq[m] || 0) + 1));
  const restSec = o.goal === 'strength' ? 180 : 120;
  const minutesPerSet = o.goal === 'strength' ? 3.5 : 2.5;
  const maxSets = Math.max(6, Math.floor((o.minutes - 8) / minutesPerSet));
  const used = {};

  const plan = layout.map(([name, muscles], d) => {
    const counts = muscles.reduce((a, m) => (a[m] = (a[m] || 0) + 1, a), {});
    const items = [];
    for (const m of Object.keys(counts)) {
      let sets = Math.min(Math.round(want[m] / freq[m]), 8);
      const exercises = Math.min(counts[m], Math.ceil(sets / 4));
      let pool = EXERCISES.filter(e => e.muscle === m && e.eq.includes(eq) && !limits.some(l => e.stress.includes(l)));
      for (let i = 0; i < exercises && pool.length; i++) {
        pool.sort((a, b) => (used[a.name] || 0) - (used[b.name] || 0));
        const ex = pool.shift();
        used[ex.name] = (used[ex.name] || 0) + 1;
        const n = Math.max(1, Math.round(sets / (exercises - i)));
        sets -= n;
        const main = i === 0 && ['quads', 'chest', 'back', 'hamstrings', 'glutes'].includes(m);
        const reps = m === 'core' && /plank|sit/i.test(ex.name) ? '20-45 s' : o.goal === 'strength' && main && eq === 'g' ? '3-6'
          : eq === 'b' ? '8-20' : main ? '6-10' : '10-15';
        items.push({ name: ex.name, muscle: m, sets: Math.min(n, 4), reps, rir: beginner ? '2-3' : '1-3', rest: main ? restSec : 90 });
      }
    }
    // Fit the session length: trim one set at a time from the biggest entries, then drop from the end.
    const total = () => items.reduce((s, x) => s + x.sets, 0);
    while (total() > maxSets) {
      const big = [...items].reverse().reduce((a, b) => b.sets > a.sets ? b : a);
      if (big.sets > 2) big.sets--; else items.pop();
    }
    return { name, exercises: items };
  });

  const volume = {};
  plan.forEach(day => day.exercises.forEach(e => volume[e.muscle] = (volume[e.muscle] || 0) + e.sets));
  const notes = [];
  const short = MUSCLES.filter(m => (volume[m] || 0) < want[m] - 2);
  if (short.length) notes.push(`Session length limits weekly sets for: ${short.join(', ')}. Longer or extra sessions would close the gap.`);
  const missing = MUSCLES.filter(m => !volume[m]);
  if (missing.length) notes.push(`No direct work fits for: ${missing.join(', ')}.`);
  if (limits.length) notes.push('Exercises that commonly load your sore areas were left out. That is not medical clearance: stop if something hurts and see a physiotherapist.');
  const cardio = o.goal === 'strength' ? 'At least 150 min of moderate cardio a week (brisk walking counts). Keep hard intervals away from heavy leg days.'
    : o.goal === 'fatloss' ? '150-300 min of moderate cardio a week, or 75-150 min vigorous.' : '150 min of moderate or 75 min of vigorous cardio a week.';
  return { days: plan, volume, notes, cardio, created: o, rationale: [
    ['Each muscle is trained at least twice a week where your schedule allows, never less than the 2 strength days advised.', ['acsm', 'who']],
    ['Weekly sets per muscle are set by goal and experience. More sets build more muscle, with shrinking returns.', ['schoen', 'acsm']],
    ['Stop 1-3 reps short of failure. Going to failure is not required.', ['acsm']],
    ['Progress: when you hit the top of the rep range on every set, add a little weight or a harder variation.', ['acsm']],
    ['Weekly cardio target.', ['who']],
  ] };
}

// Double progression hint from the last logged sets of an exercise.
export function suggest(lastSets, reps) {
  const m = /^(\d+)-(\d+)/.exec(reps || '');
  if (!m || !lastSets || !lastSets.length) return null;
  const top = +m[2], weight = Math.max(...lastSets.map(s => s.weight || 0));
  if (lastSets.every(s => s.reps >= top)) return weight ? `All sets hit ${top}. Try a bit more than ${weight}.` : `All sets hit ${top}. Try a harder variation.`;
  return `Last time: ${lastSets.map(s => `${s.weight || 'bw'}×${s.reps}`).join(', ')}. Aim for one more rep.`;
}
