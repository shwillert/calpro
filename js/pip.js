// Pip: the little penguin on the food screen. Its tummy fills as you eat, it wears a
// headband on days you train and sleeps at night. Never sad, and never comments on going over.
const WAVE = 'M-240 0 q30 -7 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 V220 H-240Z';
const BODY = 'M120 24 C172 24 192 62 198 108 C208 176 188 218 120 218 C52 218 32 176 42 108 C48 62 68 24 120 24Z';
const BELLY = 'M120 116 C166 116 182 146 180 176 C178 204 152 213 120 213 C88 213 62 204 60 176 C58 146 74 116 120 116Z';
export const juiceY = share => 214 - Math.min(Math.max(share, 0), 1) * 84;

export function pipSvg({ share = 0, mood = 'happy', band = false, key = 'pip' } = {}) {
  const eyes = mood === 'sleep' ? '<path class="ln" d="M83 84q9 8 18 0M139 84q9 8 18 0"/>'
    : mood === 'full' ? '<path class="ln" d="M83 86q9 -11 18 0M139 86q9 -11 18 0"/>'
      : '<g class="eyes"><ellipse cx="92" cy="83" rx="8.5" ry="10.5"/><ellipse cx="148" cy="83" rx="8.5" ry="10.5"/><circle class="gl" cx="95" cy="79" r="3.2"/><circle class="gl" cx="151" cy="79" r="3.2"/></g>';
  return `<svg class="pip ${mood}" viewBox="0 0 240 236" aria-hidden="true">
  <defs><clipPath id="${key}c"><path d="${BELLY}"/></clipPath><clipPath id="${key}b"><path d="${BODY}"/></clipPath></defs>
  <ellipse class="shadow" cx="120" cy="224" rx="76" ry="8"/>
  <path class="foot" d="M62 224q2 -18 24 -18t24 18q-6 5 -12 0q-6 5 -12 0q-6 5 -12 0q-6 5 -12 0ZM130 224q2 -18 24 -18t24 18q-6 5 -12 0q-6 5 -12 0q-6 5 -12 0q-6 5 -12 0Z"/>
  <g class="bod"><path class="fl l" d="M50 116C26 128 10 156 14 178C16 188 28 186 36 178C48 166 56 148 58 134Z"/><path class="fl r" d="M190 116C214 128 230 156 226 178C224 188 212 186 204 178C192 166 184 148 182 134Z"/>
    <path class="tuft" d="M108 30C98 18 100 8 108 4C110 12 114 16 118 18C118 8 124 0 134 0C130 8 132 14 130 20C136 16 142 16 146 20C140 22 136 28 132 34Z"/>
    <path class="coat" d="${BODY}"/><path class="side" clip-path="url(#${key}b)" d="M150 18C196 60 196 170 128 222H230V18Z"/>
    <path class="face" d="M120 64C110 48 78 46 68 68C58 92 74 118 120 118C166 118 182 92 172 68C162 46 130 48 120 64Z"/>
    <path class="patch" d="M54 82C48 98 54 114 68 118C62 106 60 94 62 80ZM186 82C192 98 186 114 172 118C178 106 180 94 178 80Z"/>
    <path class="belly" d="${BELLY}"/>
    <g clip-path="url(#${key}c)"><g class="juice" data-k="${key}juice" data-prop="transform" data-to="translateY(${juiceY(share)}px)">
      <path class="wave back" d="${WAVE}"/><path class="wave" d="${WAVE}"/></g></g>
    <g class="scarf"><path class="tail" d="M150 124L176 128L182 164L172 160L164 168L158 160L150 162Z"/><path d="M52 108Q120 142 188 108L190 126Q120 162 50 126Z"/></g>
    ${band ? '<path class="band" d="M62 54Q120 34 178 54L184 70Q120 48 56 70Z"/>' : ''}
    <circle class="cheek" cx="78" cy="101" r="8"/><circle class="cheek" cx="162" cy="101" r="8"/>
    ${eyes}<path class="mouth" d="M109 98Q120 ${mood === 'sleep' ? 106 : 118} 131 98Z"/><path class="beak" d="M104 97Q120 82 136 97Q120 105 104 97Z"/>
  </g>${mood === 'sleep' ? '<g class="zz"><text x="188" y="50">z</text><text x="206" y="30">z</text></g>' : ''}</svg>`;
}

export const skyFor = (h = new Date().getHours()) => h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'evening' : 'night';

export function react(kind, ms = 1100) {
  const el = document.querySelector('#view .pip'); if (!el) return;
  el.classList.remove('eat', 'poke', 'cheer'); void el.getBoundingClientRect();
  el.classList.add(kind); setTimeout(() => el.classList.remove(kind), ms);
}
