import { load, save, EMPTY } from './store.js';
import { LB, targets, adaptiveTdee } from './nutrition.js';
import { toFood, search, parseEntry, gramsFor, scale, fromOff } from './foods.js';
import { startScanner, lookup } from './scan.js';
import { buildPlan, suggest, EXERCISES, MUSCLES } from './training.js';
import { buildMealPlan, groceries } from './meals.js';
import { SOURCES } from './sources.js';

let S, DB = [], tab = 'today', day = today(), stopScan = null;
const $ = s => document.querySelector(s);
const view = $('#view'), sheet = $('#sheet');

function today(d = new Date()) { return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
const shift = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return today(x); };
const nice = d => d === today() ? 'Today' : d === shift(today(), -1) ? 'Yesterday' : new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const metric = () => S.units === 'metric';
const wUnit = () => metric() ? 'kg' : 'lb';
const showW = kg => +(metric() ? kg : kg / LB).toFixed(1);
const toKg = v => metric() ? +v : v * LB;
const commit = async () => { try { await save(S); } catch (e) { alert('Could not save: ' + e.message); } };
const eaten = d => (S.log[d] || []).reduce((t, x) => { for (const k of ['kcal', 'p', 'c', 'f', 'fib']) t[k] += x[k] || 0; return t; }, { kcal: 0, p: 0, c: 0, f: 0, fib: 0 });
const tdee = () => adaptiveTdee(S.weights, Object.fromEntries(Object.keys(S.log).map(d => [d, eaten(d).kcal])));
const goals = () => targets(S.profile, S.profile.useAdaptive ? tdee() : null);
const foods = () => [...S.custom.map(f => ({ ...f, mine: true })), ...DB];
const field = (label, html) => `<label>${label}${html}</label>`;
const select = (name, opts, val) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const checks = (name, opts, val = []) => `<div class="checks">${opts.map(([v, l]) => `<label><input type="checkbox" name="${name}" value="${v}" ${val.includes(v) ? 'checked' : ''}>${l}</label>`).join('')}</div>`;
const cites = ids => ids.map(i => `<a href="${SOURCES[i].url}" target="_blank" rel="noopener">${esc(SOURCES[i].label)}</a>`).join('<br>');

function openSheet(html) { closeScan(); sheet.innerHTML = `<div class="panel"><button class="x" data-a="close" aria-label="Close">✕</button>${html}</div>`; sheet.hidden = false; }
function closeScan() { if (stopScan) stopScan(); stopScan = null; }
function closeSheet() { closeScan(); sheet.hidden = true; sheet.innerHTML = ''; }

// ---------- Today ----------
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
function todayView() {
  const t = goals(), e = eaten(day), left = Math.round(t.kcal - e.kcal);
  const bar = (label, v, goal) => `<div class="bar"><span>${label}</span><b>${Math.round(v)} / ${goal} g</b><i><u style="width:${Math.min(100, v / goal * 100 || 0)}%"></u></i></div>`;
  return `<div class="daynav"><button data-a="day" data-n="-1">‹</button><h1>${nice(day)}</h1><button data-a="day" data-n="1" ${day >= today() ? 'disabled' : ''}>›</button></div>
  <section class="card hero"><div class="big ${left < 0 ? 'over' : ''}">${Math.abs(left)}</div><div>kcal ${left < 0 ? 'over' : 'left'}</div>
  <small>${Math.round(e.kcal)} eaten · goal ${t.kcal}</small>${bar('Protein', e.p, t.protein)}${bar('Carbs', e.c, t.carbs)}${bar('Fat', e.f, t.fat)}${bar('Fiber', e.fib, t.fiber)}</section>
  ${MEALS.map(m => {
    const items = (S.log[day] || []).map((x, i) => [x, i]).filter(([x]) => x.meal === m);
    return `<section class="card"><header><h2>${m}</h2><span>${Math.round(items.reduce((s, [x]) => s + x.kcal, 0))} kcal</span></header>
    ${items.map(([x, i]) => `<div class="row"><div>${esc(x.name)}<small>${x.grams} g · P ${x.p} · C ${x.c} · F ${x.f}</small></div><b>${x.kcal}</b><button data-a="del" data-i="${i}" aria-label="Remove">✕</button></div>`).join('')}
    <div class="btns"><button data-a="add" data-meal="${m}">+ Add food</button>${items.length > 1 ? `<button data-a="savemeal" data-meal="${m}">Save as meal</button>` : ''}</div></section>`;
  }).join('')}`;
}

