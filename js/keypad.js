/* Maths key row for touch screens: puts / ^ − x and friends one tap away. */
(function () {
'use strict';
const touch = matchMedia('(hover: none), (pointer: coarse)').matches || /[?&]keys=1/.test(location.search);
const LABEL = { '-': '−', '/': '/', ' ': 'space', '^2': 'x²', '^': 'xⁿ', '.': '.', '$': '$', '(': '(', ')': ')', '+': '+' };
const BASE = {
  intas: ['-'], intmd: ['-'], subst: ['-'], eq: ['-', '/'],
  simp: ['/', ' '], fracas: ['/', ' '], fracmd: ['/', ' '],
  pct: ['$'], round: [],
  like: ['VARS', '^2', '+', '-'], expand: ['VARS', '^2', '+', '-']
};
const bar = document.createElement('div');
bar.className = 'kpad'; bar.setAttribute('aria-label', 'Maths keys');
let target = null;

function keysFor(skill, qHTML) {
  const base = BASE[skill]; if (!base) return [];
  const vars = [...new Set([...(qHTML || '').matchAll(/<i>([a-z])<\/i>/g)].map(m => m[1]))];
  return base.flatMap(k => (k === 'VARS' ? vars : [k]));
}
function insert(text) {
  const el = target; if (!el || el.readOnly || el.disabled) return;
  const s = el.selectionStart ?? el.value.length, e = el.selectionEnd ?? el.value.length;
  el.setRangeText(text, s, e, 'end');
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
function show(input, keys, after) {
  if (!touch || !keys.length) { bar.remove(); return; }
  target = input;
  bar.innerHTML = keys.map(k => `<button type="button" tabindex="-1" data-k="${k === ' ' ? 'sp' : k}">${LABEL[k] || k}</button>`).join('') +
    '<button type="button" tabindex="-1" class="kdel" data-k="del" aria-label="Delete">⌫</button>';
  (after || input).after(bar);
}
// pointerdown + preventDefault keeps the input focused, so the keyboard stays up
bar.addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b) return; e.preventDefault();
  const k = b.dataset.k;
  if (k === 'del') { const el = target; if (!el || el.readOnly) return; const s = el.selectionStart, en = el.selectionEnd;
    if (s === en && s > 0) el.setRangeText('', s - 1, s, 'end'); else el.setRangeText('', s, en, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true })); return; }
  insert(k === 'sp' ? ' ' : k);
});
bar.addEventListener('click', e => e.preventDefault());

window.MBMKeys = {
  enabled: touch,
  // Attach to an input: keys depend on the skill and the letters in the question
  attach(input, skill, qHTML, after) {
    if (!touch) return;
    // Number pad by default; the key row supplies − / space . $ and the letters
    input.setAttribute('inputmode', 'decimal');
    input.setAttribute('enterkeyhint', 'go');
    input.addEventListener('focus', () => show(input, keysFor(skill, qHTML), after));
    if (document.activeElement === input) show(input, keysFor(skill, qHTML), after);
  },
  hide() { bar.remove(); }
};
})();
