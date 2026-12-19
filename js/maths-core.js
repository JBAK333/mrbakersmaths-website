/* Mr Baker's Maths: shared question bank.
   Every question is generated from a seed, so the same sheet code always gives the same sheet. */
(function (root) {
'use strict';

const MINUS = '\u2212', NB = '\u202F';
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return h >>> 0;
}
class Rand {
  constructor(seed) { this.r = mulberry32(seed); }
  f() { return this.r(); }
  int(a, b) { return a + Math.floor(this.r() * (b - a + 1)); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  chance(p) { return this.r() < p; }
  sign() { return this.r() < 0.5 ? -1 : 1; }
  nz(a, b) { let n; do n = this.int(a, b); while (n === 0); return n; }
  digits(d) { return this.int(10 ** (d - 1), 10 ** d - 1); }
}

/* ---------- formatting ---------- */
const grpStr = s => (s.length >= 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, NB) : s);
const grp = n => (n < 0 ? MINUS : '') + grpStr(String(Math.abs(n)));
const par = n => (n < 0 ? '(' + grp(n) + ')' : grp(n));
const frac = (n, d) => `<span class="fr"><span>${n}</span><span>${d}</span></span>`;
const plain = h => h.replace(/<sup>(\d+)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '').replace(/\u202F/g, '').replace(/\u2212/g, '-');

/* ---------- rationals ---------- */
const Q = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
const qadd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qsub = (a, b) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
const qmul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qdiv = (a, b) => Q(a.n * b.d, a.d * b.n);
const qeq = (a, b) => a.n * b.d === b.n * a.d;
function qHTML(r, mix = true) {
  if (r.d === 1) return grp(r.n);
  const s = r.n < 0 ? MINUS : '', n = Math.abs(r.n);
  if (mix && n > r.d) return s + `<span class="mx">${Math.floor(n / r.d)}</span>` + frac(n % r.d, r.d);
  return s + frac(n, r.d);
}
function qTxt(r, mix = true) {
  if (r.d === 1) return String(r.n);
  const s = r.n < 0 ? '-' : '', n = Math.abs(r.n);
  if (mix && n > r.d) return `${s}${Math.floor(n / r.d)} ${n % r.d}/${r.d}`;
  return `${s}${n}/${r.d}`;
}
function decStr(N, k) { // integer N shown with k decimal places
  const neg = N < 0; const s = String(Math.abs(N)).padStart(k + 1, '0');
  return (neg ? MINUS : '') + (k ? grpStr(s.slice(0, -k)) + '.' + s.slice(-k) : grpStr(s));
}
const qDec = (r, dp) => decStr(Math.round(r.n * 10 ** dp / r.d), dp);

/* ---------- reading answers ---------- */
function norm(s) {
  return String(s).trim().toLowerCase()
    .replace(/[\u2212\u2013\u2014]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/[\u202F\u00A0]/g, ' ');
}
function parseNum(s) {
  s = norm(s).replace(/[$,]/g, '');
  let m = s.match(/^(-?)\s*(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) { const w = +m[2], n = +m[3], d = +m[4]; if (!d) return null;
    return { r: Q((m[1] ? -1 : 1) * (w * d + n), d), form: 'mixed', red: n < d && gcd(n, d) === 1 }; }
  s = s.replace(/\s+/g, '');
  m = s.match(/^(-?)(\d+)\/(\d+)$/);
  if (m) { const n = +m[2], d = +m[3]; if (!d) return null; return { r: Q((m[1] ? -1 : 1) * n, d), form: 'frac', red: gcd(n, d) === 1 }; }
  m = s.match(/^(-?)(\d*)(?:\.(\d*))?$/);
  if (m && (m[2] || m[3])) { const ip = m[2] || '0', fp = m[3] || '';
    return { r: Q((m[1] ? -1 : 1) * Number(ip + fp), 10 ** fp.length), form: fp ? 'dec' : 'int', red: true }; }
  return null;
}

/* ---------- polynomials (for algebra answers) ---------- */
const mkey = m => Object.keys(m).filter(v => m[v]).sort().map(v => (m[v] > 1 ? v + '^' + m[v] : v)).join('');
const deg = m => Object.values(m).reduce((a, b) => a + b, 0);
const clean = p => { for (const [k, t] of p) if (Math.abs(t.c) < 1e-9) p.delete(k); return p; };
const P = {
  c(n) { const p = new Map(); if (n) p.set('', { m: {}, c: n }); return p; },
  v(x) { return new Map([[x, { m: { [x]: 1 }, c: 1 }]]); },
  add(a, b, s = 1) {
    const p = new Map(); for (const [k, t] of a) p.set(k, { m: t.m, c: t.c });
    for (const [k, t] of b) { const e = p.get(k); if (e) e.c += s * t.c; else p.set(k, { m: t.m, c: s * t.c }); }
    return clean(p);
  },
  mul(a, b) {
    const p = new Map();
    for (const [, x] of a) for (const [, y] of b) {
      const m = { ...x.m }; for (const v in y.m) m[v] = (m[v] || 0) + y.m[v];
      const k = mkey(m), e = p.get(k); if (e) e.c += x.c * y.c; else p.set(k, { m, c: x.c * y.c });
    }
    return clean(p);
  },
  pow(a, n) { let p = P.c(1); for (let i = 0; i < n; i++) p = P.mul(p, a); return p; },
  eq(a, b) { return P.add(a, b, -1).size === 0; },
  val(a, vals) { let s = 0; for (const [, t] of a) { let x = t.c; for (const v in t.m) x *= vals[v] ** t.m[v]; s += x; } return s; }
};
function parsePoly(src) {
  const s = norm(src).replace(/\s+/g, ''); let i = 0;
  const peek = () => s[i];
  const expr = () => { let p = term(); while (peek() === '+' || peek() === '-') { const o = s[i++]; p = P.add(p, term(), o === '+' ? 1 : -1); } return p; };
  const term = () => { let p = unary();
    for (;;) { if (peek() === '*') { i++; p = P.mul(p, unary()); } else if (peek() && /[0-9a-z(.]/.test(peek())) p = P.mul(p, power()); else break; }
    return p; };
  const unary = () => { if (peek() === '-') { i++; return P.mul(P.c(-1), unary()); } if (peek() === '+') { i++; return unary(); } return power(); };
  const power = () => { let p = atom();
    if (peek() === '^') { i++; const m = s.slice(i).match(/^\d+/); if (!m || +m[0] > 6) throw 0; i += m[0].length; p = P.pow(p, +m[0]); }
    return p; };
  const atom = () => { const c = peek();
    if (c === '(') { i++; const p = expr(); if (s[i++] !== ')') throw 0; return p; }
    const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)/); if (m) { i += m[0].length; return P.c(+m[0]); }
    if (c && /[a-z]/.test(c)) { i++; return P.v(c); }
    throw 0; };
  if (!s) throw 0; const p = expr(); if (i !== s.length) throw 0; return p;
}
function polyAscii(p) {
  const ts = [...p.values()].sort((A, B) => deg(B.m) - deg(A.m) || (mkey(A.m) < mkey(B.m) ? -1 : 1));
  if (!ts.length) return '0';
  return ts.map((t, j) => {
    const c = Math.round(t.c * 1e9) / 1e9, a = Math.abs(c);
    const vars = Object.keys(t.m).sort().map(v => (t.m[v] > 1 ? v + '^' + t.m[v] : v)).join('');
    return (c < 0 ? '-' : j ? '+' : '') + (vars ? (a === 1 ? '' : a) + vars : a);
  }).join('');
}
// Pretty-print a tidy ascii expression such as "-2(3x-5)=4x^2"
function pretty(a) {
  let out = '', prev = '';
  for (let i = 0; i < a.length; i++) {
    const c = a[i];
    if (c === '^') { const m = a.slice(i + 1).match(/^\d+/); out += `<sup>${m[0]}</sup>`; i += m[0].length; prev = 'x'; continue; }
    if (c === '+' || c === '-') { const un = prev === '' || prev === '(' || prev === 'op' || prev === '='; const sym = c === '-' ? MINUS : '+'; out += un ? sym : ` ${sym} `; prev = 'op'; continue; }
    if (c === '=') { out += ' = '; prev = '='; continue; }
    if (c === '*') { out += ' × '; prev = 'op'; continue; }
    if (/[a-z]/.test(c)) { out += `<i>${c}</i>`; prev = 'x'; continue; }
    out += c; prev = c === '(' ? '(' : 'n';
  }
  return out;
}
const polyHTML = p => pretty(polyAscii(p));
function collected(src) {
  const s = norm(src).replace(/\s+/g, ''); if (s.includes('(')) return false;
  const parts = []; let cur = '';
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if ((c === '+' || c === '-') && i > 0 && !'+-*^'.includes(s[i - 1])) { parts.push(cur); cur = c; } else cur += c; }
  parts.push(cur);
  const keys = new Set();
  for (const t of parts) { let p; try { p = parsePoly(t); } catch (e) { return false; }
    if (p.size > 1) return false; if (!p.size || ![...p.keys()].some(k => k)) continue; const k = [...p.keys()][0]; if (keys.has(k)) return false; keys.add(k); }
  return true;
}