let addMeal = 'Breakfast';
function addSheet(meal) {
  addMeal = meal;
  const recent = [...new Map(Object.values(S.log).flat().reverse().map(x => [x.name, x])).values()].slice(0, 8);
  openSheet(`<h2>Add to ${meal}</h2>
  <input id="q" type="search" placeholder='Try "2 eggs" or "150g chicken"' autocomplete="off">
  <div class="btns"><button data-a="scan">Scan barcode</button><button data-a="custom">New food</button></div>
  <div id="results">
  ${S.meals.length ? '<h3>Saved meals</h3>' + S.meals.map((m, i) => `<div class="row"><button class="pick" data-a="usemeal" data-i="${i}">${esc(m.name)}<small>${m.items.length} foods · ${Math.round(m.items.reduce((s, x) => s + x.kcal, 0))} kcal</small></button><button data-a="delmeal" data-i="${i}">✕</button></div>`).join('') : ''}
  ${recent.length ? '<h3>Recent</h3>' + recent.map((x, i) => `<button class="row pick" data-a="recent" data-n="${esc(x.name)}"><div>${esc(x.name)}<small>${x.grams} g · ${x.kcal} kcal</small></div></button>`).join('') : ''}
  </div>`);
  const home = $('#results').innerHTML;
  $('#q').addEventListener('input', ev => {
    const p = parseEntry(ev.target.value);
    if (p.name.length < 2) { $('#results').innerHTML = home; return; }
    hits = search(foods(), p.name); typed = p;
    $('#results').innerHTML = hits.map((f, i) => {
      const g = gramsFor(p, f).grams, m = scale(f, g);
      return `<button class="row pick" data-a="pick" data-i="${i}"><div>${esc(f.name)}<small>${Math.round(g)} g · P ${m.p} · C ${m.c} · F ${m.f}</small></div><b>${m.kcal}</b></button>`;
    }).join('') || '<p>No match. Try fewer words, or add it as a new food.</p>';
  });
}
let hits = [], typed = null, picked = null;

function portionSheet(food, parsed = { qty: null, unit: null }) {
  picked = food;
  const g = gramsFor(parsed, food);
  openSheet(`<h2>${esc(food.name)}</h2><small>Source: ${esc(food.src || 'you')}</small>
  ${food.estimated ? `<p class="note">${esc(food.estimated)}</p>` : ''}
  ${g.unknown ? '<p class="note">No typical portion for this food, so 100 g is filled in. Adjust it.</p>' : g.assumed ? '<p class="note">Typical portion filled in. Weigh it for accuracy.</p>' : ''}
  <form data-f="log">${field('Grams', `<input name="grams" type="number" inputmode="decimal" min="1" step="any" value="${Math.round(g.grams)}" required>`)}
  ${field('Meal', select('meal', MEALS.map(m => [m, m]), addMeal))}<p id="preview"></p><button class="primary">Add</button></form>`);
  const input = sheet.querySelector('[name=grams]');
  const preview = () => { const m = scale(food, +input.value || 0); $('#preview').textContent = `${m.kcal} kcal · protein ${m.p} g · carbs ${m.c} g · fat ${m.f} g`; };
  input.addEventListener('input', preview); preview();
}
const logFood = (food, grams, meal) => (S.log[day] ||= []).push({ name: food.name, grams: Math.round(grams), meal, ...scale(food, grams) });

