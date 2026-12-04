/* SPREAD — core helpers, storage, estimate, learning computer players */
(function () {
  'use strict';
  var S = window.SPREAD = window.SPREAD || {};

  S.NUMS = [-10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20];
  S.DECK_SUM = 130;
  S.rnd = Math.random;
  S.pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  S.shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  S.clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  S.round1 = function (x) { return Math.round(x * 10) / 10; };
  S.gauss = function () { var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  S.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  S.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  S.cardImg = function (v) { return 'assets/cards/' + (S.bearBull && (v === -10 || v === 20) ? 'plus_' : '') + (v === -10 ? 'NM10' : 'N' + v) + '.webp'; };
  S.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* Estimate guide: known sum S over k known cards, C cards count */
  S.estimate = function (knownVals, C) {
    var k = knownVals.length, s = 0;
    knownVals.forEach(function (v) { s += v; });
    if (k >= 17) return s;
    return s + (C - k) * (S.DECK_SUM - s) / (17 - k);
  };

  /* ---------- storage ---------- */
  var KEY = 'spread.v1.';
  S.load = function (k, d) { try { var v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  S.save = function (k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} };

  /* ---------- computer players: individual learning agents ---------- */
  var BASE = [
    { id: 'nova', name: 'Nova', title: 'The Analyst', color: '#1f2ee8', bio: 'Calm and numerical. Pays for information early and trusts the estimate guide.',
      t: { aggression: .45, risk: .35, herd: .40, bluff: .15, info: .85, discipline: .85, spread: .35 } },
    { id: 'rex', name: 'Rex', title: 'The Bull', color: '#ff5a2b', bio: 'Loves size and leverage. Trades often and reaches for Double Down.',
      t: { aggression: .85, risk: .85, herd: .50, bluff: .35, info: .35, discipline: .45, spread: .25 } },
    { id: 'mira', name: 'Mira', title: 'The Contrarian', color: '#7b2cbf', bio: 'Leans against the crowd. When the table agrees, she gets suspicious.',
      t: { aggression: .55, risk: .55, herd: .12, bluff: .30, info: .55, discipline: .60, spread: .45 } },
    { id: 'kit', name: 'Kit', title: 'The Herder', color: '#0a9396', bio: 'Reads the room more than the cards. Follows strong market moves.',
      t: { aggression: .45, risk: .40, herd: .88, bluff: .10, info: .40, discipline: .40, spread: .50 } },
    { id: 'zed', name: 'Zed', title: 'The Bluffer', color: '#bb3e03', bio: 'Says one thing, does another. Wide quotes and misleading table talk.',
      t: { aggression: .60, risk: .60, herd: .45, bluff: .85, info: .50, discipline: .55, spread: .80 } },
    { id: 'pip', name: 'Pip', title: 'The Rookie', color: '#2b9348', bio: 'New to the desk. Makes mistakes early but learns fastest of all.',
      t: { aggression: .50, risk: .50, herd: .55, bluff: .20, info: .50, discipline: .30, spread: .55 }, rookie: true }
  ];
  var TRAIT_LABEL = { aggression: 'Aggression', risk: 'Risk appetite', herd: 'Follows the crowd', bluff: 'Bluffing', info: 'Hunger for information', discipline: 'Discipline', spread: 'Quote width' };
  S.TRAIT_LABEL = TRAIT_LABEL;

  S.agents = function () {
    var saved = S.load('agents', null);
    if (!saved) {
      saved = {};
      BASE.forEach(function (b) {
        saved[b.id] = { id: b.id, games: 0, wins: 0, t: S.clone(b.t), start: S.clone(b.t), stats: { casual: { g: 0, w: 0 }, treasury: { g: 0, w: 0, pnl: 0 } }, reads: {}, lessons: [] };
      });
      S.save('agents', saved);
    }
    return saved;
  };
  S.agentBase = function (id) { return BASE.filter(function (b) { return b.id === id; })[0]; };
  S.agentList = function () { return BASE.map(function (b) { return b.id; }); };
  S.agentProfile = function (id) {
    var all = S.agents(), a = all[id], b = S.agentBase(id);
    return { id: id, name: b.name, title: b.title, color: b.color, bio: b.bio, rookie: !!b.rookie, games: a.games, wins: a.wins, t: a.t, start: a.start, stats: a.stats, reads: a.reads, lessons: a.lessons,
      noise: S.agentNoise(a, b), level: S.agentLevel(a) };
  };
  S.agentNoise = function (a, b) {
    var base = b && b.rookie ? 3.6 : 2.4;
    return Math.max(0.8, base / (1 + a.games * (b && b.rookie ? 0.22 : 0.12)));
  };
  S.agentLevel = function (a) { var g = a.games; return g < 3 ? 'Junior' : g < 8 ? 'Dealer' : g < 15 ? 'Senior dealer' : g < 30 ? 'Chief dealer' : 'Desk head'; };
  S.resetAgents = function () { S.save('agents', null); localStorage.removeItem('spread.v1.agents'); S.agents(); };

  /* Each seat of a computer player gets a live brain object */
  S.brain = function (id) {
    var p = S.agentProfile(id);
    return { id: id, t: S.clone(p.t), noise: p.noise, reads: S.clone(p.reads || {}) };
  };

  /* How much an agent trusts what a named human says at the table */
  S.readOf = function (brain, who) {
    var r = brain.reads[who];
    return r || { talk: 0.6, talkN: 0, quoteBias: 0, quoteN: 0, aggr: 0.5, aggrN: 0 };
  };

  /* Apply what each agent learned from one finished game.
     lessons: { agentId: { deltas: {trait: +/-}, notes: [..], won: bool, mode, pnl, reads: {name: {...}} } } */
  S.applyLearning = function (mode, perAgent) {
    var all = S.agents(), out = [];
    Object.keys(perAgent).forEach(function (id) {
      var a = all[id], L = perAgent[id], b = S.agentBase(id);
      if (!a) return;
      var lr = (b.rookie ? 0.10 : 0.06) / (1 + a.games * 0.03);
      var changes = [];
      Object.keys(L.deltas || {}).forEach(function (k) {
        var before = a.t[k];
        var after = S.clamp(before + S.clamp(L.deltas[k], -1.5, 1.5) * lr, 0.05, 0.95);
        if (Math.abs(after - before) >= 0.005) { a.t[k] = after; changes.push({ k: k, before: before, after: after }); }
      });
      a.games++; if (L.won) a.wins++;
      var st = a.stats[mode] || (a.stats[mode] = { g: 0, w: 0, pnl: 0 });
      st.g++; if (L.won) st.w++; if (L.pnl != null) st.pnl = (st.pnl || 0) + L.pnl;
      Object.keys(L.reads || {}).forEach(function (who) { a.reads[who] = L.reads[who]; });
      var line = null;
      if (changes.length) {
        var c = changes.sort(function (x, y) { return Math.abs(y.after - y.before) - Math.abs(x.after - x.before); })[0];
        line = b.name + ': ' + (L.notes && L.notes[0] ? L.notes[0] + ' ' : '') + TRAIT_LABEL[c.k] + ' ' + Math.round(c.before * 100) + ' → ' + Math.round(c.after * 100) + '.';
      } else if (L.notes && L.notes[0]) line = b.name + ': ' + L.notes[0];
      if (line) { a.lessons.unshift({ d: Date.now(), mode: mode, text: line }); a.lessons = a.lessons.slice(0, 12); out.push(line); }
    });
    S.save('agents', all);
    return out;
  };

  /* ---------- history ---------- */
  S.history = function () { return S.load('history', []); };
  S.addHistory = function (rec) { var h = S.history(); h.unshift(rec); S.save('history', h.slice(0, 60)); };
  S.clearHistory = function () { S.save('history', []); };
  S.profileName = function () { return S.load('name', ''); };

  /* ---------- powers ---------- */
  S.POW = {
    P01: { kit: 'Counterparty Intel', cas: 'Counterparty Intel', info: true },
    P02: { kit: 'Research Note', cas: 'Research Note', info: true },
    P03: { kit: 'Market Bulletin', cas: 'Market Bulletin', info: true },
    P04: { kit: 'Option', cas: 'Call Last' },
    P05: { kit: 'Trade Cover', cas: 'Cover' },
    P06: { kit: 'Loss Limit', cas: 'Stop-Loss' },
    P07: { kit: 'Double Down', cas: 'Double Down' },
    P08: { kit: 'Funding Desk', cas: 'Back a Player' }
  };
  S.CAS_TEXT = {
    P01: ['After the deal', 'Choose another player. They privately show you their number card.'],
    P02: ['After the deal', 'Privately look at one face-down table card.'],
    P03: ['After the deal', 'Turn one face-down table card face up for everyone. It still counts.'],
    P04: ['On your turn to call', 'Pass your turn to call. You call after everyone else, even the dealer.'],
    P05: ['After the reveal, if wrong', 'Take 1 token anyway. It can lift you to 2 tokens, never to 3.'],
    P06: ['Between the two reveals', 'Private cards are turned first. You may flip your call once.'],
    P07: ['Before the calls · hold 1+ token', 'Right: take 2 tokens. Wrong: give 1 token back.'],
    P08: ['Before the calls', 'Point at another player. If their call is right, you also earn 1 token.']
  };
  S.TRE_TEXT = {
    P01: ['Between quotes', 'Privately see one other desk\'s number card.'],
    P02: ['Between quotes', 'Privately see one face-down table card.'],
    P03: ['Between quotes', 'Turn one table card face up for everyone.'],
    P04: ['Before market close', 'Pay 5. Call HIGH or LOW against 54. A correct call earns the gap.'],
    P05: ['After reveal', 'Remove your single largest losing trade from your round score.'],
    P06: ['Before the reveal', 'Your round score cannot fall below −20.'],
    P07: ['Before market close', 'Double your round subtotal (extra capped at ±30).'],
    P08: ['During trading', 'Take 3 extra tokens to use or lend. Borrowers pay you 2 points per token.']
  };
  S.powImg = function (id, mode) { return 'assets/cards/' + (mode === 'casual' && /P0[4-8]/.test(id) ? 'plus_' + id : id) + '.webp'; };
})();