/* ---------- checkers and answers ---------- */
const OK = { ok: true };
const chkNum = t => s => { const p = parseNum(s); if (!p) return { ok: false, msg: 'Type a number' }; return qeq(p.r, t) ? OK : { ok: false }; };
const chkFrac = t => s => {
  const p = parseNum(s); if (!p) return { ok: false, msg: 'Type a number or fraction, like 3/4 or 1 1/2' };
  if (!qeq(p.r, t)) return { ok: false };
  if (t.d !== 1 && p.form === 'dec') return { ok: false, msg: 'Right value. Now write it as a fraction.', close: true };
  if (!p.red) return { ok: false, msg: 'Right value. Now simplify it.', close: true };
  return OK;
};
const chkPoly = (t, o = {}) => s => {
  let p; try { p = parsePoly(s); } catch (e) { return { ok: false, msg: 'Check how you typed that, e.g. 3x^2 + 2x − 5' }; }
  if (!P.eq(p, t)) return { ok: false };
  if (o.expand && norm(s).includes('(')) return { ok: false, msg: 'Right value. Now expand the brackets.', close: true };
  if (!collected(s)) return { ok: false, msg: 'Right value. Now collect the like terms.', close: true };
  return OK;
};
const chkEq = (x, letter) => { const c = chkNum(x); return s => c(norm(s).replace(new RegExp('^' + letter + '\\s*='), '').replace(/^[a-z]\s*=/, '')); };
const numA = n => ({ html: grp(n), txt: String(n), check: chkNum(Q(n)) });
const fracA = r => ({ html: qHTML(r), txt: qTxt(r), check: chkFrac(r) });
const polyA = (p, o) => ({ html: polyHTML(p), txt: polyAscii(p), check: chkPoly(p, o) });
const vq = (a, op, b, ans) => ({ q: `${grp(a)} ${op} ${grp(b)}`, v: [grp(a), op, grp(b)], a: numA(ans), eq: true });
const fx = (w, n, d) => ({ h: w ? `<span class="mx">${w}</span>${frac(n, d)}` : frac(n, d), v: Q(w * d + n, d) });
const sgnTerm = n => (n === 0 ? '' : n < 0 ? `-${-n}` : `+${n}`);
const coef = n => (n === 1 ? '' : n === -1 ? '-' : String(n));