async function scanSheet() {
  openSheet(`<h2>Scan a barcode</h2><video id="cam" playsinline muted></video><p id="scanmsg">Point the camera at the barcode.</p>
  <form data-f="code">${field('Or type the number', '<input name="code" inputmode="numeric" pattern="[0-9]{6,14}" required>')}<button>Look up</button></form>`);
  try { stopScan = await startScanner($('#cam'), found); if (sheet.hidden) closeScan(); }
  catch (e) { if ($('#scanmsg')) $('#scanmsg').textContent = 'Camera unavailable. Type the number instead.'; }
}
async function found(code) {
  closeScan();
  const msg = $('#scanmsg'); if (msg) msg.textContent = `Looking up ${code}…`;
  const known = S.custom.find(f => f.code === code);
  if (known) return portionSheet(known);
  try {
    const product = await lookup(code);
    if (!product) return customSheet(code, 'That barcode is not in Open Food Facts. Enter the label once and it will be remembered.');
    const food = { ...fromOff(product, DB), code };
    S.custom = [...S.custom.filter(f => f.code !== code), food]; await commit();
    portionSheet(food);
  } catch (e) { if (msg) msg.textContent = 'Lookup failed. Check your connection and try again.'; }
}
function customSheet(code = '', why = '') {
  openSheet(`<h2>New food</h2>${why ? `<p class="note">${why}</p>` : ''}<form data-f="custom" data-code="${esc(code)}">
  ${field('Name', '<input name="name" required>')}${field('Serving size (g)', '<input name="serving" type="number" inputmode="decimal" min="1" step="any" value="100" required>')}
  <p>Per serving, from the label:</p>${[['kcal', 'Calories'], ['p', 'Protein (g)'], ['c', 'Carbs (g)'], ['f', 'Fat (g)'], ['fib', 'Fiber (g)']].map(([k, l]) => field(l, `<input name="${k}" type="number" inputmode="decimal" min="0" step="any" ${k === 'fib' ? '' : 'required'}>`)).join('')}
  <button class="primary">Save food</button></form>`);
}

// ---------- Meal planner ----------
function mealsView() {
  const t = goals(), mp = S.mealPlan, pref = mp?.prefs || { diet: 'omnivore', meals: 4, avoid: [], dislikes: '' };
  return `<h1>Meal plan</h1><form class="card" data-f="mealplan">
  ${field('Diet', select('diet', [['omnivore', 'Everything'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan']], pref.diet))}
  ${field('Meals per day', select('meals', [[3, '3'], [4, '4'], [5, '5']], pref.meals))}
  <p>Allergies or foods to avoid</p>${checks('avoid', [['dairy', 'Dairy'], ['egg', 'Eggs'], ['gluten', 'Gluten'], ['nuts', 'Nuts'], ['soy', 'Soy'], ['fish', 'Fish'], ['shellfish', 'Shellfish']], pref.avoid)}
  ${field('Dislikes (comma separated)', `<input name="dislikes" value="${esc(pref.dislikes)}" placeholder="tofu, tuna">`)}
  <button class="primary">${mp ? 'Make a new week' : 'Plan my week'}</button>
  <small>Ingredient tags cover the main ingredient only. If you have an allergy, check every product label.</small></form>
  ${mp ? mp.days.map((d, i) => `<details class="card" ${i === 0 ? 'open' : ''}><summary><b>Day ${i + 1}</b><span>${Math.round(d.total.kcal)} kcal · ${Math.round(d.total.p)} g protein</span></summary>
    ${d.meals.map((m, j) => `<div class="meal"><header><h3>${m.slot}: ${m.name}</h3><button data-a="logplan" data-d="${i}" data-m="${j}">Log</button></header>
    <ul>${m.items.map(x => `<li>${x.label}: ${x.grams} g</li>`).join('')}</ul><small>${Math.round(m.total.kcal)} kcal · P ${Math.round(m.total.p)} · C ${Math.round(m.total.c)} · F ${Math.round(m.total.f)}</small></div>`).join('')}</details>`).join('')
    + `<details class="card"><summary><b>Grocery list</b><span>7 days</span></summary><ul>${groceries(mp).map(([l, g]) => `<li>${l}: ${g >= 1000 ? (g / 1000).toFixed(1) + ' kg' : g + ' g'}</li>`).join('')}</ul><small>Cooked foods are listed at cooked weight, so buy less dry rice, pasta and beans.</small></details>` : ''}
  <details class="card"><summary><b>How your targets are set</b></summary>
  <p>${t.kcal} kcal, ${t.protein} g protein, ${t.carbs} g carbs, ${t.fat} g fat. Estimated maintenance: ${t.maintenance} kcal.</p>
  <ul><li>Resting energy from the Mifflin-St Jeor equation, times an activity factor. It is an estimate and can be off by 10% or more.<br>${cites(['msj', 'frank'])}</li>
  <li>Protein ${t.perKg} g per kg. About 1.6 g/kg covers muscle gain for most; the higher end helps keep muscle while dieting.<br>${cites(['morton', 'issnP', 'issnD'])}</li>
  <li>Weight loss of 0.5-1% of body weight a week helps keep muscle.<br>${cites(['helms'])}</li>
  <li>Fat at 28% of calories, carbs as the rest, fiber at 14 g per 1,000 kcal: standard planning conventions.</li></ul>
  <small>The recipes themselves are simple templates written for this app, not from a study.</small></details>`;
}

