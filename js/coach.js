/* SPREAD — Coach: commentary on how each player plays, styles, and where it went wrong */
(function () {
  'use strict';
  var S = window.SPREAD;
  var K = {};
  function sgn(x) { return (x > 0 ? '+' : '') + x; }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }

  /* ================= CASUAL ================= */
  K.casualRound = function (st, i) {
    var s = st.seats[i], t = s.track.filter(function (x) { return x.r === st.round; })[0];
    if (!t || st.res == null) return [];
    var out = [], total = st.total, res = st.res;
    var estSide = t.lean, right = t.result === 'right';
    if (res === 'PUSH') return ['The total landed exactly on ' + st.price + '. Nobody scores, whatever they called.'];
    if (t.flip) out.push('You used Stop-Loss and flipped to ' + s.call + ' after the private cards came up. ' + (right ? 'That saved the round.' : 'The table cards still went the other way.'));
    if (estSide && estSide === t.call) {
      out.push(right ? 'Good call: your estimate (' + t.est + ') pointed ' + t.call + ' and you followed it. The total was ' + total + '.'
        : 'Right decision, wrong result. Your estimate (' + t.est + ') said ' + t.call + ', but the unseen cards came in ' + (total > st.price ? 'high' : 'low') + ' (total ' + total + '). Keep making that call.');
    } else if (estSide && estSide !== t.call) {
      var why = t.followed ? 'after ' + (t.call === 'BUY' ? t.buys : t.sells) + ' ' + t.call + ' call' + ((t.call === 'BUY' ? t.buys : t.sells) === 1 ? '' : 's') + ' before yours' : 'against your own numbers';
      out.push(right ? 'You called ' + t.call + ' ' + why + ' and it worked, but your estimate (' + t.est + ') said ' + estSide + '. That was luck more than edge.'
        : 'You went ' + t.call + ' ' + why + '. Your own estimate (' + t.est + ') said ' + estSide + ', and it was right: total ' + total + '.');
    }
    if (t.dd) out.push(t.edge < 3 ? 'Double Down on an edge of only ' + t.edge + ' is close to a coin flip with leverage.' : 'Double Down with a ' + t.edge + '-point edge was a reasonable bet.');
    if (t.cl) out.push('Call Last let you hear every call first.');
    if (t.info) out.push('You used ' + S.POW[t.info].cas + ' this round, so your estimate drew on an extra card' + (t.info === 'P03' ? ' (and so did everyone else\'s).' : '.'));
    if (t.talk && t.talk !== 'quiet' && ((t.talk === 'up') !== (t.call === 'BUY'))) out.push('Your table talk pointed the other way from your call. The computer players notice bluffs over time.');
    return out;
  };

  K.casualReport = function (st, i) {
    var s = st.seats[i], tr = s.track, n = tr.length;
    var withEst = tr.filter(function (t) { return t.lean && t.lean === t.call; }).length;
    var lean = tr.filter(function (t) { return t.lean; }).length;
    var followed = tr.filter(function (t) { return t.followed; });
    var hadMajor = tr.filter(function (t) { return t.major; }), contra = hadMajor.filter(function (t) { return t.call !== t.major; });
    var talks = tr.filter(function (t) { return t.talk && t.talk !== 'quiet'; }), bluffs = talks.filter(function (t) { return (t.talk === 'up') !== (t.call === 'BUY'); });
    var dds = tr.filter(function (t) { return t.dd; }), thinDD = dds.filter(function (t) { return t.edge < 3; });
    var right = tr.filter(function (t) { return t.result === 'right'; }).length, decided = tr.filter(function (t) { return t.result && t.result !== 'push'; }).length;
    var style;
    if (thinDD.length >= 1 && dds.length >= 1 && thinDD.length === dds.length) style = ['The Gambler', 'You reached for leverage without a clear edge.'];
    else if (followed.length >= 2 || (n >= 3 && followed.length / n >= 0.3)) style = ['The Herder', 'You often followed the calls before yours, even when your estimate disagreed.'];
    else if (talks.length >= 2 && bluffs.length / talks.length >= 0.5) style = ['The Bluffer', 'Your table talk often pointed away from your real call.'];
    else if (hadMajor.length >= 2 && contra.length / hadMajor.length >= 0.6) style = ['The Contrarian', 'You regularly called against the table.'];
    else if (lean && withEst / lean >= 0.8) style = ['The Analyst', 'You trusted your estimate and stuck with it.'];
    else style = ['The Steady Hand', 'A balanced mix of estimate, table reading and caution.'];
    var mistakes = [], good = [];
    tr.forEach(function (t) {
      if (t.result === 'wrong' && t.lean && t.lean !== t.call) mistakes.push({ c: 2, t: 'Round ' + t.r + ': called ' + t.call + (t.followed ? ' following the table' : '') + ' though your estimate (' + t.est + ') said ' + t.lean + '. The total was ' + t.total + '.' });
      if (t.dd && t.edge < 3) mistakes.push({ c: t.result === 'wrong' ? 3 : 1, t: 'Round ' + t.r + ': Double Down on a ' + t.edge + '-point edge' + (t.result === 'wrong' ? ' cost a token.' : ' paid, but it was a thin bet.') });
      if (t.result === 'right' && t.lean === t.call && t.edge < 2) good.push('Round ' + t.r + ': held your nerve on a close call (' + t.est + ' vs ' + t.price + ') and it came good.');
      if (t.result === 'wrong' && t.lean === t.call) good.push('Round ' + t.r + ': followed your estimate (' + t.est + '); the hidden cards beat you, but the decision was sound.');
    });
    if (st.mode === 'plus' && !s.used && s.power && st.phase === 'over') mistakes.push({ c: 1, t: 'You finished without using ' + S.POW[s.power].cas + '. Powers left in the hand earn nothing.' });
    if (st.mode === 'lite' && s.boost && st.phase === 'over') mistakes.push({ c: 1, t: 'You never used your information boost. Information is worth most in early rounds.' });
    mistakes.sort(function (a, b) { return b.c - a.c; });
    var stats = [
      ['Correct calls', right + ' / ' + decided],
      ['Calls that followed your estimate', withEst + ' / ' + lean],
      ['Followed the table against your estimate', followed.length],
      ['Table talk that matched your call', talks.length ? (talks.length - bluffs.length) + ' / ' + talks.length : '—'],
      ['Average call position', n ? S.round1(tr.reduce(function (a, t) { return a + t.pos; }, 0) / n) + ' of ' + st.n : '—']
    ];
    return { name: s.name, style: style, stats: stats, mistakes: mistakes.map(function (m) { return m.t; }).slice(0, 6), good: good.slice(0, 3) };
  };

  /* ================= TREASURY ================= */
  function tradesOf(st, i) {
    var out = [];
    st.history.forEach(function (h) {
      h.trades.forEach(function (t) {
        if (t.buyer !== i && t.seller !== i) return;
        var buy = t.buyer === i, p = buy ? t.pnlB : t.pnlS, est = buy ? t.estB : t.estS, cp = buy ? t.seller : t.buyer, cpEst = buy ? t.estS : t.estB;
        out.push({ r: h.r, idx: t.idx, buy: buy, price: t.price, pnl: p, est: est, cp: cp, cpEst: cpEst, settle: h.settle, maker: t.maker === i, fast: t.fast });
      });
    });
    return out;
  }

  K.treasuryRound = function (st, i) {
    var h = st.history[st.history.length - 1]; if (!h) return [];
    var b = h.seats[i].b, out = [], X = h.settle;
    var tr = tradesOf({ history: [h] }, i);
    out.push('Settlement ' + X + '. Your round: ' + sgn(b.final) + ' (trades ' + sgn(b.raw) + (b.cv ? ', Closing View +5' : '') + ').');
    if (tr.length) {
      var best = tr.slice().sort(function (a, c) { return c.pnl - a.pnl; })[0], worst = tr.slice().sort(function (a, c) { return a.pnl - c.pnl; })[0];
      if (best.pnl > 0) out.push('Best trade: ' + (best.buy ? 'bought from ' : 'sold to ') + st.seats[best.cp].name + ' at ' + best.price + ' (' + sgn(best.pnl) + ').');
      if (worst.pnl < 0) out.push('Worst trade: ' + (worst.buy ? 'bought from ' : 'sold to ') + st.seats[worst.cp].name + ' at ' + worst.price + ' (' + sgn(worst.pnl) + '). ' + whyTrade(worst));
    } else out.push('You did not trade this round. Passing is fine, but a two-way quote near your estimate usually earns the spread.');
    if (b.err > 6) out.push('Closing View was ' + b.err + ' away from settlement (' + b.view + ' vs ' + X + ').');
    if (b.dry != null && b.dry < 4) out.push('You ran out of tokens in lap 1, so you could not use anything you learned later.');
    return out;
  };

  function whyTrade(t) {
    if (t.buy && t.price > t.est + 1) return 'You paid ' + S.round1(t.price - t.est) + ' over your own estimate (' + t.est + ').';
    if (!t.buy && t.price < t.est - 1) return 'You sold ' + S.round1(t.est - t.price) + ' under your own estimate (' + t.est + ').';
    if (t.maker && Math.abs(t.cpEst - t.settle) + 1 < Math.abs(t.est - t.settle)) return 'Your quote was picked off by a better-informed desk (their estimate ' + t.cpEst + ', yours ' + t.est + ').';
    return 'The trade matched your estimate (' + t.est + '); the hidden cards moved against you.';
  }

  K.treasuryReport = function (st, i) {
    var s = st.seats[i], tr = tradesOf(st, i), q = s.quotes, R = st.history.length || 1;
    var maker = tr.filter(function (t) { return t.maker; }), taker = tr.filter(function (t) { return !t.maker; });
    var mPnl = maker.reduce(function (a, t) { return a + t.pnl; }, 0), tPnl = taker.reduce(function (a, t) { return a + t.pnl; }, 0);
    var avgSpread = q.length ? S.round1(q.reduce(function (a, x) { return a + (x.ask - x.bid); }, 0) / q.length) : 0;
    var skew = q.length ? S.round1(q.reduce(function (a, x) { return a + Math.abs(x.mid - x.est); }, 0) / q.length) : 0;
    var fillRate = q.length ? pct(q.filter(function (x) { return x.fills.length; }).length, q.length) : 0;
    var maxPos = 0, dryEarly = 0, cvErr = [];
    st.history.forEach(function (h) { var b = h.seats[i].b; maxPos = Math.max(maxPos, Math.abs(b.pos)); if (b.dry != null && b.dry < 4) dryEarly++; cvErr.push(b.err); });
    var avgCv = S.round1(cvErr.reduce(function (a, b) { return a + b; }, 0) / (cvErr.length || 1));
    var perRound = tr.length / R;
    var style;
    if (perRound < 1) style = ['The Spectator', 'You traded very little. Safe, but the spread and the information edge went to others.'];
    else if (dryEarly >= Math.ceil(R / 2) && s.rawPnl < 0) style = ['The Over-trader', 'You spent tokens early and had none left when the information arrived.'];
    else if (maker.length >= tr.length * 0.6 && avgSpread <= 2.5 && tr.length >= 3) style = ['The Market Maker', 'You made two-way prices and let others trade on them.'];
    else if (taker.length >= tr.length * 0.7 && tPnl > 0) style = ['The Silent Shark', 'You waited for other desks\' mispriced quotes and pounced.'];
    else if (maxPos >= 3) style = ['The Directional Trader', 'You built a strong one-way position on your view of the total.'];
    else style = ['The Balanced Dealer', 'A mix of quoting and taking, with moderate positions.'];
    var mistakes = [];
    tr.filter(function (t) { return t.pnl < 0; }).forEach(function (t) {
      mistakes.push({ c: -t.pnl, t: 'R' + t.r + ' · ' + (t.buy ? 'bought from ' : 'sold to ') + st.seats[t.cp].name + ' at ' + t.price + ' → ' + sgn(t.pnl) + (t.fast ? ' (Fast Market ×2)' : '') + '. ' + whyTrade(t) });
    });
    q.forEach(function (x) { if (Math.abs(x.mid - x.est) > 3 && Math.abs(x.pos) < 2) mistakes.push({ c: 2, t: 'R' + x.r + ' · your quote ' + x.bid + ' / ' + x.ask + ' sat ' + S.round1(x.mid - x.est) + ' away from your own estimate (' + x.est + '), inviting the wrong trades.' }); });
    st.history.forEach(function (h) {
      var b = h.seats[i].b;
      if (b.dd && b.power < 0) mistakes.push({ c: -b.power, t: 'R' + h.r + ' · Double Down doubled a losing round (' + sgn(b.power) + ').' });
      if (b.opt && b.option < 0) mistakes.push({ c: -b.option, t: 'R' + h.r + ' · Option on ' + b.opt + ' lost its 5-point fee' + (b.option < -5 ? '' : '') + ' (settlement ' + h.settle + ').' });
      if (b.err > 8) mistakes.push({ c: 3, t: 'R' + h.r + ' · Closing View ' + b.view + ' was ' + b.err + ' away from ' + h.settle + '.' });
      if (b.dry != null && b.dry < 4) mistakes.push({ c: 3, t: 'R' + h.r + ' · out of tokens by quote ' + (b.dry + 1) + ' of 8.' });
    });
    if (!s.used) mistakes.push({ c: 2, t: 'You never used ' + S.POW[s.power].kit + '.' });
    mistakes.sort(function (a, b) { return b.c - a.c; });
    var good = [];
    tr.filter(function (t) { return t.pnl >= 5; }).sort(function (a, b) { return b.pnl - a.pnl; }).slice(0, 2).forEach(function (t) { good.push('R' + t.r + ' · ' + (t.buy ? 'bought at ' : 'sold at ') + t.price + ' (' + sgn(t.pnl) + ')' + (t.maker ? ' on your own quote.' : ' off ' + st.seats[t.cp].name + '\'s quote.')); });
    var stats = [
      ['Total score', s.score], ['Trading P&L', sgn(s.rawPnl)], ['Trades', tr.length + ' (' + maker.length + ' on your quotes, ' + taker.length + ' taking)'],
      ['P&L on your quotes / taking', sgn(mPnl) + ' / ' + sgn(tPnl)], ['Average spread quoted', avgSpread || '—'], ['Quotes that traded', q.length ? fillRate + '%' : '—'],
      ['Average quote skew from estimate', q.length ? skew : '—'], ['Largest position', maxPos], ['Average Closing View error', avgCv]
    ];
    return { name: s.name, style: style, stats: stats, mistakes: mistakes.map(function (m) { return m.t; }).slice(0, 7), good: good };
  };

  /* After-Hours Awards (one per player, 5th = runner-up) */
  K.awards = function (st) {
    var rank = st.kind === 'treasury' ? S.Treasury.ranking(st) : S.Casual.ranking(st);
    var taken = {}, out = [];
    function give(id, title, tag, scoreFn, excl) {
      var best = null, bv = 0;
      st.seats.forEach(function (s, i) { if (taken[i] || i === excl) return; var v = scoreFn(s, i); if (v > bv) { bv = v; best = i; } });
      if (best != null) { taken[best] = 1; out.push({ id: id, title: title, tag: tag, who: st.seats[best].name }); }
    }
    var runner = rank[1];
    if (st.kind === 'treasury') {
      give('A01', 'The Confidently Wrong', 'Wrong direction. Excellent presentation.', function (s) { var w = 0; st.history.forEach(function (h) { h.seats[s.i].quotes.forEach(function (q) { if ((q.mid - 54) * (h.settle - 54) < 0) w++; }); }); return w; }, runner);
      give('A02', 'The Silent Shark', 'Less commentary. More calculation.', function (s) { var w = 0; st.history.forEach(function (h) { h.trades.forEach(function (t) { if (t.taker === s.i && ((t.buyer === s.i ? t.pnlB : t.pnlS) > 0)) w++; }); }); return w; }, runner);
      give('A03', 'The Spread Monster', 'My quote includes room for an entire economy.', function (s) { return s.quotes.reduce(function (a, q) { return Math.max(a, q.ask - q.bid); }, 0); }, runner);
      give('A04', 'The U-Turn Champion', 'New information. New opinion. Same confidence.', function (s) { var u = 0, prev = null; s.quotes.forEach(function (q) { var d = q.mid > 54 ? 1 : -1; if (prev != null && d !== prev) u++; prev = d; }); return u; }, runner);
    } else {
      give('A01', 'The Confidently Wrong', 'Wrong direction. Excellent presentation.', function (s) { return s.track.filter(function (t) { return t.result === 'wrong' && t.talk && t.talk !== 'quiet' && ((t.talk === 'up') === (t.call === 'BUY')); }).length; }, runner);
      give('A02', 'The Silent Shark', 'Less commentary. More calculation.', function (s) { return s.track.filter(function (t) { return t.result === 'right' && t.talk === 'quiet'; }).length; }, runner);
      give('A03', 'The Spread Monster', 'My quote includes room for an entire economy.', function (s) { return s.track.reduce(function (a, t) { return Math.max(a, t.edge); }, 0); }, runner);
      give('A04', 'The U-Turn Champion', 'New information. New opinion. Same confidence.', function (s) { return s.track.filter(function (t) { return t.flip || (t.talk && t.talk !== 'quiet' && ((t.talk === 'up') !== (t.call === 'BUY'))); }).length; }, runner);
    }
    if (runner != null) out.push({ id: 'A05', title: 'The Almost Millionaire', tag: 'If I had taken that trade...', who: st.seats[runner].name });
    return out;
  };

  /* Full report for history */
  K.report = function (st, humans, learned) {
    var tre = st.kind === 'treasury';
    var rank = tre ? S.Treasury.ranking(st) : S.Casual.ranking(st);
    var players = st.seats.map(function (s, i) {
      var r = tre ? K.treasuryReport(st, i) : K.casualReport(st, i);
      r.type = s.type; r.agent = s.agent; r.score = tre ? s.score : s.tokens; r.rank = rank.indexOf(i) + 1;
      if (s.type === 'cpu') {
        var third = function (x) { return x.replace(/\bYour\b/g, 'Their').replace(/\byour\b/g, 'their').replace(/\bYou\b/g, 'They').replace(/\byou\b/g, 'they'); };
        r.mistakes = r.mistakes.slice(0, 2).map(third); r.good = r.good.slice(0, 1).map(third); r.style = [r.style[0], third(r.style[1])];
      }
      return r;
    });
    return {
      id: S.uid(), date: Date.now(), kind: st.kind, mode: tre ? 'Treasury' : S.Casual.modeName(st), rounds: tre ? st.rounds : st.round,
      winner: st.seats[rank[0]].name, humans: humans, players: players, awards: K.awards(st), learned: learned || [], online: !!st.online,
      log: st.log.map(function (l) { return [l.r, l.t, l.tag]; }),
      roundsData: tre ? st.history.map(function (h) { return { r: h.r, settle: h.settle, table: h.table, cards: h.cards, ev: h.ev.note || null, scores: h.seats.map(function (x) { return x.b.final; }), trades: h.trades.map(function (t) { return [t.idx, t.buyer, t.seller, t.price, t.fast ? 1 : 0, t.pnlB]; }) }; })
        : st.rounds.map(function (r) { return { r: r.r, total: r.total, price: r.price, res: r.res, seats: r.seats }; })
    };
  };

  S.Coach = K;
})();
