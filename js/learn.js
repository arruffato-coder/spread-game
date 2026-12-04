/* SPREAD — Free Mode learning engine (v24 "XXIV").
   Exact probabilities, method-based computer players, E·P·R·I analysis,
   per-round method readings and the end-of-game method scoreboard.
   Used ONLY when a game is created with cfg.free (Free Mode practice table). */
(function () {
  'use strict';
  var S = window.SPREAD;
  var L = {};
  var DECK = S.NUMS;

  /* ---------------- method players ---------------- */
  var M = {
    nova: { name: 'Nova', method: 'Estimate', color: '#1f2ee8', short: 'EST',
      line: 'Uses your usual estimate formula and calls the side it points to. Never bluffs.' },
    quinn: { name: 'Quinn', method: 'Probability', color: '#c9a227', short: 'PROB',
      line: 'Counts every possible deal and calls the side that wins more often.' },
    kai: { name: 'Kai', method: 'Kelly', color: '#d62868', short: 'KELLY',
      line: 'Same call as Probability, but sizes the bet: Double Down only when 2p − 1 ≥ 0.2.' },
    leo: { name: 'Leo', method: 'Bayesian Reader', color: '#3a86ff', short: 'BAYES',
      line: 'Starts from the odds, then updates on every call and table talk made before his turn.' },
    kit: { name: 'Kit', method: 'Herder', color: '#0a9396', short: 'HERD',
      line: 'Follows the majority of earlier calls. In Treasury he chases the last trade (momentum).' },
    mira: { name: 'Mira', method: 'Contrarian', color: '#7b2cbf', short: 'CONTRA',
      line: 'When the whole table agrees, she goes the other way.' },
    rex: { name: 'Rex', method: 'Overconfident', color: '#ff5a2b', short: 'OVER',
      line: 'Trusts the estimate completely and goes big on any edge at all.' },
    zed: { name: 'Zed', method: 'Bluffer', color: '#bb3e03', short: 'BLUFF',
      line: 'Trades on the estimate but talks (and quotes) the opposite way to mislead.' },
    maya: { name: 'Maya', method: 'Market Maker', color: '#ff9f1c', short: 'MM',
      line: 'Quotes tight around her estimate, earns the spread, leans against her own position.' },
    hugo: { name: 'Hugo', method: 'Hedger', color: '#6c757d', short: 'HEDGE',
      line: 'Keeps his position close to zero. Takes trades that reduce risk, rarely adds to it.' }
  };
  L.M = M;
  L.CAS = ['nova', 'quinn', 'kai', 'leo', 'kit', 'mira', 'rex', 'zed'];
  L.TRE = ['nova', 'kai', 'leo', 'maya', 'hugo', 'rex', 'zed', 'kit'];
  L.label = function (id) { var m = M[id]; return m ? m.name + ' · ' + m.method : id; };
  L.brain = function (id) {
    var t = { aggression: .5, risk: .5, herd: .4, bluff: id === 'zed' ? .9 : 0, info: .9, discipline: .95, spread: .4 };
    return { id: id, method: id, t: t, noise: 0, reads: {} };
  };
  /* Simulation facts behind the inferences (40,000 Casual rounds, 20,000 races to 3, 4-desk tournaments) */
  L.FACTS = {
    casual: [
      ['Bayesian Reader', 'Most accurate caller in testing (about 64% right): earlier calls and talk are information.'],
      ['Kelly', 'Same calls as Probability (about 63%) but Double Down only on strong odds: tokens are not given back cheaply.'],
      ['Herder', 'About 63% while the callers ahead are honest. One bluffer ahead of him and he follows the wrong side.'],
      ['Estimate / Probability', 'About 60%. Your formula and the exact odds agree in almost every deal.'],
      ['Overconfident', 'Wins some races fast, but Double Down on a thin edge hands tokens back.'],
      ['Contrarian', 'About 52%: close to a coin flip. Disagreeing is not an edge by itself.']
    ],
    treasury: [
      ['Kelly', 'Best average in testing (about +3 a round): trades only when the odds are 55%+ and sizes with the edge.'],
      ['Estimate / Bayesian Reader', 'Positive on average (+2 to +3). Reading other quotes helps unless a bluffer is quoting.'],
      ['Hedger', 'Smallest swings by far (worst round about −39 vs −111 for Overconfident), but rarely tops the table.'],
      ['Market Maker', 'Earns the spread with low swings, but gets picked off when others know more.'],
      ['Overconfident', 'Tops the table most often (34%) yet has the lowest average and the worst losses (−111). Lucky, not good.'],
      ['Bluffer', 'About zero on average: misleading quotes still get picked off by careful desks.']
    ]
  };

  /* ---------------- exact distribution of the total ---------------- */
  var CACHE = {};
  function comb(arr, k, fn) {
    var n = arr.length, idx = [], i;
    if (k === 0) { fn(0); return; }
    if (k > n) return;
    for (i = 0; i < k; i++) idx.push(i);
    while (true) {
      var s = 0; for (i = 0; i < k; i++) s += arr[idx[i]];
      fn(s);
      i = k - 1;
      while (i >= 0 && idx[i] === n - k + i) i--;
      if (i < 0) return;
      idx[i]++;
      for (var j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
    }
  }
  /* returns { sum, counts: {total: n}, N } for known values and nTotal cards counted */
  L.dist = function (known, nTotal) {
    var ks = known.slice().sort(function (a, b) { return a - b; }), key = ks.join(',') + '|' + nTotal;
    if (CACHE[key]) return CACHE[key];
    var rest = DECK.slice(), base = 0;
    ks.forEach(function (v) { var p = rest.indexOf(v); if (p >= 0) rest.splice(p, 1); base += v; });
    var counts = {}, N = 0;
    comb(rest, Math.max(0, nTotal - ks.length), function (s) { var t = base + s; counts[t] = (counts[t] || 0) + 1; N++; });
    var r = { counts: counts, N: N };
    CACHE[key] = r;
    return r;
  };
  /* probability the total is above / below / equal to price (offset added to every total) */
  L.probs = function (known, nTotal, price, offset) {
    var d = L.dist(known, nTotal), hi = 0, lo = 0, eq = 0, off = offset || 0;
    Object.keys(d.counts).forEach(function (k) { var t = +k + off, c = d.counts[k]; if (t > price) hi += c; else if (t < price) lo += c; else eq += c; });
    return { hi: hi / d.N, lo: lo / d.N, eq: eq / d.N, N: d.N };
  };
  L.range = function (known, nTotal, offset) {
    var d = L.dist(known, nTotal), keys = Object.keys(d.counts).map(Number).sort(function (a, b) { return a - b; }), acc = 0, p10 = null, p90 = null, off = offset || 0;
    keys.forEach(function (k) { acc += d.counts[k]; if (p10 == null && acc / d.N >= 0.1) p10 = k; if (p90 == null && acc / d.N >= 0.9) p90 = k; });
    return { lo: p10 + off, hi: p90 + off, min: keys[0] + off, max: keys[keys.length - 1] + off };
  };
  /* average best-side probability after seeing one more unseen card */
  L.infoValue = function (known, nTotal, price, offset) {
    var now = L.probs(known, nTotal, price, offset), base = Math.max(now.hi, now.lo);
    if (known.length >= nTotal) return { now: base, after: base };
    var rest = DECK.filter(function (c) { return known.indexOf(c) < 0; }), sum = 0;
    rest.forEach(function (c) { var p = L.probs(known.concat([c]), nTotal, price, offset); sum += Math.max(p.hi, p.lo); });
    return { now: base, after: sum / rest.length };
  };

  /* ---------------- what a Casual seat can see ---------------- */
  L.known = function (st, i) {
    var s = st.seats[i], vals = [s.card], seenT = {}, seenP = {};
    seenP[i] = 1;
    (s.known || []).forEach(function (k) { if (k.k === 'p' && !seenP[k.i]) { seenP[k.i] = 1; vals.push(k.v); } if (k.k === 't' && !seenT[k.j]) { seenT[k.j] = 1; vals.push(k.v); } });
    st.tableUp.forEach(function (u, j) { if ((u || st.tableShown) && !seenT[j]) { seenT[j] = 1; vals.push(st.table[j]); } });
    if (st.privUp) st.seats.forEach(function (q, j) { if (!seenP[j]) { seenP[j] = 1; vals.push(q.card); } });
    return vals;
  };
  function nTot(st) { return st.kind === 'treasury' ? 7 : st.n + 3; }

  /* Public information before seat i calls: calls and talk of everyone else */
  L.publicInfo = function (st, i) {
    var prior = [];
    st.seats.forEach(function (q, j) {
      if (j === i) return;
      if (q.call || (q.talk && q.talk !== 'quiet')) prior.push({ j: j, name: q.name, call: q.call || null, talk: q.talk || null, method: q.method || null, cpu: q.type === 'cpu' });
    });
    return prior;
  };

  /* Bayesian reader: sample deals consistent with what I know, weight them by how
     likely each earlier call / table talk was if that player read only their own card. */
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  L.bayes = function (known, nTotal, price, prior, seatsUnknown, seed) {
    var p0 = L.probs(known, nTotal, price);
    var useful = prior.filter(function (p) { return p.call || p.talk; });
    if (!useful.length) return { hi: p0.hi, lo: p0.lo, eq: p0.eq, moved: 0, base: p0 };
    var unseen = DECK.filter(function (c) { return known.indexOf(c) < 0; });
    var need = nTotal - known.length, base = known.reduce(function (a, b) { return a + b; }, 0);
    var hi = 0, lo = 0, eq = 0, W = 0, rnd = mulberry(seed || 7), K = 1500;
    for (var s = 0; s < K; s++) {
      var d = shuffleR(unseen, rnd).slice(0, need), w = 1;
      useful.forEach(function (p, idx) {
        var pos = seatsUnknown.indexOf(p.j); if (pos < 0 || pos >= d.length) return;
        var e = S.estimate([d[pos]], nTotal) - price;
        var trust = p.method === 'zed' ? 0.15 : p.method === 'kit' || p.method === 'mira' ? 0.4 : p.cpu ? 0.9 : 0.7;
        if (p.call) { var pb = 0.12 + 0.76 * sig(e / 2); w *= Math.pow(p.call === 'BUY' ? pb : 1 - pb, trust); }
        if (p.talk === 'up' || p.talk === 'down') { var pt = 0.2 + 0.6 * sig(e / 2.5); w *= Math.pow(p.talk === 'up' ? pt : 1 - pt, trust * 0.5); }
      });
      var t = base + d.reduce(function (a, b) { return a + b; }, 0);
      W += w; if (t > price) hi += w; else if (t < price) lo += w; else eq += w;
    }
    var r = { hi: hi / W, lo: lo / W, eq: eq / W, base: p0 };
    r.moved = Math.round((r.hi - p0.hi) * 100);
    return r;
  };
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffleR(a, r) { var b = a.slice(); for (var i = b.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = b[i]; b[i] = b[j]; b[j] = x; } return b; }
  /* seats whose card I don't know, in order (they map to the first sampled cards) */
  function unknownSeats(st, i) {
    var s = st.seats[i], kn = {}; kn[i] = 1;
    (s.known || []).forEach(function (k) { if (k.k === 'p') kn[k.i] = 1; });
    if (st.privUp) return [];
    return st.seats.map(function (q, j) { return j; }).filter(function (j) { return !kn[j]; });
  }

  /* ---------------- full analysis for one seat (Casual) ---------------- */
  L.analyse = function (st, i, snap) {
    var sn = snap || L.snap(st, i);
    var known = sn.known, n = sn.nTotal, price = sn.price;
    var e = S.estimate(known, n), p = L.probs(known, n, price), rg = L.range(known, n), iv = L.infoValue(known, n, price);
    var by = L.bayes(known, n, price, sn.prior, sn.unk, sn.seed);
    var best = p.hi >= p.lo ? 'BUY' : 'SELL', pb = Math.max(p.hi, p.lo);
    var bbest = by.hi >= by.lo ? 'BUY' : 'SELL', bp = Math.max(by.hi, by.lo);
    return { e: e, edge: e - price, k: known.length, n: n, price: price, p: p, best: best, pb: pb, range: rg, iv: iv, bayes: by, bbest: bbest, bp: bp,
      ddEV: 2 * bp - 1, prior: sn.prior };
  };
  L.snap = function (st, i) {
    return { known: L.known(st, i), nTotal: nTot(st), price: st.price, prior: L.publicInfo(st, i), unk: unknownSeats(st, i), seed: st.round * 31 + i * 7 + 3, r: st.round };
  };

  /* what each method would do from one snapshot */
  L.readAll = function (sn) {
    var A = L.analyse(null, null, sn), out = [];
    var calls = sn.prior.filter(function (p) { return p.call; }), b = calls.filter(function (p) { return p.call === 'BUY'; }).length, s = calls.length - b;
    var estCall = A.e > sn.price ? 'BUY' : A.e < sn.price ? 'SELL' : A.best;
    out.push({ id: 'nova', call: estCall, dd: Math.abs(A.edge) >= 6, why: 'Estimate ' + S.round1(A.e) + ' vs ' + sn.price });
    out.push({ id: 'quinn', call: A.best, dd: false, why: pct(A.pb) + ' ' + A.best + ' of ' + fmtN(A.p.N) + ' deals' });
    out.push({ id: 'kai', call: A.best, dd: 2 * A.pb - 1 >= 0.2, why: '2p − 1 = ' + (2 * A.pb - 1).toFixed(2) + (2 * A.pb - 1 >= 0.2 ? ' → Double Down' : ' → no Double Down') });
    out.push({ id: 'leo', call: A.bbest, dd: 2 * A.bp - 1 >= 0.2, why: calls.length || sn.prior.some(function (p) { return p.talk; }) ? 'after reading the table ' + pct(A.bp) + ' ' + A.bbest : 'no table reads yet: ' + pct(A.bp) });
    out.push({ id: 'kit', call: b !== s ? (b > s ? 'BUY' : 'SELL') : estCall, dd: false, why: calls.length ? b + ' BUY · ' + s + ' SELL before' : 'nobody to follow: uses estimate' });
    var allSame = calls.length >= 2 && (b === 0 || s === 0);
    out.push({ id: 'mira', call: allSame ? (b ? 'SELL' : 'BUY') : estCall, dd: false, why: allSame ? 'table all ' + (b ? 'BUY' : 'SELL') + ': goes against' : 'no consensus: uses estimate' });
    out.push({ id: 'rex', call: estCall, dd: Math.abs(A.edge) > 1, why: 'edge ' + S.round1(Math.abs(A.edge)) + (Math.abs(A.edge) > 1 ? ' → Double Down' : '') });
    return { A: A, rows: out };
  };
  function pct(x) { return Math.round(x * 100) + '%'; }
  function fmtN(n) { return n.toLocaleString('en-US'); }
  L.pct = pct; L.fmtN = fmtN;

  /* ---------------- Casual method decisions (computer seats) ---------------- */
  L.casTalk = function (st, i) {
    var s = st.seats[i], e = S.estimate(L.known(st, i), nTot(st)), lean = e > st.price + 1.5 ? 'up' : e < st.price - 1.5 ? 'down' : 'quiet';
    if (s.method === 'zed') lean = lean === 'up' ? 'down' : lean === 'down' ? 'up' : (Math.random() < .5 ? 'up' : 'down');
    if (s.method === 'quinn' || s.method === 'kai') lean = 'quiet';
    return lean;
  };
  L.casDD = function (st, i) {
    var R = L.readAll(L.snap(st, i)), row = R.rows.filter(function (r) { return r.id === st.seats[i].method; })[0];
    if (st.seats[i].method === 'zed') return 2 * R.A.pb - 1 >= 0.3;
    return row ? row.dd : false;
  };
  L.casCall = function (st, i) {
    var s = st.seats[i], sn = L.snap(st, i), R = L.readAll(sn);
    var row = R.rows.filter(function (r) { return r.id === s.method; })[0];
    var c = row ? row.call : (R.A.e > st.price ? 'BUY' : 'SELL');
    s.mp = { p: c === 'BUY' ? (s.method === 'leo' ? R.A.bayes.hi : R.A.p.hi) : (s.method === 'leo' ? R.A.bayes.lo : R.A.p.lo), e: S.round1(R.A.e), why: row ? row.why : '' };
    return c;
  };

  /* record a snapshot whenever any seat calls in Free Mode (public info only) */
  L.onCall = function (st, i) {
    var s = st.seats[i];
    s.snap = L.snap(st, i);
    s.snap.dd = !!s.dd;
  };

  /* end of round: compare each method's reading of every human seat with the result */
  L.onRound = function (st) {
    st.lrn = st.lrn || {};
    st.seats.forEach(function (s, i) {
      if (s.type === 'cpu' || !s.snap || s.snap.r !== st.round) return;
      var R = L.readAll(s.snap), rows = R.rows.map(function (r) {
        var right = st.res === 'PUSH' ? null : r.call === st.res;
        var tok = right == null ? 0 : r.dd ? (right ? 2 : -1) : (right ? 1 : 0);
        return { id: r.id, call: r.call, dd: r.dd, why: r.why, right: right, tok: tok };
      });
      (st.lrn[i] = st.lrn[i] || []).push({ r: st.round, total: st.total, res: st.res, call: s.call, dd: !!s.snap.dd, e: S.round1(R.A.e), pb: R.A.pb, best: R.A.best, bp: R.A.bp, bbest: R.A.bbest, rows: rows });
    });
  };

  /* end-of-game method scoreboard for one human seat */
  L.report = function (st, me) {
    var tre = st.kind === 'treasury';
    if (tre) return L.treReport(st, me);
    var R = (st.lrn && st.lrn[me]) || [], score = {}, match = {};
    L.CAS.filter(function (id) { return id !== 'zed'; }).forEach(function (id) { score[id] = { right: 0, n: 0, tok: 0 }; match[id] = 0; });
    var mine = { right: 0, n: 0 };
    R.forEach(function (x) {
      if (x.res !== 'PUSH') { mine.n++; if (x.call === x.res) mine.right++; }
      x.rows.forEach(function (r) { var sc = score[r.id]; if (!sc) return; if (r.right != null) { sc.n++; if (r.right) sc.right++; sc.tok += r.tok; } if (r.call === x.call) match[r.id]++; });
    });
    var rows = Object.keys(score).map(function (id) { return { id: id, name: M[id].method, right: score[id].right, n: score[id].n, tok: score[id].tok, match: match[id] }; })
      .sort(function (a, b) { return (b.tok - a.tok) || (b.right - a.right); });
    var close = Object.keys(match).sort(function (a, b) { return match[b] - match[a]; })[0];
    var cpu = st.seats.filter(function (s) { return s.method; }).map(function (s) {
      var n = s.track.filter(function (t) { return t.result && t.result !== 'push'; }).length, r = s.track.filter(function (t) { return t.result === 'right'; }).length;
      return { name: s.name, method: M[s.method].method, tokens: s.tokens, right: r, n: n };
    }).sort(function (a, b) { return b.tokens - a.tokens; });
    var inf = [];
    if (R.length) {
      var best = rows[0];
      inf.push('Best method this game: ' + best.name + ' (' + best.right + ' of ' + best.n + ' right, ' + (best.tok >= 0 ? '+' : '') + best.tok + ' tokens if it had played your seat).');
      inf.push('Your calls matched ' + M[close].method + ' most often (' + match[close] + ' of ' + R.length + ' rounds).');
      var against = R.filter(function (x) { return x.call !== x.best && x.res !== 'PUSH'; });
      if (against.length) inf.push('You went against the odds ' + against.length + ' time' + (against.length > 1 ? 's' : '') + ' and were right ' + against.filter(function (x) { return x.call === x.res; }).length + ' of them. Over many games the odds win.');
      var weak = R.filter(function (x) { return x.dd && x.pb < 0.6; });
      if (weak.length) inf.push('Double Down on odds under 60% (' + weak.length + '×): Kelly would have kept the token.');
      var bay = R.filter(function (x) { return x.bbest !== x.best; });
      if (bay.length) inf.push('In ' + bay.length + ' round' + (bay.length > 1 ? 's' : '') + ' the earlier calls changed the best side. That is what the Bayesian Reader exploits.');
    }
    return { kind: 'casual', rounds: R.length, mine: mine, rows: rows, cpu: cpu, inf: inf, facts: L.FACTS.casual, style: close ? M[close].method : null };
  };

  /* ---------------- Treasury method decisions ---------------- */
  L.treKnown = function (st, i) {
    var s = st.seats[i], vals = [s.card], P = {}, Tb = {}; P[i] = 1;
    (s.known || []).forEach(function (k) { if (k.k === 'p' && !P[k.i]) { P[k.i] = 1; vals.push(k.v); } if (k.k === 't' && !Tb[k.j]) { Tb[k.j] = 1; vals.push(k.v); } });
    st.tableUp.forEach(function (u, j) { if (u && !Tb[j]) { Tb[j] = 1; vals.push(st.table[j]); } });
    return vals;
  };
  function treOff(st) { return st.ev && st.ev.fx ? 5 : 0; }
  /* what other desks' quotes imply (their mid minus the public estimate) */
  function quoteRead(st, i) {
    var ms = [];
    st.seats.forEach(function (q, j) { if (j === i) return; (q.rt || []).forEach(function (r) { ms.push({ j: j, mid: r.mid, m: q.method }); }); });
    if (!ms.length) return null;
    var w = 0, s = 0;
    ms.forEach(function (x) { var tw = x.m === 'zed' ? 0.2 : 1; w += tw; s += x.mid * tw; });
    return s / w;
  }
  L.treAnalyse = function (st, i) {
    var kn = L.treKnown(st, i), off = treOff(st), e = S.estimate(kn, 7) + off, s = st.seats[i];
    var rg = L.range(kn, 7, off), mkt = quoteRead(st, i), q = st.quote && st.quote.seat !== i ? st.quote : null, out = { e: e, k: kn.length, range: rg, mkt: mkt, pos: s.pos, tokens: s.tokens };
    out.bayesE = mkt == null ? e : e + (mkt - e) * 0.35;
    if (q) {
      var pa = L.probs(kn, 7, q.ask, off), pbid = L.probs(kn, 7, q.bid, off);
      out.q = q; out.pBuy = pa.hi; out.pSell = pbid.lo; out.evBuy = e - q.ask; out.evSell = q.bid - e;
      out.kBuy = Math.max(0, 2 * pa.hi - 1); out.kSell = Math.max(0, 2 * pbid.lo - 1);
    }
    var sw = st.fixSpread || (kn.length >= 3 ? 1 : kn.length === 2 ? 2 : 3), bid = Math.round(e - s.pos * 0.8 - sw / 2);
    out.sugg = { bid: bid, ask: bid + sw };
    out.worst = { up: rg.hi - e, down: e - rg.lo };
    return out;
  };
  L.treQuote = function (st, i) {
    var s = st.seats[i], A = L.treAnalyse(st, i), m = s.method, mid = A.e, w = 2;
    if (m === 'leo') mid = A.bayesE;
    if (m === 'maya') { mid = A.e - s.pos * 1.5; w = 1; }
    if (m === 'hugo') { mid = A.e - s.pos * 2.5; w = 2; }
    if (m === 'kai') { w = A.k >= 2 ? 2 : 3; mid = A.e - s.pos * 0.8; }
    if (m === 'rex') { w = 1; }
    if (m === 'zed') { mid = A.e + (A.e >= 54 ? -3 : 3); w = 3; }
    if (m === 'kit') { var lt = st.trades[st.trades.length - 1]; mid = lt ? lt.price + (lt.buyer === lt.taker ? 1 : -1) : A.e; w = 2; }
    if (m === 'nova') { mid = A.e - s.pos * 0.8; w = A.k >= 3 ? 1 : A.k === 2 ? 2 : 3; }
    w = st.fixSpread || S.clamp(w, 1, 4);
    var bid = Math.round(mid - w / 2);
    return { bid: bid, ask: bid + w };
  };
  L.treRespond = function (st, i) {
    var s = st.seats[i], A = L.treAnalyse(st, i), m = s.method;
    if (!A.q) return 'pass';
    var buy = A.evBuy, sell = A.evSell;
    if (m === 'leo') { buy = A.bayesE - A.q.ask; sell = A.q.bid - A.bayesE; }
    var lim = 4, thr = 1;
    if (m === 'kai') { if (A.kBuy >= 0.1 && s.pos < Math.round(2 + A.kBuy * 10)) return 'buy'; if (A.kSell >= 0.1 && s.pos > -Math.round(2 + A.kSell * 10)) return 'sell'; return 'pass'; }
    if (m === 'maya') { thr = 3; lim = 3; }
    if (m === 'hugo') { if (s.pos > 0 && sell > -1) return 'sell'; if (s.pos < 0 && buy > -1) return 'buy'; thr = 2.5; lim = 1; }
    if (m === 'rex') { thr = 0.1; lim = 8; }
    if (m === 'zed') { thr = 1.5; }
    if (m === 'kit') { var lt = st.trades[st.trades.length - 1]; if (lt) { var up = lt.buyer === lt.taker; if (up && s.pos < 3 && buy > -2) return 'buy'; if (!up && s.pos > -3 && sell > -2) return 'sell'; } thr = 1.5; }
    if (buy > thr && s.pos < lim) return 'buy';
    if (sell > thr && s.pos > -lim) return 'sell';
    return 'pass';
  };
  /* Treasury snapshot of a human decision (quote or response) for the round review */
  L.treOnAct = function (st, i, a) {
    var s = st.seats[i]; if (s.type === 'cpu') return;
    var A = L.treAnalyse(st, i), rec = { r: st.round, t: a.t, e: S.round1(A.e) };
    if (a.t === 'quote') { rec.bid = +a.bid; rec.ask = +a.ask; rec.sugg = A.sugg; }
    else { rec.v = a.v; rec.q = { bid: A.q.bid, ask: A.q.ask }; rec.pBuy = A.pBuy; rec.pSell = A.pSell; rec.evBuy = A.evBuy; rec.evSell = A.evSell;
      rec.kelly = A.kBuy >= 0.1 ? 'buy' : A.kSell >= 0.1 ? 'sell' : 'pass'; rec.est = A.evBuy > 1 ? 'buy' : A.evSell > 1 ? 'sell' : 'pass'; }
    (s.tlog = s.tlog || []).push(rec);
  };
  L.treReport = function (st, me) {
    var s = st.seats[me], logd = s.tlog || [], resp = logd.filter(function (x) { return x.t === 'resp'; }), quotes = logd.filter(function (x) { return x.t === 'quote'; });
    var agreeK = resp.filter(function (x) { return x.v === x.kelly; }).length, agreeE = resp.filter(function (x) { return x.v === x.est; }).length;
    var missed = resp.filter(function (x) { return x.v === 'pass' && x.kelly !== 'pass'; }).length, thin = resp.filter(function (x) { return x.v !== 'pass' && x.kelly === 'pass'; }).length;
    var off = quotes.filter(function (x) { return Math.abs((x.bid + x.ask) / 2 - x.e) > 2; }).length;
    var cpu = st.seats.filter(function (q) { return q.method; }).map(function (q) { return { name: q.name, method: M[q.method].method, score: q.score }; }).sort(function (a, b) { return b.score - a.score; });
    var inf = [];
    if (resp.length) inf.push('Your take/pass decisions matched Kelly ' + agreeK + ' of ' + resp.length + ' times and the plain estimate ' + agreeE + ' of ' + resp.length + '.');
    if (missed) inf.push('You passed on ' + missed + ' quote' + (missed > 1 ? 's' : '') + ' where the odds were at least 55%: free edge left on the table.');
    if (thin) inf.push('You traded ' + thin + ' time' + (thin > 1 ? 's' : '') + ' with odds under 55%: Kelly would have passed.');
    if (quotes.length) inf.push(off ? off + ' of your ' + quotes.length + ' quotes were centred more than 2 away from your estimate (inventory skew or a signal?).' : 'All your quotes were centred on your estimate: a clean market maker.');
    if (cpu.length) inf.push('Top method desk this game: ' + cpu[0].name + ' (' + cpu[0].method + ', ' + (cpu[0].score >= 0 ? '+' : '') + cpu[0].score + ').');
    var style = agreeK >= agreeE && agreeK ? 'Kelly' : agreeE ? 'Estimate' : null;
    return { kind: 'treasury', rounds: st.round, cpu: cpu, inf: inf, facts: L.FACTS.treasury, style: style, n: resp.length, agreeK: agreeK, agreeE: agreeE };
  };

  /* ---------------- Academy drills ---------------- */
  function rpick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function draw(k) { return S.shuffle(DECK).slice(0, k); }
  L.DRILLS = [
    { id: 'est', name: 'Estimate', icon: 'E', desc: 'Known cards → the estimate. Your usual formula.' },
    { id: 'edge', name: 'Edge and the call', icon: 'P', desc: 'Is the total above the price? Read the exact odds.' },
    { id: 'quote', name: 'Quote and spread', icon: 'Q', desc: 'Pick the two-way price a good dealer would show.' },
    { id: 'take', name: 'Take or pass', icon: 'R', desc: 'Someone quotes you. Buy, sell or pass?' },
    { id: 'power', name: 'Is Double Down worth it?', icon: 'I', desc: 'Kelly: 2p − 1 tells you when leverage pays.' }
  ];
  L.drill = function (id) {
    var n = rpick([4, 5, 6, 7]), tot = n + 3, price = { 4: 54, 5: 61, 6: 69, 7: 77 }[n];
    if (id === 'est') {
      var k = rpick([1, 2, 2, 3]), kn = draw(k), e = S.round1(S.estimate(kn, tot));
      var opts = S.shuffle([e, S.round1(e + rpick([3, 4, 5])), S.round1(e - rpick([3, 4, 5])), S.round1(kn.reduce(function (a, b) { return a + b; }, 0) + (tot - k) * 7.6)].filter(function (x, i, a) { return a.indexOf(x) === i; }));
      var sum = kn.reduce(function (a, b) { return a + b; }, 0);
      return { q: 'You know ' + kn.join(', ') + '. ' + tot + ' cards count. What is your estimate?', cards: kn, opts: opts.map(String), ans: String(e),
        why: 'Known ' + sum + ' + ' + (tot - k) + ' unseen × (130 − ' + sum + ') ÷ ' + (17 - k) + ' = ' + e + '.' };
    }
    if (id === 'edge') {
      var kn2 = draw(rpick([1, 2, 2])), p = L.probs(kn2, tot, price), e2 = S.round1(S.estimate(kn2, tot)), ans = p.hi - p.lo > 0.08 ? 'BUY' : p.lo - p.hi > 0.08 ? 'SELL' : 'TOO CLOSE';
      return { q: 'Price ' + price + ' (' + tot + ' cards). You know ' + kn2.join(', ') + '. Your call?', cards: kn2, opts: ['BUY', 'SELL', 'TOO CLOSE'], ans: ans,
        why: 'Estimate ' + e2 + '. Exact odds over ' + fmtN(p.N) + ' deals: above ' + pct(p.hi) + ', below ' + pct(p.lo) + ', exactly ' + pct(p.eq) + '. "Too close" means the gap is under 8 points.' };
    }
    if (id === 'quote') {
      var kn3 = draw(rpick([1, 2, 3])), e3 = S.estimate(kn3, 7), w = kn3.length >= 3 ? 1 : kn3.length === 2 ? 2 : 3, bid = Math.round(e3 - w / 2), good = bid + ' / ' + (bid + w);
      var o = [good, (bid + 4) + ' / ' + (bid + 4 + w), (bid - 4) + ' / ' + (bid - 4 + w), (bid - 2) + ' / ' + (bid + w + 4)];
      return { q: 'Treasury, 7 cards. You know ' + kn3.join(', ') + ' (estimate ' + S.round1(e3) + '). Flat position. Best quote?', cards: kn3, opts: S.shuffle(o), ans: good,
        why: 'Centre the quote on your estimate (' + S.round1(e3) + ') and size the spread to your knowledge: ' + kn3.length + ' card' + (kn3.length > 1 ? 's' : '') + ' known → spread ' + w + '. Off-centre quotes give away edge; very wide ones never trade.' };
    }
    if (id === 'take') {
      var kn4 = draw(rpick([1, 2, 3])), e4 = S.estimate(kn4, 7), sh = rpick([-5, -3, -1, 0, 1, 3, 5]), b4 = Math.round(e4 + sh - 1), a4 = b4 + 2;
      var pB = L.probs(kn4, 7, a4).hi, pS = L.probs(kn4, 7, b4).lo, ans4 = 2 * pB - 1 >= 0.1 ? 'BUY' : 2 * pS - 1 >= 0.1 ? 'SELL' : 'PASS';
      return { q: 'Treasury, 7 cards. You know ' + kn4.join(', ') + '. A desk quotes ' + b4 + ' / ' + a4 + '. Buy at ' + a4 + ', sell at ' + b4 + ' or pass?', cards: kn4, opts: ['BUY', 'SELL', 'PASS'], ans: ans4,
        why: 'Estimate ' + S.round1(e4) + '. Chance total > ' + a4 + ': ' + pct(pB) + '. Chance total < ' + b4 + ': ' + pct(pS) + '. In Treasury, Kelly takes a trade when 2p − 1 ≥ 0.1 (p ≥ 55%) and sizes up as the odds grow.' };
    }
    var kn5 = draw(rpick([1, 2, 2, 3])), p5 = L.probs(kn5, tot, price), pb5 = Math.max(p5.hi, p5.lo), ev = 2 * pb5 - 1;
    return { q: 'Casual, price ' + price + ' (' + tot + ' cards). You know ' + kn5.join(', ') + '. You hold Double Down (right +2, wrong −1). Announce it?', cards: kn5, opts: ['DOUBLE DOWN', 'NOT NOW'], ans: ev >= 0.2 ? 'DOUBLE DOWN' : 'NOT NOW',
      why: 'Best side wins ' + pct(pb5) + ' of deals. Extra value of Double Down = 2p − 1 = ' + ev.toFixed(2) + ' tokens. Kelly says use it at 0.2 or more; below that the risk of giving a token back is too high.' };
  };

  S.Learn = L;
})();