/* ---------- the skills ---------- */
const TOPICS = [];
const topic = o => TOPICS.push(o);

topic({ id: 'add', strand: 'Whole numbers', name: 'Addition', icon: '+', yrs: 'Years 3–7', cols: 5, note: 'Find each sum.',
  gen(r, t) { const d = 2 + Math.min(4, Math.floor(t * 5)); const a = r.digits(d), b = r.digits(r.int(Math.max(2, d - 2), d)); return vq(a, '+', b, a + b); } });

topic({ id: 'sub', strand: 'Whole numbers', name: 'Subtraction', icon: MINUS, yrs: 'Years 3–7', cols: 5, note: 'Find each difference.',
  gen(r, t) { const d = 2 + Math.min(4, Math.floor(t * 5)); let a = r.digits(d), b = r.digits(r.int(Math.max(2, d - 2), d));
    if (b > a) [a, b] = [b, a]; if (a === b) b = r.int(1, a - 1); return vq(a, MINUS, b, a - b); } });

topic({ id: 'mult', strand: 'Whole numbers', name: 'Multiplication', icon: '×', yrs: 'Years 4–8', cols: 5, note: 'Find each product.',
  gen(r, t) { let a, b;
    if (t < 0.3) { a = r.digits(2); b = r.int(2, 9); } else if (t < 0.55) { a = r.digits(3); b = r.int(2, 9); }
    else if (t < 0.75) { a = r.digits(4); b = r.int(2, 9); } else if (t < 0.9) { a = r.int(11, 99); b = r.int(11, 99); }
    else { a = r.digits(3); b = r.int(11, 99); }
    return vq(a, '×', b, a * b); } });