// ---------- Training ----------
function trainView() {
  if (S.session) return sessionView();
  const p = S.plan, o = p?.created || { goal: 'muscle', experience: 'beginner', equipment: 'gym', days: 3, minutes: 60, limits: [], priority: '' };
  const form = `<form class="card" data-f="plan">
  ${field('Main goal', select('goal', [['muscle', 'Build muscle'], ['strength', 'Get stronger'], ['fatloss', 'Lose fat, keep muscle'], ['general', 'General health']], o.goal))}
  ${field('Experience', select('experience', [['beginner', 'Under 1 year'], ['intermediate', '1-3 years'], ['advanced', '3+ years']], o.experience))}
  ${field('Equipment', select('equipment', [['gym', 'Full gym'], ['dumbbells', 'Dumbbells and bench'], ['bodyweight', 'Bodyweight only']], o.equipment))}
  ${field('Days per week', select('days', [2, 3, 4, 5, 6].map(n => [n, n]), o.days))}
  ${field('Minutes per session', select('minutes', [30, 45, 60, 75, 90].map(n => [n, n]), o.minutes))}
  ${field('Extra focus', select('priority', [['', 'None'], ...MUSCLES.map(m => [m, m])], o.priority))}
  <p>Sore or injured areas</p>${checks('limits', [['knee', 'Knees'], ['shoulder', 'Shoulders'], ['back', 'Lower back']], o.limits)}
  <label class="consent"><input type="checkbox" name="cleared" required>No chest pain, fainting or known heart condition, or a doctor has cleared me to train.</label>
  <button class="primary">${p ? 'Rebuild plan' : 'Build my plan'}</button></form>`;
  const history = S.workouts.slice(-6).reverse().map(w => `<div class="row"><div>${esc(w.name)}<small>${nice(w.date)} · ${w.cardio ? w.minutes + ' min' : 'sets: ' + w.exercises.reduce((s, e) => s + e.sets.length, 0)}</small></div><button data-a="delworkout" data-i="${S.workouts.indexOf(w)}">✕</button></div>`).join('');
  return `<h1>Train</h1>${p ? p.days.map((d, i) => `<details class="card"><summary><b>${d.name}</b><span>${d.exercises.length} exercises</span></summary>
    ${d.exercises.map(e => `<div class="row"><div>${e.name}<small>${e.sets} × ${e.reps} · ${e.rir} reps in reserve · rest ${e.rest / 60} min</small></div></div>`).join('')}
    <button class="primary" data-a="start" data-i="${i}">Start workout</button></details>`).join('') : ''}
  <div class="btns"><button data-a="start" data-i="-1">Log a free workout</button><button data-a="cardio">Log cardio</button></div>
  ${p ? `<details class="card"><summary><b>Why this plan</b></summary><p>${p.cardio}</p>${p.notes.map(n => `<p class="note">${n}</p>`).join('')}
    <p>Weekly sets: ${Object.entries(p.volume).map(([m, n]) => `${m} ${n}`).join(', ')}</p>
    <ul>${p.rationale.map(([text, ids]) => `<li>${text}<br>${cites(ids)}</li>`).join('')}</ul><small>Exercise choice and the weekly split are app design choices. Research supports the training dose more than any particular exercise list.</small></details>` : ''}
  ${history ? `<section class="card"><h2>Recent</h2>${history}</section>` : ''}
  <details ${p ? '' : 'open'}><summary class="card"><b>Plan builder</b></summary>${form}</details>`;
}
const lastSets = name => [...S.workouts].reverse().flatMap(w => w.exercises || []).find(e => e.name === name)?.sets;
function sessionView() {
  return `<h1>${esc(S.session.name)}</h1>${S.session.exercises.map((e, i) => {
    const last = lastSets(e.name);
    const hint = suggest(last && last.map(s => ({ ...s, weight: s.weight ? showW(s.weight) : 0 })), e.reps);
    return `<section class="card"><h2>${esc(e.name)}</h2><small>${e.target}</small>${hint ? `<p class="note">${hint}</p>` : ''}
    ${e.rows.map((r, j) => `<div class="set"><span>${j + 1}</span><input inputmode="decimal" data-set="${i},${j},weight" value="${esc(r.weight)}" placeholder="${wUnit()}"><input inputmode="numeric" data-set="${i},${j},reps" value="${esc(r.reps)}" placeholder="reps"></div>`).join('')}
    <button data-a="addset" data-i="${i}">+ Set</button></section>`;
  }).join('')}
  <div class="btns"><button data-a="addex">+ Exercise</button></div>
  <button class="primary" data-a="finish">Finish workout</button><button data-a="discard">Discard</button>`;
}
function startSession(i) {
  const d = i < 0 ? { name: 'Free workout', exercises: [] } : S.plan.days[i];
  S.session = { name: d.name, exercises: d.exercises.map(e => newExercise(e.name, e.sets, e.reps, `${e.sets} × ${e.reps}, ${e.rir} in reserve`)) };
}
const newExercise = (name, sets = 3, reps = '8-12', target = '') => {
  const last = lastSets(name) || [];
  return { name, reps, target, rows: Array.from({ length: sets }, (_, j) => ({ weight: last[j]?.weight ? showW(last[j].weight) : '', reps: '' })) };
};

