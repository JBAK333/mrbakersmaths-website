(function () {
'use strict';
const M = window.MBM, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const P = new URLSearchParams(location.search);
const S = {
  skill: M.byId(P.get('skill')) ? P.get('skill') : 'fracas',
  level: M.LEVELS[P.get('level')] ? P.get('level') : 'std',
  n: [20, 30, 50].includes(+P.get('n')) ? +P.get('n') : 50,
  code: /^[A-Z0-9]{3,8}$/.test(P.get('code') || '') ? P.get('code') : M.newCode(),
  view: ['sheet', 'answers', 'practice'].includes(P.get('view')) ? P.get('view') : 'sheet'
};
let sheet = null, practice = null;

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800); }
function syncURL() {
  const q = new URLSearchParams({ skill: S.skill, level: S.level, n: S.n, code: S.code });
  if (S.view !== 'sheet') q.set('view', S.view);
  history.replaceState(null, '', '?' + q);
}

/* ---------- controls ---------- */
function renderSkills() {
  $('#skillList').innerHTML = M.STRANDS.map(st => `<div class="strand">${st}</div><div class="skills">` +
    M.TOPICS.filter(t => t.strand === st).map(t => `<button class="skill" data-skill="${t.id}" aria-pressed="${t.id === S.skill}"><span class="ic">${t.icon}</span><span>${t.short || t.name}<small>${t.yrs}</small></span></button>`).join('') + '</div>').join('');
  $$('.skill').forEach(b => b.onclick = () => { S.skill = b.dataset.skill; S.code = M.newCode(); $$('.skill').forEach(x => x.setAttribute('aria-pressed', x === b)); refresh();
    if (innerWidth < 920) $('#tabs').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
function seg(id, values, key, labels) {
  const el = $(id);
  el.innerHTML = values.map((v, i) => `<button data-v="${v}" aria-pressed="${String(S[key]) === String(v)}">${labels ? labels[i] : v}</button>`).join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { S[key] = key === 'n' ? +b.dataset.v : b.dataset.v; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); refresh(); });
}

/* ---------- sheet ---------- */
function head(tp, answers) {
  const lv = M.LEVELS[S.level].name;
  return `<div class="sh-band"><div class="sh-brand"><img src="/logo.svg" alt="">Mr Baker's <span>Maths</span></div><div class="sh-strand">${tp.strand}</div></div>
  <div class="sh-title"><div><div class="sh-kick">${answers ? 'Answers' : 'Practice sheet'} · ${lv} · ${S.n} questions</div><h2>${tp.name}</h2></div>
  ${answers ? '<div class="sh-stamp">Answers</div>' : `<div class="sh-score"><small>Score</small><b>/${S.n}</b></div>`}</div>
  ${answers ? '' : '<div class="sh-fields"><span>Name</span><i></i><span>Class</span><i></i><span>Date</span><i></i></div>'}
  <p class="sh-note">${sheet.note}</p>`;
}
const foot = () => `<div class="sh-foot"><span>mrbakersmaths.com.au/worksheets</span><span>Sheet code <b>${S.code}</b></span></div>`;
function cols(tp) { return S.n === 20 ? Math.min(tp.cols, 4) : tp.cols; }

function renderSheet() {
  const tp = M.byId(S.skill);
  const qs = sheet.qs.map((q, i) => {
    const body = q.v
      ? `<div class="vq"><span></span><span>${q.v[0]}</span><span class="u">${q.v[1]}</span><span class="u">${q.v[2]}</span></div>`
      : `<div class="qt">${q.q}${q.eq ? ' =' : ''}</div>${q.line ? '<div class="ln"></div>' : ''}`;
    return `<div class="q"><span class="n">${i + 1}</span><div class="qb">${body}</div></div>`;
  }).join('');
  $('#sheetPaper').innerHTML = `<div class="sheet">${head(tp, false)}<div class="qgrid" style="--cols:${cols(tp)}">${qs}</div>${foot()}</div>`;
  const as = sheet.qs.map((q, i) => `<div class="q ans"><span class="n">${i + 1}</span><div class="qb"><div class="qs">${q.q}${q.eq ? ' =' : '<span class="arr">→</span>'}</div><div class="qa">${q.a.html}</div></div></div>`).join('');
  $('#ansPaper').innerHTML = `<div class="sheet">${head(tp, true)}<div class="qgrid" style="--cols:${tp.cols === 3 ? 3 : Math.max(cols(tp), 4)}">${as}</div>${foot()}</div>`;
}

/* ---------- online practice ---------- */
function renderPractice() {
  const tp = M.byId(S.skill);
  practice = { start: 0, timer: null, done: false, marks: [] };
  $('#result').classList.remove('show');
  $('#pnote').innerHTML = sheet.note;
  $('#pgrid').innerHTML = sheet.qs.map((q, i) => `<div class="pq" data-i="${i}"><div class="top"><span class="n">${i + 1}</span><span class="qq">${q.q}${q.eq ? ' =' : ''}</span></div>
    <input type="text" inputmode="${/^(add|sub|mult|div|order)$/.test(tp.id) ? 'numeric' : 'text'}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Answer to question ${i + 1}"><div class="fb" aria-live="polite"></div></div>`).join('');
  const inputs = $$('#pgrid input');
  inputs.forEach((inp, i) => {
    if (window.MBMKeys) MBMKeys.attach(inp, tp.id, sheet.qs[i].q);
    inp.addEventListener('input', () => { startTimer(); updateMeter(); inp.closest('.pq').classList.remove('ok', 'bad', 'close'); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const nx = inputs.slice(i + 1).find(x => !x.disabled); if (nx) nx.focus(); else checkAll(); } });
  });
  $('#timer').textContent = '0:00';
  updateMeter();
}
function startTimer() {
  if (practice.start) return; practice.start = Date.now();
  practice.timer = setInterval(() => { $('#timer').textContent = fmtTime(Date.now() - practice.start); }, 1000);
}
const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function updateMeter() {
  const ins = $$('#pgrid input'), n = ins.filter(x => x.value.trim()).length;
  $('#meterFill').style.width = (100 * n / ins.length) + '%';
  $('#answered').textContent = `${n} of ${ins.length} answered`;
}
function checkAll() {
  let right = 0;
  $$('.pq').forEach(card => {
    const i = +card.dataset.i, q = sheet.qs[i], inp = card.querySelector('input'), fb = card.querySelector('.fb'), v = inp.value.trim();
    card.classList.remove('ok', 'bad', 'close');
    if (!v) { card.classList.add('bad'); fb.innerHTML = `Answer: ${q.a.html}`; return; }
    const r = q.a.check(v);
    if (r.ok) { right++; card.classList.add('ok'); fb.textContent = 'Correct'; inp.disabled = true; }
    else if (r.close) { card.classList.add('close'); fb.textContent = r.msg; }
    else { card.classList.add('bad'); fb.innerHTML = (r.msg ? r.msg + '. ' : '') + `Answer: ${q.a.html}`; }
  });
  clearInterval(practice.timer);
  const n = sheet.qs.length, pc = right / n;
  $('#resScore').textContent = `${right}/${n}`;
  $('#resMsg').textContent = pc === 1 ? 'Perfect score!' : pc >= 0.85 ? 'Excellent work.' : pc >= 0.6 ? 'Good effort. Check the ones in red.' : 'Keep practising. Read the answers in red, then try again.';
  $('#resSub').textContent = (practice.start ? `Time ${fmtTime(Date.now() - practice.start)}. ` : '') + (right < n ? 'Amber cards are nearly right: fix the form and check again.' : '');
  $('#retryWrong').hidden = right === n;
  $('#result').classList.add('show');
  $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function retryWrong() {
  $$('.pq').forEach(c => { if (!c.classList.contains('ok')) { c.classList.remove('bad', 'close'); c.querySelector('input').value = ''; c.querySelector('.fb').textContent = ''; } });
  $('#result').classList.remove('show'); practice.start = 0; $('#timer').textContent = '0:00'; updateMeter();
  const f = $$('#pgrid input').find(x => !x.disabled); if (f) f.focus();
}

/* ---------- views ---------- */
function setView(v) {
  S.view = v;
  $$('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v));
  $('#sheetView').hidden = v !== 'sheet'; $('#ansView').hidden = v !== 'answers'; $('#practiceView').hidden = v !== 'practice';
  syncURL();
}
function refresh() {
  sheet = M.buildSheet(M.byId(S.skill), S.level, S.n, S.code);
  $('#codeOut').textContent = S.code;
  renderSheet(); renderPractice(); syncURL();
  document.title = `${M.byId(S.skill).name} worksheet | Mr Baker's Maths`;
}
function doPrint(which) {
  document.body.dataset.print = which;
  window.print();
}

renderSkills();
seg('#levelSeg', ['fnd', 'std', 'ext'], 'level', ['Foundation', 'Standard', 'Extension']);
seg('#countSeg', [20, 30, 50], 'n');
$('#newBtn').onclick = () => { S.code = M.newCode(); refresh(); toast(`New sheet ${S.code}`); };
$('#newPractice').onclick = () => { S.code = M.newCode(); refresh(); scrollTo({ top: $('#tabs').offsetTop - 90, behavior: 'smooth' }); };
$('#printSheet').onclick = () => doPrint('sheet');
$('#printAns').onclick = () => doPrint('answers');
$('#printBoth').onclick = () => doPrint('both');
$('#goPractice').onclick = () => { setView('practice'); $('#tabs').scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { const f = $('#pgrid input'); if (f) f.focus({ preventScroll: true }); }, 400); };
$('#copyLink').onclick = async () => { syncURL(); try { await navigator.clipboard.writeText(location.href); toast('Link copied'); } catch (e) { prompt('Copy this link:', location.href); } };
$('#checkBtn').onclick = checkAll;
$('#retryWrong').onclick = retryWrong;
$$('#tabs button').forEach(b => b.onclick = () => setView(b.dataset.view));
refresh(); setView(S.view);
})();