topic({ id: 'div', strand: 'Whole numbers', name: 'Division', icon: '÷', yrs: 'Years 4–8', cols: 4, note: 'Find each quotient.',
  gen(r, t) { let b, q;
    if (t < 0.35) { b = r.int(2, 12); q = r.int(2, 12); } else if (t < 0.7) { b = r.int(2, 9); q = r.int(11, 99); }
    else if (r.chance(0.5)) { b = r.int(2, 9); q = r.int(100, 999); } else { b = r.int(11, 25); q = r.int(2, 40); }
    return { q: `${grp(b * q)} ÷ ${b}`, a: numA(q), eq: true }; } });

topic({ id: 'order', strand: 'Whole numbers', name: 'Order of operations', icon: '( )', yrs: 'Years 6–8', cols: 3, note: 'Work out each answer using the order of operations.',
  gen(r, t) { const I = (a, b) => r.int(a, b);
    const L = [
      () => { const a = I(2, 20), b = I(2, 9), c = I(2, 9); return [`${a} + ${b} × ${c}`, a + b * c]; },
      () => { const b = I(2, 9), c = I(2, 9), a = I(b * c + 1, b * c + 20); return [`${a} − ${b} × ${c}`, a - b * c]; },
      () => { const a = I(2, 9), b = I(2, 9), c = I(2, 20); return [`${a} × ${b} + ${c}`, a * b + c]; },
      () => { const c = I(2, 9), q = I(2, 9), a = I(1, 20); return [`${a} + ${c * q} ÷ ${c}`, a + q]; }];
    const M = [
      () => { const a = I(2, 12), b = I(2, 12), c = I(2, 9); return [`(${a} + ${b}) × ${c}`, (a + b) * c]; },
      () => { const a = I(2, 9), c = I(1, 9), b = I(c + 1, c + 12); return [`${a} × (${b} − ${c})`, a * (b - c)]; },
      () => { const c = I(2, 9), q = I(2, 12), s = c * q, a = I(1, s - 1); return [`(${a} + ${s - a}) ÷ ${c}`, q]; },
      () => { const a = I(2, 9), b = I(2, 9), c = I(2, 9), d = I(1, Math.max(1, Math.floor(a * b / c))); return [`${a} × ${b} − ${c} × ${d}`, a * b - c * d]; }];
    const H = [
      () => { const a = I(2, 9), b = I(2, 9), c = I(2, 9); return [`${a}<sup>2</sup> + ${b} × ${c}`, a * a + b * c]; },
      () => { const a = I(2, 9), b = I(1, 9), c = I(2, 9), d = I(1, a * (b + c)); return [`${a} × (${b} + ${c}) − ${d}`, a * (b + c) - d]; },
      () => { const a = I(1, 9), b = I(1, 9), d = I(1, 8), c = I(d + 1, d + 9); return [`(${a} + ${b}) × (${c} − ${d})`, (a + b) * (c - d)]; },
      () => { const e = I(2, 9), q = I(2, 9), a = I(10, 20), b = I(2, 9), c = I(2, 9); return [`${a} + ${b} × ${c} − ${e * q} ÷ ${e}`, a + b * c - q]; },
      () => { const a = I(4, 12), b = I(2, 9), c = I(1, Math.floor(a * a / b)); return [`${a}<sup>2</sup> − ${b} × ${c}`, a * a - b * c]; }];
    const pool = t < 0.34 ? L : t < 0.67 ? (r.chance(0.25) ? L : M) : (r.chance(0.25) ? M : H);
    const [q, v] = r.pick(pool)(); return { q, a: numA(v), eq: true }; } });

