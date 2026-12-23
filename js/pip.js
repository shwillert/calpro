// Pip: the little tomato on the food screen. Fills with juice as you eat, wears a
// headband on days you train, sleeps at night. Never sad, and never comments on going over.
const WAVE = 'M-240 0 q30 -9 60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 t60 0 V220 H-240Z';
const BODY = 'M120 62 C168 40 222 72 222 132 C222 190 176 218 120 218 C64 218 18 190 18 132 C18 72 72 40 120 62Z';
export const juiceY = share => 214 - Math.min(Math.max(share, 0), 1) * 158;

export function pipSvg({ share = 0, mood = 'happy', band = false, key = 'pip' } = {}) {
  const eyes = mood === 'sleep' ? '<path class="ln" d="M76 134q10 8 20 0M144 134q10 8 20 0"/>'
    : mood === 'full' ? '<path class="ln" d="M76 136q10 -12 20 0M144 136q10 -12 20 0"/>'
      : '<g class="eyes"><ellipse cx="86" cy="132" rx="8" ry="10"/><ellipse cx="154" cy="132" rx="8" ry="10"/><circle class="gl" cx="89" cy="128" r="3"/><circle class="gl" cx="157" cy="128" r="3"/></g>';
  const mouth = mood === 'sleep' ? '<ellipse class="mouth" cx="120" cy="153" rx="5" ry="4"/>' : '<path class="mouth" d="M104 146 Q120 168 136 146 Z"/>';
  return `<svg class="pip ${mood}" viewBox="0 0 240 236" aria-hidden="true">
  <defs><clipPath id="${key}c"><path d="${BODY}"/></clipPath></defs>
  <ellipse class="shadow" cx="120" cy="222" rx="78" ry="9"/>
  <g class="bod"><path class="foot" d="M78 210q-4 18 -20 18h30zM162 210q4 18 20 18h-30z"/>
    <path class="skin" d="${BODY}"/>
    <g clip-path="url(#${key}c)"><g class="juice" data-k="${key}juice" data-prop="transform" data-to="translateY(${juiceY(share)}px)">
      <path class="wave back" d="${WAVE}"/><path class="wave" d="${WAVE}"/></g>
      <path class="shade" d="M222 100 C222 190 176 218 120 218 C84 218 50 206 34 180 C90 206 180 196 222 100Z"/></g>
    <path class="shine" d="M46 106q8 -24 30 -30"/>
    ${band ? '<path class="band" d="M24 104 Q120 72 216 104 L220 122 Q120 90 20 122Z"/>' : ''}
    <g class="leaf"><path d="M120 64 C96 40 70 46 56 62 C80 60 88 78 96 84 C104 74 112 74 120 88 C128 74 136 74 144 84 C152 78 160 60 184 62 C170 46 144 40 120 64Z"/><path class="stem" d="M120 64q-2 -22 12 -32"/></g>
    ${eyes}${mouth}<circle class="cheek" cx="66" cy="152" r="9"/><circle class="cheek" cx="174" cy="152" r="9"/>
  </g>${mood === 'sleep' ? '<g class="zz"><text x="196" y="60">z</text><text x="212" y="40">z</text></g>' : ''}</svg>`;
}

export const skyFor = (h = new Date().getHours()) => h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'evening' : 'night';

export function react(kind, ms = 1100) {
  const el = document.querySelector('#view .pip'); if (!el) return;
  el.classList.remove('eat', 'poke', 'cheer'); void el.getBoundingClientRect();
  el.classList.add(kind); setTimeout(() => el.classList.remove(kind), ms);
}
