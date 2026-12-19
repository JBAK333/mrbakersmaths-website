(function () {
'use strict';
const M = window.MBM, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const P = new URLSearchParams(location.search);
const GAMES = {
  clock: { name: 'Beat the Clock', blurb: 'Answer as many as you can in 60 seconds. The questions get harder as you go.' },
  ladder: { name: 'Ladder Climb', blurb: 'Climb 10 rungs to the top. A wrong answer drops you a rung. Reach the top in as few questions as you can.' },
  match: { name: 'Match Up', blurb: 'Pair each question with its answer. Find all six pairs as fast as you can.' }
};
const S = {
  game: GAMES[P.get('game')] ? P.get('game') : 'clock',
  skill: M.byId(P.get('skill')) ? P.get('skill') : 'intas',
  level: M.LEVELS[P.get('level')] ? P.get('level') : 'std'
};
let run = null;
const rnd = () => new M.Rand((Math.random() * 2 ** 32) >>> 0);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('mbm:' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('mbm:' + k, JSON.stringify(v)); } catch (e) {} }
};
const bestKey = () => `best:${S.game}:${S.skill}:${S.level}`;
const fmtTime = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const lvT = f => { const L = M.LEVELS[S.level]; return L.lo + (L.hi - L.lo) * Math.max(0, Math.min(1, f)); };
const inputMode = () => (/^(add|sub|mult|div|order)$/.test(S.skill) ? 'numeric' : 'text');
function syncURL() { history.replaceState(null, '', '?' + new URLSearchParams(S)); }
function stop() { if (run && run.timer) clearInterval(run.timer); if (run && run.to) clearTimeout(run.to); run = null; }