topic({ id: 'round', strand: 'Whole numbers', name: 'Rounding', icon: '≈', yrs: 'Years 5–8', cols: 3, note: 'Round each number as shown.',
  gen(r, t) { let N, k, p;
    if (t < 0.35) { k = 0; const d = r.int(4, 6); N = r.digits(d); p = -r.int(1, Math.min(3, d - 1)); }
    else if (t < 0.7) { k = r.int(2, 3); N = r.int(10 ** k + 1, 10 ** (k + 2) - 1); p = r.int(0, 1); }
    else { k = r.int(3, 4); N = r.chance(0.4) ? r.int(1, 10 ** k - 1) : r.int(10 ** k, 10 ** (k + 2) - 1); p = r.int(1, k - 1); }
    if (N % 10 === 0) N += r.int(1, 9);
    const f = 10 ** (k - p), R = Math.floor((2 * N + f) / (2 * f));
    const ans = p <= 0 ? Q(R * 10 ** -p) : Q(R, 10 ** p);
    const label = p < 0 ? `nearest ${grp(10 ** -p)}` : p === 0 ? 'nearest whole' : `${p} d.p.`;
    const html = p <= 0 ? grp(ans.n) : decStr(R, p);
    return { q: `${decStr(N, k)} <span class="hint">(${label})</span>`, a: { html, txt: plain(html), check: chkNum(ans) }, eq: false, line: true }; } });

topic({ id: 'intas', strand: 'Integers', name: 'Adding and subtracting integers', short: 'Adding integers', icon: '±', yrs: 'Years 6–8', cols: 4, note: 'Work out each answer.',
  gen(r, t) { const M = t < 0.3 ? 10 : t < 0.7 ? 20 : 50, n = t > 0.75 && r.chance(0.6) ? 3 : 2, xs = [];
    for (let i = 0; i < n; i++) xs.push(r.nz(-M, M));
    if (xs.every(x => x > 0)) xs[r.int(0, n - 1)] *= -1;
    let q = grp(xs[0]), v = xs[0];
    for (let i = 1; i < n; i++) { const o = r.chance(0.5) ? 1 : -1; q += ` ${o > 0 ? '+' : MINUS} ${par(xs[i])}`; v += o * xs[i]; }
    return { q, a: numA(v), eq: true }; } });

topic({ id: 'intmd', strand: 'Integers', name: 'Multiplying and dividing integers', short: 'Multiplying integers', icon: '−×', yrs: 'Years 7–8', cols: 4, note: 'Work out each answer.',
  gen(r, t) { const s = () => r.sign(), A = (a, b) => r.int(a, b); let q, v;
    if (t < 0.35) { let a = A(2, 12) * s(), b = A(2, 12) * s(); if (a > 0 && b > 0) { if (r.chance(0.5)) a = -a; else b = -b; } q = `${grp(a)} × ${par(b)}`; v = a * b; }
    else if (t < 0.7) { let b = A(2, 12) * s(); const x = A(2, 12) * s(); if (b > 0 && x > 0) b = -b; q = `${grp(b * x)} ÷ ${par(b)}`; v = x; }
    else if (r.chance(0.5)) { const c = A(2, 9) * s(), k = A(1, 6) * s(), b = A(2, 9) * s(); q = `${grp(c * k)} × ${par(b)} ÷ ${par(c)}`; v = k * b; }
    else { const a = A(2, 9) * s(), b = A(2, 5) * s(), c = A(2, 5) * s(); q = `${grp(a)} × ${par(b)} × ${par(c)}`; v = a * b * c; }
    return { q, a: numA(v), eq: true }; } });

topic({ id: 'simp', strand: 'Fractions and percentages', name: 'Simplifying fractions', short: 'Simplifying fractions', icon: '½', yrs: 'Years 5–8', cols: 5, note: 'Write each fraction in simplest form.',
  gen(r, t) { const d = r.int(2, t < 0.5 ? 10 : 12); let p;
    if (t > 0.7 && r.chance(0.6)) { do p = r.int(d + 1, 3 * d); while (gcd(p, d) !== 1); } else { do p = r.int(1, d - 1); while (gcd(p, d) !== 1); }
    const k = r.int(2, t < 0.3 ? 5 : t < 0.7 ? 9 : 12), v = Q(p, d);
    return { q: frac(p * k, d * k), a: { html: qHTML(v, false), txt: qTxt(v, false), check: chkFrac(v) }, eq: true }; } });

