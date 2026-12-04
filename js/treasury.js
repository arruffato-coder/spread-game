/* SPREAD — Treasury engine: 4 desks quote and trade the hidden total. Pure state machine. */
(function () {
  'use strict';
  var S = window.SPREAD;
  var T = {};
  var OPEN = 54, TOKENS = 6, MAXSPREAD = 4, QUOTES = 8;
  /* Desk levels (v23). CLASSIC = the original v22 game, unchanged. */
  var LEVELS = {
    junior: { name: 'Junior Desk', quotes: 4, tokens: 10, spread: 2, powers: false, events: false },
    desk: { name: 'Desk', quotes: 8, tokens: 6, spread: null, powers: false, events: false },
    senior: { name: 'Senior Desk', quotes: 8, tokens: 6, spread: null, powers: true, events: null },
    classic: { name: 'Classic', quotes: 8, tokens: 6, spread: null, powers: true, events: null }
  };
  T.LEVELS = LEVELS;
  function nQ(st) { return st.Q || QUOTES; }

  T.create = function (cfg) {
    var pows = S.shuffle(Object.keys(S.POW));
    var lvKey = LEVELS[cfg.level] ? cfg.level : 'classic', LV = LEVELS[lvKey];
    var st = {
      kind: 'treasury', n: 4, rounds: cfg.rounds || 3, round: 0, phase: 'deal', events: LV.events === false ? false : cfg.events !== false, online: !!cfg.online,
      level: lvKey, free: !!cfg.free, Q: LV.quotes, tok: LV.tokens, fixSpread: LV.spread, noPow: !LV.powers,
      startDesk: Math.floor(Math.random() * 4), log: [], history: [], version: 0, learn: {},
      seats: cfg.players.map(function (p, i) {
        var br = p.method && S.Learn ? S.Learn.brain(p.method) : p.agent ? S.brain(p.agent) : null; if (br) br.readsStart = S.clone(br.reads);
        return { i: i, desk: 'ABCD'[i], name: p.name, type: p.type, agent: p.method ? null : (p.agent || null), method: p.method || null, brain: br,
          power: LV.powers ? pows[i] : null, used: !LV.powers, usedAs: null, usedRound: 0, score: 0, roundScores: [], quotes: [], trades: [], cvErr: [], profTrades: 0, rawPnl: 0, grossLoss: 0 };
      })
    };
    log(st, 'New Treasury game · ' + LV.name + ' · ' + st.rounds + ' round' + (st.rounds > 1 ? 's' : '') + ' · opening price ' + OPEN + '.');
    deal(st);
    return st;
  };

  function log(st, t, tag) { st.log.push({ r: st.round, t: t, tag: tag || '' }); }
  function nm(st, i) { return st.seats[i].name; }

  function deal(st) {
    st.round++;
    if (st.round > 1) st.startDesk = (st.startDesk + 1) % 4;
    var d = S.shuffle(S.NUMS);
    st.table = d.slice(4, 7); st.tableUp = [false, false, false];
    st.ev = { squeeze: false, fx: false, fast: false, rate: false, window: false, note: null };
    if (st.events && Math.random() < 0.18) st.ev.squeeze = true;
    st.seats.forEach(function (s, i) {
      s.card = d[i]; s.known = []; s.tokens = st.ev.squeeze ? 4 : (st.tok || TOKENS); s.pos = 0; s.option = null; s.dd = false; s.ll = false; s.cover = null;
      s.view = null; s.reason = ''; s.ready = false; s.dryAt = null; s.funding = false; s.borrowed = {}; s.lent = {}; s.rt = []; s.breakdown = null; s.closeDone = false;
    });
    st.quoteIdx = 0; st.betweenDone = false; st.quote = null; st.trades = []; st.settle = null;
    st.phase = 'quote';
    log(st, 'Round ' + st.round + '. Desk ' + st.seats[st.startDesk].desk + ' (' + nm(st, st.startDesk) + ') quotes first.', 'round');
    if (st.ev.squeeze) { st.ev.note = 'LIQUIDITY SQUEEZE: every desk starts this round with 4 tokens.'; log(st, st.ev.note, 'event'); }
  }

  T.quoter = function (st) { return (st.startDesk + st.quoteIdx) % 4; };
  T.lap = function (st) { return st.quoteIdx < 4 ? 1 : 2; };
  T.nQ = nQ;
  T.suggest = function (st, i) {
    var s = st.seats[i], E = T.est(st, i), w = st.fixSpread || (E.k >= 3 ? 1 : E.k === 2 ? 2 : 3);
    var bid = Math.round(E.e - s.pos * 0.8 - w / 2);
    return { bid: bid, ask: bid + w, w: w, e: E.e, k: E.k };
  };
  T.advice = function (st, i) {
    if (!st.quote || st.quote.seat === i) return null;
    var e = T.est(st, i).e, q = st.quote;
    if (e - q.ask > 1.5) return 'buy';
    if (q.bid - e > 1.5) return 'sell';
    return 'pass';
  };

  /* ---------- knowledge & estimates ---------- */
  function knownVals(st, i) {
    var s = st.seats[i], vals = [s.card], P = {}, Tb = {};
    P[i] = 1;
    s.known.forEach(function (k) { if (k.k === 'p' && !P[k.i]) { P[k.i] = 1; vals.push(k.v); } if (k.k === 't' && !Tb[k.j]) { Tb[k.j] = 1; vals.push(k.v); } });
    st.tableUp.forEach(function (u, j) { if (u && !Tb[j]) { Tb[j] = 1; vals.push(st.table[j]); } });
    return vals;
  }
  T.est = function (st, i) { var v = knownVals(st, i); return { e: S.estimate(v, 7) + (st.ev.fx ? 5 : 0), k: v.length }; };
  T.publicEst = function (st) { var v = []; st.tableUp.forEach(function (u, j) { if (u) v.push(st.table[j]); }); return S.estimate(v, 7) + (st.ev.fx ? 5 : 0); };

  function marketMid(st, exclude) {
    var ms = [], me = st.seats[exclude], br = me && me.brain;
    st.seats.forEach(function (s, j) {
      if (j === exclude) return;
      var bias = 0;
      if (br && s.type !== 'cpu') { var rd = S.readOf(br, s.name); if (rd.quoteN >= 3) bias = rd.quoteBias; }
      s.rt.forEach(function (q) { ms.push(q.mid - bias); });
    });
    if (!ms.length) return null;
    return ms.reduce(function (a, b) { return a + b; }, 0) / ms.length;
  }
  function cpuView(st, i) {
    var s = st.seats[i], t = s.brain.t, E = T.est(st, i), e = E.e, m = marketMid(st, i);
    if (m != null) e += (m - e) * t.herd * 0.35;
    return { e: e, k: E.k };
  }

  /* ---------- trading ---------- */
  function blocked(st, a, b) { var A = st.seats[a]; return !!(A.borrowed[b] || A.lent[b]); }

  function resolveQuote(st) {
    var q = st.quote, Q = st.seats[q.seat], fills = [];
    for (var k = 1; k < 4; k++) {
      var j = (q.seat + k) % 4, v = q.resp[j], R = st.seats[j];
      if (v !== 'buy' && v !== 'sell') continue;
      if (Q.tokens < 1 || R.tokens < 1) { log(st, R.name + ' wanted to ' + v + ' but ' + (R.tokens < 1 ? 'had' : nm(st, q.seat) + ' had') + ' no tokens left.'); continue; }
      if (blocked(st, q.seat, j)) { log(st, R.name + ' cannot trade with ' + Q.name + ' (Funding Desk lending).'); continue; }
      var tr = { id: st.trades.length, r: st.round, idx: st.quoteIdx, maker: q.seat, taker: j, fast: st.ev.fast && T.lap(st) === 2,
        buyer: v === 'buy' ? j : q.seat, seller: v === 'buy' ? q.seat : j, price: v === 'buy' ? q.ask : q.bid };
      tr.estB = S.round1(T.est(st, tr.buyer).e); tr.estS = S.round1(T.est(st, tr.seller).e);
      Q.tokens--; R.tokens--;
      st.seats[tr.buyer].pos++; st.seats[tr.seller].pos--;
      st.trades.push(tr); fills.push({ who: j, side: v });
      [Q, R].forEach(function (z) { if (z.tokens === 0 && z.dryAt == null) z.dryAt = st.quoteIdx; });
      log(st, nm(st, tr.buyer) + ' buys from ' + nm(st, tr.seller) + ' at ' + tr.price + (tr.fast ? ' (Fast Market ×2)' : '') + '.', 'trade');
    }
    var rec = { r: st.round, idx: st.quoteIdx, bid: q.bid, ask: q.ask, mid: (q.bid + q.ask) / 2, est: S.round1(T.est(st, q.seat).e), fills: fills, pos: Q.pos };
    Q.quotes.push(rec); Q.rt.push(rec);
    if (!fills.length) log(st, 'No takers on ' + Q.name + '\'s ' + q.bid + ' / ' + q.ask + '.');
    st.quote = null; st.quoteIdx++; st.betweenDone = false;
    if (st.quoteIdx >= nQ(st)) { st.phase = 'close'; log(st, 'Trading closed. Closing View: each desk writes a final estimate.', 'round'); }
    else st.phase = 'quote';
  }

  /* ---------- dealer events between quotes ---------- */
  function dealerEvents(st) {
    if (!st.events) return;
    var ev = st.ev;
    if (st.quoteIdx === 4 && !ev.squeeze && !ev.fx && !ev.fast) {
      var r = Math.random();
      if (r < 0.18) { ev.fx = true; ev.note = 'FX ALERT: +5 is added to the settlement total for every trade this round. Public estimate is now ' + S.round1(T.publicEst(st)) + '.'; log(st, ev.note, 'event'); }
      else if (r < 0.36) { ev.fast = true; ev.note = 'FAST MARKET: every trade in lap 2 counts double at scoring.'; log(st, ev.note, 'event'); }
    }
    if ((st.quoteIdx === 2 || st.quoteIdx === 6) && !ev.rate && st.tableUp.every(function (u) { return !u; }) && Math.random() < 0.15) {
      var j = Math.floor(Math.random() * 3); st.tableUp[j] = true; ev.rate = true;
      ev.note = 'RATE SURPRISE: table card ' + (j + 1) + ' is turned up: ' + st.table[j] + '. Public estimate ' + S.round1(T.publicEst(st)) + '.'; log(st, ev.note, 'event');
    }
    if (!ev.window && st.seats.filter(function (s) { return s.tokens === 0; }).length >= 2) {
      ev.window = true; st.seats.forEach(function (s) { s.tokens++; });
      ev.note = 'LIQUIDITY WINDOW: two desks ran dry, so every desk gets 1 extra token.'; log(st, ev.note, 'event');
    }
  }

  /* ---------- powers ---------- */
  function powerWindow(st, id) {
    var p = st.phase;
    if (id === 'P01' || id === 'P02' || id === 'P03') return p === 'quote' && !st.quote;
    if (id === 'P08') return p === 'quote' || p === 'respond';
    if (id === 'P04' || id === 'P07') return p === 'quote' || p === 'respond' || (p === 'close');
    if (id === 'P06') return p === 'quote' || p === 'respond' || p === 'close';
    if (id === 'P05') return p === 'reveal';
    return false;
  }
  T.powerWindow = powerWindow;
  T.canUse = function (st, i) { var s = st.seats[i]; return !s.used && powerWindow(st, s.power) && !(st.phase === 'close' && s.closeDone); };

  function usePower(st, i, a) {
    var s = st.seats[i], id = s.power;
    if (s.used || !powerWindow(st, id)) return false;
    if (id === 'P01') { if (a.target == null || a.target === i || !st.seats[a.target]) return false; s.known.push({ k: 'p', i: a.target, v: st.seats[a.target].card }); log(st, s.name + ' used COUNTERPARTY INTEL on ' + nm(st, a.target) + '.', 'power'); }
    else if (id === 'P02') { if (a.target == null || st.tableUp[a.target] || a.target < 0 || a.target > 2) return false; s.known.push({ k: 't', j: a.target, v: st.table[a.target] }); log(st, s.name + ' used RESEARCH NOTE on table card ' + (a.target + 1) + '.', 'power'); }
    else if (id === 'P03') { if (a.target == null || st.tableUp[a.target] || a.target < 0 || a.target > 2) return false; st.tableUp[a.target] = true; log(st, s.name + ' used MARKET BULLETIN: table card ' + (a.target + 1) + ' is ' + st.table[a.target] + '. Public estimate ' + S.round1(T.publicEst(st)) + '.', 'power'); }
    else if (id === 'P04') { if (a.side !== 'HIGH' && a.side !== 'LOW') return false; s.option = a.side; log(st, s.name + ' bought an OPTION (fee 5).', 'power'); }
    else if (id === 'P05') { s.cover = true; log(st, s.name + ' uses TRADE COVER.', 'power'); }
    else if (id === 'P06') { s.ll = true; log(st, s.name + ' declares LOSS LIMIT (floor −20).', 'power'); }
    else if (id === 'P07') { s.dd = true; log(st, s.name + ' announces DOUBLE DOWN.', 'power'); }
    else if (id === 'P08') { s.tokens += 3; s.funding = true; log(st, s.name + ' opens the FUNDING DESK: +3 tokens to use or lend.', 'power'); }
    s.used = true; s.usedAs = id; s.usedRound = st.round; s.usedAt = { r: st.round, idx: st.quoteIdx, phase: st.phase };
    return true;
  }

  function borrow(st, i) {
    var s = st.seats[i];
    if (s.tokens > 0) return false;
    var lenders = st.seats.filter(function (L) {
      return L.i !== i && L.funding && L.tokens >= 2 && !st.trades.some(function (t) { return (t.buyer === i && t.seller === L.i) || (t.seller === i && t.buyer === L.i); });
    });
    if (!lenders.length) return false;
    var L = lenders[0]; L.tokens--; s.tokens++;
    s.borrowed[L.i] = (s.borrowed[L.i] || 0) + 1; L.lent[i] = (L.lent[i] || 0) + 1;
    log(st, s.name + ' borrows 1 token from ' + L.name + '\'s Funding Desk (pays 2 points at settlement).', 'power');
    return true;
  }
  T.canBorrow = function (st, i) {
    var s = st.seats[i]; if (s.tokens > 0 || (st.phase !== 'quote' && st.phase !== 'respond')) return false;
    return st.seats.some(function (L) { return L.i !== i && L.funding && L.tokens >= 2; });
  };

  /* ---------- settlement ---------- */
  function provisional(st, i, settle) {
    var s = st.seats[i], raw = 0;
    st.trades.forEach(function (t) {
      var m = t.fast ? 2 : 1;
      if (t.buyer === i) raw += (settle - t.price) * m;
      if (t.seller === i) raw += (t.price - settle) * m;
    });
    return raw;
  }

  function score(st) {
    var sum = st.table.reduce(function (a, b) { return a + b; }, 0) + st.seats.reduce(function (a, s) { return a + s.card; }, 0);
    var X = sum + (st.ev.fx ? 5 : 0);
    st.settle = X; st.sum = sum;
    var bestErr = Math.min.apply(null, st.seats.map(function (s) { return Math.abs((s.view == null ? 999 : s.view) - X); }));
    st.seats.forEach(function (s, i) {
      var raw = 0, worst = 0, pnls = [];
      st.trades.forEach(function (t) {
        var m = t.fast ? 2 : 1, p = null;
        if (t.buyer === i) p = (X - t.price) * m;
        if (t.seller === i) p = (t.price - X) * m;
        if (p == null) return;
        raw += p; pnls.push(p); if (p < worst) worst = p;
        if (p > 0) s.profTrades++;
        if (p < 0) s.grossLoss += -p;
        t[t.buyer === i ? 'pnlB' : 'pnlS'] = p;
      });
      var cover = s.cover && worst < 0 ? -worst : 0;
      var opt = 0;
      if (s.option) opt = (s.option === 'HIGH' ? Math.max(0, X - OPEN) : Math.max(0, OPEN - X)) - 5;
      var fund = 0;
      Object.keys(s.borrowed).forEach(function (k) { fund -= 2 * s.borrowed[k]; });
      Object.keys(s.lent).forEach(function (k) { fund += 2 * s.lent[k]; });
      var err = Math.abs((s.view == null ? 999 : s.view) - X);
      var cv = err === bestErr ? 5 : 0;
      var sub = raw + cover + opt + fund + cv, fin = sub, pw = 0;
      if (s.dd) { pw = S.clamp(sub, -30, 30); fin = sub + pw; }
      if (s.ll && fin < -20) { pw = -20 - fin; fin = -20; }
      s.breakdown = { raw: raw, cover: cover, option: opt, funding: fund, cv: cv, sub: sub, power: pw, final: fin, err: err, view: s.view, pos: s.pos, trades: pnls.length, tok: s.tokens, dry: s.dryAt, dd: s.dd, ll: s.ll, opt: s.option, cov: !!s.cover, est: S.round1(T.est(st, i).e), k: knownVals(st, i).length };
      s.score += fin; s.rawPnl += raw; s.roundScores.push(fin); s.cvErr.push(err);
    });
    log(st, 'Reveal: desk cards ' + st.seats.map(function (s) { return s.name + ' ' + s.card; }).join(', ') + '; table ' + st.table.join(', ') + '. Settlement ' + X + (st.ev.fx ? ' (incl. FX +5)' : '') + '.', 'reveal');
    st.seats.forEach(function (s) { log(st, s.name + ': trades ' + (s.breakdown.raw >= 0 ? '+' : '') + s.breakdown.raw + (s.breakdown.cv ? ', Closing View +5' : '') + (s.breakdown.option ? ', option ' + s.breakdown.option : '') + (s.breakdown.cover ? ', cover +' + s.breakdown.cover : '') + (s.breakdown.funding ? ', funding ' + s.breakdown.funding : '') + (s.breakdown.power ? ', ' + (s.dd ? 'double down ' : 'loss limit ') + (s.breakdown.power > 0 ? '+' : '') + s.breakdown.power : '') + ' → round ' + (s.breakdown.final >= 0 ? '+' : '') + s.breakdown.final + '.', 'score'); });
    st.history.push({ r: st.round, settle: X, sum: sum, table: st.table.slice(), cards: st.seats.map(function (s) { return s.card; }), ev: S.clone(st.ev), trades: S.clone(st.trades),
      seats: st.seats.map(function (s) { return { name: s.name, b: S.clone(s.breakdown), used: s.usedRound === st.round ? s.usedAs : null, known: s.known.length, quotes: S.clone(s.rt) }; }) });
    learnRound(st);
    adaptRound(st);
    st.seats.forEach(function (s) { s.ready = s.type === 'cpu'; });
    st.phase = 'scored';
    if (st.round >= st.rounds) { st.winner = T.ranking(st)[0]; log(st, nm(st, st.winner) + ' wins with ' + st.seats[st.winner].score + ' points.', 'win'); }
  }

  T.ranking = function (st) {
    return [0, 1, 2, 3].sort(function (a, b) {
      var A = st.seats[a], B = st.seats[b];
      var ea = A.cvErr.length ? A.cvErr.reduce(function (x, y) { return x + y; }, 0) / A.cvErr.length : 99, eb = B.cvErr.length ? B.cvErr.reduce(function (x, y) { return x + y; }, 0) / B.cvErr.length : 99;
      return (B.score - A.score) || (B.profTrades - A.profTrades) || (B.rawPnl - A.rawPnl) || (ea - eb) || (A.grossLoss - B.grossLoss) || (a - b);
    });
  };

  /* ---------- learning signals ---------- */
  function learnRound(st) {
    var X = st.settle;
    st.seats.forEach(function (s, i) {
      if (!s.agent) return;
      var L = st.learn[s.agent] || (st.learn[s.agent] = { maker: 0, taker: 0, quotes: 0, filled: 0, herd: [0, 0], dd: 0, opt: 0, cvErr: [], pnl: 0, reads: {} });
      st.trades.forEach(function (t) {
        var p = t.buyer === i ? t.pnlB : t.seller === i ? t.pnlS : null; if (p == null) return;
        if (t.maker === i) L.maker += p; else L.taker += p;
      });
      s.rt.forEach(function (q) { L.quotes++; if (q.fills.length) L.filled++; });
      var own = T.est(st, i).e, m = marketMid(st, i);
      if (m != null) L.herd[Math.abs(m - X) < Math.abs(own - X) ? 0 : 1]++;
      if (s.dd) L.dd += s.breakdown.power;
      if (s.option) L.opt += s.breakdown.option;
      L.cvErr.push(s.breakdown.err); L.pnl += s.breakdown.final;
      // read human quoting habits
      st.seats.forEach(function (h) {
        if (h.type === 'cpu') return;
        var r = L.reads[h.name] || (L.reads[h.name] = { qb: [], tr: 0 });
        h.rt.forEach(function (q) { r.qb.push(q.mid - X); });
        r.tr += st.trades.filter(function (t) { return t.taker === h.i; }).length;
      });
    });
  }

  /* computer desks adjust within the game, after every round */
  function adaptRound(st) {
    var X = st.settle; st.adapt = [];
    st.seats.forEach(function (s, i) {
      if (!s.agent || !s.brain) return;
      var b = s.brain, maker = 0, taker = 0;
      st.trades.forEach(function (t) { var p = t.buyer === i ? t.pnlB : t.seller === i ? t.pnlS : null; if (p == null) return; if (t.maker === i) maker += p; else taker += p; });
      if (maker <= -4) { b.t.spread = Math.min(0.95, b.t.spread + 0.08); st.adapt.push(s.name + '\'s quotes were picked off (' + maker + '), so it will quote wider.'); }
      if (taker <= -4) { b.t.aggression = Math.max(0.05, b.t.aggression - 0.07); st.adapt.push(s.name + ' lost ' + (-taker) + ' taking quotes and will trade less.'); }
      else if (taker >= 5) { b.t.aggression = Math.min(0.95, b.t.aggression + 0.04); st.adapt.push(s.name + ' made ' + taker + ' taking quotes and will trade more.'); }
      st.seats.forEach(function (h) {
        if (h.type === 'cpu' || !h.rt.length) return;
        var r = b.reads[h.name] || (b.reads[h.name] = { talk: 0.6, talkN: 0, quoteBias: 0, quoteN: 0, aggr: .5, aggrN: 0 });
        var m = h.rt.reduce(function (a, q) { return a + q.mid - X; }, 0) / h.rt.length, w = Math.min(r.quoteN, 12);
        r.quoteBias = Math.round((r.quoteBias * w + m * h.rt.length) / (w + h.rt.length) * 10) / 10; r.quoteN += h.rt.length;
        if (r.quoteN >= 3 && Math.abs(r.quoteBias) >= 2) st.adapt.push(s.name + ' has noticed ' + (h.name === 'You' ? 'you quote' : h.name + ' quotes') + ' ' + (r.quoteBias > 0 ? 'high' : 'low') + ' (' + (r.quoteBias > 0 ? '+' : '') + r.quoteBias + ' vs settlement) and will allow for it.');
      });
    });
  }

  T.learning = function (st) {
    var out = {}, win = T.ranking(st)[0];
    st.seats.forEach(function (s) {
      if (!s.agent) return;
      var L = st.learn[s.agent]; if (!L) return;
      var d = {}, notes = [];
      if (L.maker < -3) { d.spread = 0.6; notes.push('Its quotes got picked off (' + L.maker + ' pts), so it is quoting wider.'); }
      else if (L.quotes && L.filled / L.quotes < 0.3) { d.spread = -0.5; notes.push('Its quotes rarely traded, so it is tightening them.'); }
      if (L.taker < -4) { d.aggression = -0.6; notes.push('Hitting other quotes lost ' + (-L.taker) + ' pts; trading less.'); }
      else if (L.taker > 4) { d.aggression = 0.4; notes.push('Taking quotes earned ' + L.taker + ' pts; trading more.'); }
      if (L.herd[0] + L.herd[1]) d.herd = (L.herd[0] - L.herd[1]) * 0.25;
      if (L.dd || L.opt) d.risk = (L.dd + L.opt) > 0 ? 0.4 : -0.6;
      var e = L.cvErr.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, L.cvErr.length);
      if (e > 8) d.discipline = 0.4;
      if (!notes.length) notes.push(L.pnl >= 0 ? 'Finished +' + L.pnl + '; keeping its approach.' : 'Finished ' + L.pnl + '; adjusting.');
      var reads = {}, base = s.brain.readsStart || s.brain.reads || {};
      Object.keys(L.reads).forEach(function (who) {
        var R = L.reads[who], r = S.clone(base[who] || { talk: 0.6, talkN: 0, quoteBias: 0, quoteN: 0, aggr: .5, aggrN: 0 });
        if (R.qb.length) {
          var qb = R.qb.reduce(function (a, b) { return a + b; }, 0) / R.qb.length, w = Math.min(r.quoteN, 20);
          r.quoteBias = S.round1((r.quoteBias * w + qb * R.qb.length) / (w + R.qb.length)); r.quoteN += R.qb.length;
          if (Math.abs(r.quoteBias) >= 2) notes.push('Has noticed ' + who + ' quotes ' + (r.quoteBias > 0 ? 'high' : 'low') + ' (' + (r.quoteBias > 0 ? '+' : '') + r.quoteBias + ' vs settlement).');
        }
        var ag = Math.min(1, R.tr / (st.rounds * 4)); r.aggr = S.round1((r.aggr * Math.min(r.aggrN, 10) + ag) / (Math.min(r.aggrN, 10) + 1) * 100) / 100; r.aggrN++;
        reads[who] = r;
      });
      out[s.agent] = { deltas: d, notes: notes, won: win === s.i, pnl: s.score, reads: reads };
    });
    return out;
  };

  /* ---------- computer desks ---------- */
  function cpuBetween(st) {
    st.seats.forEach(function (s, i) {
      if (s.type !== 'cpu' || s.used) return;
      var t = s.brain.t;
      if (S.POW[s.power].info) {
        var pr = (0.12 + t.info * 0.3) * (st.quoteIdx < 4 ? 1.4 : 0.8);
        if (st.quoteIdx === nQ(st) - 1) pr = 1;
        if (Math.random() < pr) {
          var tg = s.power === 'P01' ? S.pick([0, 1, 2, 3].filter(function (j) { return j !== i; }))
            : S.pick([0, 1, 2].filter(function (j) { return !st.tableUp[j] && !s.known.some(function (k) { return k.k === 't' && k.j === j; }); }));
          if (tg != null) usePower(st, i, { target: tg });
        }
      } else if (s.power === 'P08' && s.tokens <= 1 + (t.aggression > 0.6 ? 1 : 0)) usePower(st, i, {});
      if (s.tokens === 0 && Math.random() < t.aggression) borrow(st, i);
    });
  }

  function cpuQuote(st, i) {
    var s = st.seats[i], t = s.brain.t, V = cpuView(st, i);
    if (s.method && S.Learn) return S.Learn.treQuote(st, i);
    var mid = V.e - s.pos * 0.8 + (Math.random() - 0.5) * t.bluff * 5 + S.gauss() * s.brain.noise * 0.5;
    var w = st.fixSpread || S.clamp(Math.round(1 + t.spread * 2.5 + (V.k <= 1 ? 0.6 : 0)), 1, MAXSPREAD);
    var bid = Math.round(mid - w / 2);
    return { bid: bid, ask: bid + w };
  }
  function cpuRespond(st, i) {
    var s = st.seats[i], t = s.brain.t, q = st.quote, V = cpuView(st, i), e = V.e + S.gauss() * s.brain.noise * 0.4;
    if (s.tokens < 1 || blocked(st, i, q.seat)) return 'pass';
    if (s.method && S.Learn) return S.Learn.treRespond(st, i);
    var Q = st.seats[q.seat];
    var thr = 0.6 + (1 - t.aggression) * 3.2 + (s.tokens <= 1 ? 1.5 : 0);
    var lim = 2 + Math.round(t.aggression * 4);
    if (e - q.ask > thr && s.pos < lim) return 'buy';
    if (q.bid - e > thr && s.pos > -lim) return 'sell';
    return 'pass';
  }
  function cpuClose(st, i) {
    var s = st.seats[i], t = s.brain.t, V = cpuView(st, i);
    if (!s.used) {
      if (s.power === 'P04' && Math.abs(V.e - OPEN) >= 7 - t.risk * 4) usePower(st, i, { side: V.e > OPEN ? 'HIGH' : 'LOW' });
      var prov = provisional(st, i, V.e);
      if (s.power === 'P07' && prov >= 4 && (V.k >= 2 || t.risk > 0.6)) usePower(st, i, {});
      if (s.power === 'P06' && prov <= -8) usePower(st, i, {});
    }
    s.view = Math.round(V.e); s.reason = V.k >= 3 ? 'I have seen ' + V.k + ' cards.' : 'Estimate guide plus the market.';
    s.closeDone = true;
  }

  /* ---------- flow ---------- */
  function needs(st) {
    var out = [];
    if (st.phase === 'quote') {
      if (!st.betweenDone) { dealerEvents(st); cpuBetween(st); st.betweenDone = true; }
      var q = T.quoter(st);
      if (st.seats[q].tokens < 1 && !T.canBorrow(st, q)) {
        log(st, nm(st, q) + ' has no tokens, so the quote passes.');
        st.quoteIdx++; st.betweenDone = false;
        if (st.quoteIdx >= nQ(st)) { st.phase = 'close'; log(st, 'Trading closed. Closing View: each desk writes a final estimate.', 'round'); }
        return needs(st);
      }
      return [q];
    }
    if (st.phase === 'respond') {
      st.seats.forEach(function (s, i) {
        if (i === st.quote.seat || st.quote.resp[i] != null) return;
        if (s.tokens < 1 && !T.canBorrow(st, i)) { st.quote.resp[i] = 'pass'; return; }
        out.push(i);
      });
      if (!out.length) { resolveQuote(st); return needs(st); }
      return out;
    }
    if (st.phase === 'close') {
      st.seats.forEach(function (s, i) { if (!s.closeDone) out.push(i); });
      if (!out.length) { st.phase = 'reveal'; st.seats.forEach(function (s) { s.revealDone = !(s.power === 'P05' && !s.used && hasLoss(st, s.i)); }); return needs(st); }
      return out;
    }
    if (st.phase === 'reveal') {
      st.seats.forEach(function (s, i) { if (!s.revealDone) out.push(i); });
      if (!out.length) { score(st); return needs(st); }
      return out;
    }
    if (st.phase === 'scored') {
      st.seats.forEach(function (s, i) { if (!s.ready) out.push(i); });
      if (!out.length) { if (st.round >= st.rounds) { st.phase = 'over'; return []; } deal(st); return needs(st); }
      return out;
    }
    return [];
  }
  function hasLoss(st, i) {
    var X = st.table.reduce(function (a, b) { return a + b; }, 0) + st.seats.reduce(function (a, s) { return a + s.card; }, 0) + (st.ev.fx ? 5 : 0);
    return st.trades.some(function (t) { return (t.buyer === i && X < t.price) || (t.seller === i && X > t.price); });
  }

  T.waiting = function (st) { return st.phase === 'over' ? [] : needs(st); };

  T.step = function (st) {
    if (st.phase === 'over') return 'over';
    var w = needs(st);
    if (st.phase === 'over') return 'over';
    var cpu = w.filter(function (i) { return st.seats[i].type === 'cpu'; });
    if (!cpu.length) return 'wait';
    var i = cpu[0], s = st.seats[i];
    if (st.phase === 'quote') { var q = cpuQuote(st, i); if (s.tokens < 1) borrow(st, i); st.quote = { seat: i, bid: q.bid, ask: q.ask, resp: {} }; st.phase = 'respond'; log(st, s.name + ' quotes ' + q.bid + ' / ' + q.ask + '.', 'quote'); }
    else if (st.phase === 'respond') { st.quote.resp[i] = cpuRespond(st, i); }
    else if (st.phase === 'close') cpuClose(st, i);
    else if (st.phase === 'reveal') { if (!s.used && s.power === 'P05') usePower(st, i, {}); s.revealDone = true; }
    st.version++;
    return 'cpu';
  };

  T.act = function (st, i, a) {
    var s = st.seats[i]; if (!s || st.phase === 'over') return false;
    var ok = false;
    if (a.t === 'power') ok = !(st.phase === 'close' && s.closeDone) && usePower(st, i, a);
    else if (a.t === 'borrow') ok = (st.phase === 'quote' || st.phase === 'respond') && borrow(st, i);
    else {
      var w = needs(st); if (w.indexOf(i) < 0) return false;
      if (st.free && S.Learn && ((st.phase === 'quote' && a.t === 'quote') || (st.phase === 'respond' && a.t === 'resp' && st.quote))) { try { S.Learn.treOnAct(st, i, a); } catch (e) {} }
      if (st.phase === 'quote' && a.t === 'quote') {
        var bid = Math.round(+a.bid), ask = Math.round(+a.ask);
        if (st.fixSpread) ask = bid + st.fixSpread;
        if (isFinite(bid) && isFinite(ask) && ask >= bid && ask - bid <= MAXSPREAD && bid > -100 && ask < 300) {
          st.quote = { seat: i, bid: bid, ask: ask, resp: {} }; st.phase = 'respond'; log(st, s.name + ' quotes ' + bid + ' / ' + ask + '.', 'quote'); ok = true;
        }
      } else if (st.phase === 'respond' && a.t === 'resp' && /^(buy|sell|pass)$/.test(a.v)) { st.quote.resp[i] = a.v; ok = true; }
      else if (st.phase === 'close' && a.t === 'view') { var v = Math.round(+a.v); if (isFinite(v)) { s.view = v; s.reason = String(a.reason || '').slice(0, 140); s.closeDone = true; ok = true; } }
      else if (st.phase === 'reveal' && a.t === 'cover') { if (a.use) usePower(st, i, {}); s.revealDone = true; ok = true; }
      else if (st.phase === 'scored' && a.t === 'ready') { s.ready = true; ok = true; }
    }
    if (ok) st.version++;
    return ok;
  };

  T.view = function (st, me) {
    var need = T.waiting(st);
    var v = S.clone(st), over = st.phase === 'over', shown = st.phase === 'scored' || over;
    v.seats.forEach(function (s, j) {
      delete s.brain;
      if (j !== me) {
        var mine = st.seats[me] && st.seats[me].known.filter(function (k) { return k.k === 'p' && k.i === j; })[0];
        if (!shown && !mine) s.card = null;
        s.known = []; delete s.tlog;
        if (!(s.used || over)) s.power = null;
        if (!shown) { s.view = null; s.option = s.option ? '?' : null; }
      }
    });
    if (!shown) v.table = st.table.map(function (c, j) {
      if (st.tableUp[j]) return c;
      var k = st.seats[me] && st.seats[me].known.filter(function (q) { return q.k === 't' && q.j === j; })[0];
      return k ? c : null;
    });
    if (v.quote) { var r = {}; Object.keys(v.quote.resp).forEach(function (k) { if (+k === me) r[k] = v.quote.resp[k]; else r[k] = 'in'; }); v.quote.resp = r; }
    delete v.learn;
    v.me = me; v.need = need;
    return v;
  };

  /* ---------- Help: guidance for a desk right now ---------- */
  T.help = function (st, i) {
    var s = st.seats[i], E = T.est(st, i), e = S.round1(E.e), pub = S.round1(T.publicEst(st)), out = [];
    var kv = knownVals(st, i), ks = kv.reduce(function (a, b) { return a + b; }, 0), avg = S.round1((130 - ks) / (17 - kv.length));
    out.push({ h: 'Your estimate: ' + e, p: 'You know ' + E.k + ' of the 7 cards, adding up to ' + ks + '. Each of the ' + (7 - E.k) + ' unseen cards is worth about ' + avg + ' on average, so ' + ks + ' + ' + (7 - E.k) + ' × ' + avg + ' ≈ ' + S.round1(ks + (7 - E.k) * (130 - ks) / (17 - kv.length)) + (st.ev.fx ? ', plus 5 for the FX Alert' : '') + '. The public estimate is ' + pub + '.' });
    var ph = st.phase;
    if (ph === 'quote' && T.quoter(st) === i) {
      var skew = -s.pos * 0.8, mid = e + skew, w = st.fixSpread || (E.k >= 3 ? 1 : E.k === 2 ? 2 : 3);
      var bid = Math.round(mid - w / 2);
      out.push({ h: 'Your turn to quote · try ' + bid + ' / ' + (bid + w), p: 'Centre the quote on your estimate' + (s.pos ? ', shaded ' + (s.pos > 0 ? 'down because you are long ' + s.pos + ' (you would rather sell)' : 'up because you are short ' + (-s.pos) + ' (you would rather buy)') : '') + '. A spread of ' + w + ' pays you for the cards you cannot see' + (E.k >= 3 ? '; you know a lot, so quote tight.' : '; widen it while you know little.') + (st.fixSpread ? ' At this level the spread is fixed at ' + st.fixSpread + '.' : ' The spread can be at most 4.') });
    }
    if (ph === 'respond' && st.quote && st.quote.seat !== i) {
      var q = st.quote, be = S.round1(e - q.ask), se = S.round1(q.bid - e);
      var adv = be > 1.5 ? 'BUY at ' + q.ask + ': the ask is ' + be + ' below your estimate.' : se > 1.5 ? 'SELL at ' + q.bid + ': the bid is ' + se + ' above your estimate.' : 'PASS: the quote sits around your estimate, so there is no clear edge.';
      out.push({ h: 'Respond to ' + nm(st, q.seat) + ' · ' + q.bid + ' / ' + q.ask, p: adv + ' Remember the quoting desk may know something you do not; small edges are not worth a token.' });
    }
    if (ph === 'close' && !s.closeDone) out.push({ h: 'Closing View · write ' + Math.round(e), p: 'Write your best estimate of the settlement. The closest desk earns +5, so use everything you learned from the quotes and trades.' });
    out.push({ h: 'Position and tokens', p: 'You are ' + (s.pos > 0 ? 'long ' + s.pos + ' (you gain if the total ends above your prices)' : s.pos < 0 ? 'short ' + (-s.pos) + ' (you gain if the total ends below your prices)' : 'flat') + ' with ' + s.tokens + ' token' + (s.tokens === 1 ? '' : 's') + ' left. ' + (s.tokens <= 1 && st.quoteIdx < 6 ? 'Keep your last token for a clear edge.' : '') });
    if (!s.used && s.power) {
      var P = S.TRE_TEXT[s.power], tip = {
        P01: 'Use it early: a desk card in lap 1 sharpens every quote after it.', P02: 'Use it early, ideally before you quote.', P03: 'Public news helps everyone; use it when your position benefits from the card being known.',
        P04: 'Buy it when your estimate is far from 54 (7+ points) and you are fairly sure.', P05: 'Nothing to decide now; it acts after the reveal if you have a losing trade.',
        P06: 'Declare it if you are carrying a big losing position you cannot unwind.', P07: 'Announce only when your trades are already in profit and you know several cards.', P08: 'Open it when you are short of tokens and still see edges.'
      }[s.power];
      out.push({ h: 'Your power: ' + S.POW[s.power].kit + ' (' + P[0].toLowerCase() + ')', p: P[1] + ' ' + tip });
    }
    return out;
  };

  T.OPEN = OPEN;
  S.Treasury = T;
})();
