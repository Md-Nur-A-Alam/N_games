/* N_Games shared core: language, storage, sound, progress, modal, confetti. Offline, no deps. */
(function () {
  const HOME = new URL('../index.html', document.currentScript.src).href;
  const KEY = 'mf_v1';
  const DOMAINS = ['mem', 'flex', 'reason', 'spatial', 'num'];
  const def = { xp: 0, skill: { mem: 0, flex: 0, reason: 0, spatial: 0, num: 0 }, best: {}, plays: {}, days: [], snd: 1, hap: 1 };
  let S;
  try { S = Object.assign({}, def, JSON.parse(localStorage[KEY] || '{}')); } catch (e) { S = Object.assign({}, def); }
  S.skill = Object.assign({}, def.skill, S.skill);
  const save = () => { try { localStorage[KEY] = JSON.stringify(S); } catch (e) {} };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  let LANG = localStorage.vg_lang || ((navigator.language || '').toLowerCase().startsWith('bn') ? 'bn' : 'en');
  const dict = { en: {}, bn: {} };
  const BD = '০১২৩৪৫৬৭৮৯';
  const MF = {
    S, save, today, DOMAINS,
    get lang() { return LANG; },
    dict(en, bn) { Object.assign(dict.en, en); Object.assign(dict.bn, bn); },
    t(k, v) { let s = (dict[LANG] && dict[LANG][k]) || dict.en[k] || k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; },
    n(x) { x = String(x); return LANG === 'bn' ? x.replace(/\d/g, d => BD[+d]) : x; },
    $: (s, r) => (r || document).querySelector(s),
    $$: (s, r) => [...(r || document).querySelectorAll(s)],
    rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); },
    pick(a) { return a[Math.floor(Math.random() * a.length)]; },
    shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    ico: {
      back: '<path d="M15 5l-7 7 7 7"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
      sound: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 8c1.5 1.5 1.5 6.500 0 8"/>', mute: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
      help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 115 .5c0 1.500-2.500 2-2.500 3.500M12 17h.01"/>', home: '<path d="M4 11l8-7 8 7v9H4z"/>',
      flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>', bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
      star: '<path d="M12 2l3 7 7 .6-5.300 4.700L18.500 22 12 18l-6.500 4 1.800-7.700L2 9.600 9 9z"/>', replay: '<path d="M4 4v6h6M4.500 14a8 8 0 100-4"/>',
      check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', play: '<path d="M7 4l13 8-13 8z"/>'
    },
    svg(name, extra) { return '<svg viewBox="0 0 24 24" aria-hidden="true" ' + (extra || '') + '>' + MF.ico[name] + '</svg>'; },

    /* sound + haptics */
    _ac: null,
    beep(f, d, type, vol) {
      if (!S.snd) return;
      try {
        const A = MF._ac || (MF._ac = new (window.AudioContext || window.webkitAudioContext)());
        if (A.state === 'suspended') A.resume();
        const o = A.createOscillator(), g = A.createGain(); o.type = type || 'sine'; o.frequency.value = f;
        g.gain.value = vol || .08; g.gain.exponentialRampToValueAtTime(.0001, A.currentTime + d);
        o.connect(g); g.connect(A.destination); o.start(); o.stop(A.currentTime + d);
      } catch (e) {}
    },
    ok() { MF.beep(660, .12); setTimeout(() => MF.beep(880, .16), 90); MF.vib(12); },
    bad() { MF.beep(160, .25, 'sawtooth', .06); MF.vib(40); },
    tick() { MF.beep(520, .05, 'triangle', .05); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => MF.beep(f, .22, 'triangle', .09), i * 110)); },
    vib(ms) { if (S.hap && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} },

    toast(msg) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); },

    /* modal: returns element; buttons closed via MF.close() */
    modal(html) {
      MF.close();
      const o = document.createElement('div'); o.className = 'ov'; o.id = 'mfov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
      o.innerHTML = '<div class="card">' + html + '</div>'; document.body.appendChild(o);
      const b = o.querySelector('button'); if (b) b.focus();
      return o;
    },
    close() { const o = document.getElementById('mfov'); if (o) { o.remove(); return true; } return false; },

    /* language */
    setLang(l) {
      LANG = l; localStorage.vg_lang = l; document.documentElement.lang = l;
      MF.applyLang(); if (MF.onLang) MF.onLang();
    },
    applyLang() {
      document.documentElement.lang = LANG;
      MF.$$('[data-i]').forEach(e => { e.textContent = MF.t(e.dataset.i); });
      MF.$$('[data-ia]').forEach(e => { e.setAttribute('aria-label', MF.t(e.dataset.ia)); });
      const lb = MF.$('#mfLang'); if (lb) { lb.textContent = LANG === 'bn' ? 'EN' : 'বাং'; lb.setAttribute('aria-label', LANG === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'); }
      const sb = MF.$('#mfSnd'); if (sb) { sb.innerHTML = MF.svg(S.snd ? 'sound' : 'mute'); sb.setAttribute('aria-pressed', S.snd ? 'true' : 'false'); }
    },

    /* standard header: back + title + sound + language */
    header(titleKey, opts) {
      opts = opts || {};
      const h = document.createElement('div'); h.className = 'top';
      h.innerHTML = '<button class="ib" id="mfBack" data-ia="back">' + MF.svg('back') + '</button><h1 data-i="' + titleKey + '"></h1>' +
        (opts.help ? '<button class="ib" id="mfHelp" data-ia="help">' + MF.svg('help') + '</button>' : '') +
        '<button class="ib" id="mfSnd"></button><button class="pill" id="mfLang"></button>';
      const t = MF.$('#app') || document.body; t.prepend(h);
      MF.$('#mfBack').onclick = () => MF.goBack();
      MF.$('#mfSnd').onclick = () => { S.snd = S.snd ? 0 : 1; save(); MF.applyLang(); MF.tick(); };
      MF.$('#mfLang').onclick = () => MF.setLang(LANG === 'bn' ? 'en' : 'bn');
      MF.applyLang();
    },
    home: HOME,
    goBack() { if (MF.onBack && MF.onBack()) return; location.href = HOME; },

    /* progress */
    level() { return Math.floor(Math.sqrt(S.xp / 60)) + 1; },
    streak() {
      const set = new Set(S.days); let c = 0; const d = new Date();
      if (!set.has(today())) d.setDate(d.getDate() - 1);
      for (;;) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (set.has(k)) { c++; d.setDate(d.getDate() - 1); } else break; }
      return c;
    },
    /* record a finished session. score01 in [0,1]. returns {xp, stars, newBest, lvlUp} */
    record(game, domain, score01, extra) {
      score01 = Math.max(0, Math.min(1, score01));
      const stars = score01 >= .9 ? 3 : score01 >= .65 ? 2 : score01 >= .35 ? 1 : 0;
      const before = MF.level();
      const xp = Math.round(20 + score01 * 60);
      S.xp += xp;
      const old = S.skill[domain] || 0;
      S.skill[domain] = Math.round(old ? old * .7 + score01 * 100 * .3 : score01 * 100);
      const b = S.best[game] || 0; const pts = Math.round(score01 * 100);
      const newBest = pts > b; if (newBest) S.best[game] = pts;
      S.plays[game] = (S.plays[game] || 0) + 1;
      const td = today(); if (S.days.indexOf(td) < 0) { S.days.push(td); S.days = S.days.slice(-120); }
      S.last = Object.assign(S.last || {}, { [td + ':' + game]: 1 });
      const keep = {}; for (const k in S.last) if (k.startsWith(td)) keep[k] = 1; S.last = keep;
      save();
      return { xp, stars, newBest, lvlUp: MF.level() > before, pts };
    },
    playedToday(game) { return !!(S.last && S.last[today() + ':' + game]); },

    /* result dialog */
    result(game, domain, score01, lines, again) {
      const r = MF.record(game, domain, score01);
      if (r.stars >= 2) { MF.win(); MF.confetti(); } else MF.beep(300, .3, 'triangle');
      let st = ''; for (let i = 0; i < 3; i++) st += '<svg viewBox="0 0 24 24" class="' + (i < r.stars ? 'on' : '') + '" style="animation-delay:' + (i * .15) + 's">' + MF.ico.star + '</svg>';
      const o = MF.modal('<div class="center"><h2>' + MF.t(r.stars >= 2 ? 'rGreat' : r.stars ? 'rGood' : 'rTry') + '</h2><div class="stars" aria-label="' + r.stars + '/3">' + st + '</div>' +
        '<p class="mu">' + lines.join('<br>') + '</p><p><b style="color:var(--warn)">+' + MF.n(r.xp) + ' XP</b>' + (r.newBest ? ' · ' + MF.t('rBest') : '') + (r.lvlUp ? ' · ' + MF.t('rLvl', { n: MF.n(MF.level()) }) : '') + '</p>' +
        '<div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="mfAgain">' + MF.t('again') + '</button><button class="btn ghost" id="mfHome">' + MF.t('hub') + '</button></div></div>');
      MF.$('#mfAgain', o).onclick = () => { MF.close(); again(); };
      MF.$('#mfHome', o).onclick = () => { location.href = HOME; };
    },

    confetti() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const c = document.createElement('canvas'); c.className = 'fx'; document.body.appendChild(c);
      const w = c.width = innerWidth, h = c.height = innerHeight, x = c.getContext('2d');
      const cols = ['#22d3ee', '#f472b6', '#a78bfa', '#4ade80', '#fbbf24'];
      const P = Array.from({ length: 110 }, () => ({ x: w / 2, y: h * .4, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 3, r: 3 + Math.random() * 4, c: cols[Math.random() * 5 | 0], a: 1 }));
      let f = 0;
      (function loop() { x.clearRect(0, 0, w, h); P.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .35; p.a -= .008; x.globalAlpha = Math.max(0, p.a); x.fillStyle = p.c; x.fillRect(p.x, p.y, p.r * 1.6, p.r); }); if (++f < 130) requestAnimationFrame(loop); else c.remove(); })();
    }
  };

  MF.dict({
    back: 'Back', hub: 'Home', again: 'Play again', rGreat: 'Brilliant!', rGood: 'Nice work!', rTry: 'Keep training!', rBest: 'New best!', rLvl: 'Level {n}!',
    start: 'Start', next: 'Next', score: 'Score', level: 'Level', lives: 'Lives', round: 'Round', time: 'Time', help: 'How to play', got: 'Got it'
  }, {
    back: 'পেছনে', hub: 'হোম', again: 'আবার খেলো', rGreat: 'অসাধারণ!', rGood: 'দারুণ!', rTry: 'অনুশীলন চালিয়ে যাও!', rBest: 'নতুন সেরা!', rLvl: 'লেভেল {n}!',
    start: 'শুরু', next: 'পরের', score: 'স্কোর', level: 'লেভেল', lives: 'জীবন', round: 'রাউন্ড', time: 'সময়', help: 'কীভাবে খেলবে', got: 'বুঝেছি'
  });

  window.MF = MF;

  /* Android back button (Capacitor) */
  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.lang = LANG;
    const cap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (cap && document.body.dataset.back !== 'custom') {
      cap.addListener('backButton', () => {
        if (MF.close()) return;
        if (document.body.dataset.hub) cap.exitApp(); else MF.goBack();
      });
    }
  });
})();