topic({ id: 'fracas', strand: 'Fractions and percentages', name: 'Adding and subtracting fractions', short: 'Adding fractions', icon: '⅓+', yrs: 'Years 6–9', cols: 4, note: 'Give each answer in simplest form, as a mixed number where needed.',
  gen(r, t) { let X, Y; const pr = d => { let n; do n = r.int(1, d - 1); while (gcd(n, d) !== 1 && r.chance(0.7)); return n; };
    if (t < 0.25) { const d = r.int(3, 12); X = fx(0, r.int(1, d - 1), d); Y = fx(0, r.int(1, d - 1), d); }
    else if (t < 0.5) { const d1 = r.int(2, 6), d2 = d1 * r.int(2, 4); X = fx(0, r.int(1, d1 - 1), d1); Y = fx(0, r.int(1, d2 - 1), d2); if (r.chance(0.5)) [X, Y] = [Y, X]; }
    else if (t < 0.8) { let d1, d2; do { d1 = r.int(2, 10); d2 = r.int(2, 10); } while (d1 === d2 || d1 % d2 === 0 || d2 % d1 === 0); X = fx(0, pr(d1), d1); Y = fx(0, pr(d2), d2); }
    else { const d1 = r.int(2, 8), d2 = r.int(2, 8); X = fx(r.int(1, 4), pr(d1), d1); Y = fx(r.int(1, 3), pr(d2), d2); }
    let add = r.chance(0.5); if (!add && qeq(X.v, Y.v)) add = true;
    if (!add && X.v.n * Y.v.d < Y.v.n * X.v.d) [X, Y] = [Y, X];
    return { q: `${X.h} ${add ? '+' : MINUS} ${Y.h}`, a: fracA(add ? qadd(X.v, Y.v) : qsub(X.v, Y.v)), eq: true }; } });

topic({ id: 'fracmd', strand: 'Fractions and percentages', name: 'Multiplying and dividing fractions', short: 'Multiplying fractions', icon: '⅔×', yrs: 'Years 7–9', cols: 4, note: 'Give each answer in simplest form, as a mixed number where needed.',
  gen(r, t) { let X, Y, op; const pf = (lo, hi) => { const d = r.int(lo, hi); return fx(0, r.int(1, d - 1), d); };
    if (t < 0.3) { X = pf(2, 9); Y = pf(2, 9); op = '×'; }
    else if (t < 0.5) { X = pf(2, 9); const w = r.int(2, 12); Y = { h: String(w), v: Q(w) }; op = '×'; if (r.chance(0.5)) [X, Y] = [Y, X]; }
    else if (t < 0.75) { X = pf(2, 9); Y = pf(2, 9); op = '÷'; }
    else { const d1 = r.int(2, 6), d2 = r.int(2, 6); X = fx(r.int(1, 3), r.int(1, d1 - 1), d1); Y = r.chance(0.5) ? fx(r.int(1, 2), r.int(1, d2 - 1), d2) : pf(2, 9); op = r.chance(0.5) ? '×' : '÷'; }
    return { q: `${X.h} ${op} ${Y.h}`, a: fracA(op === '×' ? qmul(X.v, Y.v) : qdiv(X.v, Y.v)), eq: true }; } });

topic({ id: 'pct', strand: 'Fractions and percentages', name: 'Percentage of an amount', short: 'Percentages', icon: '%', yrs: 'Years 6–9', cols: 4, note: 'Find each amount.',
  gen(r, t) { let P = 10, A = 50, money = false, v = Q(5);
    for (let k = 0; k < 60; k++) {
      if (t < 0.3) { P = r.pick([10, 20, 25, 50, 5, 1, 75, 30]); const step = 100 / gcd(P, 100); A = step * r.int(1, Math.max(1, Math.floor(400 / step))); money = false; }
      else if (t < 0.7) { P = 5 * r.int(1, 19); A = r.int(2, 60) * r.pick([2, 4, 5, 10]); money = false; }
      else { P = r.pick([12.5, 17.5, 2.5, 3, 7, 15, 35, 110, 150, 120, 4, 8]); A = r.int(4, 180) * r.pick([1, 2, 5]); money = true; }
      const num = A * Math.round(P * 10), lim = t < 0.3 ? 1000 : t < 0.7 ? 100 : 10;
      if (num % lim === 0) { v = Q(num, 1000); break; }
      P = 10; A = 50; money = false; v = Q(5);
    }
    const dp = v.d === 1 ? (money ? 0 : 0) : (money || v.d > 10 ? 2 : 1);
    const html = (money ? '$' : '') + qDec(v, dp);
    return { q: `${String(P).replace('.', '.')}% of ${money ? '$' : ''}${grp(A)}`, a: { html, txt: plain(html), check: chkNum(v) }, eq: true }; } });

