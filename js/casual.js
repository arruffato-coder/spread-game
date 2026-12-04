/* SPREAD — Casual engine (Lite, Plus, Free). Pure state machine: create / step / act / view. */
(function () {
  'use strict';
  var S = window.SPREAD;
  var PRICE = { 4: 54, 5: 61, 6: 69, 7: 77 };
  var LITE_MENU = ['P02', 'P01', 'P03'];
  var C = {};

  C.create = function (cfg) {
    var n = cfg.players.length;
    var pows = S.shuffle(Object.keys(S.POW));
    var st = {
      kind: 'casual', mode: cfg.free ? 'plus' : cfg.mode, free: !!cfg.free, n: n, price: PRICE[n],
      round: 0, dealer: Math.floor(Math.random() * n), phase: 'deal', log: [], rounds: [], winner: null, online: !!cfg.online,
      seats: cfg.players.map(function (p, i) {
        var br = p.method && S.Learn ? S.Learn.brain(p.method) : p.agent ? S.brain(p.agent) : null; if (br) br.readsStart = S.clone(br.reads);
        return { i: i, name: p.name, type: p.type, agent: p.method ? null : (p.agent || null), method: p.method || null, brain: br,
          tokens: 0, power: (cfg.free || cfg.mode === 'plus') ? pows[i] : null, used: false, usedAs: null, boost: cfg.mode === 'lite' && !cfg.free,
          correct: 0, errSum: 0, errN: 0, streak: 0, best: 0, lastRight: 0, track: [], switches: 0 };
      }),
      learn: {}, version: 0
    };
    st.seats.forEach(function (s) { if (s.agent) st.learn[s.agent] = { dd: [0, 0], herd: [0, 0], contra: [0, 0], info: [0, 0], bluff: 0, talks: 0, honest: {} }; });
    log(st, 'New ' + C.modeName(st) + ' game · ' + n + ' players · market price ' + st.price + '.');
    deal(st);
    return st;
  };
  C.modeName = function (st) { return st.free ? 'Free Mode' : st.mode === 'plus' ? 'Casual Plus' : 'Casual Lite'; };

  function log(st, t, tag) { st.log.push({ r: st.round, t: t, tag: tag || '' }); }
  function nameOf(st, i) { return st.seats[i].name; }

  function deal(st) {
    st.round++;
    if (st.round > 1) st.dealer = (st.dealer + 1) % st.n;
    var d = S.shuffle(S.NUMS);
    st.seats.forEach(function (s, i) {
      s.card = d[i]; s.call = null; s.cl = false; s.dd = false; s.back = null; s.stop = null; s.cover = null; s.talk = null;
      s.known = []; s.ready = false; s.pre = null; s.flip = false; s.announced = false; s.infoDone = false; s.result = null; s.gain = 0;
    });
    st.table = d.slice(st.n, st.n + 3); st.tableUp = [false, false, false];
    st.order = []; for (var k = 0; k < st.n; k++) st.order.push((st.dealer + k) % st.n);
    st.callOrder = []; for (var k2 = 1; k2 <= st.n; k2++) st.callOrder.push((st.dealer + k2) % st.n);
    st.infoPos = 0; st.annPos = 0; st.callPos = 0; st.deferred = []; st.defPos = 0;
    st.total = null; st.res = null; st.privUp = false; st.tableShown = false;
    st.phase = 'info';
    log(st, 'Round ' + st.round + '. ' + nameOf(st, st.dealer) + ' deals. Calls start with ' + nameOf(st, st.callOrder[0]) + '.', 'round');
  }

  /* ---------- knowledge ---------- */
  function knownVals(st, i) {
    var s = st.seats[i], vals = [s.card], seenT = {}, seenP = {};
    seenP[i] = 1;
    s.known.forEach(function (k) { if (k.k === 'p' && !seenP[k.i]) { seenP[k.i] = 1; vals.push(k.v); } if (k.k === 't' && !seenT[k.j]) { seenT[k.j] = 1; vals.push(k.v); } });
    st.tableUp.forEach(function (u, j) { if ((u || st.tableShown) && !seenT[j]) { seenT[j] = 1; vals.push(st.table[j]); } });
    if (st.privUp) st.seats.forEach(function (q, j) { if (!seenP[j]) { seenP[j] = 1; vals.push(q.card); } });
    return vals;
  }
  C.est = function (st, i) { var v = knownVals(st, i); return { e: S.estimate(v, st.n + 3), k: v.length }; };

  function infoOptions(st, i) {
    var s = st.seats[i];
    if (st.mode === 'lite') return s.boost ? LITE_MENU.slice() : [];
    if (!s.used && S.POW[s.power].info) return [s.power];
    return [];
  }
  C.infoOptions = infoOptions;

  function applyInfo(st, i, id, target) {
    var s = st.seats[i];
    if (id === 'P01') {
      if (target == null || target === i) return false;
      s.known.push({ k: 'p', i: target, v: st.seats[target].card });
      log(st, s.name + ' used Counterparty Intel on ' + nameOf(st, target) + '.', 'power');
    } else if (id === 'P02') {
      if (target == null || st.tableUp[target]) return false;
      s.known.push({ k: 't', j: target, v: st.table[target] });
      log(st, s.name + ' used Research Note on table card ' + (target + 1) + '.', 'power');
    } else if (id === 'P03') {
      if (target == null || st.tableUp[target]) return false;
      st.tableUp[target] = true;
      log(st, s.name + ' used Market Bulletin: table card ' + (target + 1) + ' is ' + st.table[target] + ' for everyone.', 'power');
    } else return false;
    if (st.mode === 'lite') s.boost = false; else { s.used = true; s.usedAs = id; s.usedRound = st.round; }
    s.infoUse = { r: st.round, id: id };
    return true;
  }

  /* ---------- who must act ---------- */
  function needs(st) {
    // returns list of seat indexes that must act now (humans and cpus)
    var p = st.phase, out = [];
    if (p === 'info') {
      while (st.infoPos < st.n) {
        var i = st.order[st.infoPos], s = st.seats[i];
        if (s.infoDone || (!infoOptions(st, i).length && !(st.free && s.type !== 'cpu'))) { st.infoPos++; continue; }
        return [i];
      }
      st.phase = 'talk'; return needs(st);
    }
    if (p === 'talk') {
      st.seats.forEach(function (s, i) { if (s.talk == null) out.push(i); });
      if (!out.length) { st.phase = st.mode === 'plus' ? 'announce' : 'calls'; if (st.phase === 'calls') startCalls(st); return needs(st); }
      return out;
    }
    if (p === 'announce') {
      while (st.annPos < st.n) {
        var a = st.order[st.annPos], q = st.seats[a];
        if (q.announced || q.used || !((q.power === 'P07' && q.tokens >= 1) || q.power === 'P08')) { st.annPos++; continue; }
        return [a];
      }
      st.phase = 'calls'; startCalls(st); return needs(st);
    }
    if (p === 'calls') {
      if (st.callPos < st.n) return [st.callOrder[st.callPos]];
      st.phase = 'calllast'; return needs(st);
    }
    if (p === 'calllast') {
      if (st.defPos < st.deferred.length) return [st.deferred[st.defPos]];
      afterCalls(st); return needs(st);
    }
    if (p === 'reveal1') {
      st.seats.forEach(function (s, i) { if (s.power === 'P06' && !s.used && s.stop == null) out.push(i); });
      if (!out.length) { finalReveal(st); return needs(st); }
      return out;
    }
    if (p === 'cover') {
      st.seats.forEach(function (s, i) { if (s.cover === 'ask') out.push(i); });
      if (!out.length) { endRound(st); return needs(st); }
      return out;
    }
    if (p === 'scored') {
      st.seats.forEach(function (s, i) { if (!s.ready && s.type !== 'cpu') out.push(i); });
      if (!out.length) { if (st.winner != null) { st.phase = 'over'; return []; } deal(st); return needs(st); }
      return out;
    }
    return [];
  }

  function startCalls(st) {
    st.seats.forEach(function (s, i) { s.pre = C.est(st, i).e; });
    log(st, 'Calls go round the table from ' + nameOf(st, st.callOrder[0]) + '. ' + nameOf(st, st.dealer) + ' calls last.');
  }
  function canCallLast(st, i) {
    var s = st.seats[i];
    return st.mode === 'plus' && s.power === 'P04' && !s.used && st.phase === 'calls' && st.callOrder[st.callPos] === i && st.callPos < st.n - 1;
  }
  C.canCallLast = canCallLast;

  function recordCall(st, i, c) {
    var s = st.seats[i], buys = 0, sells = 0;
    st.seats.forEach(function (q, j) { if (j !== i && q.call) { if (q.call === 'BUY') buys++; else sells++; } });
    var e = C.est(st, i).e, lean = e > st.price ? 'BUY' : e < st.price ? 'SELL' : null;
    var major = buys > sells ? 'BUY' : sells > buys ? 'SELL' : null;
    s.call = c;
    s.track.push({ r: st.round, est: S.round1(e), price: st.price, call: c, buys: buys, sells: sells, lean: lean, major: major,
      followed: !!(major && c === major && lean && lean !== c), against: !!(lean && lean !== c), talk: s.talk, pos: st.callOrder.indexOf(i) + 1, cl: s.cl,
      dd: s.dd, edge: S.round1(Math.abs(e - st.price)), back: s.back, info: s.infoUse && s.infoUse.r === st.round ? s.infoUse.id : null });
    if (st.free && S.Learn) S.Learn.onCall(st, i);
  }

  function afterCalls(st) {
    log(st, 'All calls in: ' + st.callOrder.map(function (i) { return nameOf(st, i) + ' ' + st.seats[i].call; }).join(', ') + '.');
    if (st.mode === 'plus') { st.privUp = true; st.phase = 'reveal1'; log(st, 'Private cards: ' + st.seats.map(function (s) { return s.name + ' ' + s.card; }).join(', ') + '.'); }
    else finalReveal(st);
  }

  function finalReveal(st) {
    st.privUp = true; st.tableShown = true;
    var total = st.table.reduce(function (a, b) { return a + b; }, 0) + st.seats.reduce(function (a, s) { return a + s.card; }, 0);
    st.total = total; st.res = total > st.price ? 'BUY' : total < st.price ? 'SELL' : 'PUSH';
    log(st, 'Table cards: ' + st.table.join(', ') + '. Total ' + total + ' vs price ' + st.price + ' → ' + (st.res === 'PUSH' ? 'exactly equal, nobody earns' : st.res + ' wins') + '.', 'reveal');
    st.seats.forEach(function (s) {
      var t = s.track[s.track.length - 1];
      s.errSum += Math.abs((s.pre == null ? 0 : s.pre) - total); s.errN++;
      if (st.res === 'PUSH') { s.result = 'push'; if (t) t.result = 'push'; return; }
      var right = s.call === st.res;
      s.result = right ? 'right' : 'wrong'; if (t) { t.result = s.result; t.total = total; }
      if (right) { var g = s.dd ? 2 : 1; s.tokens += g; s.gain += g; s.correct++; s.streak++; s.best = Math.max(s.best, s.streak); s.lastRight = st.round; }
      else { s.streak = 0; if (s.dd && s.tokens > 0) { s.tokens--; s.gain--; } }
    });
    st.seats.forEach(function (s) {
      if (s.back != null && st.res !== 'PUSH' && st.seats[s.back].call === st.res) { s.tokens++; s.gain++; log(st, s.name + ' backed ' + nameOf(st, s.back) + ' and earns 1 token.'); }
    });
    st.seats.forEach(function (s) {
      if (s.result === 'wrong' && s.power === 'P05' && !s.used && s.tokens <= 1) s.cover = 'ask';
    });
    if (st.free && S.Learn) S.Learn.onRound(st);
    learnRound(st);
    adaptRound(st);
    st.phase = 'cover';
  }

  function endRound(st) {
    var reach = st.seats.filter(function (s) { return s.tokens >= 3; });
    st.rounds.push({ r: st.round, total: st.total, price: st.price, res: st.res, table: st.table.slice(),
      seats: st.seats.map(function (s) { return { name: s.name, card: s.card, call: s.call, result: s.result, tokens: s.tokens, gain: s.gain, used: s.usedRound === st.round ? s.usedAs : null }; }) });
    st.seats.forEach(function (s) { s.ready = s.type === 'cpu'; });
    if (reach.length) {
      var rank = C.ranking(st);
      st.winner = rank[0];
      log(st, nameOf(st, st.winner) + ' wins with ' + st.seats[st.winner].tokens + ' tokens.', 'win');
    }
    st.phase = 'scored';
  }

  C.ranking = function (st) {
    return st.seats.map(function (s, i) { return i; }).sort(function (a, b) {
      var A = st.seats[a], B = st.seats[b];
      return (B.tokens - A.tokens) || (B.correct - A.correct) || ((A.errN ? A.errSum / A.errN : 99) - (B.errN ? B.errSum / B.errN : 99)) || (B.best - A.best) || (B.lastRight - A.lastRight) || (a - b);
    });
  };

  /* ---------- learning signals for computer players ---------- */
  function learnRound(st) {
    st.seats.forEach(function (s) {
      if (!s.agent || st.res === 'PUSH') return;
      var L = st.learn[s.agent], t = s.track[s.track.length - 1], right = s.result === 'right';
      if (!t) return;
      if (s.dd) L.dd[right ? 0 : 1]++;
      if (t.followed) L.herd[right ? 0 : 1]++;
      if (t.major && t.call !== t.major) L.contra[right ? 0 : 1]++;
      if (t.info) L.info[right ? 0 : 1]++;
    });
    // read honesty of every talker
    st.seats.forEach(function (s) {
      if (!s.talk || s.talk === 'quiet' || !s.call) return;
      var honest = (s.talk === 'up') === (s.call === 'BUY');
      st.seats.forEach(function (q) {
        if (!q.agent || q === s) return;
        var h = st.learn[q.agent].honest[s.name] || (st.learn[q.agent].honest[s.name] = [0, 0]);
        h[honest ? 0 : 1]++;
      });
    });
  }

  /* computer players adjust within the game, after every round */
  function adaptRound(st) {
    st.adapt = [];
    if (st.res === 'PUSH') return;
    st.seats.forEach(function (s) {
      if (!s.agent || !s.brain) return;
      var b = s.brain, t = s.track[s.track.length - 1], right = s.result === 'right';
      st.seats.forEach(function (h) {
        if (h.type === 'cpu' || !h.talk || h.talk === 'quiet' || !h.call) return;
        var honest = (h.talk === 'up') === (h.call === 'BUY');
        var r = b.reads[h.name] || (b.reads[h.name] = { talk: 0.6, talkN: 0, quoteBias: 0, quoteN: 0, aggr: .5, aggrN: 0 });
        var before = r.talk; r.talk = Math.round((r.talk * 0.7 + (honest ? 1 : 0) * 0.3) * 100) / 100;
        if (Math.abs(r.talk - before) >= 0.08) st.adapt.push(s.name + (honest ? ' trusts ' : ' trusts less ') + (h.name === 'You' ? 'your' : h.name + '\'s') + ' table talk (' + Math.round(before * 100) + '% → ' + Math.round(r.talk * 100) + '%).');
      });
      if (s.dd && !right) { b.t.risk = Math.max(0.05, b.t.risk - 0.06); st.adapt.push(s.name + ' lost on Double Down and is taking less risk.'); }
      if (t && t.followed && !right) { b.t.herd = Math.max(0.05, b.t.herd - 0.06); st.adapt.push(s.name + ' followed the crowd and lost; trusting its own estimate more.'); }
      if (t && t.followed && right) b.t.herd = Math.min(0.95, b.t.herd + 0.03);
      if (t && t.lean && t.lean !== t.call && !right) { b.t.discipline = Math.min(0.95, b.t.discipline + 0.05); st.adapt.push(s.name + ' went against its numbers and lost; sticking closer to them now.'); }
    });
  }

  C.learning = function (st) {
    var out = {};
    st.seats.forEach(function (s) {
      if (!s.agent) return;
      var L = st.learn[s.agent], d = {}, notes = [];
      if (L.dd[0] + L.dd[1]) { d.risk = (L.dd[0] - L.dd[1] * 1.5) * 0.5; notes.push(L.dd[1] > L.dd[0] ? 'Double Down cost tokens.' : 'Double Down paid off.'); }
      if (L.herd[0] + L.herd[1]) { d.herd = (L.herd[0] - L.herd[1]) * 0.5; notes.push(L.herd[1] > L.herd[0] ? 'Following the crowd went wrong.' : 'Following the crowd worked.'); }
      if (L.contra[0] + L.contra[1] >= 2) d.herd = (d.herd || 0) - (L.contra[0] - L.contra[1]) * 0.3;
      if (L.info[0] + L.info[1]) d.info = (L.info[0] - L.info[1]) * 0.4;
      var acc = s.correct / Math.max(1, st.round);
      d.discipline = acc > 0.6 ? 0.3 : acc < 0.4 ? 0.4 : 0;
      if (acc < 0.4) notes.push('Too many wrong calls; sticking closer to the estimate.');
      var reads = {};
      var base = s.brain.readsStart || s.brain.reads || {};
      Object.keys(L.honest).forEach(function (who) {
        var h = L.honest[who], r = S.clone(base[who] || { talk: 0.6, talkN: 0, quoteBias: 0, quoteN: 0, aggr: .5, aggrN: 0 });
        var rate = h[0] / (h[0] + h[1]);
        r.talk = S.round1((r.talk * Math.min(r.talkN, 20) + rate * (h[0] + h[1])) / (Math.min(r.talkN, 20) + h[0] + h[1]) * 100) / 100;
        r.talkN += h[0] + h[1];
        reads[who] = r;
        var human = st.seats.filter(function (q) { return q.name === who && q.type !== 'cpu'; })[0];
        if (human && h[0] + h[1] >= 2) notes.push(rate < 0.5 ? 'Now trusts ' + who + '\'s table talk less.' : 'Finds ' + who + '\'s table talk reliable.');
      });
      out[s.agent] = { deltas: d, notes: notes, won: st.winner === s.i, reads: reads };
    });
    return out;
  };

  /* ---------- computer decisions ---------- */
  function cpuAct(st, i) {
    var s = st.seats[i], b = s.brain, t = b.t, ph = st.phase, E = C.est(st, i), e = E.e;
    if (ph === 'info') {
      var opts = infoOptions(st, i);
      var want = st.mode === 'lite' ? (Math.random() < 0.25 + t.info * 0.5 || st.round >= 3) : (Math.random() < 0.35 + t.info * 0.55 || st.round >= 2);
      if (opts.length && want) {
        var id = st.mode === 'lite' ? (Math.random() < 0.6 ? 'P02' : S.pick(['P01', 'P03'])) : opts[0];
        var tg = id === 'P01' ? S.pick(st.seats.filter(function (q, j) { return j !== i; }).map(function (q) { return q.i; }))
          : S.pick([0, 1, 2].filter(function (j) { return !st.tableUp[j] && !s.known.some(function (k) { return k.k === 't' && k.j === j; }); }));
        if (tg != null && applyInfo(st, i, id, tg)) { s.infoDone = true; st.infoPos++; return; }
      }
      s.infoDone = true; st.infoPos++; return;
    }
    if (ph === 'talk') {
      var lean = e > st.price + 1.5 ? 'up' : e < st.price - 1.5 ? 'down' : 'quiet';
      if (Math.random() < t.bluff * 0.45) lean = lean === 'up' ? 'down' : lean === 'down' ? 'up' : S.pick(['up', 'down']);
      if (s.method && S.Learn) lean = S.Learn.casTalk(st, i);
      s.talk = lean; s.talkLine = talkLine(lean, t); return;
    }
    if (ph === 'announce') {
      s.announced = true;
      var edge = Math.abs(e - st.price);
      if (s.power === 'P07' && s.tokens >= 1 && (s.method && S.Learn ? S.Learn.casDD(st, i) : edge > 7 - t.risk * 5.5)) { s.dd = true; s.used = true; s.usedAs = 'P07'; s.usedRound = st.round; log(st, s.name + ' announces DOUBLE DOWN.', 'power'); }
      if (s.power === 'P08' && Math.random() < 0.35 + (st.round > 2 ? 0.4 : 0)) {
        var cands = st.seats.filter(function (q, j) { return j !== i && q.talk && q.talk !== 'quiet' && ((q.talk === 'up') === (e > st.price)); });
        var tgt = cands.length ? S.pick(cands).i : S.pick(st.seats.filter(function (q, j) { return j !== i; })).i;
        s.back = tgt; s.used = true; s.usedAs = 'P08'; s.usedRound = st.round; log(st, s.name + ' backs ' + nameOf(st, tgt) + '.', 'power');
      }
      st.annPos++; return;
    }
    if (ph === 'calls') {
      if (canCallLast(st, i) && Math.abs(e - st.price) < 5 && Math.random() < 0.7) {
        s.cl = true; s.used = true; s.usedAs = 'P04'; s.usedRound = st.round; st.deferred.push(i); log(st, s.name + ' used CALL LAST and passes the turn.', 'power');
        st.callPos++; return;
      }
      var c = cpuCall(st, i); recordCall(st, i, c); log(st, s.name + ' calls ' + c + '.', 'call'); st.callPos++; return;
    }
    if (ph === 'calllast') { var c2 = cpuCall(st, i); recordCall(st, i, c2); log(st, s.name + ' calls last: ' + c2 + '.', 'call'); st.defPos++; return; }
    if (ph === 'reveal1') {
      var flip = (e > st.price ? 'BUY' : 'SELL') !== s.call && Math.abs(e - st.price) > 1 + (1 - t.discipline) * 2;
      s.stop = flip ? 'flip' : 'keep';
      if (flip) { s.call = s.call === 'BUY' ? 'SELL' : 'BUY'; s.flip = true; s.used = true; s.usedAs = 'P06'; s.usedRound = st.round; log(st, s.name + ' uses STOP-LOSS and flips to ' + s.call + '.', 'power'); }
      return;
    }
    if (ph === 'cover') { coverUse(st, i, true); return; }
  }

  function talkLine(lean, t) {
    var L = { up: ['I\'m leaning higher.', 'Feels like a big total.', 'Plenty of high cards out there.', 'I\'d buy this.'],
      down: ['Looks low to me.', 'I\'m leaning lower.', 'Not much value on the table.', 'I\'d sell this.'],
      quiet: ['Hard to say.', 'No strong view.', 'Coin flip from here.', 'I\'ll keep my thoughts.'] };
    return S.pick(L[lean]);
  }

  function cpuCall(st, i) {
    var s = st.seats[i], b = s.brain, t = b.t, e = C.est(st, i).e;
    if (s.method && S.Learn) return S.Learn.casCall(st, i);
    st.seats.forEach(function (q, j) {
      if (j === i || !q.talk || q.talk === 'quiet') return;
      var trust = q.type === 'cpu' ? 0.3 : (S.readOf(b, q.name).talk - 0.5) * 2 * 1.6;
      e += trust * (q.talk === 'up' ? 1 : -1);
    });
    var hf = (t.herd - 0.5) * 2;
    st.seats.forEach(function (q, j) { if (j !== i && q.call) e += hf * 1.1 * (q.call === 'BUY' ? 1 : -1); });
    e += S.gauss() * b.noise * (1.2 - t.discipline * 0.6);
    return e > st.price ? 'BUY' : e < st.price ? 'SELL' : S.pick(['BUY', 'SELL']);
  }

  function coverUse(st, i, use) {
    var s = st.seats[i];
    if (use) { s.tokens = Math.min(2, s.tokens + 1); s.gain++; s.used = true; s.usedAs = 'P05'; s.usedRound = st.round; s.cover = 'used'; log(st, s.name + ' uses COVER and takes 1 token.', 'power'); }
    else s.cover = 'no';
  }

  /* ---------- public API ---------- */
  C.waiting = function (st) { return st.phase === 'over' ? [] : needs(st); };

  C.step = function (st) {
    if (st.phase === 'over') return 'over';
    var w = needs(st);
    if (st.phase === 'over') return 'over';
    var cpu = w.filter(function (i) { return st.seats[i].type === 'cpu'; });
    if (cpu.length) { cpuAct(st, cpu[0]); st.version++; return 'cpu'; }
    return 'wait';
  };

  C.act = function (st, i, a) {
    var s = st.seats[i]; if (!s || st.phase === 'over') return false;
    if (a.t === 'setpow') return setPower(st, i, a.id);
    var w = needs(st); if (w.indexOf(i) < 0) return false;
    var ph = st.phase, ok = false;
    if (ph === 'info') {
      if (a.t === 'info') ok = infoOptions(st, i).indexOf(a.id) >= 0 && applyInfo(st, i, a.id, a.target);
      else if (a.t === 'pass') ok = true;
      if (ok) { s.infoDone = true; st.infoPos++; }
    } else if (ph === 'talk' && a.t === 'talk' && /^(up|down|quiet)$/.test(a.v)) {
      s.talk = a.v; s.talkLine = a.v === 'up' ? 'I\'m leaning higher.' : a.v === 'down' ? 'I\'m leaning lower.' : 'Staying quiet.'; ok = true;
    } else if (ph === 'announce' && a.t === 'announce') {
      if (a.dd && s.power === 'P07' && s.tokens >= 1 && !s.used) { s.dd = true; s.used = true; s.usedAs = 'P07'; s.usedRound = st.round; log(st, s.name + ' announces DOUBLE DOWN.', 'power'); }
      if (a.back != null && a.back !== i && s.power === 'P08' && !s.used && st.seats[a.back]) { s.back = a.back; s.used = true; s.usedAs = 'P08'; s.usedRound = st.round; log(st, s.name + ' backs ' + nameOf(st, a.back) + '.', 'power'); }
      s.announced = true; st.annPos++; ok = true;
    } else if (ph === 'calls' && a.t === 'call') {
      if (a.v === 'CL') { if (canCallLast(st, i)) { s.cl = true; s.used = true; s.usedAs = 'P04'; s.usedRound = st.round; st.deferred.push(i); log(st, s.name + ' used CALL LAST and passes the turn.', 'power'); st.callPos++; ok = true; } }
      else if (a.v === 'BUY' || a.v === 'SELL') { recordCall(st, i, a.v); log(st, s.name + ' calls ' + a.v + '.', 'call'); st.callPos++; ok = true; }
    } else if (ph === 'calllast' && a.t === 'call' && (a.v === 'BUY' || a.v === 'SELL')) {
      recordCall(st, i, a.v); log(st, s.name + ' calls last: ' + a.v + '.', 'call'); st.defPos++; ok = true;
    } else if (ph === 'reveal1' && a.t === 'stop') {
      s.stop = a.flip ? 'flip' : 'keep';
      if (a.flip) { s.call = s.call === 'BUY' ? 'SELL' : 'BUY'; s.flip = true; s.used = true; s.usedAs = 'P06'; s.usedRound = st.round; var tr = s.track[s.track.length - 1]; if (tr) tr.flip = true; log(st, s.name + ' uses STOP-LOSS and flips to ' + s.call + '.', 'power'); }
      ok = true;
    } else if (ph === 'cover' && a.t === 'cover') { coverUse(st, i, !!a.use); ok = true; }
    else if (ph === 'scored' && a.t === 'ready') { s.ready = true; ok = true; }
    if (ok) st.version++;
    return ok;
  };

  function setPower(st, i, id) {
    var s = st.seats[i];
    if (!st.free || !S.POW[id] || s.type === 'cpu') return false;
    if (s.power === id && !s.used) return false;
    s.power = id; s.used = false; s.usedAs = null; s.switches++;
    log(st, s.name + ' switched power to ' + S.POW[id].cas + ' (Free Mode).', 'power');
    st.seats.forEach(function (q, j) {
      if (j === i || q.power !== id || q.used) return;
      var held = st.seats.map(function (x) { return x.power; });
      var free = Object.keys(S.POW).filter(function (k) { return held.indexOf(k) < 0; });
      if (!free.length) return;
      q.power = S.pick(free); log(st, q.name + ' held ' + S.POW[id].cas + ' too, so they were dealt ' + S.POW[q.power].cas + '.', 'power');
    });
    if (st.phase === 'info' && st.order[st.infoPos] !== i) { /* new info power acts next round */ }
    st.version++;
    return true;
  }

  /* What one seat may see */
  C.view = function (st, me) {
    var need = C.waiting(st);
    var v = S.clone(st);
    var revealPriv = st.privUp, revealAll = st.tableShown || st.phase === 'over';
    v.seats.forEach(function (s, j) {
      delete s.brain;
      if (j !== me) {
        if (!revealPriv) {
          var mine = st.seats[me] && st.seats[me].known.filter(function (k) { return k.k === 'p' && k.i === j; })[0];
          s.card = mine ? s.card : null;
        }
        s.known = []; if (!st.privUp) { delete s.snap; delete s.mp; }
        if (!(st.free || s.used || st.phase === 'over')) s.power = null;
        s.track = st.phase === 'over' ? s.track : [];
      }
    });
    if (!revealAll) v.table = st.table.map(function (c, j) {
      if (st.tableUp[j]) return c;
      var k = st.seats[me] && st.seats[me].known.filter(function (q) { return q.k === 't' && q.j === j; })[0];
      return k ? c : null;
    });
    delete v.learn;
    if (v.lrn) { var lr = {}; lr[me] = st.lrn[me] || []; v.lrn = lr; }
    v.me = me;
    v.need = need;
    return v;
  };

  C.PRICE = PRICE;
  C.LITE_MENU = LITE_MENU;
  S.Casual = C;
})();