/* ---------- set-up ---------- */
function renderHub() {
  $$('.gtile').forEach(t => { t.setAttribute('aria-pressed', t.dataset.game === S.game); t.onclick = () => { S.game = t.dataset.game; $$('.gtile').forEach(x => x.setAttribute('aria-pressed', x === t)); intro(); $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
  $('#skillSel').innerHTML = M.STRANDS.map(st => `<optgroup label="${st}">${M.TOPICS.filter(t => t.strand === st).map(t => `<option value="${t.id}"${t.id === S.skill ? ' selected' : ''}>${t.name}</option>`).join('')}</optgroup>`).join('');
  $('#skillSel').onchange = e => { S.skill = e.target.value; intro(); };
  $('#levelSeg').innerHTML = Object.entries(M.LEVELS).map(([k, v]) => `<button data-v="${k}" aria-pressed="${k === S.level}">${v.name}</button>`).join('');
  $$('#levelSeg button').forEach(b => b.onclick = () => { S.level = b.dataset.v; $$('#levelSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); intro(); });
}
function intro() {
  stop(); syncURL();
  const g = GAMES[S.game], tp = M.byId(S.skill), best = store.get(bestKey());
  const bestTxt = best == null ? 'No best score yet.' : S.game === 'clock' ? `Your best: ${best} correct.` : S.game === 'ladder' ? `Your best: top in ${best} questions.` : `Your best: ${fmtTime(best)}.`;
  $('#stage').className = 'stage g-' + S.game;
  $('#stage').innerHTML = `<div class="st-intro"><div class="st-badge">${tp.icon}</div><h2>${g.name}</h2><p class="st-skill">${tp.name} · ${M.LEVELS[S.level].name}</p><p>${g.blurb}</p><p class="st-best">${bestTxt}</p>
    <button class="btn primary" id="go">Start</button></div>`;
  $('#go').onclick = () => ({ clock: startClock, ladder: startLadder, match: startMatch })[S.game]();
}
function endScreen(big, line, sub, isBest) {
  $('#stage').innerHTML = `<div class="st-intro"><div class="st-big">${big}</div>${isBest ? '<div class="st-new">New best!</div>' : ''}<h2>${line}</h2><p>${sub}</p>
    <div class="st-btns"><button class="btn primary" id="again">Play again</button><a class="btn ghost" href="/reviews.html?skill=${S.skill}">Review this topic</a><a class="btn ghost" href="/worksheets.html?skill=${S.skill}&level=${S.level}">Get a worksheet</a></div></div>`;
  $('#again').onclick = () => ({ clock: startClock, ladder: startLadder, match: startMatch })[S.game]();
  $('#again').focus();
}
function qPanel(q, ctx) {
  return `${ctx && ctx.note ? `<p class="g-note">${ctx.note}</p>` : ''}<div class="g-q">${q.q}${q.eq ? ' =' : ''}</div>
  <form class="g-form" autocomplete="off"><input id="gIn" type="text" inputmode="${inputMode()}" autocapitalize="off" spellcheck="false" aria-label="Your answer" placeholder="Answer"><button class="btn primary" type="submit">Go</button></form>
  <div class="g-fb" id="gFb" aria-live="polite"></div>`;
}

/* ---------- Beat the Clock ---------- */
function startClock() {
  stop();
  const tp = M.byId(S.skill), r = rnd(), ctx = tp.setup ? tp.setup(r) : null, LEN = 60000;
  run = { r, ctx, tp, score: 0, tries: 0, streak: 0, wrong: 0, end: Date.now() + LEN, q: null, lock: false };
  $('#stage').innerHTML = `<div class="g-hud"><div class="g-stat"><small>Score</small><b id="gScore">0</b></div><div class="g-stat"><small>Streak</small><b id="gStreak">0</b></div>
    <div class="g-timebar"><i id="gBar"></i></div><div class="g-stat"><small>Time</small><b id="gTime">60</b></div></div><div class="g-play" id="gPlay"></div>
    <div class="g-sub"><button class="btn ghost sm" id="gSkip">Skip (−3 s)</button></div>`;
  const tick = () => { const left = run.end - Date.now(); if (left <= 0) return finishClock();
    $('#gTime').textContent = Math.ceil(left / 1000); $('#gBar').style.width = (100 * left / LEN) + '%'; $('#gBar').classList.toggle('low', left < 10000); };
  run.timer = setInterval(tick, 100);
  $('#gSkip').onclick = () => { run.end -= 3000; run.streak = 0; $('#gStreak').textContent = 0; nextClock(); };
  nextClock();
}
function nextClock() {
  const R = run; let q; for (let k = 0; k < 10; k++) { q = M.oneQuestion(R.tp, lvT(R.score / 15), R.r, R.ctx); if (!R.q || q.q !== R.q.q) break; }
  R.q = q; R.lock = false;
  $('#gPlay').innerHTML = qPanel(q, R.ctx);
  const inp = $('#gIn'); if (window.MBMKeys) MBMKeys.attach(inp, S.skill, q.q, $('.g-form')); inp.focus({ preventScroll: true });
  $('.g-form').onsubmit = e => { e.preventDefault(); if (R.lock || run !== R) return; const v = inp.value.trim(); if (!v) return;
    const res = q.a.check(v), fb = $('#gFb');
    if (res.close) { fb.className = 'g-fb close'; fb.textContent = res.msg; return; }
    if (res.ok) { R.score++; R.streak++; $('#gScore').textContent = R.score; $('#gStreak').textContent = R.streak; flash('ok'); nextClock(); }
    else { R.wrong++; R.streak = 0; $('#gStreak').textContent = 0; R.lock = true; flash('bad'); fb.className = 'g-fb bad'; fb.innerHTML = `Answer: <b>${q.a.html}</b>`; inp.readOnly = true;
      R.to = setTimeout(() => { if (run === R) nextClock(); }, 1400); } };
}
function flash(c) { const s = $('#stage'); s.classList.remove('fl-ok', 'fl-bad'); void s.offsetWidth; s.classList.add('fl-' + c); }
function finishClock() {
  const R = run; stop(); const best = store.get(bestKey()), isBest = R.score > 0 && (best == null || R.score > best);
  if (isBest) store.set(bestKey(), R.score);
  const acc = R.score + R.wrong ? Math.round(100 * R.score / (R.score + R.wrong)) : 0;
  endScreen(R.score, R.score >= 20 ? 'Lightning fast!' : R.score >= 10 ? 'Great run!' : 'Time!', `${R.score} correct, ${acc}% accuracy.${best != null && !isBest ? ` Your best is ${best}.` : ''}`, isBest);
}

/* ---------- Ladder Climb ---------- */
const RUNGS = 10;
function startLadder() {
  stop();
  const tp = M.byId(S.skill), r = rnd();
  run = { r, tp, ctx: tp.setup ? tp.setup(r) : null, rung: 0, asked: 0, q: null, lock: false, start: Date.now() };
  $('#stage').innerHTML = `<div class="lad-wrap"><div class="ladder" id="ladder" aria-hidden="true">${Array.from({ length: RUNGS + 1 }, (_, i) => `<div class="rung" data-r="${RUNGS - i}"><span>${RUNGS - i === RUNGS ? 'Top' : RUNGS - i}</span></div>`).join('')}<div class="climber" id="climber"></div></div>
    <div class="lad-main"><div class="g-hud"><div class="g-stat"><small>Rung</small><b id="gRung">0</b></div><div class="g-stat"><small>Questions</small><b id="gAsked">0</b></div></div><div class="g-play" id="gPlay"></div></div></div>`;
  placeClimber(); nextLadder();
}
function placeClimber() { const c = $('#climber'); if (!c) return; c.style.bottom = `calc(${run.rung} * (100% / ${RUNGS + 1}) + (100% / ${RUNGS + 1}) / 2 - 17px)`; $$('.rung').forEach(x => x.classList.toggle('done', +x.dataset.r <= run.rung && +x.dataset.r > 0)); }
function nextLadder() {
  const R = run; let q; for (let k = 0; k < 10; k++) { q = M.oneQuestion(R.tp, lvT(R.rung / (RUNGS - 1)), R.r, R.ctx); if (!R.q || q.q !== R.q.q) break; }
  R.q = q; R.lock = false; R.tries = 0;
  $('#gPlay').innerHTML = qPanel(q, R.ctx);
  const inp = $('#gIn'); if (window.MBMKeys) MBMKeys.attach(inp, S.skill, q.q, $('.g-form')); inp.focus({ preventScroll: true });
  $('.g-form').onsubmit = e => { e.preventDefault(); if (R.lock || run !== R) return; const v = inp.value.trim(); if (!v) return;
    const res = q.a.check(v), fb = $('#gFb');
    if (res.close) { fb.className = 'g-fb close'; fb.textContent = res.msg; return; }
    R.asked++; $('#gAsked').textContent = R.asked; R.lock = true; inp.readOnly = true;
    if (res.ok) { R.rung++; flash('ok'); fb.className = 'g-fb ok'; fb.textContent = R.rung === RUNGS ? 'You made it!' : 'Up you go!'; }
    else { R.rung = Math.max(0, R.rung - 1); flash('bad'); fb.className = 'g-fb bad'; fb.innerHTML = `Answer: <b>${q.a.html}</b>. Down one rung.`; }
    $('#gRung').textContent = R.rung; placeClimber();
    R.to = setTimeout(() => { if (run !== R) return; if (R.rung === RUNGS) finishLadder(); else nextLadder(); }, res.ok ? 650 : 1600); };
}
function finishLadder() {
  const R = run; stop(); const best = store.get(bestKey()), isBest = best == null || R.asked < best;
  if (isBest) store.set(bestKey(), R.asked);
  endScreen(`${R.asked}`, R.asked === RUNGS ? 'A perfect climb!' : 'You reached the top!', `${R.asked} questions in ${fmtTime(Date.now() - R.start)}. A perfect climb takes ${RUNGS}.${best != null && !isBest ? ` Your best is ${best}.` : ''}`, isBest);
}

/* ---------- Match Up ---------- */
function startMatch() {
  stop();
  const tp = M.byId(S.skill), r = rnd(), ctx = tp.setup ? tp.setup(r) : null, pairs = [], seenQ = new Set(), seenA = new Set();
  for (let i = 0, k = 0; pairs.length < 6 && k < 200; k++) {
    const q = M.oneQuestion(tp, lvT(pairs.length / 5), r, ctx);
    if (seenQ.has(q.q) || seenA.has(q.a.html)) continue; seenQ.add(q.q); seenA.add(q.a.html); pairs.push(q); i++;
  }
  const cards = [];
  pairs.forEach((q, i) => { cards.push({ id: i, kind: 'q', html: q.q }); cards.push({ id: i, kind: 'a', html: q.a.html }); });
  for (let i = cards.length - 1; i > 0; i--) { const j = r.int(0, i); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  run = { start: Date.now(), found: 0, misses: 0, sel: null, lock: false, n: pairs.length };
  $('#stage').innerHTML = `<div class="g-hud"><div class="g-stat"><small>Pairs</small><b id="gFound">0/${pairs.length}</b></div><div class="g-stat"><small>Misses</small><b id="gMiss">0</b></div><div class="g-stat"><small>Time</small><b id="gTime">0:00</b></div></div>
    ${ctx && ctx.note ? `<p class="g-note">${ctx.note}</p>` : ''}
    <div class="mgrid">${cards.map((c, i) => `<button class="mcard ${c.kind}" data-id="${c.id}" data-k="${c.kind}" data-i="${i}"><small>${c.kind === 'q' ? 'Question' : 'Answer'}</small><span>${c.html}</span></button>`).join('')}</div>`;
  const R = run;
  R.timer = setInterval(() => { $('#gTime').textContent = fmtTime(Date.now() - R.start); }, 500);
  $$('.mcard').forEach(b => b.onclick = () => {
    if (R.lock || b.classList.contains('done') || run !== R) return;
    if (!R.sel) { R.sel = b; b.classList.add('sel'); return; }
    if (R.sel === b) { b.classList.remove('sel'); R.sel = null; return; }
    const a = R.sel; R.sel = null;
    if (a.dataset.id === b.dataset.id && a.dataset.k !== b.dataset.k) {
      a.classList.remove('sel'); a.classList.add('done'); b.classList.add('done'); R.found++; $('#gFound').textContent = `${R.found}/${R.n}`;
      if (R.found === R.n) setTimeout(finishMatch, 500);
    } else {
      R.misses++; $('#gMiss').textContent = R.misses; R.lock = true; a.classList.add('miss'); b.classList.add('miss');
      R.to = setTimeout(() => { a.classList.remove('sel', 'miss'); b.classList.remove('miss'); R.lock = false; }, 650);
    }
  });
}
function finishMatch() {
  const R = run; if (!R) return; const ms = Date.now() - R.start + R.misses * 5000; stop();
  const best = store.get(bestKey()), isBest = best == null || ms < best; if (isBest) store.set(bestKey(), ms);
  endScreen(fmtTime(ms), R.misses === 0 ? 'Not a single miss!' : 'All matched!', `Each miss adds 5 seconds. You had ${R.misses} miss${R.misses === 1 ? '' : 'es'}.${best != null && !isBest ? ` Your best is ${fmtTime(best)}.` : ''}`, isBest);
}

renderHub(); intro();
})();
