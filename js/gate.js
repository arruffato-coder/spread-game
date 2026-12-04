/* SPREAD — entry code for the browser version (GitHub Pages only; the Android app is never gated).
   To change the code: put the SHA-256 of the new code (in CAPITALS) in HASH, and bump GATE_V so
   everyone has to enter the new code once. */
(function () {
  'use strict';
  var HASH = '9be1fc84f36747746b2641ee78a63ca1f686e22f9fae830096814c8f23f3803f';
  var GATE_V = '1', KEY = 'spread.gate';
  if (!/github\.io$/i.test(location.hostname)) return;
  try { if (localStorage.getItem(KEY) === GATE_V + ':' + HASH) return; } catch (e) {}
  var css = '#gate{position:fixed;inset:0;z-index:9999;background:#1f2ee8;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Rubik,system-ui,sans-serif}' +
    '#gate .gb{width:100%;max-width:360px;background:#f4efe6;color:#151515;border:2.5px solid #151515;border-radius:18px;padding:22px;box-shadow:5px 5px 0 #151515}' +
    '#gate h1{font-family:Anton,Impact,sans-serif;font-weight:400;font-size:46px;margin:0;line-height:1}#gate h1 i{font-style:normal;color:#ff5a2b}' +
    '#gate p{margin:8px 0 14px;font-size:14px}#gate input{width:100%;box-sizing:border-box;font:700 20px Rubik,system-ui;letter-spacing:3px;text-transform:uppercase;text-align:center;padding:12px;border:2.5px solid #151515;border-radius:12px;background:#fff}' +
    '#gate button{width:100%;margin-top:10px;padding:13px;border:2.5px solid #151515;border-radius:12px;background:#dcff37;font:700 15px Rubik,system-ui;letter-spacing:.6px;cursor:pointer;box-shadow:3px 3px 0 #151515}' +
    '#gate .ge{color:#e5383b;font-size:13px;font-weight:700;min-height:18px;margin-top:8px;text-align:center}#gate small{display:block;margin-top:12px;font-size:11px;color:#6b6b6b;text-align:center}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var g = document.createElement('div'); g.id = 'gate';
  g.innerHTML = '<form class="gb" autocomplete="off"><h1>SPREAD<i>✦</i></h1><p>Enter the entry code from your facilitator to play.</p>' +
    '<input id="gatein" type="text" inputmode="text" maxlength="24" placeholder="ENTRY CODE" aria-label="Entry code"><button type="submit">ENTER ▸</button><div class="ge" id="gateer"></div>' +
    '<small>Union Learning Academy – Corporate &amp; Treasury</small></form>';
  function mount() { document.body.appendChild(g); var i = document.getElementById('gatein'); if (i) i.focus(); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  function sha(s) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  g.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = (document.getElementById('gatein').value || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!v) return;
    sha(v).then(function (h) {
      if (h === HASH) { try { localStorage.setItem(KEY, GATE_V + ':' + HASH); } catch (x) {} g.remove(); }
      else { document.getElementById('gateer').textContent = 'That code is not right. Ask your facilitator.'; document.getElementById('gatein').select(); }
    });
  });
})();
