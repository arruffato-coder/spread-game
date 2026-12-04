/* SPREAD — online rooms. The host's phone runs the game; others join with a room code (PeerJS / WebRTC). */
(function () {
  'use strict';
  var S = window.SPREAD;
  var N = {};
  function opts2() { return Object.assign({ debug: 0 }, window.SPREAD_PEER || {}); }
  var PREFIX = 'spread-room-';
  function code() { var c = '', a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; for (var i = 0; i < 5; i++) c += a[Math.floor(Math.random() * a.length)]; return c; }

  /* ---------- host ---------- */
  N.host = function (opts) {
    var room = { code: code(), peers: {}, players: [], onChange: opts.onChange || function () {}, onAct: opts.onAct || function () {}, onLeave: opts.onLeave || function () {}, open: false, error: null };
    var peer = new Peer(PREFIX + room.code, opts2());
    room.peer = peer; room.seen = {};
    room.hb = setInterval(function () {
      var now = Date.now();
      Object.keys(room.peers).forEach(function (id) { if (room.seen[id] && now - room.seen[id] > 20000) { try { room.peers[id].close(); } catch (e) {} drop(id); } });
    }, 4000);
    peer.on('open', function () { room.open = true; room.onChange(); });
    peer.on('error', function (e) {
      if (e.type === 'unavailable-id') { room.code = code(); peer.destroy(); var r2 = N.host(opts); Object.assign(room, r2); return; }
      room.error = e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'No connection to the room server. Check the internet connection.' : 'Room error: ' + e.type;
      room.onChange();
    });
    peer.on('connection', function (conn) {
      conn.on('data', function (d) {
        if (!d || typeof d !== 'object') return;
        room.seen[conn.peer] = Date.now();
        if (d.t === 'ping') return;
        if (d.t === 'join') {
          if (room.started) { conn.send({ t: 'error', msg: 'This game has already started.' }); return; }
          if (room.players.length >= (room.max || 6)) { conn.send({ t: 'error', msg: 'The room is full.' }); return; }
          var name = String(d.name || 'Player').slice(0, 14).trim() || 'Player', base = name, k = 2;
          while (room.players.some(function (p) { return p.name === name; }) || name === room.hostName) name = base + ' ' + k++;
          room.peers[conn.peer] = conn; room.seen[conn.peer] = Date.now();
          room.players.push({ id: conn.peer, name: name });
          conn.send({ t: 'welcome', name: name, code: room.code });
          N.broadcastLobby(room); room.onChange();
        } else if (d.t === 'act') room.onAct(conn.peer, d.a);
        else if (d.t === 'leave') drop(conn.peer);
      });
      conn.on('close', function () { drop(conn.peer); });
      conn.on('error', function () { drop(conn.peer); });
    });
    function drop(id) {
      if (!room.peers[id]) return;
      delete room.peers[id];
      var p = room.players.filter(function (x) { return x.id === id; })[0];
      if (!room.started) room.players = room.players.filter(function (x) { return x.id !== id; });
      N.broadcastLobby(room);
      if (p) room.onLeave(p); room.onChange();
    }
    return room;
  };
  N.broadcastLobby = function (room) {
    var msg = { t: 'lobby', code: room.code, host: room.hostName, mode: room.modeLabel, players: room.players.map(function (p) { return p.name; }) };
    Object.keys(room.peers).forEach(function (id) { try { room.peers[id].send(msg); } catch (e) {} });
  };
  N.send = function (room, id, msg) { var c = room.peers[id]; if (c && c.open) try { c.send(msg); } catch (e) {} };
  N.closeHost = function (room) { if (!room) return; clearInterval(room.hb); Object.keys(room.peers).forEach(function (id) { try { room.peers[id].send({ t: 'closed' }); room.peers[id].close(); } catch (e) {} }); try { room.peer.destroy(); } catch (e) {} };

  /* ---------- guest ---------- */
  N.join = function (roomCode, name, h) {
    var g = { code: String(roomCode || '').toUpperCase().trim(), name: name, status: 'connecting', error: null };
    var peer = new Peer(opts2()); g.peer = peer;
    var timer = setTimeout(function () { if (g.status === 'connecting') { g.status = 'error'; g.error = 'Could not reach room ' + g.code + '. Check the code and that the host has the app open.'; h.onChange && h.onChange(); } }, 15000);
    peer.on('open', function () {
      var conn = peer.connect(PREFIX + g.code, { reliable: true }); g.conn = conn;
      conn.on('open', function () { conn.send({ t: 'join', name: name }); g.ping = setInterval(function () { try { if (conn.open) conn.send({ t: 'ping' }); } catch (e) {} }, 5000); });
      conn.on('data', function (d) {
        if (!d) return;
        if (d.t === 'welcome') { clearTimeout(timer); g.status = 'lobby'; g.name = d.name; }
        else if (d.t === 'lobby') { g.lobby = d; }
        else if (d.t === 'state') { g.status = 'game'; g.view = d.v; }
        else if (d.t === 'report') { g.report = d.r; g.status = 'over'; }
        else if (d.t === 'toast') { h.onToast && h.onToast(d.msg); }
        else if (d.t === 'error') { g.status = 'error'; g.error = d.msg; }
        else if (d.t === 'closed') { g.status = 'error'; g.error = 'The host closed the room.'; }
        h.onChange && h.onChange();
      });
      conn.on('close', function () { if (g.status !== 'over') { g.status = 'error'; g.error = g.error || 'Lost connection to the host.'; h.onChange && h.onChange(); } });
    });
    peer.on('error', function (e) {
      clearTimeout(timer); g.status = 'error';
      g.error = e.type === 'peer-unavailable' ? 'No room with code ' + g.code + '. Check the code with the host.' : e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'No connection to the room server. Check the internet connection.' : 'Connection error: ' + e.type;
      h.onChange && h.onChange();
    });
    return g;
  };
  N.act = function (g, a) { if (g.conn && g.conn.open) g.conn.send({ t: 'act', a: a }); };
  N.leave = function (g) { if (!g) return; clearInterval(g.ping); try { g.conn && g.conn.send({ t: 'leave' }); } catch (e) {} try { g.peer.destroy(); } catch (e) {} };

  S.Net = N;
})();