topic({ id: 'subst', strand: 'Algebra', name: 'Substitution', icon: 'a=', yrs: 'Years 7–9', cols: 4,
  setup(r) { const a = r.int(2, 6); let c; do c = r.int(3, 9); while (c === a); const b = -r.int(1, 5);
    return { vals: { a, b, c }, note: `Find the value of each expression when <i>a</i> = ${a}, <i>b</i> = ${grp(b)} and <i>c</i> = ${c}.` }; },
  gen(r, t, ctx) {
    const L = ['a+c', 'c-a', '3a', 'kc', 'ka+m', 'a+b', 'c+b', 'kb', 'ac', 'ab'];
    const M = ['a^2', 'b^2', '2a+3b', 'kc-ma', 'abc', 'a(c+b)', 'c-b', 'kb-m', 'ka+kb'];
    const H = ['(a+b)^2', 'c^2-a^2', 'a^2b', 'k(c-b)', 'b^3', 'ka^2+b', '(c-a)(b+a)', 'abc-kb', 'c^2+kb'];
    const s = r.pick(t < 0.34 ? L : t < 0.67 ? M : H).replace(/k/g, () => r.int(2, 9)).replace(/m/g, () => r.int(2, 9));
    return { q: pretty(s), a: numA(Math.round(P.val(parsePoly(s), ctx.vals))), eq: true }; } });

topic({ id: 'like', strand: 'Algebra', name: 'Collecting like terms', short: 'Like terms', icon: '3x', yrs: 'Years 7–9', cols: 3, note: 'Simplify by collecting like terms.',
  gen(r, t) { const V = r.pick(['x', 'a', 'm', 'p', 'y', 'k']); let kinds, n;
    if (t < 0.35) { kinds = [V, V, '']; n = r.int(3, 4); } else if (t < 0.7) { kinds = ['x', 'y', '']; n = 4; } else { kinds = ['x^2', 'x', 'xy', 'y', '']; n = r.int(4, 5); }
    for (let k = 0; k < 60; k++) {
      const ks = []; for (let i = 0; i < n; i++) ks.push(r.pick(kinds));
      if (new Set(ks).size === ks.length) continue;
      if (ks.every(x => x === '')) continue;
      const s = ks.map((kind, i) => { let c = r.int(1, 9); if (i > 0 && t > 0.2 && r.chance(t > 0.6 ? 0.45 : 0.3)) c = -c;
        return (c < 0 ? '-' : i ? '+' : '') + (kind && Math.abs(c) === 1 ? '' : Math.abs(c)) + kind; }).join('');
      const p = parsePoly(s); if (!p.size || ![...p.keys()].some(k => k)) continue;
      return { q: pretty(s), a: polyA(p), eq: false, line: true };
    }
    return { q: pretty('3x+2x'), a: polyA(parsePoly('5x')), eq: false, line: true }; } });

topic({ id: 'expand', strand: 'Algebra', name: 'Expanding brackets', icon: 'a(b)', yrs: 'Years 8–10', cols: 3, note: 'Expand, and simplify where possible.',
  gen(r, t) { const x = r.pick(['x', 'a', 'm', 'y', 'p', 'n']), k = r.int(2, 9), pm = () => (r.chance(0.5) ? '+' : '-'); let s;
    for (let tries = 0; tries < 20; tries++) {
      if (t < 0.3) s = `${k}(${x}+${r.int(1, 9)})`;
      else if (t < 0.55) s = `${r.chance(0.5) ? -k : k}(${coef(r.int(1, 5))}${x}${pm()}${r.int(1, 9)})`;
      else if (t < 0.75) { s = `${coef(r.int(1, 4))}${x}(${coef(r.int(1, 5))}${x}${pm()}${r.int(1, 9)})`; if (r.chance(0.3)) s = '-' + s; }
      else s = `${k}(${x}+${r.int(1, 9)})${pm()}${r.int(2, 6)}(${x}${pm()}${r.int(1, 9)})`;
      if (parsePoly(s).size >= 2) break;
    }
    return { q: pretty(s), a: polyA(parsePoly(s), { expand: true }), eq: false, line: true }; } });