// ---------- Progress ----------
function chart(points) {
  if (points.length < 2) return '<p>Log two or more weigh-ins to see a chart.</p>';
  const x = d => new Date(d + 'T12:00:00').getTime(), xs = points.map(p => x(p.date)), ys = points.map(p => showW(p.kg));
  const avg = points.map(p => { const w = points.filter(q => x(p.date) - x(q.date) >= 0 && x(p.date) - x(q.date) < 7 * 864e5); return showW(w.reduce((s, q) => s + q.kg, 0) / w.length); });
  const lo = Math.min(...ys) - 1, hi = Math.max(...ys) + 1;
  const px = v => 36 + (v - xs[0]) / (xs.at(-1) - xs[0] || 1) * 300, py = v => 10 + (hi - v) / (hi - lo) * 130;
  return `<svg viewBox="0 0 346 165" role="img" aria-label="Body weight chart">
  ${[lo + 1, (lo + hi) / 2, hi - 1].map(v => `<line x1="36" x2="336" y1="${py(v)}" y2="${py(v)}" class="grid"/><text x="0" y="${py(v) + 4}">${v.toFixed(0)}</text>`).join('')}
  ${points.map((p, i) => `<circle cx="${px(xs[i])}" cy="${py(ys[i])}" r="3"/>`).join('')}
  <polyline points="${points.map((p, i) => `${px(xs[i])},${py(avg[i])}`).join(' ')}"/>
  <text x="36" y="160">${nice(points[0].date)}</text><text x="336" y="160" text-anchor="end">${nice(points.at(-1).date)}</text></svg>
  <small>Dots are weigh-ins. The line is your 7-day average, which is the number to watch.</small>`;
}
function progressView() {
  const est = tdee(), week = Array.from({ length: 7 }, (_, i) => shift(today(), -i)).map(d => eaten(d).kcal).filter(Boolean);
  return `<h1>Progress</h1><form class="card" data-f="weight">${field(`Today's weight (${wUnit()})`, '<input name="w" type="number" inputmode="decimal" step="0.1" min="30" max="700" required>')}<button class="primary">Save weigh-in</button></form>
  <section class="card">${chart(S.weights)}</section>
  <section class="card"><h2>Last 7 days</h2><p>${week.length ? `Average ${Math.round(week.reduce((a, b) => a + b, 0) / week.length)} kcal over ${week.length} logged ${week.length === 1 ? 'day' : 'days'}.` : 'No food logged yet.'}</p>
  <p>${est ? `From your own logs and weight trend, maintenance looks like about <b>${est} kcal</b>.` : 'After 2+ weeks of food logs and weigh-ins, the app estimates your real maintenance calories.'}</p>
  ${est ? `<button data-a="adaptive">${S.profile.useAdaptive ? 'Go back to the formula estimate' : 'Use this for my targets'}</button>` : ''}</section>
  <section class="card">${S.weights.slice(-7).reverse().map(w => `<div class="row"><div>${nice(w.date)}</div><b>${showW(w.kg)} ${wUnit()}</b><button data-a="delweight" data-d="${w.date}">✕</button></div>`).join('') || 'No weigh-ins yet.'}</section>`;
}

// ---------- Settings ----------
function profileForm() {
  const p = S.profile || { sex: 'male', age: '', heightCm: '', weightKg: '', activity: 'light', goal: 'maintain', ratePct: 0.5 };
  const ft = p.heightCm ? Math.floor(p.heightCm / 2.54 / 12) : '', inch = p.heightCm ? Math.round(p.heightCm / 2.54 - ft * 12) : '';
  const num = (n, v, extra = '') => `<input name="${n}" type="number" inputmode="decimal" step="any" value="${v}" ${extra} required>`;
  return `<form class="card" data-f="profile">
  ${field('Units', select('units', [['imperial', 'lb / ft'], ['metric', 'kg / cm']], S.units))}
  ${field('Sex (for the energy equation)', select('sex', [['male', 'Male'], ['female', 'Female']], p.sex))}
  ${field('Age', num('age', p.age, 'min="13" max="100"'))}
  <div data-u="imperial" class="two">${field('Height (ft)', num('ft', ft, 'min="3" max="8"'))}${field('(in)', num('in', inch, 'min="0" max="11.9"'))}</div>
  <div data-u="metric">${field('Height (cm)', num('cm', p.heightCm ? Math.round(p.heightCm) : '', 'min="100" max="250"'))}</div>
  ${field('Weight', num('weight', p.weightKg ? showW(p.weightKg) : '', 'min="30" max="700"'))}
  ${field('Daily activity', select('activity', [['sedentary', 'Mostly sitting'], ['light', 'Lightly active, 1-3 workouts'], ['moderate', 'Active, 3-5 workouts'], ['active', 'Very active']], p.activity))}
  ${field('Goal', select('goal', [['lose', 'Lose fat'], ['maintain', 'Maintain'], ['gain', 'Gain muscle']], p.goal))}
  ${field('If losing, how fast', select('ratePct', [[0.25, 'Gentle: 0.25% a week'], [0.5, 'Steady: 0.5% a week'], [0.75, '0.75% a week'], [1, 'Fast: 1% a week']], p.ratePct))}
  <label class="consent"><input type="checkbox" name="pregnant" ${p.pregnant ? 'checked' : ''}>Pregnant or breastfeeding</label>
  <label class="consent"><input type="checkbox" name="edHistory" ${p.edHistory ? 'checked' : ''}>I have had an eating disorder</label>
  <button class="primary">Save</button></form>`;
}
function syncUnits() {
  const sel = view.querySelector('[name=units]'); if (!sel) return;
  view.querySelectorAll('[data-u]').forEach(el => { const on = el.dataset.u === sel.value; el.hidden = !on; el.querySelectorAll('input').forEach(i => i.disabled = !on); });
}
function settingsView() {
  return `<h1>You</h1>${profileForm()}
  <section class="card"><h2>Backup</h2><p>Your data is only on this phone. Deleting the app or clearing Safari data erases it, so save a backup now and then.</p>
  <small>${S.lastBackup ? 'Last backup: ' + nice(S.lastBackup) : 'No backup yet.'}</small>
  <div class="btns"><button data-a="export">Export backup</button><label class="button">Restore<input type="file" id="restore" accept=".json,application/json" hidden></label></div></section>
  <small>Reference foods: TempoLife dataset (tempolife.app), CC-BY-4.0, from USDA FoodData Central. Barcodes: Open Food Facts (ODbL). Barcode reading: ZXing. This app is not medical advice.</small>`;
}

// ---------- Wiring ----------
function render() {
  if (!S.profile) { view.innerHTML = `<h1>Welcome to CalPro</h1><p>A few details to set your targets.</p>${profileForm()}`; syncUnits(); $('nav').hidden = true; return; }
  $('nav').hidden = false;
  view.innerHTML = { today: todayView, meals: mealsView, train: trainView, progress: progressView, you: settingsView }[tab]();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  syncUnits();
}

const actions = {
  close: closeSheet,
  day: b => { day = shift(day, +b.dataset.n); },
  add: b => addSheet(b.dataset.meal),
  del: b => { S.log[day].splice(+b.dataset.i, 1); },
  pick: b => portionSheet(hits[+b.dataset.i], typed),
  recent: b => { const x = Object.values(S.log).flat().reverse().find(y => y.name === b.dataset.n); const k = 100 / x.grams; portionSheet({ name: x.name, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: (x.fib || 0) * k, serving: x.grams, src: 'your log' }); },
  scan: scanSheet, custom: () => customSheet(),
  savemeal: b => { const name = prompt('Name this meal'); if (name) S.meals.push({ name, items: (S.log[day] || []).filter(x => x.meal === b.dataset.meal) }); },
  usemeal: b => { (S.log[day] ||= []).push(...S.meals[+b.dataset.i].items.map(x => ({ ...x, meal: addMeal }))); closeSheet(); },
  delmeal: b => { if (confirm('Delete this saved meal?')) { S.meals.splice(+b.dataset.i, 1); addSheet(addMeal); } },
  logplan: b => {
    const m = S.mealPlan.days[+b.dataset.d].meals[+b.dataset.m];
    const slot = m.slot.startsWith('Snack') ? 'Snacks' : m.slot;
    m.items.forEach(x => logFood(DB.find(f => f.name === x.ref), x.grams, slot));
    day = today(); tab = 'today';
  },
  start: b => startSession(+b.dataset.i),
  addset: b => S.session.exercises[+b.dataset.i].rows.push({ weight: '', reps: '' }),
  addex: () => openSheet(`<h2>Add exercise</h2><form data-f="addex">${field('Name', `<input name="name" list="exlist" required autocomplete="off"><datalist id="exlist">${EXERCISES.map(e => `<option>${e.name}</option>`).join('')}</datalist>`)}<button class="primary">Add</button></form>`),
  discard: () => { if (confirm('Discard this workout?')) S.session = null; },
  finish: () => {
    const exercises = S.session.exercises.map(e => ({ name: e.name, sets: e.rows.filter(r => +r.reps > 0).map(r => ({ weight: toKg(+String(r.weight).replace(',', '.') || 0), reps: +r.reps })) })).filter(e => e.sets.length);
    if (!exercises.length) return alert('Enter reps for at least one set, or discard.');
    S.workouts.push({ date: today(), name: S.session.name, exercises }); S.session = null;
  },
  cardio: () => openSheet(`<h2>Log cardio</h2><form data-f="cardio">${field('Activity', '<input name="name" value="Brisk walk" required>')}${field('Minutes', '<input name="minutes" type="number" inputmode="numeric" min="1" required>')}<button class="primary">Save</button></form>`),
  delworkout: b => { if (confirm('Delete this workout?')) S.workouts.splice(+b.dataset.i, 1); },
  delweight: b => { S.weights = S.weights.filter(w => w.date !== b.dataset.d); },
  adaptive: () => { S.profile.useAdaptive = !S.profile.useAdaptive; },
  export: async () => {
    const file = new File([JSON.stringify(S)], `calpro-backup-${today()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { return; } }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); }
    S.lastBackup = today();
  },
};
const forms = {
  log: d => { logFood(picked, +d.get('grams'), d.get('meal')); closeSheet(); },
  code: d => found(d.get('code')),
  custom: (d, form) => {
    const serving = +d.get('serving'), k = 100 / serving;
    const food = { name: d.get('name').trim(), src: 'you', serving, code: form.dataset.code || undefined };
    for (const m of ['kcal', 'p', 'c', 'f', 'fib']) food[m] = +(d.get(m) || 0) * k;
    S.custom.push(food); portionSheet(food);
  },
  mealplan: d => {
    const prefs = { diet: d.get('diet'), meals: +d.get('meals'), avoid: d.getAll('avoid'), dislikes: d.get('dislikes') };
    const plan = buildMealPlan(prefs, goals(), DB);
    if (plan.error) return alert(plan.error);
    S.mealPlan = { ...plan, prefs };
  },
  plan: d => { S.plan = buildPlan({ goal: d.get('goal'), experience: d.get('experience'), equipment: d.get('equipment'), days: +d.get('days'), minutes: +d.get('minutes'), priority: d.get('priority'), limits: d.getAll('limits') }); scrollTo(0, 0); },
  addex: d => { S.session.exercises.push(newExercise(d.get('name').trim())); closeSheet(); },
  cardio: d => { S.workouts.push({ date: today(), name: d.get('name'), cardio: true, minutes: +d.get('minutes'), exercises: [] }); closeSheet(); },
  weight: d => {
    const kg = toKg(+d.get('w'));
    S.weights = [...S.weights.filter(w => w.date !== today()), { date: today(), kg }].sort((a, b) => a.date.localeCompare(b.date));
    S.profile.weightKg = kg;
  },
  profile: d => {
    S.units = d.get('units');
    const heightCm = metric() ? +d.get('cm') : (+d.get('ft') * 12 + +d.get('in')) * 2.54;
    const first = !S.profile;
    S.profile = { ...S.profile, sex: d.get('sex'), age: +d.get('age'), heightCm, weightKg: toKg(+d.get('weight')), activity: d.get('activity'), goal: d.get('goal'), ratePct: +d.get('ratePct'), pregnant: d.has('pregnant'), edHistory: d.has('edHistory') };
    if (first) { tab = 'today'; if (!S.weights.length) S.weights.push({ date: today(), kg: S.profile.weightKg }); }
    const t = goals(); alert(`Daily target: ${t.kcal} kcal, ${t.protein} g protein.${t.notes.length ? '\n\n' + t.notes.join('\n') : ''}`);
    scrollTo(0, 0);
  },
};

