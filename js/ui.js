// Icons, motion helpers, toast.
const P = {
  food: '<path d="M4 11h16a8 8 0 0 1-16 0ZM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
  meals: '<rect x="4" y="5" width="16" height="15" rx="4"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>',
  train: '<path d="M8 12h8M6 7v10M3 9.5v5M18 7v10M21 9.5v5"/>',
  progress: '<path d="M4 17l5-6 4 3 7-8M15 6h5v5"/>',
  you: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M7 7l10 10M17 7L7 17"/>', check: '<path d="M5 13l4.5 4.5L19 7"/>',
  scan: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M12 9v6M16 9v6"/>',
  Breakfast: '<path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 5v3M4.5 10l2 1.5M19.500 10l-2 1.500"/>',
  Lunch: '<circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.500 5.500l1.400 1.400M17.100 17.100l1.400 1.400M18.500 5.500l-1.400 1.400M6.900 17.100l-1.400 1.400"/>',
  Dinner: '<path d="M19 14.500A8 8 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500Z"/>',
  Snacks: '<path d="M12 8c-2-2-7-1.500-7 4 0 4 3 8 5 8 1 0 1-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-5.500-5-6-7-4ZM12 8c0-2 1-4 3-5"/>',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Elements with data-k animate from the value they last had to the new one.
const last = {};
export function animate(root) {
  const els = [...root.querySelectorAll('[data-to]')];
  for (const el of els) { const from = last[el.dataset.k] ?? el.dataset.from ?? el.dataset.to; el.style.transition = 'none'; el.style[el.dataset.prop] = calm() ? el.dataset.to : from; }
  void root.offsetHeight;
  for (const el of els) { el.style.transition = ''; el.style[el.dataset.prop] = el.dataset.to; last[el.dataset.k] = el.dataset.to; }
  for (const el of root.querySelectorAll('[data-num]')) {
    const to = +el.dataset.num, from = last[el.dataset.k] ?? 0; last[el.dataset.k] = to;
    if (from === to || calm()) continue;
    const t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / 650), e = 1 - (1 - p) ** 3;
      el.textContent = Math.round(p < 1 ? from + (to - from) * e : to).toLocaleString();
      if (p < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
export const num = (k, v) => `<span data-k="${k}" data-num="${Math.round(v)}">${Math.round(v).toLocaleString()}</span>`;
export function ring(k, share, cls = '', r = 26, w = 7) {
  const s = (r + w) * 2, off = 100 - Math.min(1, Math.max(0, share || 0)) * 100;
  return `<svg class="ring ${cls}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" stroke-width="${w}" class="track"/>
  <circle cx="${s / 2}" cy="${s / 2}" r="${r}" stroke-width="${w}" pathLength="100" stroke-dasharray="100 200" class="val ${off >= 100 ? 'zero' : ''}" data-k="${k}" data-from="100" data-prop="strokeDashoffset" data-to="${off}"/></svg>`;
}

let toastTimer;
export function toast(text, undo) {
  const t = document.querySelector('#toast');
  t.innerHTML = '<span></span>'; t.firstChild.textContent = text;
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { t.hidden = true; undo(); }; t.append(b); }
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 5000 : 3000);
}
export function celebrate() {
  if (calm()) return;
  const colors = ['#ff5a4a', '#f5a800', '#3d7bff', '#35a853', '#b48cff'];
  for (let i = 0; i < 28; i++) {
    const d = document.createElement('i'); d.className = 'drop'; d.style.background = colors[i % 5];
    document.body.append(d);
    const x = (Math.random() - .5) * innerWidth * .95, up = 120 + Math.random() * 220;
    d.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${x * .7}px,${-up}px) scale(1)`, opacity: 1, offset: .4, easing: 'cubic-bezier(.4,0,1,1)' }, { transform: `translate(${x}px,${innerHeight * .5}px) scale(.9)`, opacity: 0 }],
      { duration: 1300 + Math.random() * 600, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => d.remove();
  }
}

// A plate whose wedges are the meal's ingredients, sized by weight and coloured like the food.
const TINT = [[/chicken|turkey|tofu|tempeh/i, '#e0a35c'], [/beef/i, '#8c4a34'], [/salmon|shrimp/i, '#ff8f70'], [/tuna/i, '#d99a94'], [/egg whites|yogurt|cottage/i, '#f4efe4'], [/egg/i, '#ffc83d'],
  [/protein powder/i, '#cbb294'], [/lentil/i, '#a8683a'], [/black bean/i, '#43324a'], [/brown rice|oats|pasta|bread|quinoa/i, '#cf9f5f'], [/rice/i, '#f3ead8'], [/sweet potato|carrot/i, '#ff8a2b'], [/potato/i, '#e8c878'],
  [/banana/i, '#ffdf5c'], [/blueberr/i, '#4c5bd4'], [/apple/i, '#e8434f'], [/broccoli|spinach/i, '#3f9b4b'], [/pepper|tomato/i, '#ef3e36'], [/avocado/i, '#a5cf5a'], [/oil/i, '#e3c93f'], [/almond|peanut/i, '#b57a45'], [/chia/i, '#5a5560']];
export function plate(items) {
  const total = items.reduce((s, x) => s + Math.sqrt(x.grams), 0); let a = -90;
  const pt = d => `${(32 + 21 * Math.cos(d * Math.PI / 180)).toFixed(1)} ${(32 + 21 * Math.sin(d * Math.PI / 180)).toFixed(1)}`;
  return `<svg class="plate" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" class="rim"/><circle cx="32" cy="32" r="24" class="well"/>${items.map(x => {
    const s = Math.sqrt(x.grams) / total * 360, b = a + Math.min(s, 359.9), d = `M32 32L${pt(a)}A21 21 0 ${s > 180 ? 1 : 0} 1 ${pt(b)}Z`; a += s;
    return `<path d="${d}" fill="${(TINT.find(t => t[0].test(x.label)) || [0, '#bbb'])[1]}"/>`;
  }).join('')}</svg>`;
}
