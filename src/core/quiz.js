/* Generic multiple-choice session engine for the Math Lab games.
   MF.quiz({ id, domain, title, accent, rounds, lives, limit(lv) ms, gen(lv) -> { html, ans, opts, why? } }) */
(function () {
  MF.dict({
    pick: 'Choose your level', start: 'Start', qdone: 'Correct: {a}/{b}', qavg: 'Average time: {s}s', qans: 'Answer: {a}',
    l1: 'Level 1', l2: 'Level 2', l3: 'Level 3'
  }, {
    pick: 'লেভেল বেছে নাও', start: 'শুরু', qdone: 'সঠিক: {a}/{b}', qavg: 'গড় সময়: {s} সেকেন্ড', qans: 'উত্তর: {a}',
    l1: 'লেভেল ১', l2: 'লেভেল ২', l3: 'লেভেল ৩'
  });
  /* four options around a numeric answer, all distinct, never equal to ans */
  MF.opts = function (ans, o) {
    o = o || {}; const set = new Set([ans]), sp = o.spread || Math.max(3, Math.round(Math.abs(ans) * .25)); let t = 0;
    while (set.size < 4 && t++ < 200) { const v = ans + MF.rnd(-sp, sp); if (v !== ans && (o.min === undefined || v >= o.min)) set.add(v); }
    let k = 1; while (set.size < 4) { set.add(ans + k); k++; }
    return MF.shuffle([...set]);
  };
  MF.quiz = function (cfg) {
    const app = document.querySelector('#app'); let sel = MF.S['lv_' + cfg.id] || 1, R = null, tmr = null;
    const rounds = cfg.rounds || 10, lives = cfg.lives || 3;
    app.insertAdjacentHTML('beforeend',
      '<div id="menu"><div class="card"><h2 style="margin:0 0 6px" data-i="what"></h2><p class="mu" style="margin:0" data-i="how"></p></div>' +
      '<h3 style="color:var(--mu);font-size:1rem;margin:var(--s5) 0 0" data-i="pick"></h3><div class="qlv" id="lvls"></div>' +
      '<button class="btn" id="go" style="width:100%;margin-top:var(--s3)" data-i="start"></button></div>' +
      '<div id="play" hidden><div class="hud"><div class="chip"><b id="hR">1</b><span data-i="round"></span></div><div class="chip"><b id="hL">3</b><span data-i="lives"></span></div><div class="chip"><b id="hS">0</b><span data-i="score"></span></div></div>' +
      '<div class="bar" style="margin-bottom:var(--s3)"><i id="tb" style="width:100%;transition:none"></i></div>' +
      '<div class="stem card" id="stem" aria-live="polite"></div><p class="center" id="why" style="min-height:1.6em;margin:var(--s2) 0;font-weight:700"></p><div class="qopts" id="opts"></div></div>');
    const st = document.createElement('style');
    st.textContent = ':root{--cc:' + (cfg.accent || 'var(--c-num)') + '}.qlv{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.qlb{min-height:60px;border-radius:14px;background:var(--surf);border:1px solid var(--line);font-weight:800;padding:4px}.qlb small{display:block;font-size:.7rem;color:var(--mu);font-weight:600}.qlb[aria-pressed=true]{border-color:var(--cc);background:var(--surf2);box-shadow:0 0 14px color-mix(in srgb,var(--cc) 40%,transparent)}' +
      '.stem{display:grid;place-items:center;min-height:150px;text-align:center;font-size:1.4rem;font-weight:800;border-color:var(--cc)}.stem svg{max-width:100%}.qopts{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.qo{min-height:60px;border-radius:16px;background:var(--surf2);border:2px solid var(--line);font-size:1.4rem;font-weight:900;transition:transform .1s,border-color .15s,background .15s}.qo:active{transform:scale(.96)}.qo.ok{background:#0f3a24;border-color:var(--ok)}.qo.no{background:#44121c;border-color:var(--bad)}.seq{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}.seq span{min-width:44px;padding:8px 10px;border-radius:12px;background:var(--surf);border:1px solid var(--line)}.seq .q{background:var(--cc);color:#04101f;border-color:var(--cc)}';
    document.head.appendChild(st); MF.applyLang();
    const $ = (s) => document.querySelector(s);
    function drawLv() {
      $('#lvls').innerHTML = [1, 2, 3].map(i => '<button class="qlb" aria-pressed="' + (i === sel) + '" data-l="' + i + '">' + MF.t((cfg.id) + '_l' + i) + '<small>' + MF.t((cfg.id) + '_d' + i) + '</small></button>').join('');
      MF.$$('.qlb').forEach(b => b.onclick = () => { sel = +b.dataset.l; MF.tick(); drawLv(); });
    }
    drawLv();
    MF.onLang = () => { drawLv(); if (R) { $('#stem').innerHTML = R.q.html(); setOpts(); } };
    MF.onBack = () => { if (R) { clearInterval(tmr); R = null; $('#play').hidden = true; $('#menu').hidden = false; return true; } return false; };
    $('#go').onclick = start;
    function start() {
      MF.close(); MF.S['lv_' + cfg.id] = sel; MF.save();
      R = { r: 0, lives, ok: 0, score: 0, times: [] }; $('#menu').hidden = true; $('#play').hidden = false; next();
    }
    function setOpts() {
      $('#opts').innerHTML = R.q.opts.map((o, i) => '<button class="qo" data-i="' + i + '">' + (typeof o === 'number' ? MF.n(o) : o) + '</button>').join('');
      MF.$$('.qo').forEach(b => b.onclick = () => pick(+b.dataset.i));
      if (R.done) MF.$$('.qo').forEach((b, i) => { if (R.q.opts[i] === R.q.ans) b.classList.add('ok'); });
    }
    function next() {
      R.r++; if (R.r > rounds || R.lives <= 0) return end();
      R.q = cfg.gen(sel); R.q.opts = R.q.opts || MF.opts(R.q.ans, { min: R.q.min }); R.t0 = performance.now(); R.done = false;
      $('#hR').textContent = MF.n(R.r) + '/' + MF.n(rounds); $('#hL').textContent = MF.n(R.lives); $('#hS').textContent = MF.n(R.score);
      $('#stem').innerHTML = R.q.html(); $('#why').textContent = ''; setOpts();
      const lim = cfg.limit ? cfg.limit(sel) : 40000; clearInterval(tmr);
      tmr = setInterval(() => { const f = 1 - (performance.now() - R.t0) / lim; $('#tb').style.width = Math.max(0, f * 100) + '%'; if (f <= 0) { clearInterval(tmr); pick(-1); } }, 100);
    }
    function pick(i) {
      if (!R || R.done) return; R.done = true; clearInterval(tmr);
      const q = R.q, ok = i >= 0 && q.opts[i] === q.ans, dt = (performance.now() - R.t0) / 1000, B = MF.$$('.qo');
      B.forEach((b, j) => { if (q.opts[j] === q.ans) b.classList.add('ok'); });
      if (ok) { R.ok++; R.times.push(dt); R.score += Math.max(10, Math.round(100 - dt * 2)); MF.ok(); }
      else { R.lives--; if (i >= 0) B[i].classList.add('no', 'shake'); MF.bad(); }
      if (!ok || q.why) { const w = $('#why'); w.style.color = ok ? 'var(--ok)' : 'var(--bad)'; w.textContent = (q.why ? q.why() : '') || MF.t('qans', { a: typeof q.ans === 'number' ? MF.n(q.ans) : q.ans }); }
      $('#hL').textContent = MF.n(R.lives); $('#hS').textContent = MF.n(R.score);
      setTimeout(() => { if (R) next(); }, ok ? 800 : 2200);
    }
    function end() {
      const r = R; R = null; clearInterval(tmr);
      const avg = r.times.length ? r.times.reduce((a, b) => a + b, 0) / r.times.length : 0;
      const speed = r.times.length ? Math.max(0, Math.min(1, 1 - (avg - 5) / 30)) : 0, base = r.ok / rounds;
      const sc = base * .85 + speed * .15 * base;
      if (sc >= .85 && sel < 3) { sel++; MF.S['lv_' + cfg.id] = sel; MF.save(); }
      MF.result(cfg.id, cfg.domain, sc, [MF.t('qdone', { a: MF.n(r.ok), b: MF.n(rounds) }), MF.t('qavg', { s: MF.n(avg.toFixed(1)) })], () => { drawLv(); start(); });
    }
  };
})();
