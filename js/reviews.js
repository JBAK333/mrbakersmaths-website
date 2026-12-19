(function () {
'use strict';
const M = window.MBM, N = window.MBM_REVIEWS, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const P = new URLSearchParams(location.search);
let skill = M.byId(P.get('skill')) && N[P.get('skill')] ? P.get('skill') : 'fracas';
let quiz = null;
const QN = 10;

function renderSkills() {
  $('#skillList').innerHTML = M.STRANDS.map(st => `<div class="strand">${st}</div><div class="skills">` +
    M.TOPICS.filter(t => t.strand === st).map(t => `<button class="skill" data-skill="${t.id}" aria-pressed="${t.id === skill}"><span class="ic">${t.icon}</span><span>${t.short || t.name}<small>${t.yrs}</small></span></button>`).join('') + '</div>').join('');
  $$('.skill').forEach(b => b.onclick = () => { skill = b.dataset.skill; $$('.skill').forEach(x => x.setAttribute('aria-pressed', x === b)); render();
    $('#review').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}

function render() {
  const tp = M.byId(skill), n = N[skill];
  history.replaceState(null, '', '?skill=' + skill);
  document.title = `${tp.name}: topic review | Mr Baker's Maths`;
  const yt = 'https://www.youtube.com/@mrbakersmaths/search?query=' + encodeURIComponent(tp.name);
  $('#review').innerHTML = `
  <div class="rv-head"><div><div class="rv-kick">${tp.strand} · ${tp.yrs}</div><h2>${tp.name}</h2></div>
    <a class="btn ghost sm" href="${yt}" target="_blank" rel="noopener">Find the video</a></div>
  <div class="rv-idea"><span class="rv-label">Key idea</span><p>${n.idea}</p></div>
  <div class="rv-cols">
    <div class="rv-box"><span class="rv-label">Steps</span><ol class="rv-steps">${n.steps.map(s => `<li>${s}</li>`).join('')}</ol></div>
    <div class="rv-box warn"><span class="rv-label">Watch out</span><p>${n.mistake}</p></div>
  </div>
  <span class="rv-label out">Worked examples <small>Tap "Next step" to reveal the working one line at a time.</small></span>
  <div class="rv-ex">${n.examples.map((e, i) => `<div class="ex" data-i="${i}"><div class="ex-q"><b>Example ${i + 1}</b><span>${e.q}</span></div>
     <ol class="ex-lines">${e.lines.map(l => `<li hidden>${l}</li>`).join('')}<li class="ex-a" hidden>Answer: <b>${e.a}</b></li></ol>
     <div class="ex-btns"><button class="btn primary sm ex-next">Next step</button><button class="btn ghost sm ex-all">Show all</button></div></div>`).join('')}</div>
  <div class="rv-quiz" id="quiz"></div>`;
  $$('.ex').forEach(ex => {
    const lis = [...ex.querySelectorAll('li')];
    const done = () => { ex.querySelector('.ex-btns').innerHTML = '<span class="ex-done">Done</span>'; };
    ex.querySelector('.ex-next').onclick = () => { const h = lis.find(l => l.hidden); if (h) h.hidden = false; if (!lis.some(l => l.hidden)) done(); };
    ex.querySelector('.ex-all').onclick = () => { lis.forEach(l => (l.hidden = false)); done(); };
  });
  startQuiz();
}

function startQuiz() {
  const tp = M.byId(skill), r = new M.Rand((Math.random() * 2 ** 32) >>> 0), ctx = tp.setup ? tp.setup(r) : null;
  const qs = [], seen = new Set();
  for (let i = 0; i < QN; i++) { let q; for (let k = 0; k < 20; k++) { q = M.oneQuestion(tp, 0.05 + 0.9 * i / (QN - 1), r, ctx); if (!seen.has(q.q)) break; } seen.add(q.q); qs.push(q); }
  quiz = { qs, i: 0, score: 0, results: [], ctx, tries: 0 };
  showQ();
}
function dots() { return `<div class="dots">${quiz.qs.map((_, i) => `<i class="${quiz.results[i] === true ? 'ok' : quiz.results[i] === false ? 'bad' : i === quiz.i ? 'cur' : ''}"></i>`).join('')}</div>`; }
function showQ() {
  const q = quiz.qs[quiz.i], tp = M.byId(skill);
  $('#quiz').innerHTML = `<div class="qz-top"><span class="rv-label">Quick check</span>${dots()}<span class="qz-count">Question ${quiz.i + 1} of ${QN}</span></div>
   ${quiz.ctx && quiz.ctx.note ? `<p class="qz-note">${quiz.ctx.note}</p>` : ''}
   <div class="qz-q">${q.q}${q.eq ? ' =' : ''}</div>
   <form class="qz-form" autocomplete="off"><input id="qzIn" type="text" inputmode="${/^(add|sub|mult|div|order)$/.test(tp.id) ? 'numeric' : 'text'}" autocapitalize="off" spellcheck="false" aria-label="Your answer" placeholder="Your answer">
   <button class="btn primary" type="submit">Check</button></form>
   <div class="qz-fb" id="qzFb" aria-live="polite"></div>`;
  quiz.tries = 0;
  const inp = $('#qzIn'); if (window.MBMKeys) MBMKeys.attach(inp, skill, q.q, $('.qz-form')); inp.focus({ preventScroll: true });
  $('.qz-form').onsubmit = e => { e.preventDefault(); mark(); };
}
function mark() {
  const q = quiz.qs[quiz.i], v = $('#qzIn').value.trim(), fb = $('#qzFb');
  if (!v) { fb.className = 'qz-fb close'; fb.textContent = 'Type an answer first.'; return; }
  const r = q.a.check(v);
  if (r.close) { fb.className = 'qz-fb close'; fb.textContent = r.msg; return; }
  if (!r.ok && quiz.tries === 0 && !r.msg) { quiz.tries = 1; fb.className = 'qz-fb close'; fb.innerHTML = 'Not quite. Have another go, or look back at the worked examples.'; $('#qzIn').select(); return; }
  if (!r.ok && r.msg && quiz.tries === 0) { quiz.tries = 1; fb.className = 'qz-fb close'; fb.textContent = r.msg; return; }
  quiz.results[quiz.i] = r.ok; if (r.ok) quiz.score++;
  fb.className = 'qz-fb ' + (r.ok ? 'ok' : 'bad');
  fb.innerHTML = (r.ok ? (quiz.tries ? 'Correct on the second try.' : 'Correct!') : `The answer is <b>${q.a.html}</b>`) + ` <button class="btn sm ${r.ok ? 'primary' : 'ghost'}" id="qzNext">${quiz.i === QN - 1 ? 'See my result' : 'Next question'}</button>`;
  $('.qz-form button').disabled = true; $('#qzIn').readOnly = true;
  $('.dots').outerHTML = dots();
  $('#qzNext').onclick = next; $('#qzNext').focus();
}
function next() { quiz.i++; if (quiz.i < QN) showQ(); else finish(); }
function finish() {
  const s = quiz.score, lv = s < 6 ? 'fnd' : s < 9 ? 'std' : 'ext';
  const msg = s === QN ? 'Perfect! You have this topic sorted.' : s >= 8 ? 'Great work. A little more practice will lock it in.' : s >= 5 ? 'A good start. Work through the examples again, then practise.' : 'Keep going. Step through the worked examples, then try the Foundation sheet.';
  $('#quiz').innerHTML = `<div class="qz-top"><span class="rv-label">Quick check</span>${dots()}</div>
  <div class="qz-end"><div class="big">${s}/${QN}</div><div><b>${msg}</b><p>We suggest the <b>${M.LEVELS[lv].name}</b> level next.</p></div></div>
  <div class="qz-next">
    <a class="btn primary" href="/worksheets.html?skill=${skill}&level=${lv}&n=20&view=practice">Practise 20 online</a>
    <a class="btn ghost" href="/worksheets.html?skill=${skill}&level=${lv}">Print a worksheet</a>
    <a class="btn amber" href="/games.html?game=clock&skill=${skill}&level=${lv}">Play Beat the Clock</a>
    <button class="btn ghost" id="qzAgain">Try 10 new questions</button>
  </div>`;
  $('#qzAgain').onclick = startQuiz;
}

renderSkills(); render();
})();
