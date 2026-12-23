import { load, save, EMPTY } from './store.js';
import { LB, targets, adaptiveTdee } from './nutrition.js';
import { toFood, search, parseEntry, gramsFor, scale, fromOff } from './foods.js';
import { startScanner, lookup } from './scan.js';
import { buildPlan, suggest, EXERCISES, MUSCLES } from './training.js';
import { buildMealPlan, groceries } from './meals.js';
import { SOURCES } from './sources.js';
import { pipSvg, skyFor, react } from './pip.js';
import { icon, animate, num, ring, toast, celebrate, plate, calm } from './ui.js';

let S, DB = [], tab = 'today', day = today(), stopScan = null, scanId = 0, planDay = 0, ticked = '', mood = null;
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

let sheetTimer;
function openSheet(html) {
  closeScan(); clearTimeout(sheetTimer); const was = !sheet.hidden && !sheet.classList.contains('out');
  sheet.classList.remove('out'); sheet.innerHTML = `<div class="panel ${was ? 'swap' : ''}" role="dialog" aria-modal="true"><div class="grab"></div><button class="x" data-a="close" aria-label="Close">${icon('x')}</button>${html}</div>`; sheet.hidden = false;
}
function closeScan() { scanId++; if (stopScan) stopScan(); stopScan = null; }
function closeSheet() { closeScan(); if (sheet.hidden) return; sheet.classList.add('out'); clearTimeout(sheetTimer); sheetTimer = setTimeout(() => { sheet.hidden = true; sheet.innerHTML = ''; }, calm() ? 0 : 200); }
const head = (title, sub = '') => `<div class="head"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;

// ---------- Today ----------
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const MACROS = [['p', 'protein', 'Protein'], ['c', 'carbs', 'Carbs'], ['f', 'fat', 'Fat'], ['fib', 'fiber', 'Fiber']];
const mealNow = (h = new Date().getHours()) => h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h >= 17 && h < 21 ? 'Dinner' : 'Snacks';
const trained = d => S.workouts.some(w => w.date === d);
function pipLine(t, e) {
  const h = new Date().getHours(), gap = Math.round(t.protein - e.p);
  if (day !== today()) return e.kcal ? `${Math.round(e.p)} g protein that day.` : 'Nothing logged. That’s fine.';
  if (!e.kcal) return h < 11 ? 'Morning! What’s for breakfast?' : h >= 21 || h < 5 ? 'Quiet day. See you tomorrow.' : 'Ready when you are.';
  if (gap <= 0) return 'Protein is covered for today.';
  if (e.kcal >= t.kcal * .9) return 'Nicely fed for today.';
  if (trained(day)) return `Good session. ${gap} g protein to go.`;
  return `${gap} g protein to go today.`;
}
function todayView() {
  const t = goals(), e = eaten(day), left = Math.round(t.kcal - e.kcal), share = e.kcal / t.kcal, sky = day === today() ? skyFor() : 'day';
  const face = sky === 'night' ? 'sleep' : share >= .9 ? 'full' : 'happy';
  const days = Array.from({ length: 35 }, (_, i) => shift(today(), i - 34)); if (!days.includes(day)) days.unshift(day);
  return `<section class="hero ${sky}"><div class="orb"></div><div class="cloud a"></div><div class="cloud b"></div>
  <div class="top"><label class="date"><h1>${nice(day)}</h1><input type="date" id="jump" value="${day}" max="${today()}" aria-label="Choose a day"></label><button class="you" data-a="you" aria-label="You and settings">${icon('you')}</button></div>
  <div class="week">${days.map(d => { const x = new Date(d + 'T12:00:00'); return `<button data-a="day" data-d="${d}" class="${d === day ? 'on' : ''}" aria-label="${nice(d)}"><small>${x.toLocaleDateString(undefined, { weekday: 'narrow' })}</small>${ring('w' + d, eaten(d).kcal / t.kcal, '', 17, 3)}<b>${x.getDate()}</b></button>`; }).join('')}</div>
  <div class="stage"><div class="count"><div class="big">${num('left' + day, Math.abs(left))}</div><b>kcal ${left < 0 ? 'over' : 'left'}</b><small>${Math.round(e.kcal).toLocaleString()} of ${t.kcal.toLocaleString()} eaten</small><p class="say">${pipLine(t, e)}</p></div>
  <button class="pipbtn" data-a="poke" aria-label="Say hi to Pip">${pipSvg({ share, mood: face, band: trained(day) })}</button></div></section>
  <section class="card macros">${MACROS.map(([k, g, label]) => `<div class="${k}">${ring('m' + k, e[k] / t[g])}<b>${num('n' + k + day, e[k])}</b><span>${label}</span><small>of ${t[g]} g</small></div>`).join('')}</section>
  ${MEALS.map(m => {
    const items = (S.log[day] || []).map((x, i) => [x, i]).filter(([x]) => x.meal === m);
    return `<section class="card mealcard ${m}"><header><i class="badge">${icon(m)}</i><h2>${m}</h2><span>${items.length ? Math.round(items.reduce((s, [x]) => s + x.kcal, 0)).toLocaleString() + ' kcal' : ''}</span><button class="round" data-a="add" data-meal="${m}" aria-label="Add to ${m}">${icon('plus')}</button></header>
    ${items.map(([x, i]) => `<div class="row ${x === fresh ? 'fresh' : ''}"><div>${esc(x.name)}<small>${x.grams} g · P ${x.p} · C ${x.c} · F ${x.f}</small></div><b>${x.kcal}</b><button class="quiet" data-a="del" data-i="${i}" aria-label="Remove">${icon('x')}</button></div>`).join('')}
    ${items.length > 1 ? `<button class="link" data-a="savemeal" data-meal="${m}">Save as a meal</button>` : ''}</section>`;
  }).join('')}`;
}
let fresh = null;

let addMeal = 'Breakfast';
function addSheet(meal) {
  addMeal = meal;
  const recent = [...new Map(Object.values(S.log).flat().reverse().map(x => [x.name, x])).values()].slice(0, 8);
  openSheet(`<h2>Add food</h2><div class="seg">${MEALS.map(m => `<button data-a="mealpick" data-meal="${m}" class="${m === meal ? 'on' : ''}">${m}</button>`).join('')}</div>
  <input id="q" type="search" placeholder='Try "2 eggs" or "150g chicken"' autocomplete="off">
  <div class="btns"><button data-a="scan">${icon('scan')} Scan barcode</button><button data-a="custom">${icon('plus')} New food</button></div>
  <div id="results">
  ${S.meals.length ? '<h3>Saved meals</h3>' + S.meals.map((m, i) => `<div class="row"><button class="pick" data-a="usemeal" data-i="${i}">${esc(m.name)}<small>${m.items.length} foods · ${Math.round(m.items.reduce((s, x) => s + x.kcal, 0))} kcal</small></button><button class="quiet" data-a="delmeal" data-i="${i}" aria-label="Delete">${icon('x')}</button></div>`).join('') : ''}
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
  ${field('Meal', select('meal', MEALS.map(m => [m, m]), addMeal))}<div id="preview" class="mini"></div><button class="primary">Add</button></form>`);
  const input = sheet.querySelector('[name=grams]');
  const preview = () => { const m = scale(food, +input.value || 0); $('#preview').innerHTML = `<div><b>${m.kcal}</b>kcal</div><div class="p"><b>${m.p} g</b>protein</div><div class="c"><b>${m.c} g</b>carbs</div><div class="f"><b>${m.f} g</b>fat</div>`; };
  input.addEventListener('input', preview); preview();
}
function logFood(food, grams, meal) { fresh = { name: food.name, grams: Math.round(grams), meal, ...scale(food, grams) }; (S.log[day] ||= []).push(fresh); }
// Run a food change, then let Pip react to it.
function withReaction(fn) { const goal = goals().protein, before = eaten(day).p; fn(); mood = before < goal && eaten(day).p >= goal ? 'cheer' : 'eat'; }

async function scanSheet() {
  openSheet(`<h2>Scan a barcode</h2><div class="cam"><video id="cam" playsinline muted></video><i></i></div><p id="scanmsg">Point the camera at the barcode.</p>
  <form data-f="code">${field('Or type the number', '<input name="code" inputmode="numeric" pattern="[0-9]{6,14}" required>')}<button>Look up</button></form>`);
  const mine = scanId;
  try { const stop = await startScanner($('#cam'), found); if (mine === scanId) stopScan = stop; else stop(); }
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
  const d = mp?.days[planDay = Math.min(planDay, (mp?.days.length || 1) - 1)];
  const form = `<form class="card" data-f="mealplan">
  ${field('Diet', select('diet', [['omnivore', 'Everything'], ['pescatarian', 'Pescatarian'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan']], pref.diet))}
  ${field('Meals per day', select('meals', [[3, '3'], [4, '4'], [5, '5']], pref.meals))}
  <p>Allergies or foods to avoid</p>${checks('avoid', [['dairy', 'Dairy'], ['egg', 'Eggs'], ['gluten', 'Gluten'], ['nuts', 'Nuts'], ['soy', 'Soy'], ['fish', 'Fish'], ['shellfish', 'Shellfish']], pref.avoid)}
  ${field('Dislikes (comma separated)', `<input name="dislikes" value="${esc(pref.dislikes)}" placeholder="tofu, tuna">`)}
  <button class="primary">${mp ? 'Make a new week' : 'Plan my week'}</button>
  <small>Ingredient tags cover the main ingredient only. If you have an allergy, check every product label.</small></form>`;
  return `${head('Meal plan', mp ? `${Math.round(d.total.kcal).toLocaleString()} kcal and ${Math.round(d.total.p)} g protein on day ${planDay + 1}` : 'A week of meals fitted to your targets.')}
  ${mp ? `<div class="seg days">${mp.days.map((_, i) => `<button data-a="planday" data-i="${i}" class="${i === planDay ? 'on' : ''}" aria-label="Day ${i + 1}">${i + 1}</button>`).join('')}</div>
    ${d.meals.map((m, j) => `<section class="card dish"><header>${plate(m.items)}<div><small>${m.slot}</small><h2>${m.name}</h2></div></header>
    <ul>${m.items.map(x => `<li><span>${x.label}</span><b>${x.grams} g</b></li>`).join('')}</ul>
    <footer><small>${Math.round(m.total.kcal)} kcal · P ${Math.round(m.total.p)} · C ${Math.round(m.total.c)} · F ${Math.round(m.total.f)}</small><button data-a="logplan" data-d="${planDay}" data-m="${j}">I ate this</button></footer></section>`).join('')}
    <details class="card"><summary><b>Grocery list</b><span>7 days</span></summary><ul class="list">${groceries(mp).map(([l, g]) => `<li><span>${l}</span><b>${g >= 1000 ? (g / 1000).toFixed(1) + ' kg' : g + ' g'}</b></li>`).join('')}</ul><small>Cooked foods are listed at cooked weight, so buy less dry rice, pasta and beans.</small></details>
    <details class="fold"><summary class="card"><b>Preferences and new week</b></summary>${form}</details>` : form}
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
  const history = S.workouts.slice(-6).reverse().map(w => `<div class="row"><div>${esc(w.name)}<small>${nice(w.date)} · ${w.cardio ? w.minutes + ' min' : 'sets: ' + w.exercises.reduce((s, e) => s + e.sets.length, 0)}</small></div><button class="quiet" data-a="delworkout" data-i="${S.workouts.indexOf(w)}" aria-label="Delete">${icon('x')}</button></div>`).join('');
  const done = p ? [...S.workouts].reverse().find(w => p.days.some(d => d.name === w.name)) : null;
  const next = p ? (done ? (Math.max(done.planDay ?? p.days.findIndex(d => d.name === done.name), 0) + 1) % p.days.length : 0) : 0;
  const moves = d => d.exercises.map(e => `<div class="row"><div>${e.name}<small>${e.rir} reps in reserve · rest ${e.rest / 60} min</small></div><b>${e.sets} × ${e.reps}</b></div>`).join('');
  const most = p ? Math.max(...Object.values(p.volume)) : 1;
  return `${head('Train', p ? `${p.days.length} days a week. ${p.cardio.split('.')[0]}.` : 'Tell me about you and I’ll build a plan.')}
  ${p ? `<section class="card next"><small>Up next</small><h2>${p.days[next].name}</h2><p>${p.days[next].exercises.length} exercises, ${p.days[next].exercises.reduce((s, e) => s + e.sets, 0)} sets</p><button class="primary" data-a="start" data-i="${next}">Start workout</button><details><summary><b>See exercises</b></summary>${moves(p.days[next])}</details></section>
  ${p.days.map((d, i) => i === next ? '' : `<details class="card"><summary><b>${d.name}</b><span>${d.exercises.length} exercises</span></summary>${moves(d)}<button class="primary" data-a="start" data-i="${i}">Start workout</button></details>`).join('')}` : ''}
  <div class="btns"><button data-a="start" data-i="-1">Free workout</button><button data-a="cardio">Log cardio</button></div>
  ${p ? `<section class="card"><h2>Weekly sets per muscle</h2><div class="vol">${Object.entries(p.volume).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<div><span>${m}</span><i><u data-k="v${m}" data-from="0%" data-prop="width" data-to="${n / most * 100}%"></u></i><b>${n}</b></div>`).join('')}</div></section>
  <details class="card"><summary><b>Why this plan</b></summary><p>${p.cardio}</p>${p.notes.map(n => `<p class="note">${n}</p>`).join('')}
    <ul>${p.rationale.map(([text, ids]) => `<li>${text}<br>${cites(ids)}</li>`).join('')}</ul><small>Exercise choice and the weekly split are app design choices. Research supports the training dose more than any particular exercise list.</small></details>` : ''}
  ${history ? `<section class="card"><h2>Recent</h2>${history}</section>` : ''}
  ${p ? `<details class="fold"><summary class="card"><b>Change my plan</b></summary>${form}</details>` : form}`;
}
const lastSets = name => [...S.workouts].reverse().flatMap(w => w.exercises || []).find(e => e.name === name)?.sets;
const guess = (e, j) => lastSets(e.name)?.[j]?.reps || /^\d+/.exec(e.reps)?.[0] || '';
function sessionView() {
  const rows = S.session.exercises.flatMap(e => e.rows), done = rows.filter(r => r.done).length;
  return `${head(esc(S.session.name), `${done} of ${rows.length} sets done`)}<div class="meter"><u data-k="sess" data-from="0%" data-prop="width" data-to="${rows.length ? done / rows.length * 100 : 0}%"></u></div>
  ${S.session.exercises.map((e, i) => {
    const last = lastSets(e.name);
    const hint = suggest(last && last.map(s => ({ ...s, weight: s.weight ? showW(s.weight) : 0 })), e.reps);
    return `<section class="card ${e.rows.length && e.rows.every(r => r.done) ? 'alldone' : ''}"><h2>${esc(e.name)}</h2><small>${esc(e.target)}</small>${hint ? `<p class="note">${esc(hint)}</p>` : ''}
    ${e.rows.map((r, j) => `<div class="set ${r.done ? 'done' : ''}"><span>${j + 1}</span><input inputmode="decimal" aria-label="Weight" data-set="${i},${j},weight" value="${esc(r.weight)}" placeholder="${wUnit()}"><input inputmode="numeric" aria-label="Reps" data-set="${i},${j},reps" value="${esc(r.reps)}" placeholder="${esc(guess(e, j))} reps"><button class="tick ${ticked === i + ',' + j ? 'pop' : ''}" data-a="tick" data-i="${i}" data-j="${j}" aria-label="Set done" aria-pressed="${!!r.done}">${icon('check')}</button></div>`).join('')}
    <button class="link" data-a="addset" data-i="${i}">Add a set</button></section>`;
  }).join('')}
  <div class="btns"><button data-a="addex">${icon('plus')} Exercise</button></div>
  <button class="primary" data-a="finish">Finish workout</button><button class="link" data-a="discard">Discard workout</button>`;
}
function startSession(i) {
  const d = i < 0 ? { name: 'Free workout', exercises: [] } : S.plan.days[i];
  S.session = { name: d.name, planDay: i < 0 ? undefined : i, exercises: d.exercises.map(e => newExercise(e.name, e.sets, e.reps, `${e.sets} × ${e.reps}, ${e.rir} in reserve`, e.rest)) };
}
const newExercise = (name, sets = 3, reps = '8-12', target = '', rest = 90) => {
  const last = lastSets(name) || [];
  return { name, reps, target, rest, rows: Array.from({ length: sets }, (_, j) => ({ weight: last[j]?.weight ? showW(last[j].weight) : '', reps: '' })) };
};

// ---------- Progress ----------
function chart(points) {
  if (points.length < 2) return '<p>Log two or more weigh-ins to see a chart.</p>';
  const x = d => new Date(d + 'T12:00:00').getTime(), xs = points.map(p => x(p.date)), ys = points.map(p => showW(p.kg));
  const avg = points.map(p => { const w = points.filter(q => x(p.date) - x(q.date) >= 0 && x(p.date) - x(q.date) < 7 * 864e5); return showW(w.reduce((s, q) => s + q.kg, 0) / w.length); });
  const lo = Math.min(...ys) - 1, hi = Math.max(...ys) + 1;
  const px = v => 36 + (v - xs[0]) / (xs.at(-1) - xs[0] || 1) * 300, py = v => 10 + (hi - v) / (hi - lo) * 130;
  const line = points.map((p, i) => `${px(xs[i]).toFixed(1)},${py(avg[i]).toFixed(1)}`).join(' ');
  return `<svg class="chart" viewBox="0 0 346 165" role="img" aria-label="Body weight chart"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s1"/><stop offset="1" class="s2"/></linearGradient></defs>
  ${[lo + 1, (lo + hi) / 2, hi - 1].map(v => `<line x1="36" x2="336" y1="${py(v)}" y2="${py(v)}" class="grid"/><text x="0" y="${py(v) + 4}">${v.toFixed(0)}</text>`).join('')}
  <polygon class="area" points="36,140 ${line} 336,140"/>${points.map((p, i) => `<circle cx="${px(xs[i])}" cy="${py(ys[i])}" r="3"/>`).join('')}
  <polyline pathLength="100" points="${line}"/>
  <text x="36" y="160">${nice(points[0].date)}</text><text x="336" y="160" text-anchor="end">${nice(points.at(-1).date)}</text></svg>
  <small>Dots are weigh-ins. The line is your 7-day average, which is the number to watch.</small>`;
}
function progressView() {
  const est = tdee(), goal = goals().kcal, days = Array.from({ length: 7 }, (_, i) => shift(today(), i - 6)).map(d => [d, eaten(d).kcal]), logged = days.map(d => d[1]).filter(Boolean);
  const top = Math.max(goal * 1.25, ...logged), w = S.weights.at(-1), wk = w && [...S.weights].reverse().find(x => x.date <= shift(w.date, -7)), diff = wk ? +(showW(w.kg) - showW(wk.kg)).toFixed(1) : null;
  return `${head('Progress', w ? '' : 'Log a weigh-in to start your trend.')}
  ${w ? `<div class="stat"><b>${showW(w.kg)}</b> ${wUnit()}<small>${diff === null ? `Last weigh-in: ${nice(w.date)}` : diff === 0 ? `Steady since ${nice(wk.date)}` : `${diff > 0 ? 'Up' : 'Down'} ${Math.abs(diff)} ${wUnit()} since ${nice(wk.date)}`}</small></div>` : ''}
  <section class="card">${chart(S.weights)}<form class="inline" data-f="weight">${field(`Today's weight (${wUnit()})`, '<input name="w" type="number" inputmode="decimal" step="0.1" min="30" max="700" required>')}<button class="primary">Save</button></form></section>
  <section class="card"><h2>Calories this week</h2><div class="bars"><em style="bottom:${goal / top * 100}%"><small>goal ${goal.toLocaleString()}</small></em>${days.map(([d, k]) => `<div><i><u data-k="b${d}" data-from="0%" data-prop="height" data-to="${k / top * 100}%"></u></i></div>`).join('')}</div>
  <div class="ticks">${days.map(([d]) => `<small>${new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' })}</small>`).join('')}</div>
  <p>${logged.length ? `Average ${Math.round(logged.reduce((a, b) => a + b, 0) / logged.length).toLocaleString()} kcal over ${logged.length} logged ${logged.length === 1 ? 'day' : 'days'}.` : 'No food logged yet.'}</p></section>
  <section class="card"><h2>Your real maintenance</h2><p>${est ? `From your own logs and weight trend, it looks like about <b>${est.toLocaleString()} kcal</b>.` : 'After 2+ weeks of food logs and weigh-ins, this shows the calories that actually hold your weight steady.'}</p>
  ${est ? `<button data-a="adaptive">${S.profile.useAdaptive ? 'Go back to the formula estimate' : 'Use this for my targets'}</button>` : ''}</section>
  ${S.weights.length ? `<section class="card"><h2>Weigh-ins</h2>${S.weights.slice(-7).reverse().map(w => `<div class="row"><div>${nice(w.date)}</div><b>${showW(w.kg)} ${wUnit()}</b><button class="quiet" data-a="delweight" data-d="${w.date}" aria-label="Delete">${icon('x')}</button></div>`).join('')}</section>` : ''}`;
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
  return `${head('You', 'Your details set your daily targets.')}${profileForm()}
  <section class="card"><h2>Backup</h2><p>Your data is only on this phone. Deleting the app or clearing Safari data erases it, so save a backup now and then.</p>
  <small>${S.lastBackup ? 'Last backup: ' + nice(S.lastBackup) : 'No backup yet.'}</small>
  <div class="btns"><button data-a="export">Export backup</button><label class="button">Restore<input type="file" id="restore" accept=".json,application/json" hidden></label></div></section>
  <small>Reference foods: TempoLife dataset (tempolife.app), CC-BY-4.0, from USDA FoodData Central. Barcodes: Open Food Facts (ODbL). Barcode reading: ZXing. This app is not medical advice.</small>`;
}

// ---------- Wiring ----------
const FIELDS = { morning: '#ffd866', day: '#8fd6ff', evening: '#cdb0ff', night: '#2d2f73' };
function render(entering = false) {
  const setup = !S.profile, at = setup ? 'you' : tab;
  $('nav').hidden = setup; document.body.dataset.tab = at;
  view.innerHTML = setup ? `<section class="hero morning setup"><div class="orb"></div><div class="cloud a"></div><div class="stage"><div class="count"><h1>Hi, I’m Pip</h1><p>I fill up as you eat. A few details and we’re off.</p></div>${pipSvg({ share: .35 })}</div></section>${profileForm()}`
    : { today: todayView, meals: mealsView, train: trainView, progress: progressView, you: settingsView }[tab]();
  if (entering && !calm()) { view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); setTimeout(() => view.classList.remove('enter'), 700); }
  document.querySelectorAll('nav [data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.toggleAttribute('aria-current', b.dataset.tab === tab); });
  const sky = setup ? 'morning' : day === today() ? skyFor() : 'day';
  const color = at === 'today' || setup ? FIELDS[sky] : getComputedStyle(document.body).getPropertyValue('--field').trim();
  document.documentElement.style.backgroundColor = color; $('meta[name=theme-color]').content = color;
  const w = view.querySelector('.week'), on = view.querySelector('.week .on'); if (on) w.scrollLeft = on.offsetLeft - w.clientWidth + on.offsetWidth * (day === today() ? 1.2 : 4);
  syncUnits(); animate(view); ticked = ''; fresh = null; drawRest();
  if (mood) { react(mood); if (mood === 'cheer') { celebrate(); toast('Protein goal reached'); } mood = null; }
}
function go(t) { tab = t; render(true); scrollTo(0, 0); }

let restTimer;
function drawRest() {
  const el = $('#rest'), end = S?.session?.restEnd, left = end ? Math.ceil((end - Date.now()) / 1000) : 0;
  clearTimeout(restTimer); el.hidden = tab !== 'train' || left <= 0;
  if (left <= 0) return;
  el.querySelector('b').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  el.querySelector('u').style.width = left / S.session.restFor * 100 + '%';
  restTimer = setTimeout(() => { if (Date.now() >= S.session?.restEnd) toast('Rest over. Next set.'); drawRest(); }, 250);
}

const actions = {
  close: closeSheet,
  day: b => { day = b.dataset.d; },
  you: () => go('you'), poke: () => react('poke', 700),
  quick: () => { if (tab !== 'today') day = today(); addSheet(mealNow()); },
  mealpick: b => { addMeal = b.dataset.meal; sheet.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); },
  planday: b => { planDay = +b.dataset.i; },
  tick: b => {
    const e = S.session.exercises[+b.dataset.i], r = e.rows[+b.dataset.j];
    r.done = !r.done; if (!r.done) return;
    if (!r.reps) r.reps = String(guess(e, +b.dataset.j));
    ticked = b.dataset.i + ',' + b.dataset.j; S.session.restFor = e.rest || 90; S.session.restEnd = Date.now() + S.session.restFor * 1000;
  },
  skiprest: () => { S.session.restEnd = 0; drawRest(); },
  add: b => addSheet(b.dataset.meal),
  del: b => { const d = day, i = +b.dataset.i, [x] = S.log[d].splice(i, 1); toast(`Removed ${x.name}`, async () => { S.log[d].splice(i, 0, x); await commit(); render(); }); },
  pick: b => portionSheet(hits[+b.dataset.i], typed),
  recent: b => { const x = Object.values(S.log).flat().reverse().find(y => y.name === b.dataset.n); const k = 100 / x.grams; portionSheet({ name: x.name, kcal: x.kcal * k, p: x.p * k, c: x.c * k, f: x.f * k, fib: (x.fib || 0) * k, serving: x.grams, src: 'your log' }); },
  scan: scanSheet, custom: () => customSheet(),
  savemeal: b => { const name = prompt('Name this meal'); if (name) S.meals.push({ name, items: (S.log[day] || []).filter(x => x.meal === b.dataset.meal) }); },
  usemeal: b => { withReaction(() => (S.log[day] ||= []).push(...S.meals[+b.dataset.i].items.map(x => ({ ...x, meal: addMeal })))); tab = 'today'; closeSheet(); },
  delmeal: b => { if (confirm('Delete this saved meal?')) { S.meals.splice(+b.dataset.i, 1); addSheet(addMeal); } },
  logplan: b => {
    const m = S.mealPlan.days[+b.dataset.d].meals[+b.dataset.m];
    const slot = m.slot.startsWith('Snack') ? 'Snacks' : m.slot;
    day = today();
    withReaction(() => m.items.forEach(x => logFood(DB.find(f => f.name === x.ref), x.grams, slot)));
    tab = 'today'; scrollTo(0, 0);
  },
  start: b => startSession(+b.dataset.i),
  addset: b => S.session.exercises[+b.dataset.i].rows.push({ weight: '', reps: '' }),
  addex: () => openSheet(`<h2>Add exercise</h2><form data-f="addex">${field('Name', `<input name="name" list="exlist" required autocomplete="off"><datalist id="exlist">${EXERCISES.map(e => `<option>${e.name}</option>`).join('')}</datalist>`)}<button class="primary">Add</button></form>`),
  discard: () => { if (confirm('Discard this workout?')) S.session = null; },
  finish: () => {
    const exercises = S.session.exercises.map(e => ({ name: e.name, sets: e.rows.filter(r => +r.reps > 0).map(r => ({ weight: toKg(+String(r.weight).replace(',', '.') || 0), reps: +r.reps })) })).filter(e => e.sets.length);
    if (!exercises.length) return toast('Enter reps for at least one set, or discard.');
    S.workouts.push({ date: today(), name: S.session.name, planDay: S.session.planDay, exercises }); S.session = null;
    day = today(); tab = 'today'; mood = null; scrollTo(0, 0); setTimeout(() => { react('cheer'); celebrate(); }, 250); toast('Workout saved. Pip got a headband.');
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
  log: d => { withReaction(() => logFood(picked, +d.get('grams'), d.get('meal'))); tab = 'today'; closeSheet(); },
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
    if (plan.error) return toast(plan.error);
    S.mealPlan = { ...plan, prefs }; planDay = 0; scrollTo(0, 0);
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
    const t = goals(); openSheet(`<h2>Your daily target</h2><div class="mini"><div><b>${t.kcal.toLocaleString()}</b>kcal</div><div class="p"><b>${t.protein} g</b>protein</div><div class="c"><b>${t.carbs} g</b>carbs</div><div class="f"><b>${t.fat} g</b>fat</div></div>${t.notes.map(n => `<p class="note">${esc(n)}</p>`).join('')}<button class="primary" data-a="close">Sounds good</button>`);
    scrollTo(0, 0);
  },
};

document.addEventListener('click', async ev => {
  if (ev.target === sheet) return closeSheet();
  const nav = ev.target.closest('nav [data-tab]');
  if (nav) { if (nav.dataset.tab === 'today' && tab === 'today') day = today(); return go(nav.dataset.tab); }
  const b = ev.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  await actions[a](b);
  if (['add', 'pick', 'recent', 'scan', 'custom', 'cardio', 'addex', 'close', 'delmeal', 'you', 'poke', 'quick', 'mealpick', 'skiprest'].includes(a)) return;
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
  if (ev.target.id === 'jump' && ev.target.value) { day = ev.target.value > today() ? today() : ev.target.value; render(); }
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

// Drag a sheet down to dismiss it.
let drag = null;
sheet.addEventListener('pointerdown', ev => { if (ev.target.closest('.grab')) { drag = { y: ev.clientY, el: sheet.firstChild }; ev.target.setPointerCapture(ev.pointerId); } });
sheet.addEventListener('pointermove', ev => { if (drag) { drag.dy = Math.max(0, ev.clientY - drag.y); drag.el.style.transform = `translateY(${drag.dy}px)`; } });
const drop = () => { if (!drag) return; if (drag.dy > 90) closeSheet(); else drag.el.style.transform = ''; drag = null; };
sheet.addEventListener('pointerup', drop); sheet.addEventListener('pointercancel', drop);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && sheet.hidden && !S.session) render(); });

(async () => {
  try {
    [S, DB] = await Promise.all([load(), fetch('./data/foods.json').then(r => r.json()).then(rows => rows.map(toFood))]);
    render(true);
  } catch (e) { view.innerHTML = `<p>Could not start: ${esc(e.message)}</p>`; }
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
})();