topic({ id: 'eq', strand: 'Algebra', name: 'Solving equations', icon: 'x=', yrs: 'Years 7–10', cols: 3, note: 'Solve each equation.',
  gen(r, t) { const x = r.pick(['x', 'a', 'm', 'n', 'p', 'y']), X = `<i>${x}</i>`; let sol, html;
    const S = () => (t > 0.45 && r.chance(0.4) ? -r.int(1, 12) : r.int(1, 12));
    if (t < 0.3) {
      const a = r.int(2, 12), m = r.int(2, 9);
      switch (r.int(0, 3)) {
        case 0: sol = r.int(1, 20); html = pretty(`${x}+${a}=${sol + a}`); break;
        case 1: sol = r.int(a + 1, a + 20) - a; html = pretty(`${x}-${a}=${sol - a}`); break;
        case 2: sol = r.int(2, 12); html = pretty(`${m}${x}=${m * sol}`); break;
        default: { const b = r.int(2, 9); sol = m * b; html = `${frac(X, m)} = ${b}`; }
      }
    } else if (t < 0.6) {
      const a = r.int(2, 9), b = r.nz(-15, 15);
      if (r.chance(0.7)) { sol = S(); html = pretty(`${a}${x}${sgnTerm(b)}=${a * sol + b}`); }
      else { const c = S(); sol = a * c; html = `${frac(X, a)} ${b < 0 ? MINUS : '+'} ${Math.abs(b)} = ${grp(c + b)}`; }
    } else if (t < 0.85) {
      const a = r.int(2, 9), b = r.nz(-9, 9);
      if (r.chance(0.6)) { sol = S(); html = pretty(`${a}(${x}${sgnTerm(b)})=${a * (sol + b)}`); }
      else { const c = S(); sol = a * c - b; html = `${frac(pretty(`${x}${sgnTerm(b)}`), a)} = ${grp(c)}`; }
    } else {
      let a, c; do { a = r.int(2, 9); c = r.int(1, 8); } while (a === c);
      sol = S(); const b = r.nz(-12, 12), d = a * sol + b - c * sol;
      html = pretty(`${a}${x}${sgnTerm(b)}=${coef(c)}${x}${sgnTerm(d)}`);
    }
    return { q: html, a: { html: `${X} = ${grp(sol)}`, txt: String(sol), check: chkEq(Q(sol), x) }, eq: false, line: true }; } });

const STRANDS = [...new Set(TOPICS.map(t => t.strand))];
const LEVELS = {
  fnd: { name: 'Foundation', lo: 0, hi: 0.5 },
  std: { name: 'Standard', lo: 0, hi: 1 },
  ext: { name: 'Extension', lo: 0.45, hi: 1 }
};
const byId = id => TOPICS.find(t => t.id === id);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

function buildSheet(tp, level, n, code) {
  const r = new Rand(hashStr(`${tp.id}|${level}|${n}|${code}`)), L = LEVELS[level] || LEVELS.std;
  const ctx = tp.setup ? tp.setup(r) : null, qs = [], seen = new Set();
  for (let i = 0; i < n; i++) {
    const t = L.lo + (L.hi - L.lo) * (n === 1 ? 0 : i / (n - 1)); let q;
    for (let k = 0; k < 30; k++) { q = tp.gen(r, t, ctx); if (!seen.has(q.q)) break; }
    seen.add(q.q); qs.push(q);
  }
  return { qs, ctx, note: ctx && ctx.note ? ctx.note : tp.note };
}
// One question at a given difficulty (for games)
function oneQuestion(tp, t, r, ctx) { return tp.gen(r, Math.max(0, Math.min(1, t)), ctx); }

const API = { TOPICS, STRANDS, LEVELS, byId, buildSheet, oneQuestion, newCode, Rand, hashStr, parseNum, parsePoly, polyAscii, plain, MINUS, grp };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.MBM = API;
})(typeof window !== 'undefined' ? window : globalThis);
