/* VoltGrid puzzle engine — pure logic, no DOM. Works in browser (window.VG) and Node (module.exports). */
(function (root) {
  'use strict';

  // wire bits: N=1 E=2 S=4 W=8
  const DIRS = [
    { b: 1, dr: -1, dc: 0 },
    { b: 2, dr: 0, dc: 1 },
    { b: 4, dr: 1, dc: 0 },
    { b: 8, dr: 0, dc: -1 },
  ];
  const OPP = { 1: 4, 4: 1, 2: 8, 8: 2 };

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
  function shuffle(a, rng) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function toRoman(n) {
    const m = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '';
    for (const [v, r] of m) while (n >= v) { s += r; n -= v; }
    return s;
  }

  // ---------- random decoy wire shapes ----------
  const SHAPES = [
    [3.0, [5, 10]],            // straight
    [4.0, [3, 6, 12, 9]],      // corner
    [2.0, [7, 14, 13, 11]],    // T
    [1.0, [15]],               // cross
    [0.9, [1, 2, 4, 8]],       // stub
    [0.5, [0]],                // empty
  ];
  function randMask(rng) {
    let tot = 0; for (const s of SHAPES) tot += s[0];
    let x = rng() * tot;
    for (const s of SHAPES) { x -= s[0]; if (x <= 0) return s[1][Math.floor(rng() * s[1].length)]; }
    return 5;
  }

  // ---------- random self-avoiding path source -> bulb ----------
  function genPath(N, rng, sr, br, diff) {
    const target = br * N + (N - 1);
    const paths = [];
    for (let a = 0; a < 40; a++) {
      const seen = new Uint8Array(N * N); const p = []; let steps = 0;
      const dfs = (r, c) => {
        if (steps++ > 4000) return false;
        const i = r * N + c; seen[i] = 1; p.push(i);
        if (i === target) return true;
        for (const d of shuffle([0, 1, 2, 3], rng)) {
          const nr = r + DIRS[d].dr, nc = c + DIRS[d].dc;
          if (nr < 0 || nc < 0 || nr >= N || nc >= N || seen[nr * N + nc]) continue;
          if (dfs(nr, nc)) return true;
        }
        seen[i] = 0; p.pop(); return false;
      };
      if (dfs(sr, 0)) paths.push(p.slice());
    }
    paths.sort((x, y) => x.length - y.length);
    const L = paths.length;
    const pick = diff === 'easy' ? Math.floor(rng() * Math.max(1, L * 0.3))
      : diff === 'hard' ? L - 1 - Math.floor(rng() * Math.max(1, L * 0.3))
        : Math.floor(L * 0.35 + rng() * L * 0.3);
    return paths[Math.max(0, Math.min(L - 1, pick))];
  }

  // ---------- backtracking solver (counts up to `limit` solutions) ----------
  function solveSum(N, rowT, colT, d1, d2, fixed, par, limit, nodeLimit) {
    const M = N * N;
    const used = new Uint8Array(M + 1), grid = new Int16Array(M);
    const rs = new Int32Array(N), cs = new Int32Array(N), rrem = new Int32Array(N).fill(N), crem = new Int32Array(N).fill(N);
    let ds1 = 0, ds2 = 0, d1rem = d1 != null ? N : 0, d2rem = d2 != null ? N : 0;
    for (let i = 0; i < M; i++) {
      const v = fixed[i]; if (!v) continue;
      const r = (i / N) | 0, c = i % N;
      used[v] = 1; grid[i] = v; rs[r] += v; cs[c] += v; rrem[r]--; crem[c]--;
      if (d1 != null && r === c) { ds1 += v; d1rem--; }
      if (d2 != null && r + c === N - 1) { ds2 += v; d2rem--; }
    }
    const sols = []; let nodes = 0, aborted = false;
    const feasible = (rem, need) => {
      if (rem === 0) return need === 0;
      let mn = 0, k = rem;
      for (let v = 1; v <= M && k > 0; v++) if (!used[v]) { mn += v; k--; }
      if (k > 0) return false;
      let mx = 0; k = rem;
      for (let v = M; v >= 1 && k > 0; v--) if (!used[v]) { mx += v; k--; }
      return need >= mn && need <= mx;
    };
    const dfs = (idx) => {
      if (aborted) return;
      while (idx < M && fixed[idx]) idx++;
      if (idx === M) {
        for (let r = 0; r < N; r++) if (rs[r] !== rowT[r]) return;
        for (let c = 0; c < N; c++) if (cs[c] !== colT[c]) return;
        if (d1 != null && ds1 !== d1) return;
        if (d2 != null && ds2 !== d2) return;
        sols.push(Array.from(grid)); return;
      }
      if (++nodes > nodeLimit) { aborted = true; return; }
      const r = (idx / N) | 0, c = idx % N;
      const lastR = rrem[r] === 1, lastC = crem[c] === 1;
      let lo = 1, hi = M;
      if (lastR) { lo = hi = rowT[r] - rs[r]; }
      if (lastC) { const v2 = colT[c] - cs[c]; if (lastR) { if (v2 !== lo) return; } else { lo = hi = v2; } }
      const onD1 = d1 != null && r === c, onD2 = d2 != null && r + c === N - 1;
      for (let v = lo; v <= hi; v++) {
        if (v < 1 || v > M || used[v]) continue;
        const pv = par[idx]; if (pv === 1 && (v & 1)) continue; if (pv === 2 && !(v & 1)) continue;
        if (onD1 && d1rem === 1 && ds1 + v !== d1) continue;
        if (onD2 && d2rem === 1 && ds2 + v !== d2) continue;
        used[v] = 1; grid[idx] = v; rs[r] += v; cs[c] += v; rrem[r]--; crem[c]--;
        if (onD1) { ds1 += v; d1rem--; } if (onD2) { ds2 += v; d2rem--; }
        let ok = true;
        if (rrem[r] > 0 && !feasible(rrem[r], rowT[r] - rs[r])) ok = false;
        else if (crem[c] > 0 && !feasible(crem[c], colT[c] - cs[c])) ok = false;
        else if (onD1 && d1rem > 0 && !feasible(d1rem, d1 - ds1)) ok = false;
        else if (onD2 && d2rem > 0 && !feasible(d2rem, d2 - ds2)) ok = false;
        if (ok) dfs(idx + 1);
        used[v] = 0; grid[idx] = 0; rs[r] -= v; cs[c] -= v; rrem[r]++; crem[c]++;
        if (onD1) { ds1 -= v; d1rem++; } if (onD2) { ds2 -= v; d2rem++; }
        if (sols.length >= limit || aborted) return;
      }
    };
    dfs(0);
    return { sols, aborted, nodes };
  }

  // ---------- board analysis (pure) ----------
  function analyze(P, board, side) {
    const N = P.N, M = P.M;
    const A = { rowSum: [], rowN: [], colSum: [], colN: [], rowOK: [], colOK: [], rowOver: [], colOver: [],
      d1Sum: 0, d1N: 0, d2Sum: 0, d2N: 0, d1OK: false, d2OK: false, d1Over: false, d2Over: false,
      parityBad: [], parityOK: true, dist: new Map(), leaks: new Map(), bulbOn: false, circuitOK: !P.wired,
      sumsOK: !P.sums, full: true, win: false };
    for (let r = 0; r < N; r++) { A.rowSum[r] = 0; A.rowN[r] = 0; A.colSum[r] = 0; A.colN[r] = 0; }
    for (let i = 0; i < M; i++) {
      const v = board[i], r = (i / N) | 0, c = i % N;
      if (!v) { A.full = false; continue; }
      A.rowSum[r] += v; A.rowN[r]++; A.colSum[c] += v; A.colN[c]++;
      if (r === c) { A.d1Sum += v; A.d1N++; }
      if (r + c === N - 1) { A.d2Sum += v; A.d2N++; }
      const pv = P.parity[i];
      if (pv && ((pv === 1 && (v & 1)) || (pv === 2 && !(v & 1)))) { A.parityBad[i] = true; A.parityOK = false; }
    }
    if (P.sums) {
      let ok = A.full && A.parityOK;
      for (let r = 0; r < N; r++) {
        A.rowOK[r] = A.rowN[r] === N && A.rowSum[r] === P.rowT[r];
        A.rowOver[r] = A.rowSum[r] > P.rowT[r] || (A.rowN[r] === N && A.rowSum[r] !== P.rowT[r]);
        A.colOK[r] = A.colN[r] === N && A.colSum[r] === P.colT[r];
        A.colOver[r] = A.colSum[r] > P.colT[r] || (A.colN[r] === N && A.colSum[r] !== P.colT[r]);
        if (!A.rowOK[r] || !A.colOK[r]) ok = false;
      }
      if (P.useDiag) {
        A.d1OK = A.d1N === N && A.d1Sum === P.d1; A.d2OK = A.d2N === N && A.d2Sum === P.d2;
        A.d1Over = A.d1Sum > P.d1 || (A.d1N === N && !A.d1OK); A.d2Over = A.d2Sum > P.d2 || (A.d2N === N && !A.d2OK);
        if (!A.d1OK || !A.d2OK) ok = false;
      }
      A.sumsOK = ok;
    }
    if (P.wired) {
      const mask = (i) => { const n = board[i]; return n ? P.masks[n][side[n]] : -1; };
      const src = P.sr * N, bulb = P.br * N + N - 1;
      const q = [];
      if (board[src] && (mask(src) & 8)) { A.dist.set(src, 0); q.push(src); }
      while (q.length) {
        const i = q.shift(), m = mask(i), r = (i / N) | 0, c = i % N;
        for (const d of DIRS) {
          if (!(m & d.b)) continue;
          const nr = r + d.dr, nc = c + d.dc; if (nr < 0 || nc < 0 || nr >= N || nc >= N) continue;
          const j = nr * N + nc, mj = mask(j);
          if (mj >= 0 && (mj & OPP[d.b]) && !A.dist.has(j)) { A.dist.set(j, A.dist.get(i) + 1); q.push(j); }
        }
      }
      A.bulbOn = A.dist.has(bulb) && !!(mask(bulb) & 2);
      for (const [i] of A.dist) {
        const m = mask(i), r = (i / N) | 0, c = i % N; let lk = 0;
        for (const d of DIRS) {
          if (!(m & d.b)) continue;
          const nr = r + d.dr, nc = c + d.dc;
          if (nr < 0 || nc < 0 || nr >= N || nc >= N) {
            if ((i === src && d.b === 8) || (i === bulb && d.b === 2)) continue;
            lk |= d.b; continue;
          }
          const mj = mask(nr * N + nc);
          if (!(mj >= 0 && (mj & OPP[d.b]))) lk |= d.b;
        }
        if (lk) A.leaks.set(i, lk);
      }
      A.circuitOK = A.bulbOn && (!P.strict || A.leaks.size === 0);
    }
    A.win = A.sumsOK && A.circuitOK;
    return A;
  }

  // ---------- puzzle generation ----------
  function makePuzzle(cfg, seed) {
    const rng = mulberry32(seed);
    const rint = (n) => Math.floor(rng() * n);
    const { mode, N, diff } = cfg, M = N * N;
    const wired = mode !== 'sum', sums = mode !== 'circuit';
    const nums = []; for (let i = 1; i <= M; i++) nums.push(i);
    const perm = shuffle(nums, rng);                     // perm[cell] = number
    const pos = []; perm.forEach((v, i) => { pos[v] = i; });

    let sr = 0, br = 0, path = []; const need = new Array(M).fill(null);
    if (wired) {
      sr = rint(N); br = rint(N);
      path = genPath(N, rng, sr, br, diff);
      path.forEach((idx, k) => {
        let m = 0;
        if (k === 0) m |= 8; else { const p = path[k - 1]; m |= bitTo(idx, p, N); }
        if (k === path.length - 1) m |= 2; else { const nx = path[k + 1]; m |= bitTo(idx, nx, N); }
        need[idx] = m;
      });
    }
    const masks = [null], solSide = [null], initSide = [null];
    const pRoman = wired ? 0.5 : ({ easy: 0.3, medium: 0.5, hard: 0.7 })[diff];
    for (let n = 1; n <= M; n++) {
      const idx = pos[n]; const ss = rng() < 0.5 ? 0 : 1;
      const m = [0, 0];
      if (wired) {
        const sol = need[idx] != null ? need[idx] : randMask(rng);
        let dec = randMask(rng); for (let t = 0; t < 6 && dec === sol; t++) dec = randMask(rng);
        m[ss] = sol; m[1 - ss] = dec;
      }
      masks[n] = m; solSide[n] = ss;
      initSide[n] = wired ? (rng() < pRoman ? 1 : 0) : (rng() < pRoman ? 1 : 0);
    }

    const rowT = [], colT = [];
    for (let r = 0; r < N; r++) { rowT[r] = 0; colT[r] = 0; }
    for (let i = 0; i < M; i++) { rowT[(i / N) | 0] += perm[i]; colT[i % N] += perm[i]; }
    let d1 = 0, d2 = 0; for (let r = 0; r < N; r++) { d1 += perm[r * N + r]; d2 += perm[r * N + (N - 1 - r)]; }
    const useDiag = sums && diff === 'hard';

    const given = new Array(M).fill(false), parity = new Array(M).fill(0);
    const idxs = []; for (let i = 0; i < M; i++) idxs.push(i);
    let solverInfo = null;
    if (sums) {
      const frac = { easy: 0.38, medium: 0.22, hard: 0.1 }[diff];
      const k = Math.max(1, Math.round(frac * M));
      shuffle(idxs, rng).slice(0, k).forEach((i) => { given[i] = true; });
      const pfrac = diff === 'easy' ? 0 : diff === 'medium' ? 0.2 : 0.25;
      const pk = Math.round(pfrac * M);
      shuffle(idxs.filter((i) => !given[i]), rng).slice(0, pk).forEach((i) => { parity[i] = (perm[i] & 1) ? 2 : 1; });
      for (let it = 0; it <= M; it++) {
        const fixed = perm.map((v, i) => (given[i] ? v : 0));
        const res = solveSum(N, rowT, colT, useDiag ? d1 : null, useDiag ? d2 : null, fixed, parity, 2, 120000);
        solverInfo = res;
        if (!res.aborted && res.sols.length === 1) break;
        if (!res.aborted && res.sols.length === 0) break;      // should never happen
        let pick = -1;
        if (res.sols.length >= 2) {
          const df = idxs.filter((i) => !given[i] && res.sols[0][i] !== res.sols[1][i]);
          if (df.length) pick = df[rint(df.length)];
        }
        if (pick < 0) { const fr = idxs.filter((i) => !given[i]); if (!fr.length) break; pick = fr[rint(fr.length)]; }
        given[pick] = true; parity[pick] = 0;
      }
    } else {
      const frac = { easy: 0.45, medium: 0.2, hard: 0 }[diff];
      const k = Math.min(path.length - 1, Math.round(frac * path.length));
      shuffle(path, rng).slice(0, k).forEach((i) => { given[i] = true; });
    }
    // givens always show their solution face in wired modes
    for (let i = 0; i < M; i++) if (given[i] && wired) initSide[perm[i]] = solSide[perm[i]];

    return { cfg, seed, mode, N, M, diff, wired, sums, perm, pos, solSide, initSide, masks, sr, br, path,
      rowT, colT, d1, d2, useDiag, given, parity, strict: wired && diff === 'hard', solverInfo };
  }
  function bitTo(from, to, N) {
    const fr = (from / N) | 0, fc = from % N, tr = (to / N) | 0, tc = to % N;
    for (const d of DIRS) if (fr + d.dr === tr && fc + d.dc === tc) return d.b;
    return 0;
  }
  function verify(P) {
    const side = P.solSide.slice();
    if (!P.wired) { /* sides irrelevant */ }
    const A = analyze(P, P.perm, side);
    return A.win;
  }

  const API = { DIRS, OPP, mulberry32, hashStr, shuffle, toRoman, solveSum, analyze, makePuzzle, verify };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.VG = API;
})(typeof window !== 'undefined' ? window : globalThis);
