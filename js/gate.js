/* SPREAD — daily entry code for the browser version (GitHub Pages only; the Android app is never gated).
   The code changes every day at midnight India time (IST). The facilitator sees today's and tomorrow's
   code in the Android app's back room (tap the SPREAD logo 7 times on the home screen).
   A device that entered keeps playing; a new device needs the code of the day it joins. */
(function () {
  'use strict';
  var SALT = 'spr✦ula|ct|', KEY = 'spread.gate2';
  function h53(str) { /* cyrb53 */
    var h1 = 0xdeadbeef ^ 0x5eed, h2 = 0x41c6ce57 ^ 0x5eed;
    for (var i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  function istDay(offsetDays) { var d = new Date(Date.now() + 5.5 * 3600e3 + (offsetDays || 0) * 864e5); return d.toISOString().slice(0, 10); }
  function codeFor(day) { var n = h53(SALT + day) % 10000; return 'ULA-' + ('000' + n).slice(-4); }
  function norm(s) { s = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^\d{4}$/.test(s) ? 'ULA' + s : s; }
  window.SPREAD_GATE = { today: function () { return codeFor(istDay(0)); }, tomorrow: function () { return codeFor(istDay(1)); }, day: function () { return istDay(0); } };

  if (!/github\.io$/i.test(location.hostname)) return;
  try { if (localStorage.getItem(KEY) === 'in') return; } catch (e) {}
  var css = '#gate{position:fixed;inset:0;z-index:9999;background:#1f2ee8;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Rubik,system-ui,sans-serif}' +
    '#gate .gb{width:100%;max-width:360px;background:#f4efe6;color:#151515;border:2.5px solid #151515;border-radius:18px;padding:22px;box-shadow:5px 5px 0 #151515}' +
    '#gate h1{font-family:Anton,Impact,sans-serif;font-weight:400;font-size:46px;margin:0;line-height:1}#gate h1 i{font-style:normal;color:#ff5a2b}' +
    '#gate p{margin:8px 0 14px;font-size:14px}#gate input{width:100%;box-sizing:border-box;font:700 20px Rubik,system-ui;letter-spacing:3px;text-transform:uppercase;text-align:center;padding:12px;border:2.5px solid #151515;border-radius:12px;background:#fff}' +
    '#gate button{width:100%;margin-top:10px;padding:13px;border:2.5px solid #151515;border-radius:12px;background:#dcff37;font:700 15px Rubik,system-ui;letter-spacing:.6px;cursor:pointer;box-shadow:3px 3px 0 #151515}' +
    '#gate .ge{color:#e5383b;font-size:13px;font-weight:700;min-height:18px;margin-top:8px;text-align:center}#gate small{display:block;margin-top:12px;font-size:11px;color:#6b6b6b;text-align:center}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var g = document.createElement('div'); g.id = 'gate';
  g.innerHTML = '<form class="gb" autocomplete="off"><h1>SPREAD<i>✦</i></h1><p>Enter today\'s entry code from your facilitator to play.</p>' +
    '<input id="gatein" type="text" maxlength="24" placeholder="ULA-0000" aria-label="Entry code"><button type="submit">ENTER ▸</button><div class="ge" id="gateer"></div>' +
    '<small>The code changes every day · Union Learning Academy – Corporate &amp; Treasury</small></form>';
  function mount() { document.body.appendChild(g); var i = document.getElementById('gatein'); if (i) i.focus(); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  g.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = norm(document.getElementById('gatein').value);
    if (!v) return;
    if (v === norm(codeFor(istDay(0)))) { try { localStorage.setItem(KEY, 'in'); } catch (x) {} g.remove(); }
    else { document.getElementById('gateer').textContent = 'That is not today\'s code. Ask your facilitator.'; document.getElementById('gatein').select(); }
  });
})();