document.addEventListener('click', async ev => {
  const nav = ev.target.closest('nav button');
  if (nav) { tab = nav.dataset.tab; render(); scrollTo(0, 0); return; }
  const b = ev.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  await actions[a](b);
  if (['add', 'pick', 'recent', 'scan', 'custom', 'cardio', 'addex', 'close', 'delmeal'].includes(a)) return;
  await commit(); render();
});
document.addEventListener('submit', async ev => {
  ev.preventDefault();
  const form = ev.target, type = form.dataset.f;
  forms[type](new FormData(form), form);
  if (type === 'code') return;
  await commit(); render();
});
document.addEventListener('input', ev => {
  const s = ev.target.dataset.set;
  if (s && S.session) { const [i, j, k] = s.split(','); S.session.exercises[i].rows[j][k] = ev.target.value; commit(); }
});
document.addEventListener('change', async ev => {
  if (ev.target.name === 'units') { syncUnits(); const w = view.querySelector('[name=weight]'); if (w.value) w.value = (ev.target.value === 'metric' ? w.value * LB : w.value / LB).toFixed(1); }
  if (ev.target.id === 'restore') {
    try {
      const data = JSON.parse(await ev.target.files[0].text());
      if (data.v !== 1 || !data.log || !Array.isArray(data.weights)) throw new Error('Not a CalPro backup.');
      if (!confirm('Replace everything on this phone with this backup?')) return;
      S = { ...EMPTY(), ...data }; await commit(); render();
    } catch (e) { alert('Restore failed: ' + e.message); }
  }
});

(async () => {
  try {
    [S, DB] = await Promise.all([load(), fetch('./data/foods.json').then(r => r.json()).then(rows => rows.map(toFood))]);
    render();
  } catch (e) { view.innerHTML = `<p>Could not start: ${esc(e.message)}</p>`; }
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
})();
