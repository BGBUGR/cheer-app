/* 자동 채점: 화면과 저장에 의존하지 않는 순수 함수.
   grade(답안, [{k:'1:1', t:'본문'}], {strict}) → 절별 정확도와 단어별 판정
   판정: ok 정답 · spell 철자 · wrong 다른 단어 · miss 누락 · extra 추가 · order 순서 바뀜, sp 띄어쓰기 차이
   줄바꿈, 문장부호, 숫자는 채점하지 않고 띄어쓰기는 strict일 때만 감점 */
const Grade = (() => {
  const bare = s => s.replace(/[^가-힣]/g, '');

  /* 문자 단위 정렬. 작은 구간은 최장 공통 부분수열, 큰 구간은 한 번만 나오는 글자 묶음을 기준점으로 나눔 */
  const align = (a, b) => {
    const map = new Int32Array(a.length).fill(-1);
    const lcs = (a0, a1, b0, b1) => {
      const n = a1 - a0, m = b1 - b0, w = m + 1, T = new Uint16Array((n + 1) * w);
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
        T[i * w + j] = a[a0 + i] === b[b0 + j] ? T[(i + 1) * w + j + 1] + 1 : Math.max(T[(i + 1) * w + j], T[i * w + j + 1]);
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (a[a0 + i] === b[b0 + j]) { map[a0 + i] = b0 + j; i++; j++; }
        else if (T[(i + 1) * w + j] >= T[i * w + j + 1]) i++; else j++;
      }
    };
    const grams = (s, from, to, k) => {
      const m = new Map();
      for (let i = from; i + k <= to; i++) { const g = s.slice(i, i + k); m.set(g, m.has(g) ? -1 : i); }
      return m;
    };
    const work = [[0, a.length, 0, b.length]];
    while (work.length) {
      let [a0, a1, b0, b1] = work.pop();
      while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) map[a0++] = b0++;
      while (a1 > a0 && b1 > b0 && a[a1 - 1] === b[b1 - 1]) map[--a1] = --b1;
      if (a0 >= a1 || b0 >= b1) continue;
      if ((a1 - a0) * (b1 - b0) <= 1.5e6) { lcs(a0, a1, b0, b1); continue; }
      let chain = null;
      for (const k of [10, 6, 4]) {
        const A = grams(a, a0, a1, k), B = grams(b, b0, b1, k), pts = [];
        for (const [g, i] of A) if (i >= 0 && (B.get(g) ?? -1) >= 0) pts.push([i, B.get(g)]);
        if (!pts.length) continue;
        pts.sort((x, y) => x[0] - y[0]);
        const tail = [], prev = new Int32Array(pts.length).fill(-1);
        pts.forEach((p, i) => {
          let lo = 0, hi = tail.length;
          while (lo < hi) { const mid = (lo + hi) >> 1; pts[tail[mid]][1] < p[1] ? lo = mid + 1 : hi = mid; }
          if (lo) prev[i] = tail[lo - 1];
          tail[lo] = i;
        });
        chain = [];
        for (let i = tail[tail.length - 1]; i >= 0; i = prev[i]) chain.push(pts[i]);
        chain.reverse(); break;
      }
      if (!chain) continue;
      let pa = a0, pb = b0;
      for (const [x, y] of chain) if (x >= pa && y >= pb) { map[x] = y; if (x > pa && y > pb) work.push([pa, x, pb, y]); pa = x + 1; pb = y + 1; }
      work.push([pa, a1, pb, b1]);
    }
    return map;
  };

  /* 자모까지 풀어서 비교하면 받침 하나 차이도 비슷한 단어로 볼 수 있음 */
  const near = (x, y) => {
    const X = x.normalize('NFD'), Y = y.normalize('NFD');
    let row = Array.from({ length: Y.length + 1 }, (_, j) => j);
    for (let i = 1; i <= X.length; i++) {
      let d = row[0]; row[0] = i;
      for (let j = 1; j <= Y.length; j++) { const t = row[j]; row[j] = Math.min(t + 1, row[j - 1] + 1, d + (X[i - 1] === Y[j - 1] ? 0 : 1)); d = t; }
    }
    return 1 - row[Y.length] / Math.max(X.length, Y.length);
  };

  const grade = (answer, verses, { strict = false } = {}) => {
    const R = [], A = []; let rs = '', as = '';
    verses.forEach((v, vi) => v.t.split(/\s+/).forEach(w => { const b = bare(w); if (b) { R.push({ w, b, vi, i0: rs.length, i1: rs.length + b.length, s: 'miss' }); rs += b; } }));
    answer.split(/\s+/).forEach(w => { const b = bare(w); if (b) { A.push({ w, b, i0: as.length, i1: as.length + b.length }); as += b; } });
    const map = align(rs, as), cut = new Set([0, as.length]);
    A.forEach(x => cut.add(x.i0));
    /* 이어진 글자로 전부 맞고, 답안 쪽에서도 단어 경계이거나 바로 옆 단어가 맞은 경우만 정답 */
    R.forEach(r => { let ok = map[r.i0] >= 0; for (let i = r.i0 + 1; ok && i < r.i1; i++) ok = map[i] === map[i - 1] + 1; if (ok) { r.s = 'ok'; r.a0 = map[r.i0]; r.a1 = r.a0 + r.b.length; } });
    for (let again = true; again;) {
      again = false;
      const S = new Set(cut), E = new Set(cut);
      R.forEach(r => { if (r.s === 'ok') { S.add(r.a1); E.add(r.a0); } });
      R.forEach(r => { if (r.s === 'ok' && !(S.has(r.a0) && E.has(r.a1))) { r.s = 'miss'; again = true; } });
    }
    /* 정답이 아닌 답안 글자를 답안 단어 단위로 모음 */
    const own = new Uint8Array(as.length);
    R.forEach(r => { if (r.s === 'ok') own.fill(1, r.a0, r.a1); });
    const X = [];
    A.forEach(x => { for (let i = x.i0; i < x.i1;) { if (own[i]) { i++; continue; } let j = i; while (j < x.i1 && !own[j]) j++; X.push({ b: as.slice(i, j), w: i === x.i0 && j === x.i1 ? x.w : as.slice(i, j), a0: i, a1: j, s: 'extra' }); i = j; } });
    /* 답안 조각마다 바로 앞에 나온 정답 단어 번호를 붙여 위치를 가늠 */
    const oks = R.map((r, i) => [r, i]).filter(x => x[0].s === 'ok').sort((x, y) => x[0].a0 - y[0].a0);
    let p = 0, last = -1;
    X.forEach(x => { while (p < oks.length && oks[p][0].a0 < x.a0) last = oks[p++][1]; x.at = last; });
    /* 순서 바뀜: 빠진 단어가 가까운 곳에 그대로 있음 */
    R.forEach((r, i) => { if (r.s !== 'miss') return; let best = null; X.forEach(x => { if (x.s === 'extra' && x.b === r.b) { const d = Math.abs(x.at - i); if (d <= (r.b.length > 1 ? 14 : 4) && (!best || d < best[0])) best = [d, x]; } }); if (best) { r.s = 'order'; r.x = best[1]; best[1].s = 'order'; best[1].r = r; } });
    /* 같은 틈에 남은 것끼리 짝지어 철자 오류와 다른 단어를 구분 */
    for (let i = 0; i < R.length;) {
      if (R[i].s === 'ok') { i++; continue; }
      let j = i; while (j < R.length && R[j].s !== 'ok') j++;
      const M = R.slice(i, j).filter(r => r.s === 'miss'), Q = X.filter(x => x.s === 'extra' && x.at >= i - 1 && x.at < j);
      if (M.length && Q.length && M.length * Q.length < 40000) {
        const n = M.length, m = Q.length, c = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)), sim = M.map(r => Q.map(x => near(r.b, x.b)));
        for (let u = n - 1; u >= 0; u--) for (let v = m - 1; v >= 0; v--) c[u][v] = Math.max(c[u + 1][v], c[u][v + 1], c[u + 1][v + 1] + .15 + sim[u][v]);
        for (let u = 0, v = 0; u < n && v < m;) {
          if (c[u][v] === Math.fround(c[u + 1][v + 1] + .15 + sim[u][v])) { const k = sim[u][v] >= .6 ? 'spell' : 'wrong'; M[u].s = Q[v].s = k; M[u].x = Q[v]; Q[v].r = M[u]; u++; v++; }
          else if (c[u][v] === c[u + 1][v]) u++; else v++;
        }
      }
      i = j;
    }
    /* 띄어쓰기 */
    const gap = new Set(A.map(x => x.i0));
    R.forEach((r, i) => { if (r.s !== 'ok') return; r.sp = false; for (let q = r.a0 + 1; q < r.a1; q++) if (gap.has(q)) r.sp = true; const b = R[i - 1]; if (b && b.s === 'ok' && b.a1 === r.a0 && !gap.has(r.a0)) r.sp = true; });
    /* 절별 결과 */
    const out = verses.map(v => ({ k: v.k, right: [], mine: [], ok: 0, all: 0, plus: 0, sp: 0 }));
    R.forEach(r => { const o = out[r.vi]; o.right.push({ w: r.w, s: r.s, sp: r.sp }); o.all += r.b.length; if (r.s === 'ok') o.ok += r.b.length; if (r.sp) o.sp++; });
    const seq = [...R.filter(r => r.s === 'ok').map(r => ({ at: r.a0, vi: r.vi, w: r.w, s: 'ok', sp: r.sp })), ...X.map(x => ({ at: x.a0, vi: x.r ? x.r.vi : x.at < 0 ? 0 : R[x.at].vi, w: x.w, s: x.s, b: x.b }))].sort((x, y) => x.at - y.at);
    seq.forEach(t => { const o = out[t.vi]; o.mine.push(t); if (t.s === 'extra') o.plus += t.b.length; });
    const sum = { ok: 0, all: 0, plus: 0, sp: 0 }, n = { spell: 0, wrong: 0, miss: 0, order: 0, extra: 0, sp: 0 };
    const pct = o => { const d = o.all + o.plus + (strict ? o.sp : 0); return d ? Math.floor(100 * o.ok / d) : 0; };
    out.forEach(o => { o.acc = pct(o); sum.ok += o.ok; sum.all += o.all; sum.plus += o.plus; sum.sp += o.sp; o.right.forEach(r => { if (r.s !== 'ok') n[r.s]++; }); n.extra += o.mine.filter(t => t.s === 'extra').length; n.sp += o.sp; });
    return { acc: pct(sum), verses: out, n, strict };
  };
  return { grade, bare };
})();
if (typeof module !== 'undefined') module.exports = Grade;
