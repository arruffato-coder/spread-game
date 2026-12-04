/* SPREAD — app shell, screens, game driver */
(function () {
  'use strict';
  const S = window.SPREAD, esc = S.esc;
  const root = document.getElementById('app'), modal = document.getElementById('modal'), toastEl = document.getElementById('toast');
  const A = { screen: 'home', stack: [], form: {}, setup: null, G: null, report: null, hist: null, agent: null, rulesTab: 'casual', room: null, guest: null, notes: [] };
  window.SPREAD_APP = A;
  A.settings = Object.assign({ showAll: false, coach: true, theme: 'classic' }, S.load('settings', {}));
  const THEMES = [['classic', 'Classic Blue', 'B_NUMBER', '#1f2ee8'], ['orange', 'Pop Orange', 'B_POWER', '#f43f0f'], ['lime', 'Pop Lime', 'B_EVENT', '#dcff37'], ['cream', 'Comic Cream', 'B_REFERENCE', '#f4efe6']];
  function applyTheme() {
    THEMES.forEach(t => document.body.classList.remove('th-' + t[0]));
    if (A.settings.theme !== 'classic') document.body.classList.add('th-' + A.settings.theme);
    const t = THEMES.filter(x => x[0] === A.settings.theme)[0] || THEMES[0];
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', t[3]);
  }
  const BGS = [['', 'Theme default', '#f4efe6'], ['#fff4e2', 'Cream', '#fff4e2'], ['#ffffff', 'Paper white', '#ffffff'], ['#f3ffbf', 'Lime tint', '#f3ffbf'], ['#dcff37', 'Pop lime', '#dcff37'], ['#ffe2d6', 'Orange tint', '#ffe2d6'], ['#ffb08f', 'Pop peach', '#ffb08f'], ['#ff8a5c', 'Pop orange', '#ff8a5c'], ['#fff07a', 'Pop yellow', '#fff07a'], ['#dfe3ff', 'Blue tint', '#dfe3ff'], ['#8fa0ff', 'Pop blue', '#8fa0ff'], ['#bfeef4', 'Pop cyan', '#bfeef4'], ['#7fe0d0', 'Pop teal', '#7fe0d0'], ['#d9f5dc', 'Mint', '#d9f5dc'], ['#ffd6ec', 'Pop pink', '#ffd6ec'], ['#ff8fc8', 'Hot pink', '#ff8fc8'], ['#c9a7ff', 'Pop purple', '#c9a7ff'], ['#1a1a1a', 'Ink black', '#1a1a1a'], ['#10164d', 'Night blue', '#10164d'], ['#2a1250', 'Deep purple', '#2a1250'], ['#7a1a05', 'Brick red', '#7a1a05']];
  const THEME_MATCH = { classic: '#dfe3ff', orange: '#ffe2d6', lime: '#f3ffbf', cream: '#fff4e2' };
  function applyBg() {
    if (A.settings.bg) document.body.style.setProperty('--bg', A.settings.bg); else document.body.style.removeProperty('--bg');
    const bg = A.settings.bg || '#f4efe6', dark = lum(bg) < 0.42;
    document.body.classList.toggle('dk', A.settings.autoContrast !== false && dark);
  }
  applyTheme(); applyBg(); setTimeout(() => applyTiles(), 0);
  A.gal = { group: 'all', cols: 4, view: 'reel', pos: 0 };
  function saveSettings() { S.save('settings', A.settings); }
  function fit() {
    const w = Math.min(window.innerWidth || 400, 1000);
    const z = Math.max(0.8, Math.min(1.45, w / 400));
    document.body.style.zoom = z;
    document.documentElement.style.setProperty('--vh', (window.innerHeight / z) + 'px');
  }
  window.addEventListener('resize', fit); fit();
  const isLocal = () => A.G && A.G.net === 'local';

  const AGENT_INITIAL = id => S.agentBase(id).name[0];
  const fmt = x => (x > 0 ? '+' : '') + x;
  const cls = x => x > 0 ? 'pos' : x < 0 ? 'neg' : '';

  function toast(m) { toastEl.textContent = m; toastEl.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => toastEl.style.display = 'none', 2600); }
  function go(s, push) { if (push !== false) A.stack.push(A.screen); A.screen = s; window.scrollTo(0, 0); render(); }
  function back() { A.screen = A.stack.pop() || 'home'; render(); }
  function openModal(html) { modal.innerHTML = '<div class="sheet">' + html + '<button class="btn dark" data-a="closeModal" style="margin-top:12px">CLOSE</button></div>'; modal.classList.add('on'); }
  function closeModal() { modal.classList.remove('on'); modal.innerHTML = ''; }
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

  /* =================== HOME =================== */
  const ICON = {
    lamp: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4"/><path d="M7 11a5 5 0 0 1 10 0z" fill="currentColor" fill-opacity=".15"/><path d="M10 14l-3 6M14 14l3 6M12 14v6" opacity=".55"/></svg>',
    gear: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    help: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5"/><circle cx="12" cy="17.6" r=".6" fill="currentColor"/></svg>',
    desk: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.3c2.8.2 5 2.6 5 5.7"/></svg>',
    cards: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="3" y="5" width="11" height="15" rx="2" transform="rotate(-8 8.5 12.5)"/><rect x="10" y="4" width="11" height="15" rx="2" transform="rotate(8 15.5 11.5)"/></svg>',
    globe: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5S14.6 18.7 12 21.5C9.4 18.7 8.1 15.5 8.1 12S9.4 5.3 12 2.5z"/></svg>'
  };
  function mistScene(dawn) {
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const C = dawn ? { sky1: '#c9ced3', sky2: '#8e979f', far: '#a9b0b6', mid: '#6f787f', near: '#3a4046', ground: '#22272b', moon: '#ffffff', halo: 'rgba(255,255,255,.35)' }
                   : { sky1: '#2a2e33', sky2: '#0d0f11', far: '#3b4046', mid: '#24282c', near: '#141618', ground: '#050606', moon: '#f2f0ea', halo: 'rgba(255,255,255,.18)' };
    const towers = (y, h0, h1, w0, w1, col, op) => { let x = -10, o = ''; while (x < 400) { const w = w0 + rnd() * (w1 - w0), h = h0 + rnd() * (h1 - h0); o += `<rect x="${x.toFixed(1)}" y="${(y - h).toFixed(1)}" width="${w.toFixed(1)}" height="${(h + 200).toFixed(1)}" fill="${col}" opacity="${op}"/>`; if (rnd() > .7) o += `<rect x="${(x + w / 2 - 0.6).toFixed(1)}" y="${(y - h - 8 - rnd() * 10).toFixed(1)}" width="1.2" height="${(12 + rnd() * 6).toFixed(1)}" fill="${col}" opacity="${op}"/>`; x += w + rnd() * 3; } return o; };
    return `<svg class="mscene" viewBox="0 0 390 430" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="msky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sky2}"/><stop offset=".75" stop-color="${C.sky1}"/></linearGradient>
      <radialGradient id="mglow"><stop offset="0" stop-color="${C.moon}" stop-opacity=".55"/><stop offset="1" stop-color="${C.moon}" stop-opacity="0"/></radialGradient>
      <linearGradient id="mfog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.sky1}" stop-opacity="0"/><stop offset=".6" stop-color="${C.sky1}" stop-opacity=".55"/><stop offset="1" stop-color="${C.sky1}" stop-opacity="0"/></linearGradient>
      <filter id="mblur"><feGaussianBlur stdDeviation="1.6"/></filter></defs>
      <rect width="390" height="430" fill="url(#msky)"/>
      <circle cx="195" cy="92" r="100" fill="url(#mglow)"/>
      <circle cx="195" cy="92" r="58" fill="none" stroke="${C.halo}" stroke-width="1"/><circle cx="195" cy="92" r="49" fill="none" stroke="${C.halo}" stroke-width="2"/>
      <circle cx="195" cy="92" r="38" fill="${C.moon}"/>
      <g filter="url(#mblur)">${towers(340, 30, 95, 10, 22, C.far, .9)}</g>
      <rect y="250" width="390" height="110" fill="url(#mfog)"/>
      ${towers(360, 20, 80, 14, 30, C.mid, 1)}
      <rect y="300" width="390" height="90" fill="url(#mfog)" opacity=".7"/>
      <g fill="${C.near}"><rect x="40" y="215" width="34" height="200"/><rect x="48" y="198" width="18" height="20"/><rect x="56" y="170" width="2" height="30"/>
        <path d="M300 410 L312 250 L318 250 L330 410Z"/><rect x="296" y="236" width="38" height="16"/><rect x="305" y="222" width="20" height="16"/></g>
      <rect x="0" y="392" width="390" height="40" fill="${C.ground}"/>
      <path d="M0 392 Q 60 384 130 390 T 260 388 T 390 391 V 400 H0Z" fill="${C.ground}"/>
      <g fill="${C.ground}"><rect x="186" y="370" width="7" height="22" rx="2"/><circle cx="189.5" cy="366" r="4.5"/><rect x="194" y="381" width="9" height="7" rx="1"/></g>
      <circle cx="198" cy="378" r="1.8" fill="#ffd34d"><animate attributeName="opacity" values=".4;1;.4" dur="3s" repeatCount="indefinite"/></circle>
      <circle cx="314.5" cy="243" r="2" fill="#ffd34d" opacity=".9"/>
    </svg><div class="mdust">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 53) % 90}%;animation-delay:${(i % 7) * .9}s"></i>`).join('')}</div>`;
  }
  function homeLantern() {
    const name = S.profileName(), card = A.settings.lockHero ? heroCards()[2] || 'B_NUMBER' : 'B_NUMBER';
    const row = (a, k, t, d) => `<button class="lrow" data-a="${a}" ${a === 'setup' ? 'data-k' : 'data-s'}="${k}"><span><b>${t}</b><small>${d}</small></span><i>›</i></button>`;
    return `<div class="scr home lan"><div class="lhero"><i class="lcord"></i><i class="lbulb"></i><i class="lcone"></i>
      <div class="pico"><button data-a="toggleLan" class="lampbtn ${A.settings.lantern ? 'on' : ''}" aria-label="Lantern mode">${ICON.lamp}</button><button data-a="go" data-s="rules" aria-label="How to play">${ICON.help}</button><button data-a="go" data-s="settings" aria-label="Settings">${ICON.gear}</button></div>
      <div class="llogo">SPREAD<small>price the unknown</small></div>
      <div class="lcards"><span class="ls l1"></span><img src="assets/cards/${card}.webp" data-a="herocards" data-id="${card}"><span class="ls l2"></span></div><i class="lfloor"></i><i class="lcandle"><b class="fl"></b><b class="core"></b><b class="wick"></b><b class="smoke"></b></i><i class="lspot"></i><div class="ltick"><span>SPREAD 54.0 ▲ 1.5 · TABLE 7 CARDS · BID 53 / ASK 55 ▼ · USD/INR 84.12 ▲ · SPREAD 54.0 ▲ 1.5 · TABLE 7 CARDS · BID 53 / ASK 55 ▼ · USD/INR 84.12 ▲ · </span></div></div>
      <div class="lbody"><label class="pname"><small>TRADER</small><input data-bind="name" maxlength="14" value="${esc(A.form.name != null ? A.form.name : name)}" placeholder="Your name"></label>
      <div class="plist">${row('setup', 'treasury', 'Treasury Game', 'Four desks · quote, trade, settle')}${row('setup', 'lite', 'Casual Lite', 'Higher or lower · one boost')}${row('setup', 'plus', 'Casual Plus', 'One secret power each')}${row('setup', 'free', 'Free Mode', 'All powers open')}${row('go', 'online', 'Play Online', 'Host or join a room')}</div>
      <div class="plinks"><button data-a="go" data-s="agents">The Desk</button><span>·</span><button data-a="go" data-s="gallery">Card Gallery</button></div>
      <p class="pfoot" data-a="egg">Version XXIV · ULA – Corporate &amp; Treasury</p></div></div>`;
  }
  function homeMist(dawn) {
    const name = S.profileName();
    const row = (a, k, t, d) => `<button class="mrowh" data-a="${a}" ${a === 'setup' ? 'data-k' : 'data-s'}="${k}"><span><b>${t}</b><small>${d}</small></span><i>›</i></button>`;
    return `<div class="scr home mist ${dawn ? 'dawn' : ''}"><div class="mhero">${mistScene(dawn)}<div class="pico"><button data-a="toggleLan" class="lampbtn ${A.settings.lantern ? 'on' : ''}" aria-label="Lantern mode">${ICON.lamp}</button><button data-a="go" data-s="rules" aria-label="How to play">${ICON.help}</button><button data-a="go" data-s="settings" aria-label="Settings">${ICON.gear}</button></div>
      <div class="mlogo">SPREAD<small>price the unknown</small></div></div>
      <div class="mbody"><label class="pname"><small>TRADER</small><input data-bind="name" maxlength="14" value="${esc(A.form.name != null ? A.form.name : name)}" placeholder="Your name"></label>
      <div class="plist">${row('setup', 'treasury', 'Treasury Game', 'Four desks · quote, trade, settle')}${row('setup', 'lite', 'Casual Lite', 'Higher or lower · one boost')}${row('setup', 'plus', 'Casual Plus', 'One secret power each')}${row('setup', 'free', 'Free Mode', 'All powers open')}${row('go', 'online', 'Play Online', 'Host or join a room')}</div>
      <div class="plinks"><button data-a="go" data-s="agents">The Desk</button><span>·</span><button data-a="go" data-s="gallery">Card Gallery</button></div>
      <p class="pfoot" data-a="egg">Version XXIV · ULA – Corporate &amp; Treasury</p></div></div>`;
  }
  function homePure() {
    const name = S.profileName(), card = heroCards()[2] || 'P02';
    const row = (a, k, t, d) => `<button class="prow" data-a="${a}" ${a === 'setup' ? 'data-k' : 'data-s'}="${k}"><span><b>${t}</b><small>${d}</small></span><i>›</i></button>`;
    return `<div class="scr home pure"><div class="phead"><span></span><div class="pico"><button data-a="toggleLan" class="lampbtn ${A.settings.lantern ? 'on' : ''}" aria-label="Lantern mode">${ICON.lamp}</button><button data-a="go" data-s="rules" aria-label="How to play">${ICON.help}</button><button data-a="go" data-s="settings" aria-label="Settings">${ICON.gear}</button></div></div>
      <div class="ptop"><div><div class="plogo">SPREAD</div><div class="ptag">Price the unknown.</div></div><img class="pcard1" src="assets/cards/${card}.webp" data-a="${A.settings.lockHero ? 'heropop' : 'herocards'}" data-id="${card}"></div>
      <label class="pname"><small>TRADER</small><input data-bind="name" maxlength="14" value="${esc(A.form.name != null ? A.form.name : name)}" placeholder="Your name"></label>
      <div class="plist">${row('setup', 'treasury', 'Treasury Game', 'Four desks · quote, trade, settle')}${row('setup', 'lite', 'Casual Lite', 'Higher or lower · one boost')}${row('setup', 'plus', 'Casual Plus', 'One secret power each')}${row('setup', 'free', 'Free Mode', 'All powers open')}${row('go', 'online', 'Play Online', 'Host or join a room')}</div>
      <div class="plinks"><button data-a="go" data-s="agents">The Desk</button><span>·</span><button data-a="go" data-s="gallery">Card Gallery</button></div>
      <p class="pfoot" data-a="egg">Version XXIV · ULA – Corporate &amp; Treasury</p></div>`;
  }
  function home() {
    if (A.settings.lantern) return homeLantern();
    if (homeCfg().layout === 'pure') return homePure();
    if (homeCfg().layout === 'mist') return homeMist(false);
    if (homeCfg().layout === 'dawn') return homeMist(true);
    const name = S.profileName();
    return `<div class="scr home"><div class="hero ${heroClass()}" style="${heroStyle()}"><div class="hico"><button data-a="toggleLan" class="lampbtn ${A.settings.lantern ? 'on' : ''}" aria-label="Lantern mode">${ICON.lamp}</button><button data-a="go" data-s="rules" aria-label="How to play">${ICON.help}</button><button data-a="go" data-s="settings" aria-label="Settings">${ICON.gear}</button></div>
      <div class="logo" data-a="egg">SPREAD${(() => { const st = homeCfg().star; if (!st || st === 'none') return ''; return st ? `<i class="star" style="color:${st}">✦</i>` : '<i>✦</i>'; })()}</div><div class="tag"><span>THE TREASURY GAME</span><span>PRICE THE UNKNOWN</span></div>
      <div class="fan" data-a="${A.settings.lockHero ? 'heropop' : 'herocards'}">${heroCards().map(id => `<img src="assets/cards/${id}.webp" data-id="${id}">`).join('')}${A.settings.lockHero ? '<span class="lockmk">🔒</span>' : ''}</div>
      <div class="who"><span class="wl">TRADER</span><input data-bind="name" maxlength="14" value="${esc(A.form.name != null ? A.form.name : name)}" placeholder="Enter your name"></div></div>
      <div class="sec">PLAY</div>
      <button class="tile tre" data-a="setup" data-k="treasury"><span class="tk">FULL GAME · 4 DESKS</span><b>TREASURY GAME</b><span class="td">Quote bids and asks, trade the hidden total, manage P&amp;L. Guided help on every decision.</span><i>›</i></button>
      <div class="trio">
        <button class="tile" data-a="setup" data-k="lite"><span class="tk">CASUAL</span><b>LITE</b><span class="td">Higher or lower. One boost.</span></button>
        <button class="tile" data-a="setup" data-k="plus"><span class="tk">CASUAL</span><b>PLUS</b><span class="td">One secret power each.</span></button>
        <button class="tile" data-a="setup" data-k="free"><span class="tk">PRACTICE</span><b>FREE</b><span class="td">All powers open. Learn the methods.</span><span class="fm-badge">🧮 LEARN</span></button>
      </div>
      <button class="tile dark" data-a="go" data-s="online"><span class="ic">${ICON.globe}</span><span class="tx"><b>PLAY ONLINE</b><span class="td">Host a room or join with a code.</span></span><i>›</i></button>
      <div class="sec">EXPLORE</div>
      <div class="duo">
        <button class="tile row" data-a="go" data-s="agents"><span class="ic">${ICON.desk}</span><span class="tx"><b>THE DESK</b><span class="td">Six learning opponents</span></span></button>
        <button class="tile row" data-a="go" data-s="gallery"><span class="ic">${ICON.cards}</span><span class="tx"><b>CARD GALLERY</b><span class="td">All 55 cards in 3D</span></span></button>
      </div>
      <p class="foot" data-a="egg">SPREAD Version XXIV · Union Learning Academy – Corporate &amp; Treasury</p>
    </div>`;
  }
  const HERO_DEFAULT = ['NM10', 'N7', 'P02', 'plus_P07', 'N20'];
  const HOME_PRESETS = [
    ['comic', 'Comic Pop', { hdr: '', logo: 'comic', pat: 'dots', fan: 'fan', size: 'm', tag: true, font: 'anton' }],
    ['tag', 'Graffiti Tag', { hdr: '#151515', logo: 'neon', pat: 'stripes', fan: 'fan', size: 'l', tag: true, font: 'sedgwick' }],
    ['drip', 'Wet Paint', { hdr: '#f43f0f', logo: 'outline', pat: 'dots', fan: 'row', size: 'l', tag: true, font: 'wetpaint' }],
    ['poster', 'Street Poster', { hdr: '#f43f0f', logo: 'outline', pat: 'stripes', fan: 'row', size: 'l', tag: true, font: 'spray' }],
    ['mist', 'Night Mist', { hdr: '#151515', logo: 'flat', pat: 'none', fan: 'stack', size: 's', tag: false, font: 'anton', layout: 'mist' }],
    ['dawn', 'Grey Dawn', { hdr: '#8e979f', logo: 'flat', pat: 'none', fan: 'stack', size: 's', tag: false, font: 'anton', layout: 'dawn' }],
    ['pure', 'Pure Minimal', { hdr: '', logo: 'flat', pat: 'none', fan: 'stack', size: 's', tag: false, font: 'anton', layout: 'pure' }],
    ['minimal', 'Minimal Pro', { hdr: '#151515', logo: 'flat', pat: 'none', fan: 'stack', size: 's', tag: false, font: 'anton' }],
    ['neon', 'Neon Night', { hdr: '#1b1038', logo: 'neon', pat: 'dots', fan: 'fan', size: 'm', tag: true, font: 'marker' }],
    ['burst', 'Lime Burst', { hdr: '#dcff37', logo: 'comic', pat: 'burst', fan: 'fan', size: 'l', tag: true, font: 'bangers' }],
    ['cream', 'Retro Cream', { hdr: '#fff2d9', logo: 'retro', pat: 'none', fan: 'row', size: 'm', tag: true, font: 'anton' }]
  ];
  const LMOODS = [['gold', 'Lantern', 'radial-gradient(circle at 50% 30%,#ffd98a,#000 75%)'], ['glow', 'Card Glow', 'conic-gradient(#1f2ee8,#ff5a2b,#dcff37,#1f2ee8)'], ['neon', 'Neon Sign', 'radial-gradient(circle,#ff4fa3,#3a0a28 70%)'], ['noir', 'Noir Blinds', 'repeating-linear-gradient(-30deg,#e9e4d8 0 4px,#000 4px 9px)'], ['ticker', 'Ticker Board', 'linear-gradient(#000 35%,#38ff8f 35% 65%,#000 65%)'], ['candle', 'Candlelight', 'radial-gradient(circle at 50% 70%,#ffb347,#3a1a00 70%)'], ['spot', 'Spotlight', 'radial-gradient(circle at 60% 40%,#fff,#555 30%,#000 70%)']]
  const LOOKS = [
    ['comic', 'Comic Blue', { theme: 'classic', tiles: 'classic', bg: '', home: { hdr: '', logo: 'comic', pat: 'dots', fan: 'fan', size: 'm', tag: true, font: 'anton' } }, '#fff', '#dcff37', '#ff5a2b'],
    ['orange', 'Orange Blast', { theme: 'orange', tiles: 'blue', bg: '#ffe2d6', home: { hdr: '#f43f0f', logo: 'comic', pat: 'burst', fan: 'fan', size: 'l', tag: true, font: 'anton' } }, '#fff', '#1f2ee8', '#dcff37'],
    ['lime', 'Lime Rush', { theme: 'lime', tiles: 'dark', bg: '#f3ffbf', home: { hdr: '#dcff37', logo: 'comic', pat: 'burst', fan: 'fan', size: 'l', tag: true, font: 'anton' } }, '#1f2ee8', '#151515', '#ff5a2b'],
    ['pink', 'Hot Pink', { theme: 'classic', tiles: 'pop', bg: '#ffd6ec', home: { hdr: '#ff4fa3', logo: 'comic', pat: 'dots', fan: 'row', size: 'l', tag: true, font: 'anton' } }, '#fff', '#dcff37', '#8fa0ff'],
    ['street', 'Street Tag', { theme: 'classic', tiles: 'lime', bg: '#1a1a1a', home: { hdr: '#151515', logo: 'neon', pat: 'stripes', fan: 'fan', size: 'l', tag: true, font: 'anton' } }, '#dcff37', '#dcff37', '#ff5a2b'],
    ['retro', 'Retro Comic', { theme: 'cream', tiles: 'orange', bg: '#fff4e2', home: { hdr: '#fff2d9', logo: 'retro', pat: 'none', fan: 'row', size: 'm', tag: true, font: 'anton' } }, '#1f2ee8', '#f43f0f', '#1f2ee8'],
    ['neon', 'Neon Night', { theme: 'classic', tiles: 'cyan', bg: '#2a1250', home: { hdr: '#1b1038', logo: 'neon', pat: 'dots', fan: 'fan', size: 'm', tag: true, font: 'anton' } }, '#dcff37', '#0aa7b8', '#ff4fa3']
  ];
  const HDR_COLORS = ['', '#1f2ee8', '#f43f0f', '#dcff37', '#151515', '#1b1038', '#fff2d9', '#ff4fa3', '#0aa7b8', '#7b2cbf'];
  const TILE_SETS = [['classic', 'Classic', ['#dcff37', '#fff', '#151515']], ['pop', 'Pop mix', ['#dcff37', '#ff8a5c', '#8fa0ff', '#ff8fc8']], ['pastel', 'Pastel', ['#f3ffbf', '#ffe2d6', '#dfe3ff', '#ffd6ec']], ['dark', 'Dark', ['#151515', '#2a2a2a', '#dcff37']], ['blue', 'Blue', ['#1f2ee8', '#dfe3ff', '#fff']], ['orange', 'Orange', ['#f43f0f', '#ffe2d6', '#fff']], ['lime', 'All lime', ['#dcff37', '#f3ffbf', '#151515']], ['cyan', 'Cyan', ['#0aa7b8', '#bfeef4', '#fff']]];
  function applyTiles() { TILE_SETS.forEach(t => document.body.classList.remove('tl-' + t[0])); document.body.classList.add('tl-' + (A.settings.tiles || 'classic')); }
  function homeCfg() { return Object.assign({}, HOME_PRESETS[0][2], A.settings.home || {}); }
  function lum(hex) { const n = parseInt(hex.slice(1), 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function heroClass() { const h = homeCfg(); return `hfont-${h.font || 'anton'} hl-${h.logo} hp-${h.pat} hf-${h.fan} hs-${h.size} ${h.tag ? '' : 'notag'} ${h.hdr ? (lum(h.hdr) > 0.6 ? 'hlight' : 'hdark') : ''}`; }
  function heroStyle() { const h = homeCfg(); return h.hdr ? `background-color:${h.hdr};color:${lum(h.hdr) > 0.6 ? '#151515' : '#fff'}` : ''; }
  function designer() {
    const h = homeCfg(), cur = (A.settings.home && A.settings.home.preset) || 'comic';
    const opt = (k, vals) => `<div class="seg dz">${vals.map(v => `<button class="${h[k] === v[0] ? 'on' : ''}" data-a="hset" data-k="${k}" data-v="${v[0]}">${v[1]}</button>`).join('')}</div>`;
    const prev = home().split('<div class="sec">')[0].replace('<div class="scr home">', '<div class="home dprev">') + '</div>';
    return `${topbar('HOME SCREEN DESIGN')}<div class="scr">
      <div class="eyebrow">LIVE PREVIEW</div>${prev}
      <div class="card"><div class="eyebrow">SUGGESTED LOOKS · TAP TO APPLY</div><div class="presets">${HOME_PRESETS.map(p => `<button class="${cur === p[0] ? 'on' : ''}" data-a="hpreset" data-v="${p[0]}"><span class="sw" style="background:${p[2].hdr || 'var(--pri)'}"></span>${p[1]}</button>`).join('')}</div></div>
      <div class="card"><div class="eyebrow">CHANGE IT YOURSELF</div>
        <label class="lbl">HEADER COLOUR</label><div class="hdrc">${HDR_COLORS.map(c => `<button class="${(h.hdr || '') === c ? 'on' : ''}" data-a="hset" data-k="hdr" data-v="${c}" style="background:${c || 'var(--pri)'}">${c ? '' : 'T'}</button>`).join('')}</div>
        <label class="lbl">LOGO FONT</label><div class="fonts">${[['anton', 'Anton'], ['sedgwick', 'Graffiti Tag'], ['wetpaint', 'Wet Paint'], ['spray', 'Spray Paint'], ['marker', 'Marker'], ['bangers', 'Comic']].map(f => `<button class="hfont-${f[0]} ${(h.font || 'anton') === f[0] ? 'on' : ''}" data-a="hset" data-k="font" data-v="${f[0]}"><b>SPREAD</b><small>${f[1]}</small></button>`).join('')}</div>
        <label class="lbl">LOGO STYLE</label>${opt('logo', [['comic', 'Comic'], ['outline', 'Outline'], ['neon', 'Neon'], ['retro', 'Retro'], ['flat', 'Flat']])}
        <label class="lbl">LOGO SIZE</label>${opt('size', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']])}
        <label class="lbl">BACKGROUND PATTERN</label>${opt('pat', [['dots', 'Halftone'], ['stripes', 'Stripes'], ['burst', 'Burst'], ['none', 'Plain']])}
        <label class="lbl">CARD LAYOUT</label>${opt('fan', [['fan', 'Fan'], ['row', 'Row'], ['stack', 'Stack']])}
        <label class="lbl">TAGLINE</label><div class="seg dz"><button class="${h.tag ? 'on' : ''}" data-a="hset" data-k="tag" data-v="1">Show</button><button class="${!h.tag ? 'on' : ''}" data-a="hset" data-k="tag" data-v="0">Hide</button></div>
        <button class="btn" data-a="hreset" style="margin:12px 0 0">RESET TO DEFAULT</button></div>
      <div class="card"><div class="eyebrow">TILE &amp; BUTTON COLOURS</div><div class="tilec">${TILE_SETS.map(t => `<button class="${(A.settings.tiles || 'classic') === t[0] ? 'on' : ''}" data-a="tileset" data-v="${t[0]}"><span class="tsw">${t[2].map(c => `<i style="background:${c}"></i>`).join('')}</span>${t[1]}</button>`).join('')}</div>
        <p class="small muted" style="margin:8px 0 0">Changes the Play and Explore tiles on the home screen, and the tab highlights.</p></div>
      <div class="eyebrow" style="margin-top:6px">TILES PREVIEW</div><div class="home dprev">${home().split('<div class="sec">PLAY</div>')[1].split('<p class="foot">')[0]}</div></div>`;
  }
  function heroCards() { const h = A.settings.hero; return h && h.length ? h : HERO_DEFAULT; }
  function heroPicker() {
    const all = galCards(), sel = (A.heroSel = A.heroSel || heroCards().slice());
    openModal(`<h3>HOME SCREEN CARDS</h3><p class="small">Tap up to 5 cards in the order you want them shown. Tap again to remove.</p>
      <div class="hsel">${sel.map(id => `<img src="assets/cards/${id}.webp">`).join('') || '<span class="small muted">No cards chosen yet</span>'}</div>
      <div class="hgrid">${all.map(c => { const k = sel.indexOf(c.id); return `<button class="${k >= 0 ? 'on' : ''}" data-a="heropick" data-id="${c.id}"><img src="assets/cards/${c.id}.webp">${k >= 0 ? `<b>${k + 1}</b>` : ''}</button>`; }).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn" data-a="herorand">SHUFFLE</button><button class="btn" data-a="heroreset">DEFAULT</button></div>
      <button class="btn blue" data-a="herosave" ${sel.length ? '' : 'disabled'}>SAVE</button>`);
  }
  function myName() { const n = (A.form.name != null ? A.form.name : S.profileName() || '').trim(); return n || 'You'; }

  /* =================== SETUP =================== */
  function openSetup(k) {
    const prev = S.load('setup.' + k, null);
    A.setup = prev || { kind: k, n: 4, rounds: 3, events: true, level: 'junior', opps: k === 'treasury' ? ['nova', 'rex', 'zed'] : ['nova', 'kit', 'mira', 'rex', 'zed', 'pip'] };
    if (k === 'treasury' && !A.setup.level) A.setup.level = 'junior';
    A.setup.kind = k; go('setup');
  }
  function setup() {
    if (A.setup.kind === 'free' && S.Learn) return freeSetup();
    const s = A.setup, tre = s.kind === 'treasury', need = tre ? 3 : s.n - 1;
    const title = { treasury: 'TREASURY GAME', lite: 'CASUAL LITE', plus: 'CASUAL PLUS', free: 'FREE MODE' }[s.kind];
    const chosen = s.opps.slice(0, need);
    return `${topbar(title)}<div class="scr">
      ${guide(s.kind === 'treasury' ? 'treasury' : s.kind)}
      ${tre ? levelPicker(s) : ''}
      ${tre ? `<label class="lbl">ROUNDS</label><div class="seg">${[1, 3, 6].map(r => `<button class="${s.rounds === r ? 'on' : ''}" data-a="set" data-f="rounds" data-v="${r}">${r}</button>`).join('')}</div>
        ${(s.level === 'junior' || s.level === 'desk') ? '' : `<label class="lbl">MARKET EVENTS (AUTOMATIC DEALER)</label><div class="seg"><button class="${s.events ? 'on' : ''}" data-a="set" data-f="events" data-v="1">ON</button><button class="${!s.events ? 'on' : ''}" data-a="set" data-f="events" data-v="0">OFF</button></div>`}`
      : `<label class="lbl">PLAYERS AT THE TABLE</label><div class="seg">${[4, 5, 6, 7].map(n => `<button class="${s.n === n ? 'on' : ''}" data-a="set" data-f="n" data-v="${n}">${n}</button>`).join('')}</div>
        <p class="small muted">Market price ${S.Casual.PRICE[s.n]} · ${s.n + 3} cards count.</p>`}
      <label class="lbl">OPPONENTS · PICK ${need} (TAP IN ORDER)</label>
      <div class="opps">${S.agentList().map(id => { const p = S.agentProfile(id), on = chosen.indexOf(id) >= 0; return `<button class="opp ${on ? 'on' : ''}" data-a="opp" data-id="${id}"><span class="av" style="background:${p.color}">${p.name[0]}</span><span><b>${p.name}${on ? ' · ' + (chosen.indexOf(id) + 1) : ''}</b><small>${p.title} · ${p.level}</small></span></button>`; }).join('')}</div>
      <div style="height:14px"></div>
      <button class="btn blue" data-a="start" ${chosen.length < need ? 'disabled' : ''}>DEAL THE CARDS ▸</button>
      <p class="small muted">${tre ? 'Tap HELP during play for guidance on every decision. The coach reviews your trades after each round.' : 'The coach comments on every call you make. Computer players learn from each game.'}</p></div>`;
  }
  function startLocal() {
    if (A.setup.kind === 'free' && S.Learn) return startFree();
    const s = A.setup, tre = s.kind === 'treasury', need = tre ? 3 : s.n - 1;
    S.save('setup.' + s.kind, s); S.save('name', myName());
    const players = [{ name: myName(), type: 'human' }].concat(s.opps.slice(0, need).map(id => ({ name: S.agentBase(id).name, type: 'cpu', agent: id })));
    const cfg = tre ? { rounds: s.rounds, events: s.events, level: s.level || 'junior', players } : { mode: s.kind === 'lite' ? 'lite' : 'plus', free: s.kind === 'free', players };
    startGame(tre ? 'treasury' : 'casual', cfg, { net: 'local', seats: { 0: 'local' } });
  }

  /* =================== GAME DRIVER =================== */
  function startGame(kind, cfg, net) {
    const E = kind === 'treasury' ? S.Treasury : S.Casual;
    const st = E.create(cfg);
    A.G = { kind, E, st, me: 0, net: net.net, seats: net.seats, timer: null, notes: [], sel: {}, lastRound: 0, hints: st.level === 'junior' || st.level === 'desk' };
    A.form.bid = null; A.form.spread = null; A.form.view = null; A.form.reason = '';
    A.stack = ['home']; A.screen = 'game'; render(); pump();
  }
  function pump() {
    const G = A.G; if (!G || G.net === 'guest') return;
    clearTimeout(G.timer);
    const r = G.E.step(G.st);
    broadcast();
    if (A.screen === 'game') render();
    if (r === 'cpu') G.timer = setTimeout(pump, G.kind === 'treasury' ? (G.st.phase === 'respond' ? 120 : 380) : 430);
    else if (r === 'over') finish();
  }
  function broadcast() {
    const G = A.G; if (!G || G.net !== 'host' || !A.room) return;
    Object.keys(G.seats).forEach(k => { const who = G.seats[k]; if (who !== 'local') S.Net.send(A.room, who, { t: 'state', v: G.E.view(G.st, +k) }); });
  }
  function doAct(a) {
    const G = A.G; if (!G) return;
    if (G.net === 'guest') { S.Net.act(A.guest, a); return; }
    noteFor(a);
    if (G.E.act(G.st, G.me, a)) pump(); else toast('That move is not allowed right now.');
  }
  function curView() {
    const G = A.G; if (!G) return null;
    if (G.net === 'guest') return A.guest && A.guest.view;
    const v = G.E.view(G.st, G.me);
    if (A.settings.showAll && G.net === 'local') {
      v._all = true; v.table = G.st.table.slice();
      v.seats.forEach((q, i) => { q.card = G.st.seats[i].card; q.power = G.st.seats[i].power; });
    }
    return v;
  }

  /* live coach notes on your own decisions */
  function noteFor(a) {
    const G = A.G, st = G.st, me = G.me, s = st.seats[me];
    let n = null;
    if (G.kind === 'treasury') {
      const e = S.round1(S.Treasury.est(st, me).e);
      if (a.t === 'quote') { const mid = (+a.bid + +a.ask) / 2, d = S.round1(mid - e); n = Math.abs(d) <= 1.5 ? `Quote ${a.bid} / ${a.ask} is centred on your estimate (${e}). Good two-way price.` : `Quote ${a.bid} / ${a.ask} sits ${fmt(d)} from your estimate (${e}). ${d > 0 ? 'Buyers will love it less, sellers more: you are signalling a high total.' : 'You are inviting buyers: fine if you want to get long.'}${s.pos ? ' (You are ' + (s.pos > 0 ? 'long ' + s.pos : 'short ' + (-s.pos)) + '.)' : ''}`; }
      if (a.t === 'resp' && st.quote) { const q = st.quote; if (a.v === 'buy') n = q.ask < e - 1 ? `Bought at ${q.ask}, ${S.round1(e - q.ask)} under your estimate. Clear edge.` : `Bought at ${q.ask} with your estimate at ${e}: little or no edge.`; else if (a.v === 'sell') n = q.bid > e + 1 ? `Sold at ${q.bid}, ${S.round1(q.bid - e)} over your estimate. Clear edge.` : `Sold at ${q.bid} with your estimate at ${e}: little or no edge.`; else if (q.ask < e - 2.5 || q.bid > e + 2.5) n = `You passed on a quote ${q.ask < e - 2.5 ? 'with the ask ' + S.round1(e - q.ask) + ' below' : 'with the bid ' + S.round1(q.bid - e) + ' above'} your estimate. That was an edge.`; }
      if (a.t === 'view') { n = Math.abs(+a.v - e) > 4 ? `Closing View ${a.v} is ${S.round1(+a.v - e)} from your own estimate (${e}). Make sure the market taught you that.` : null; }
    } else {
      if (a.t === 'call' && (a.v === 'BUY' || a.v === 'SELL')) {
        const e = S.round1(S.Casual.est(st, me).e), lean = e > st.price ? 'BUY' : e < st.price ? 'SELL' : null;
        const prior = st.seats.filter((q, j) => j !== me && q.call).map(q => q.call), maj = prior.filter(c => c === a.v).length;
        n = lean === a.v ? `${a.v} matches your estimate (${e} vs ${st.price}).` : lean ? `${a.v} goes against your estimate (${e} says ${lean})${maj > prior.length / 2 && prior.length ? ', following ' + maj + ' of ' + prior.length + ' earlier calls' : ''}.` : null;
      }
      if (a.t === 'announce' && a.dd) { const e = S.Casual.est(st, me).e; n = Math.abs(e - st.price) < 3 ? `Double Down with an edge of ${S.round1(Math.abs(e - st.price))}: that is leverage on a near coin flip.` : 'Double Down on a solid edge.'; }
    }
    if (n) { G.notes.unshift(n); G.notes = G.notes.slice(0, 3); }
  }

  function finish() {
    const G = A.G; if (!G || G.finished) return; G.finished = true;
    const st = G.st, mode = G.kind === 'treasury' ? 'treasury' : 'casual';
    const learned = S.applyLearning(mode, G.E.learning(st));
    const humans = st.seats.filter(s => s.type !== 'cpu').map(s => s.name);
    const rep = S.Coach.report(st, humans, learned);
    rep.me = st.seats[G.me].name;
    rep.lessons = Object.keys(G.lseen || {});
    if (st.free && S.Learn && intelOn()) { try { rep.learn = S.Learn.report(st, G.me); } catch (e) { console.warn(e); } }
    S.addHistory(rep);
    if (G.net === 'host' && A.room) Object.keys(G.seats).forEach(k => { const who = G.seats[k]; if (who !== 'local') S.Net.send(A.room, who, { t: 'report', r: Object.assign({}, rep, { me: st.seats[+k].name, learn: st.free && S.Learn ? S.Learn.report(st, +k) : undefined }) }); });
    A.report = rep;
    setTimeout(() => { A.stack = ['home']; A.screen = 'report'; render(); }, 300);
  }
  function quitGame() {
    const G = A.G; if (G) clearTimeout(G.timer);
    if (A.room) { S.Net.closeHost(A.room); A.room = null; }
    if (A.guest) { S.Net.leave(A.guest); A.guest = null; }
    A.G = null; A.stack = []; A.screen = 'home'; closeModal(); render();
  }

  /* =================== GAME SCREEN =================== */
  function game() {
    const v = curView(); if (!v) return `${topbar('SPREAD')}<div class="scr"><p><span class="spin"></span> Waiting for the host…</p></div>`;
    return v.kind === 'treasury' ? treasuryScreen(v) : casualScreen(v);
  }
  function scoreBar(v) {
    const tre = v.kind === 'treasury', rank = tre ? S.Treasury.ranking(v) : S.Casual.ranking(v);
    return `<div class="sbar" data-a="standings"><span class="sbl">${tre ? 'SCORE' : 'TOKENS'}</span>${rank.map((i, k) => { const q = v.seats[i], val = tre ? fmt(q.score) : q.tokens; return `<span class="sb ${i === v.me ? 'me' : ''} ${k === 0 && (tre ? q.score !== 0 : q.tokens > 0) ? 'lead' : ''}"><em>${k + 1}</em>${esc(q.name)}<b>${val}</b></span>`; }).join('')}</div>`;
  }
  function standings() {
    const v = curView(); if (!v) return;
    const tre = v.kind === 'treasury', rank = tre ? S.Treasury.ranking(v) : S.Casual.ranking(v);
    const rows = rank.map((i, k) => { const q = v.seats[i];
      if (tre) { const last = q.roundScores.length ? q.roundScores[q.roundScores.length - 1] : null; return `<tr class="${i === v.me ? 'me' : ''}"><td>${k + 1}</td><td><b>${esc(q.name)}</b></td><td class="${cls(q.score)}"><b>${fmt(q.score)}</b></td><td>${last == null ? '—' : fmt(last)}</td><td>${q.profTrades}</td><td>${q.pos > 0 ? 'Long ' + q.pos : q.pos < 0 ? 'Short ' + (-q.pos) : 'Flat'}</td></tr>`; }
      return `<tr class="${i === v.me ? 'me' : ''}"><td>${k + 1}</td><td><b>${esc(q.name)}</b></td><td><b>${q.tokens}</b> / 3</td><td>${q.correct}</td><td>${q.streak}</td></tr>`; }).join('');
    const head = tre ? '<tr><th>#</th><th>DESK</th><th>TOTAL</th><th>LAST RD</th><th>WIN TR</th><th>NOW</th></tr>' : '<tr><th>#</th><th>PLAYER</th><th>TOKENS</th><th>RIGHT</th><th>STREAK</th></tr>';
    openModal(`<h3>STANDINGS · ROUND ${v.round}${tre ? ' OF ' + v.rounds : ''}</h3><table class="t st">${head}${rows}</table><p class="small muted">${tre ? 'Ties go to more profitable trades, then trading P&amp;L, then Closing View accuracy.' : 'First to 3 tokens wins. Ties go to correct calls, then estimate accuracy.'}</p>`);
  }
  function adaptBox(v) { return v.adapt && v.adapt.length ? coachBox(v.adapt.slice(0, 4), '🤖 COMPUTER PLAYERS ADJUSTED') : ''; }
  function gbar(title, pill, extra) {
    return `<div class="gbar"><button data-a="menu">☰</button><div class="t">${title}</div>${pill ? `<span class="p">${pill}</span>` : ''}${extra || ''}</div>`;
  }
  function seatDot(s) { if (s.method && S.Learn && S.Learn.M[s.method]) return `<span class="dot" style="background:${S.Learn.M[s.method].color}"></span>`; return s.agent ? `<span class="dot" style="background:${S.agentBase(s.agent).color}"></span>` : `<span class="dot" style="background:${s.type === 'remote' ? '#555' : 'var(--orange)'}"></span>`; }
  function logBox(v) { const L = v.log.slice(-40).reverse(); return `<details ${A.form.logOpen ? 'open' : ''} data-a="logtoggle" style="margin:0 10px 12px"><summary>GAME LOG</summary><div class="logbox" style="margin:0">${L.map(l => `<div class="${l.tag}">${esc(l.t)}</div>`).join('')}</div></details>`; }
  function coachBox(lines, title) { if (!lines || !lines.length) return ''; return `<div class="coach"><div class="eyebrow">${title || 'COACH'}</div>${lines.map(x => `<p>${esc(x)}</p>`).join('')}</div>`; }
  function cardSrc(c) { return c == null ? 'assets/cards/B_NUMBER.webp' : S.cardImg(c); }
  function tableLabel(v, j, c, live) {
    if (v.tableUp[j]) return 'PUBLIC';
    if (!live || c == null) return 'TABLE ' + (j + 1);
    const me = v.seats[v.me], knows = me.known && me.known.some(k => k.k === 't' && k.j === j);
    return knows ? 'SEEN BY YOU' : v._all ? 'TABLE ' + (j + 1) + ' 👁' : 'TABLE ' + (j + 1);
  }
  function dealAnim(v) { const G = A.G; if (!G) return ''; const k = v.round; if (G.dealR !== k) { G.dealR = k; return 'deal'; } return ''; }
  function popImg(src, cap) { return `<img src="${src}" data-a="pop" data-src="${src}" data-cap="${esc(cap)}">`; }
  function cardPop(src, cap, extra) {
    const o = document.createElement('div'); o.className = 'cpop';
    o.innerHTML = `<div class="cpop-in"><img src="${src}"><div class="cpop-cap">${esc(cap || '')}</div>${extra || ''}<div class="small" style="opacity:.7;margin-top:6px">Tap anywhere to close</div></div>`;
    o.addEventListener('click', e => { if (e.target.closest('[data-a="lesson"]')) return; o.classList.add('out'); setTimeout(() => o.remove(), 180); });
    document.body.appendChild(o);
  }
  function powMini(q, mode, v) {
    if (v && v.noPow) return '';
    if (!mode) return q.boost === false ? '<img class="used" src="assets/cards/P02.webp">' : '';
    if (q.power && (q.used || v.free || v._all || v.phase === 'over')) return `<img class="${q.used ? 'used' : ''}" src="${S.powImg(q.power, mode === 'casual' ? 'casual' : null)}" data-a="powinfo" data-id="${q.power}" data-m="${mode}">`;
    return popImg('assets/cards/B_POWER.webp', q.name + '\'s power (hidden)');
  }
  function myPowerCard(v, me, mode) {
    const s = v.seats[me];
    if (mode === 'lite') return `<div class="tc pw"><img class="${s.boost ? '' : 'used'}" src="assets/cards/P02.webp" data-a="litemenu">${s.boost ? 'BOOST · 1 USE' : 'BOOST USED'}</div>`;
    if (!s.power) return '';
    return `<div class="tc pw"><img class="${s.used ? 'used' : ''}" src="${S.powImg(s.power, mode === 'casual' ? 'casual' : null)}" data-a="powinfo" data-id="${s.power}" data-m="${mode}">${s.used ? 'POWER USED' : 'YOUR POWER'}</div>`;
  }
  function lessonHTML(id, full) {
    const L = S.lessonFor(id); if (!L) return '';
    return `<div class="lesson"><div class="eyebrow">WHAT IT TEACHES · ${esc(L.theme.toUpperCase())}</div><p>${esc(L.real)}</p>${full ? `<ul class="l">${L.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="small"><b>Debrief:</b> ${esc(L.ask)}</p>` : ''}</div>`;
  }
  const EV_ID = { fast: 'F01', rate: 'F02', window: 'F03', squeeze: 'F09', fx: 'F10' };
  function lessonMoment(v) {
    const G = A.G; if (!G) return '';
    G.lseen = G.lseen || {};
    v.seats.forEach(q => { if (q.used && q.usedAs && S.lessonFor(q.usedAs) && !G.lseen[q.usedAs]) { G.lseen[q.usedAs] = 1; G.lesson = { id: q.usedAs, who: q.name }; } });
    if (v.ev) Object.keys(EV_ID).forEach(k => { if (v.ev[k] && !G.lseen[EV_ID[k]]) { G.lseen[EV_ID[k]] = 1; G.lesson = { id: EV_ID[k], who: 'The dealer' }; } });
    if (!G.lesson) return '';
    const L = S.lessonFor(G.lesson.id), tre = v.kind === 'treasury', nm = /^F/.test(G.lesson.id) ? 'a market event' : (tre ? S.POW[G.lesson.id].kit : S.POW[G.lesson.id].cas);
    return `<div class="ins-lesson" data-a="lesson" data-id="${G.lesson.id}"><img src="assets/cards/${G.lesson.id}.webp"><div><div class="small muted">${esc(G.lesson.who)} played ${esc(nm)}</div><b>${esc(L.theme)}</b><p>${esc(L.real)}</p><span class="small lnk">Real-world link and debrief question ›</span></div></div>`;
  }
  function insights(v, roundLines) {
    const G = A.G; if (!G) return '';
    const tabs = [];
    const coachLines = v.phase === 'scored' ? roundLines : (A.settings.coach ? G.notes.slice(0, 2) : []);
    if (coachLines && coachLines.length) tabs.push(['coach', 'COACH', coachLines.map(x => `<p>${esc(x)}</p>`).join('')]);
    const les = lessonMoment(v); if (les) tabs.push(['lesson', 'LESSON', les]);
    if (v.adapt && v.adapt.length && v.phase === 'scored') tabs.push(['rivals', 'RIVALS', v.adapt.slice(0, 5).map(x => `<p>${esc(x)}</p>`).join('')]);
    if (v.kind === 'treasury' && v.trades && v.trades.length && v.phase !== 'scored') tabs.push(['trades', 'TRADES ' + v.trades.length, `<table class="t"><tr><th>#</th><th>BUYER</th><th>SELLER</th><th>PRICE</th></tr>${v.trades.map(t => `<tr><td>${t.idx + 1}</td><td>${esc(v.seats[t.buyer].name)}</td><td>${esc(v.seats[t.seller].name)}</td><td>${t.price}${t.fast ? ' ×2' : ''}</td></tr>`).join('')}</table>`]);
    tabs.push(['log', 'LOG', `<div class="logbox">${v.log.slice(-40).reverse().map(l => `<div class="${l.tag}">${esc(l.t)}</div>`).join('')}</div>`]);
    const key = v.round + '|' + v.phase;
    if (G.ikey !== key) { G.ikey = key; if (!G.ipin) G.itab = null; G.ipin = false; }
    let cur = G.itab && tabs.some(t => t[0] === G.itab) ? G.itab : (tabs.find(t => t[0] === 'rivals' && v.phase === 'scored') ? 'coach' : tabs[0][0]);
    if (!tabs.some(t => t[0] === cur)) cur = tabs[0][0];
    const busy = (v.need || []).indexOf(v.me) >= 0 && v.phase !== 'scored' && v.phase !== 'over';
    if (G.ikey2 !== key) { G.ikey2 = key; G.icollapsed = null; }
    const folded = G.icollapsed != null ? G.icollapsed : busy; G.icollapsed_now = folded;
    if (folded) return `<div class="ins min"><div class="itabs">${tabs.map(t => `<button data-a="itab" data-v="${t[0]}">${t[1]}${t[0] !== 'log' ? '<i></i>' : ''}</button>`).join('')}<button data-a="icol" class="icol">▴</button></div></div>`;
    return `<div class="ins"><div class="itabs">${tabs.map(t => `<button class="${t[0] === cur ? 'on' : ''}" data-a="itab" data-v="${t[0]}">${t[1]}${t[0] !== cur && t[0] !== 'log' ? '<i></i>' : ''}</button>`).join('')}<button data-a="icol" class="icol">▾</button></div><div class="ibody">${tabs.find(t => t[0] === cur)[2]}</div></div>`;
  }
  function powInfo(id, mode) {
    const tre = mode === 'treasury', t = tre ? S.TRE_TEXT[id] : S.CAS_TEXT[id], name = tre ? S.POW[id].kit : S.POW[id].cas;
    cardPop(S.powImg(id, tre ? null : 'casual'), name.toUpperCase(), `<div class="cpop-txt"><b>When:</b> ${t[0]}<br>${t[1]}</div>`);
  }

  /* ---------- minimal table ---------- */
  function mval(c) { return c == null ? '?' : c === -10 ? '−10' : String(c); }
  function minOpps(v, row, turnFn) {
    return `<div class="mopps">${v.seats.map((q, i) => i === v.me ? '' : `<div class="mrow ${turnFn(i) ? 'turn' : ''}">${seatDot(q)}<span class="mn">${esc(q.name)}</span>${row(q, i)}</div>`).join('')}</div>`;
  }
  function minTable(v, live, powBtn) {
    const me = v.seats[v.me];
    return `<div class="mtable">${v.table.map((c, j) => `<div class="mt ${c == null ? 'hid' : ''}"><b>${mval(c)}</b><small>${esc(tableLabel(v, j, c, live).replace('TABLE ', 'T').replace('SEEN BY YOU', 'SEEN'))}</small></div>`).join('')}<div class="msep"></div><div class="mt mine"><b>${mval(me.card)}</b><small>YOURS</small></div></div>${powBtn ? `<div class="mpow">${powBtn}</div>` : ''}`;
  }
  function minNotes(v, lines) {
    const L = v.phase === 'scored' && lines && lines.length ? `<div class="mnote">${lines.slice(0, 3).map(x => `<p>${esc(x)}</p>`).join('')}</div>` : '';
    return L + `<details class="mlog"><summary>Game log</summary><div class="logbox">${v.log.slice(-30).reverse().map(l => `<div class="${l.tag}">${esc(l.t)}</div>`).join('')}</div></details>`;
  }

  /* ---------- casual ---------- */
  function casualScreen(v) {
    S.bearBull = true;
    const me = v.me, s = v.seats[me], need = v.need || [], my = need.indexOf(me) >= 0, plus = v.mode === 'plus';
    const title = (v.free ? 'FREE MODE' : plus ? 'CASUAL PLUS' : 'CASUAL LITE') + ' · R' + v.round;
    const reveal = v.privUp, MIN = A.settings.minimal;
    let h = gbar(title, 'PRICE ' + v.price, '<button data-a="pguide">?</button>') + scoreBar(v);
    const casChips = (q, i) => {
      const chips = [];
      if (q.method && S.Learn && i !== me) chips.push(`<span class="chip meth">${S.Learn.M[q.method].short}</span>`);
      if (q.call) chips.push(`<span class="chip ${q.call}">${q.call}${q.flip ? ' ↺' : ''}</span>`);
      else if (q.cl && ['calls', 'calllast'].indexOf(v.phase) >= 0) chips.push('<span class="chip wait">CALLS LAST</span>');
      else if (v.phase === 'calls' || v.phase === 'calllast') chips.push(`<span class="chip wait">${i === me ? 'CALL ' : ''}#${v.callOrder.indexOf(i) + 1}</span>`);
      if (i === v.dealer) chips.push('<span class="chip">DEALER</span>');
      if (q.dd) chips.push('<span class="chip hot">2×</span>');
      if (q.back != null) chips.push(`<span class="chip pow">➜ ${esc(v.seats[q.back].name)}</span>`);
      if (i !== me && q.power && (v.free || q.used || v._all)) chips.push(`<span class="chip pow">${S.POW[q.power].cas}${q.used ? ' ✓' : ''}</span>`);
      if (!plus && q.boost === false && i !== me) chips.push('<span class="chip pow">BOOST ✓</span>');
      return chips.join('');
    };
    const toks = q => '●'.repeat(Math.min(q.tokens, 3)) + '○'.repeat(Math.max(0, 3 - q.tokens)) + (q.tokens > 3 ? ' +' + (q.tokens - 3) : '');
    h += MIN ? minOpps(v, (q, i) => `${q.talk && q.talk !== 'quiet' && v.phase !== 'info' ? `<span class="mx">${q.talk === 'up' ? '↑' : '↓'}</span>` : ''}${q.card != null ? `<span class="mc">${mval(q.card)}</span>` : ''}<span class="mk">${toks(q)}</span><span class="ms">${casChips(q, i)}</span>`, i => need.indexOf(i) >= 0 && ['info', 'announce', 'calls', 'calllast'].indexOf(v.phase) >= 0) : `<div class="gopps n${v.seats.length - 1}">${v.seats.map((q, i) => {
      if (i === me) return '';
      const turn = need.indexOf(i) >= 0 && ['info', 'announce', 'calls', 'calllast'].indexOf(v.phase) >= 0;
      const showCard = q.card != null;
      return `<div class="oseat ${turn ? 'turn' : ''} ${v.winner === i && v.phase === 'over' ? 'win' : ''}">
        <div class="nm">${seatDot(q)}<span>${esc(q.name)}</span></div>
        <div class="mid"><div class="minis">${showCard ? popImg(S.cardImg(q.card), q.name + '\'s card') : popImg('assets/cards/B_NUMBER.webp', q.name + '\'s card (hidden)')}${powMini(q, plus ? 'casual' : null, v)}</div><div class="tok">${toks(q)}</div></div>
        ${q.talk && q.talk !== 'quiet' && v.phase !== 'info' ? `<div class="say">${q.talk === 'up' ? '⬆' : '⬇'} “${esc(q.talkLine || '')}”</div>` : ''}<div class="chips">${casChips(q, i)}</div></div>`;
    }).join('')}</div>`;
    h += MIN ? minTable(v, !v.tableShown, plus ? (s.power ? `<button data-a="powinfo" data-id="${s.power}" data-m="casual" class="${s.used ? 'used' : ''}">${S.POW[s.power].cas}${s.used ? ' · used' : ''}</button>` : '') : `<button data-a="litemenu" class="${s.boost ? '' : 'used'}">Boost${s.boost ? ' · 1 use' : ' · used'}</button>`) : `<div class="tablezone ${dealAnim(v)}"><i class="lampc"></i>${v.table.map((c, j) => `<div class="tc">${popImg(cardSrc(c), 'Table card ' + (j + 1))}${tableLabel(v, j, c, !v.tableShown)}</div>`).join('')}<div class="sep"></div><div class="tc mine">${popImg(S.cardImg(s.card), 'Your card')}YOUR CARD</div>${myPowerCard(v, me, plus ? 'casual' : 'lite')}</div>`;
    const E = S.Casual.est(v, me);
    const lean = E.e > v.price ? 'BUY' : E.e < v.price ? 'SELL' : 'LEVEL';
    h += `<div class="you ${need.indexOf(me) >= 0 && ['info', 'announce', 'calls', 'calllast'].indexOf(v.phase) >= 0 ? 'turn' : ''}"><div class="ye"><small>ESTIMATE</small><b>${S.round1(E.e)}</b></div><div class="yl ${lean}"><small>vs ${v.price}</small><b>${lean === 'LEVEL' ? '=' : lean}</b></div><div class="yi"><div class="tok">${toks(s)}</div><div class="small muted">you know ${E.k} of ${v.n + 3}</div><div class="chips">${casChips(s, me)}</div></div></div>`;
    h += casualAction(v, me, my);
    h += epriCas(v, me);
    if (v._all) h += '<p class="small muted" style="margin:0 12px 10px">Show all cards is on (practice). Turn it off in the menu.</p>';
    h += MIN ? minNotes(v, v.phase === 'scored' ? S.Coach.casualRound(v, me) : null) : insights(v, v.phase === 'scored' ? S.Coach.casualRound(v, me) : null);
    if (v.free) h += freePicker(v, me);
    return h;
  }
  function freePicker(v, me) {
    const s = v.seats[me];
    return `<details style="margin:0 10px 12px"><summary>FREE MODE · SWITCH YOUR POWER (${S.POW[s.power].cas}${s.used ? ' · used' : ''})</summary><div><div class="opts">${Object.keys(S.POW).map(id => `<button class="${id === s.power ? 'on' : ''}" data-a="setpow" data-id="${id}">${S.POW[id].cas}</button>`).join('')}</div><p class="small muted">A switch gives you a fresh copy. It works at its own timing point.</p></div></details>`;
  }
  function casualAction(v, me, my) {
    const s = v.seats[me], ph = v.phase, sel = A.G.sel;
    const waitingOn = (v.need || []).filter(i => i !== me).map(i => v.seats[i].name);
    if (ph === 'over') return `<div class="act"><h3>GAME OVER</h3><p>${esc(v.seats[v.winner].name)} wins.</p></div>`;
    if (ph === 'scored') {
      const lines = S.Coach.casualRound(v, me);
      const res = v.res === 'PUSH' ? 'EXACTLY EQUAL' : v.res + ' WINS';
      return `<div class="act result ${s.result === 'right' ? 'win' : s.result === 'wrong' ? 'lose' : ''}"><div class="eyebrow">ROUND ${v.round} RESULT</div><h3>TOTAL ${v.total} · ${res}</h3><p>You called <b>${s.call}</b>: ${s.result === 'right' ? '<span class="pos">right, +' + s.gain + '</span>' : s.result === 'push' ? 'push' : '<span class="neg">wrong' + (s.gain ? ' (' + fmt(s.gain) + ')' : '') + '</span>'}. ${v.winner != null ? '<b>' + esc(v.seats[v.winner].name) + ' reaches 3 tokens and wins!</b>' : ''}</p>
        ${my ? `<button class="btn blue" data-a="act" data-t="ready">${v.winner != null ? 'SEE THE GAME REPORT ▸' : 'NEXT ROUND ▸'}</button>` : `<p class="small muted"><span class="spin"></span> Waiting for ${esc(waitingOn.join(', '))}…</p>`}</div>`;
    }
    if (!my) return `<div class="act"><p class="small"><span class="spin"></span> ${phaseLabel(v)} · waiting for ${esc(waitingOn.join(', ') || 'the table')}…</p></div>`;
    if (ph === 'info') {
      const opts = S.Casual.infoOptions(v, me);
      if (!opts.length) return `<div class="act"><h3>INFORMATION</h3><p>${S.POW[s.power].cas} is not an information power${s.used ? ' (already used)' : ''}. Switch power below or continue.</p><button class="btn blue" data-a="act" data-t="pass">CONTINUE ▸</button></div>`;
      const id = sel.info && opts.indexOf(sel.info) >= 0 ? sel.info : opts[0];
      const tg = id === 'P01' ? v.seats.filter((q, j) => j !== me).map(q => `<button class="${sel.target === q.i ? 'on' : ''}" data-a="sel" data-k="target" data-v="${q.i}">${esc(q.name)}</button>`).join('')
        : [0, 1, 2].filter(j => !v.tableUp[j] && (id === 'P03' || v.table[j] == null)).map(j => `<button class="${sel.target === j ? 'on' : ''}" data-a="sel" data-k="target" data-v="${j}">Table ${j + 1}</button>`).join('');
      return `<div class="act"><div class="eyebrow">STEP 1 · INFORMATION</div><h3>${v.mode === 'lite' ? 'USE YOUR ONE BOOST?' : 'PLAY ' + S.POW[id].cas.toUpperCase() + '?'}</h3>
        ${opts.length > 1 ? `<div class="opts">${opts.map(o => `<button class="${o === id ? 'on' : ''}" data-a="sel" data-k="info" data-v="${o}">${S.POW[o].cas}</button>`).join('')}</div>` : ''}
        <div class="pcard"><img src="${S.powImg(id, 'casual')}"><p class="small">${S.CAS_TEXT[id][1]}</p></div><div class="opts">${tg}</div>
        <div class="row"><button class="btn ghost" data-a="act" data-t="pass">SAVE IT</button><button class="btn blue" data-a="useinfo" data-id="${id}" ${sel.target == null ? 'disabled' : ''}>USE ▸</button></div></div>`;
    }
    if (ph === 'talk') return `<div class="act"><div class="eyebrow">TABLE TALK</div><h3>WHICH WAY DO YOU LEAN?</h3><p>Bluffing is allowed. The computer players remember whether your talk matches your calls.</p><div class="row"><button class="btn" data-a="act" data-t="talk" data-v="up">⬆ HIGHER</button><button class="btn" data-a="act" data-t="talk" data-v="down">⬇ LOWER</button></div><button class="btn ghost" data-a="act" data-t="talk" data-v="quiet">STAY QUIET</button></div>`;
    if (ph === 'announce') {
      const p = s.power;
      if (p === 'P07') return `<div class="act"><div class="eyebrow">ANNOUNCE</div><h3>DOUBLE DOWN?</h3><p>Right: +2 tokens. Wrong: give 1 back. Your edge right now: ${S.round1(Math.abs(S.Casual.est(v, me).e - v.price))}.</p><div class="row"><button class="btn ghost" data-a="act" data-t="announce">NOT NOW</button><button class="btn orange" data-a="act" data-t="announce" data-dd="1">DOUBLE DOWN</button></div></div>`;
      return `<div class="act"><div class="eyebrow">ANNOUNCE</div><h3>BACK A PLAYER?</h3><p>If their call is right you earn 1 token too.</p><div class="opts">${v.seats.filter((q, j) => j !== me).map(q => `<button class="${sel.back === q.i ? 'on' : ''}" data-a="sel" data-k="back" data-v="${q.i}">${esc(q.name)}${q.talk && q.talk !== 'quiet' ? (q.talk === 'up' ? ' ⬆' : ' ⬇') : ''}</button>`).join('')}</div><div class="row"><button class="btn ghost" data-a="act" data-t="announce">NOT NOW</button><button class="btn blue" data-a="backgo" ${sel.back == null ? 'disabled' : ''}>BACK THEM</button></div></div>`;
    }
    if (ph === 'calls' || ph === 'calllast') {
      const before = v.callOrder.filter(i => i !== me && (v.seats[i].call || v.seats[i].cl)).map(i => `${esc(v.seats[i].name)} <b>${v.seats[i].call || 'CALLS LAST'}</b>`);
      const after = v.callOrder.filter(i => i !== me && !v.seats[i].call && !v.seats[i].cl).map(i => esc(v.seats[i].name));
      const cl = ph === 'calls' && S.Casual.canCallLast(v, me);
      return `<div class="act"><div class="eyebrow">${ph === 'calllast' ? 'CALL LAST · EVERYONE ELSE HAS CALLED' : 'YOUR CALL · ' + (v.callOrder.indexOf(me) + 1) + ' OF ' + v.n}</div><h3>HIGHER OR LOWER THAN ${v.price}?</h3>
        <p class="small">Called before you: ${before.join(' · ') || 'nobody yet'}${after.length ? '<br>Still to call: ' + after.join(', ') : ''}</p>
        <div class="row"><button class="btn" style="background:#dcf5e6" data-a="act" data-t="call" data-v="BUY">👍 BUY</button><button class="btn" style="background:#ffe1e1" data-a="act" data-t="call" data-v="SELL">👎 SELL</button></div>
        ${cl ? '<button class="btn cyan" data-a="act" data-t="call" data-v="CL">✊ CALL LAST · PASS MY TURN</button>' : ''}</div>`;
    }
    if (ph === 'reveal1') return `<div class="act"><div class="eyebrow">STOP-LOSS</div><h3>PRIVATE CARDS ARE UP</h3><p>Your estimate now: <b>${S.round1(S.Casual.est(v, me).e)}</b>. You called ${s.call}. Flip once before the table cards turn?</p><div class="row"><button class="btn" data-a="act" data-t="stop">KEEP ${s.call}</button><button class="btn orange" data-a="act" data-t="stop" data-flip="1">FLIP TO ${s.call === 'BUY' ? 'SELL' : 'BUY'}</button></div></div>`;
    if (ph === 'cover') return `<div class="act"><div class="eyebrow">COVER</div><h3>YOUR CALL WAS WRONG</h3><p>Use Cover to take 1 token anyway?</p><div class="row"><button class="btn ghost" data-a="act" data-t="cover">SAVE IT</button><button class="btn blue" data-a="act" data-t="cover" data-use="1">USE COVER</button></div></div>`;
    return '';
  }
  function phaseLabel(v) { return { info: 'Information step', talk: 'Table talk', announce: 'Announcements', calls: 'Calls going round', calllast: 'Call Last', reveal1: 'Private cards up', cover: 'Cover decisions', scored: 'Round scored', quote: 'Quoting', respond: 'Responses', close: 'Closing View', reveal: 'Reveal' }[v.phase] || v.phase; }

  /* ---------- treasury ---------- */
  function treasuryScreen(v) {
    S.bearBull = false;
    const me = v.me, s = v.seats[me], need = v.need || [], my = need.indexOf(me) >= 0, T = S.Treasury;
    const NQ = T.nQ(v), qn = Math.min(v.quoteIdx + 1, NQ), MIN = A.settings.minimal, AID = hasAids(v);
    let h = gbar((v.free ? 'FREE · ' : '') + 'TREASURY · R' + v.round + '/' + v.rounds, v.phase === 'quote' || v.phase === 'respond' ? 'QUOTE ' + qn + '/' + NQ + (NQ > 4 ? ' · LAP ' + (v.quoteIdx < 4 ? 1 : 2) : '') : phaseLabel(v).toUpperCase(), '<button data-a="pguide">?</button><button data-a="help">HELP</button>') + scoreBar(v);
    if (v.ev && v.ev.note && v.phase !== 'scored') h += `<div class="banner">${esc(v.ev.note)}</div>`;
    const quoter = v.phase === 'quote' ? T.quoter(v) : v.quote ? v.quote.seat : -1;
    const treChips = (q, i) => {
      const chips = [];
      if (q.method && S.Learn && i !== me) chips.push(`<span class="chip meth">${S.Learn.M[q.method].short}</span>`);
      if (q.pos) chips.push(`<span class="chip ${q.pos > 0 ? 'buy' : 'sell'}">${AID && i === me ? (q.pos > 0 ? 'YOU OWN ' + q.pos + ' · LONG' : 'YOU OWE ' + (-q.pos) + ' · SHORT') : q.pos > 0 ? 'LONG ' + q.pos : 'SHORT ' + (-q.pos)}</span>`);
      if (i !== me && q.power && (q.used || v._all)) chips.push(`<span class="chip pow">${S.POW[q.power].kit}${q.used ? ' ✓' : ''}</span>`);
      if (q.dd) chips.push('<span class="chip hot">2×</span>'); if (q.ll) chips.push('<span class="chip hot">LOSS LIMIT</span>'); if (q.option) chips.push(`<span class="chip hot">OPT ${q.option !== '?' ? q.option : ''}</span>`);
      if (q.funding) chips.push('<span class="chip pow">FUNDED</span>');
      return chips.join('');
    };
    const tk = (q, big) => `<span class="tkn">${big ? '◆'.repeat(Math.min(q.tokens, 8)) : '◆'}<small>${q.tokens}${big ? ' tokens' : ''}</small></span>`;
    h += MIN ? minOpps(v, (q, i) => { const lq = q.rt && q.rt.length ? q.rt[q.rt.length - 1] : null; return `${q.card != null ? `<span class="mc">${mval(q.card)}</span>` : ''}<span class="mq">${lq ? lq.bid + '/' + lq.ask : ''}</span><span class="mk">◆${q.tokens}</span><span class="ms">${i === quoter && v.phase === 'quote' ? '<span class="chip hot">QUOTING</span>' : ''}${treChips(q, i)}</span>`; }, i => i === quoter) : `<div class="gopps n${v.seats.length - 1}">${v.seats.map((q, i) => {
      if (i === me) return '';
      const lq = q.rt && q.rt.length ? q.rt[q.rt.length - 1] : null;
      const showCard = q.card != null;
      return `<div class="oseat ${i === quoter ? 'turn' : ''}"><div class="nm">${seatDot(q)}<span>${q.desk} · ${esc(q.name)}</span></div>
        <div class="mid"><div class="minis">${(showCard ? popImg(S.cardImg(q.card), q.name + '\'s card') : popImg('assets/cards/B_NUMBER.webp', q.name + '\'s card (hidden)')) + powMini(q, 'treasury', v)}</div>${tk(q)}</div>
        ${lq ? `<div class="say">quoted ${lq.bid} / ${lq.ask}</div>` : ''}<div class="chips">${i === quoter && v.phase === 'quote' ? '<span class="chip hot">QUOTING</span>' : ''}${treChips(q, i)}</div></div>`;
    }).join('')}</div>`;
    h += MIN ? minTable(v, v.phase !== 'scored' && v.phase !== 'over', s.power ? `<button data-a="powinfo" data-id="${s.power}" data-m="treasury" class="${s.used ? 'used' : ''}">${S.POW[s.power].kit}${s.used ? ' · used' : ''}</button>` : '') : `<div class="tablezone ${dealAnim(v)}"><i class="lampc"></i>${v.table.map((c, j) => `<div class="tc">${popImg(cardSrc(c), 'Table card ' + (j + 1))}${tableLabel(v, j, c, v.phase !== 'scored' && v.phase !== 'over')}</div>`).join('')}<div class="sep"></div><div class="tc mine">${popImg(S.cardImg(s.card), 'Your card')}YOUR CARD</div>${myPowerCard(v, me, 'treasury')}</div>`;
    const E = T.est(v, me);
    const pub = S.round1(T.publicEst(v)), diff = S.round1(E.e - pub);
    h += `<div class="you ${my && (v.phase === 'quote' || v.phase === 'respond' || v.phase === 'close') ? 'turn' : ''}"><div class="ye"><small>ESTIMATE</small><b>${S.round1(E.e)}</b></div><div class="yl ${diff > 0.5 ? 'BUY' : diff < -0.5 ? 'SELL' : 'LEVEL'}"><small>market ${pub}</small><b>${diff > 0 ? '+' : ''}${diff}</b></div><div class="yi"><div>${tk(s, 1)}</div><div class="small muted">you know ${E.k} of 7</div><div class="chips">${treChips(s, me) || '<span class="chip wait">FLAT</span>'}</div></div></div>`;
    h += treasuryAction(v, me, my);
    h += epriTre(v, me);
    if (v._all) h += '<p class="small muted" style="margin:0 12px 10px">Show all cards is on (practice). Turn it off in the menu.</p>';
    h += MIN ? minNotes(v, v.phase === 'scored' ? S.Coach.treasuryRound(v, me) : null) : insights(v, v.phase === 'scored' ? S.Coach.treasuryRound(v, me) : null);
    return h;
  }
  function powerPanel(v, me) {
    const s = v.seats[me], T = S.Treasury;
    if (s.used) return '';
    const id = s.power, can = T.canUse(v, me), t = S.TRE_TEXT[id], sel = A.G.sel;
    if (!can) return '';
    let ctl = '';
    if (id === 'P01') ctl = `<div class="opts">${v.seats.filter((q, j) => j !== me).map(q => `<button data-a="tpow" data-target="${q.i}">See ${esc(q.name)}</button>`).join('')}</div>`;
    else if (id === 'P02' || id === 'P03') ctl = `<div class="opts">${[0, 1, 2].filter(j => !v.tableUp[j] && (id === 'P03' || v.table[j] == null)).map(j => `<button data-a="tpow" data-target="${j}">Table ${j + 1}</button>`).join('')}</div>`;
    else if (id === 'P04') ctl = `<div class="opts"><button data-a="tpow" data-side="HIGH">Option HIGH</button><button data-a="tpow" data-side="LOW">Option LOW</button></div>`;
    else if (id === 'P05') ctl = '';
    else ctl = `<div class="opts"><button data-a="tpow">Use ${S.POW[id].kit}</button></div>`;
    return `<div class="pcard"><img src="${S.powImg(id)}"><div class="small"><b>${S.POW[id].kit}</b> · available now<br>${t[1]}${ctl}</div></div>`;
  }
  function treasuryAction(v, me, my) {
    const s = v.seats[me], ph = v.phase, T = S.Treasury, need = v.need || [];
    const waitingOn = need.filter(i => i !== me).map(i => v.seats[i].name);
    const borrow = T.canBorrow(v, me) ? '<button class="btn cyan" data-a="act" data-t="borrow">BORROW 1 TOKEN (FUNDING DESK)</button>' : '';
    if (ph === 'over') return `<div class="act"><h3>GAME OVER</h3></div>`;
    if (ph === 'scored') {
      const h = v.history[v.history.length - 1];
      const rows = v.seats.map((q, i) => { const b = h.seats[i].b; return `<tr><td>${esc(q.name)}</td><td>${q.card}</td><td>${b.trades}</td><td class="${cls(b.raw)}">${fmt(b.raw)}</td><td>${b.cv ? '+5' : ''}${b.view != null ? ' <span class="muted">(' + b.view + ')</span>' : ''}</td><td>${[b.option ? 'opt ' + fmt(b.option) : '', b.cover ? 'cover +' + b.cover : '', b.funding ? 'fund ' + fmt(b.funding) : '', b.power ? (b.dd ? 'DD ' : 'LL ') + fmt(b.power) : ''].filter(Boolean).join(', ')}</td><td class="${cls(b.final)}"><b>${fmt(b.final)}</b></td></tr>`; }).join('');
      return `<div class="act"><div class="eyebrow">ROUND ${v.round} SETTLED</div><h3>SETTLEMENT ${h.settle}${h.ev.fx ? ' (FX +5)' : ''}</h3><p class="small">Table ${h.table.join(', ')}</p>
        <table class="t"><tr><th>DESK</th><th>CARD</th><th>TR</th><th>P&amp;L</th><th>CV</th><th>EXTRAS</th><th>ROUND</th></tr>${rows}</table>
        ${need.indexOf(me) >= 0 ? `<button class="btn blue" data-a="act" data-t="ready">${v.round >= v.rounds ? 'SEE THE GAME REPORT ▸' : 'NEXT ROUND ▸'}</button>` : `<p class="small muted"><span class="spin"></span> Waiting for ${esc(waitingOn.join(', '))}…</p>`}</div>`;
    }
    if (ph === 'quote' && T.quoter(v) === me && my && hasAids(v)) return aidQuote(v, me, s);
    if (ph === 'respond' && my && v.quote && hasAids(v)) return aidRespond(v, me, s, borrow);
    if (ph === 'quote' && T.quoter(v) === me && my) {
      const e = T.est(v, me).e;
      if (A.form.bid == null) { const w = 2; A.form.bid = Math.round(e - s.pos * 0.8 - w / 2); A.form.spread = w; }
      const bid = A.form.bid, sp = A.form.spread;
      return `<div class="act"><div class="eyebrow">YOUR TURN TO QUOTE</div><h3>MAKE A TWO-WAY PRICE</h3>
        <div class="quote"><div class="q bid"><small>BID · YOU BUY</small><b>${bid}</b></div><div class="q ask"><small>ASK · YOU SELL</small><b>${bid + sp}</b></div></div>
        <div class="row" style="align-items:center"><div class="stepper"><button data-a="bid" data-d="-1">−</button><div class="small" style="flex:1;text-align:center">MOVE<br>QUOTE</div><button data-a="bid" data-d="1">+</button></div>
        <div class="stepper"><button data-a="spread" data-d="-1">−</button><div class="small" style="flex:1;text-align:center">SPREAD<br><b>${sp}</b></div><button data-a="spread" data-d="1">+</button></div></div>
        <div style="height:10px"></div><button class="btn blue" data-a="quote">QUOTE ${bid} / ${bid + sp} ▸</button>${powerPanel(v, me)}</div>`;
    }
    if (ph === 'respond' && my && v.quote) {
      const q = v.quote;
      return `<div class="act"><div class="eyebrow">${esc(v.seats[q.seat].name.toUpperCase())} QUOTES</div>
        <div class="quote"><div class="q bid"><small>BID · YOU SELL AT</small><b>${q.bid}</b></div><div class="q ask"><small>ASK · YOU BUY AT</small><b>${q.ask}</b></div></div>
        <div class="row"><button class="btn" style="background:#dcf5e6" data-a="act" data-t="resp" data-v="buy">BUY ${q.ask}</button><button class="btn" style="background:#ffe1e1" data-a="act" data-t="resp" data-v="sell">SELL ${q.bid}</button></div>
        <button class="btn ghost" data-a="act" data-t="resp" data-v="pass">PASS</button>${borrow}${powerPanel(v, me)}</div>`;
    }
    if (ph === 'close' && my) {
      if (A.form.view == null) A.form.view = Math.round(T.est(v, me).e);
      return `<div class="act"><div class="eyebrow">CLOSING VIEW · CLOSEST EARNS +5</div><h3>YOUR FINAL ESTIMATE</h3>
        <div class="row" style="align-items:center"><div class="stepper"><button data-a="cv" data-d="-1">−</button><div class="v">${A.form.view}</div><button data-a="cv" data-d="1">+</button></div></div>
        <label class="lbl">ONE REASON (OPTIONAL)</label><input class="field" data-bind="reason" maxlength="120" value="${esc(A.form.reason || '')}" placeholder="e.g. Research Note showed a 14">
        <div style="height:10px"></div>${powerPanel(v, me)}<button class="btn blue" data-a="submitview">SUBMIT ${A.form.view} ▸</button></div>`;
    }
    if (ph === 'reveal' && my) return `<div class="act"><div class="eyebrow">TRADE COVER</div><h3>REMOVE YOUR WORST LOSING TRADE?</h3><div class="row"><button class="btn ghost" data-a="act" data-t="cover">NO</button><button class="btn blue" data-a="act" data-t="cover" data-use="1">USE TRADE COVER</button></div></div>`;
    let txt = phaseLabel(v);
    if (ph === 'quote') txt = esc(v.seats[T.quoter(v)].name) + ' is quoting';
    if (ph === 'respond' && v.quote) txt = `${esc(v.seats[v.quote.seat].name)} quoted ${v.quote.bid} / ${v.quote.ask}` + (v.quote.seat === me ? ' (your quote)' : '') + ' · waiting for responses';
    return `<div class="act"><p class="small"><span class="spin"></span> ${txt}${waitingOn.length ? ' · ' + esc(waitingOn.join(', ')) : ''}…</p>${borrow}${powerPanel(v, me)}</div>`;
  }

  /* =================== v24: FREE MODE LEARNING (SPREAD INTELLIGENCE) =================== */
  const LRN = () => S.Learn;
  const intelOn = () => A.settings.fmIntel !== false;
  const fmStyle = () => A.settings.fmStyle || 'challenge';
  const STYLE_INFO = { guided: ['GUIDED', 'analysis before you decide'], challenge: ['CHALLENGE', 'decide, then see it'], independent: ['INDEPENDENT', 'play alone, review at the end'] };
  function mDot(id) { const m = LRN().M[id]; return `<span class="dot" style="background:${m.color}"></span>`; }
  function fmDefaults(s) {
    if (!s.table) s.table = 'casual';
    if (!s.mc || !s.mc.length) s.mc = ['leo', 'kit', 'nova', 'mira', 'kai', 'rex'];
    if (!s.mt || !s.mt.length) s.mt = ['kai', 'maya', 'zed'];
    if (!s.level || s.level === 'classic') s.level = 'desk';
    if (!s.rounds) s.rounds = 1;
    return s;
  }
  function intelCard() {
    const st = fmStyle();
    return `<div class="card fm-card"><div class="eyebrow">SPREAD INTELLIGENCE</div><h3 style="font-size:22px">LEARN WHILE YOU PLAY</h3>
      <button class="fm-tog ${intelOn() ? 'on' : ''}" data-a="fmIntel"><span>Show E · P · R · I analysis</span><i></i></button>
      <p class="small muted">Estimate, Probability, Risk, Information. Free Mode only. Never shown in scored games.</p>
      ${intelOn() ? `<label class="lbl">LEARNING SETTING</label><div class="fm-styles">${Object.keys(STYLE_INFO).map(k => `<button class="${st === k ? 'on' : ''}" data-a="fmStyle" data-v="${k}"><b>${STYLE_INFO[k][0]}</b><small>${STYLE_INFO[k][1]}</small></button>`).join('')}</div>
      <p class="small muted">${st === 'challenge' ? 'Recommended: you lock your decision first, so you test your own judgement, not copy the panel.' : st === 'guided' ? 'The panel is open before every decision, with what each method would do.' : 'No panel during play. The full method review comes in the game report.'}</p>` : ''}</div>`;
  }
  function freeSetup() {
    const s = fmDefaults(A.setup), L = LRN(), tb = s.table;
    let h = `${topbar('FREE MODE')}<div class="scr">${intelCard()}
      <label class="lbl">PRACTICE TABLE</label><div class="seg">${[['casual', 'CASUAL'], ['treasury', 'TREASURY'], ['academy', 'ACADEMY']].map(t => `<button class="${tb === t[0] ? 'on' : ''}" data-a="fmTable" data-v="${t[0]}">${t[1]}</button>`).join('')}</div>`;
    if (tb === 'academy') {
      const best = S.load('academy', {});
      h += `<p class="small muted">Five short drills, five questions each. Every answer shows the working.</p>${L.DRILLS.map(d => `<button class="tile row fm-drill" data-a="drill" data-id="${d.id}"><span class="fm-ic">${d.icon}</span><span class="tx"><b>${d.name.toUpperCase()}</b><span class="td">${d.desc}${best[d.id] != null ? ' · best ' + best[d.id] + '/5' : ''}</span></span><i>›</i></button>`).join('')}</div>`;
      return h;
    }
    const tre = tb === 'treasury', list = tre ? L.TRE : L.CAS, pick = tre ? s.mt : s.mc, need = tre ? 3 : s.n - 1, chosen = pick.slice(0, need);
    h += tre ? `${levelPicker(s).replace(/<button[^>]*data-v="classic"[^>]*>[\s\S]*?<\/button>/, '')}<label class="lbl">ROUNDS</label><div class="seg">${[1, 3, 6].map(r => `<button class="${s.rounds === r ? 'on' : ''}" data-a="set" data-f="rounds" data-v="${r}">${r}</button>`).join('')}</div>`
      : `<label class="lbl">PLAYERS AT THE TABLE</label><div class="seg">${[4, 5, 6, 7].map(n => `<button class="${s.n === n ? 'on' : ''}" data-a="set" data-f="n" data-v="${n}">${n}</button>`).join('')}</div><p class="small muted">Market price ${S.Casual.PRICE[s.n]} · ${s.n + 3} cards count. All powers open; switch any time.</p>`;
    h += `<label class="lbl">METHOD PLAYERS · PICK ${need} (TAP IN ORDER)</label><p class="small muted" style="margin-top:-4px">Each computer player sticks to one textbook method, so you can see how it does.</p>
      <div class="opps">${list.map(id => { const m = L.M[id], on = chosen.indexOf(id) >= 0; return `<button class="opp ${on ? 'on' : ''}" data-a="mopp" data-id="${id}"><span class="av" style="background:${m.color}">${m.name[0]}</span><span><b>${m.name}${on ? ' · ' + (chosen.indexOf(id) + 1) : ''}</b><small>${m.method}</small></span></button>`; }).join('')}</div>
      <details class="fm-meth"><summary>WHAT EACH METHOD DOES</summary><div>${list.map(id => `<p class="small">${mDot(id)}<b>${L.M[id].name} · ${L.M[id].method}</b><br>${L.M[id].line}</p>`).join('')}</div></details>
      <div style="height:10px"></div><button class="btn blue" data-a="start" ${chosen.length < need ? 'disabled' : ''}>START PRACTICE ▸</button></div>`;
    return h;
  }
  function startFree() {
    const s = fmDefaults(A.setup), tre = s.table === 'treasury', need = tre ? 3 : s.n - 1, ids = (tre ? s.mt : s.mc).slice(0, need);
    S.save('setup.free', s); S.save('name', myName());
    const players = [{ name: myName(), type: 'human' }].concat(ids.map(id => ({ name: LRN().M[id].name, type: 'cpu', method: id })));
    if (tre) startGame('treasury', { rounds: s.rounds, events: false, level: s.level || 'desk', free: true, players }, { net: 'local', seats: { 0: 'local' } });
    else startGame('casual', { mode: 'plus', free: true, players }, { net: 'local', seats: { 0: 'local' } });
  }

  /* ---- E·P·R·I panel pieces ---- */
  function epriCache(key, fn) { const G = A.G || {}; G.ec = G.ec || {}; if (!(key in G.ec)) { const ks = Object.keys(G.ec); if (ks.length > 40) G.ec = {}; G.ec[key] = fn(); } return G.ec[key]; }
  const pc = x => Math.round(x * 100) + '%';
  function pbar(hi, lo, lh, ll) {
    const h = Math.round(hi * 100), l = Math.round(lo * 100), m = Math.max(0, 100 - h - l);
    return `<div class="epbar"><span class="b" style="width:${h}%">${h >= 18 ? (lh || 'BUY') + ' ' + h + '%' : ''}</span><span class="m" style="width:${m}%"></span><span class="s" style="width:${l}%">${l >= 18 ? (ll || 'SELL') + ' ' + l + '%' : ''}</span></div>`;
  }
  function erow(k, title, body, open) { return `<details class="erow e${k}" ${open ? 'open' : ''}><summary><span class="ek">${k}</span><span class="et"><small>${title}</small>${body[0]}</span></summary>${body[1] ? `<div class="ex">${body[1]}</div>` : ''}</details>`; }
  function readLine(p) {
    const L = LRN(), m = p.method ? L.M[p.method] : null, what = p.call ? p.call : (p.talk === 'up' ? 'talked higher' : 'talked lower');
    const w = !m ? (p.cpu ? 'computer player' : 'a person: check their past talk') : p.method === 'zed' ? 'Bluffer: his talk is noise, discount it' : p.method === 'kit' ? 'Herder: copies the crowd, weak signal' : p.method === 'mira' ? 'Contrarian: may be going against the table, weak signal' : p.method === 'rex' ? 'Overconfident: honest but noisy' : m.method + ': reads the cards honestly, a real signal';
    return `<b>${esc(p.name)}</b> ${what} · ${w}`;
  }
  function epriCasBody(A1, myCall) {
    const L = LRN(), dd = A1.ddEV, side = A1.best;
    const e = [`<b>${S.round1(A1.e)}</b>, ${S.round1(Math.abs(A1.edge))} ${A1.edge >= 0 ? 'above' : 'below'} the price (your usual formula)`, `You know ${A1.k} of ${A1.n} cards. Known + unseen × (130 − known) ÷ cards left.`];
    const p = [`${pbar(A1.p.hi, A1.p.lo)}<span class="small">Exactly ${A1.price} (no score): ${pc(A1.p.eq)}</span>`, `Counted over all ${L.fmtN(A1.p.N)} possible deals of the unseen cards.`];
    const lose = 1 - A1.pb;
    const r = [`Even the best side (${side}) loses ${Math.round(lose * 10)} times in 10. Double Down: +2 or −1 → worth <b>${dd >= 0 ? '+' : ''}${dd.toFixed(2)} tokens</b> on average${dd >= 0.2 ? ' (Kelly: yes)' : dd > 0 ? ' (small: Kelly says not yet)' : ' (negative)'}.`, `Likely total range (8 deals in 10): ${A1.range.lo} to ${A1.range.hi}. Extremes ${A1.range.min} to ${A1.range.max}.`];
    const bay = A1.bayes, moved = Math.round((Math.max(bay.hi, bay.lo) - A1.pb) * 100), reads = A1.prior.filter(x => x.call || x.talk);
    const ivGain = Math.round((A1.iv.after - A1.iv.now) * 100);
    const i = [`${ivGain >= 1 ? `Seeing one more card would lift your best call from ${pc(A1.iv.now)} to ${pc(A1.iv.after)}.` : `One more card would hardly change your odds (${pc(A1.iv.now)}).`}${reads.length ? ` Reading the table: <b>${A1.bbest} ${pc(A1.bp)}</b>${A1.bbest !== side ? ' (the table flips the odds!)' : moved ? ' (' + (moved > 0 ? '+' : '') + moved + ' points)' : ''}.` : ' Nobody has called or talked yet.'}`, reads.map(readLine).join('<br>')];
    let verdict = '';
    if (myCall) verdict = myCall === A1.bbest ? `✓ Your ${myCall} matches the numbers. A good decision, whatever the cards show.` : `✗ Your ${myCall} goes against the numbers (${A1.bbest} ${pc(A1.bp)}). Right or wrong this round, over many rounds it costs.`;
    return { rows: erow('E', 'ESTIMATE', e) + erow('P', 'PROBABILITY · ALL ' + L.fmtN(A1.p.N) + ' DEALS', p) + erow('R', 'RISK', r) + erow('I', 'INFORMATION', i), verdict };
  }
  function epriBox(title, inner, verdict, ok) {
    return `<div class="epri"><div class="eh"><span>E · P · R · I</span><em>${title}</em></div>${inner}${verdict ? `<div class="ev ${ok ? '' : 'bad'}">${verdict}</div>` : ''}<p class="small" style="margin:6px 2px 0;opacity:.7">Tap a line for the working.</p></div>`;
  }
  function epriCas(v, me) {
    if (!v.free || !intelOn() || !LRN()) return '';
    const st = fmStyle(), s = v.seats[me], need = v.need || [], ph = v.phase, my = need.indexOf(me) >= 0;
    const deciding = my && (ph === 'calls' || ph === 'calllast' || (ph === 'announce' && s.power === 'P07'));
    if (deciding && !s.call) {
      if (st === 'independent') return '';
      if (st === 'challenge') return `<div class="elock"><h3>ANALYSIS LOCKED</h3><p class="small">E · P · R · I opens after you lock your call. Trust your own read first.</p></div>`;
      const sn = LRN().snap(v, me), A1 = epriCache('c' + JSON.stringify(sn), () => LRN().analyse(null, null, sn)), B = epriCasBody(A1, null);
      const kel = A1.ddEV >= 0.2;
      const sug = ph === 'announce' ? `Kelly: ${kel ? 'Double Down (2p − 1 = ' + A1.ddEV.toFixed(2) + ')' : 'not now (2p − 1 = ' + A1.ddEV.toFixed(2) + ', under 0.2)'}` : `Numbers say <b>${A1.bbest}</b> (${pc(A1.bp)}).`;
      return epriBox('GUIDED · BEFORE YOU DECIDE', B.rows, '➜ ' + sug, true);
    }
    if (s.call && s.snap && s.snap.r === v.round && st !== 'independent' && ['calls', 'calllast', 'reveal1', 'cover', 'announce'].indexOf(ph) >= 0) {
      const sn = s.snap, A1 = epriCache('c' + JSON.stringify(sn), () => LRN().analyse(null, null, sn)), B = epriCasBody(A1, s.call);
      return epriBox(st === 'challenge' ? 'AFTER YOUR CALL' : 'YOUR CALL', B.rows, B.verdict, s.call === A1.bbest);
    }
    if (ph === 'scored' && st !== 'independent') return casReadings(v, me);
    return '';
  }
  function casReadings(v, me) {
    const L = LRN(), R = (v.lrn && v.lrn[me]) || [], x = R.filter(z => z.r === v.round)[0];
    let h = '';
    if (x) h += `<div class="card fm-read"><div class="eyebrow">HOW EACH METHOD READ THIS ROUND · FROM YOUR SEAT</div><p class="small muted">Same cards you saw, same calls before you. Total ${x.total} → ${x.res === 'PUSH' ? 'exactly equal' : x.res + ' wins'}.</p>
      <table class="t fm-t"><tr><th>METHOD</th><th>CALL</th><th>WHY</th><th></th></tr>${x.rows.map(r => `<tr class="${r.call === x.call ? 'me' : ''}"><td>${mDot(r.id)}${L.M[r.id].method}</td><td><b>${r.call}</b>${r.dd ? ' 2×' : ''}</td><td class="small">${esc(r.why)}</td><td>${r.right == null ? '–' : r.right ? '<span class="pos">✓</span>' : '<span class="neg">✗</span>'}</td></tr>`).join('')}
      <tr class="fm-you"><td><b>YOU</b></td><td><b>${x.call}</b>${x.dd ? ' 2×' : ''}</td><td class="small">${x.call === x.bbest ? 'with the numbers' : 'against the numbers'}</td><td>${x.res === 'PUSH' ? '–' : x.call === x.res ? '<span class="pos">✓</span>' : '<span class="neg">✗</span>'}</td></tr></table>
      <p class="small muted">Shaded rows called the same as you.</p></div>`;
    const cpu = v.seats.filter(q => q.method);
    if (cpu.length) h += `<div class="card fm-read"><div class="eyebrow">THE METHOD PLAYERS THIS ROUND</div>${cpu.map(q => `<div class="fm-cp">${mDot(q.method)}<b>${esc(q.name)}</b> · ${L.M[q.method].method} · called <b>${q.call || '–'}</b>${q.dd ? ' 2×' : ''}${q.mp ? ` <span class="muted">(${pc(q.mp.p)} for it)</span>` : ''} ${q.result === 'right' ? '<span class="pos">✓</span>' : q.result === 'wrong' ? '<span class="neg">✗</span>' : ''} · ${q.tokens} tok</div>`).join('')}</div>`;
    return h;
  }

  /* Treasury */
  function epriTre(v, me) {
    if (!v.free || !intelOn() || !LRN()) return '';
    const st = fmStyle(), s = v.seats[me], need = v.need || [], ph = v.phase, my = need.indexOf(me) >= 0, T = S.Treasury, L = LRN();
    const quoting = ph === 'quote' && T.quoter(v) === me && my, responding = ph === 'respond' && my && v.quote && v.quote.seat !== me;
    if (quoting || responding) {
      if (st === 'independent') return '';
      if (st === 'challenge') return `<div class="elock"><h3>ANALYSIS LOCKED</h3><p class="small">E · P · R · I opens after you ${quoting ? 'send your quote' : 'decide'}. Trust your own read first.</p></div>`;
      const key = 't' + v.round + ':' + v.quoteIdx + ':' + ph + ':' + s.pos + ':' + JSON.stringify(s.known) + v.tableUp.join() + (quoting ? A.form.bid + '/' + A.form.spread : '');
      const X = epriCache(key, () => L.treAnalyse(v, me));
      return epriBox('GUIDED · BEFORE YOU DECIDE', treRows(X, quoting ? { bid: A.form.bid, ask: A.form.bid + A.form.spread } : null, v, me), treSug(X, quoting), true);
    }
    if (ph === 'scored' && st !== 'independent') return treReadings(v, me);
    const last = (s.tlog || []).slice(-1)[0];
    if (last && st !== 'independent' && last.r === v.round && (ph === 'quote' || ph === 'respond')) return treLast(last);
    return '';
  }
  function treRows(X, myQ, v, me) {
    const L = LRN(), r = [];
    r.push(erow('E', 'ESTIMATE', [`<b>${S.round1(X.e)}</b> from ${X.k} known card${X.k > 1 ? 's' : ''}. Centred quote: <b>${X.sugg.bid} / ${X.sugg.ask}</b>${X.pos ? ' (shaded for your ' + (X.pos > 0 ? 'long ' + X.pos : 'short ' + (-X.pos)) + ')' : ''}.`, 'Known + unseen × (130 − known) ÷ cards left, 7 cards count.']));
    if (X.q) r.push(erow('P', 'PROBABILITY', [`${pbar(X.pBuy, X.pSell, 'ABOVE ' + X.q.ask, 'BELOW ' + X.q.bid)}<span class="small">Buy at ${X.q.ask} wins ${pc(X.pBuy)} · sell at ${X.q.bid} wins ${pc(X.pSell)}</span>`, `Expected gain per unit: buy ${fmt(S.round1(X.evBuy))}, sell ${fmt(S.round1(X.evSell))}.`]));
    else if (myQ) { const pa = L.probs(L.treKnown(v, me), 7, myQ.ask, v.ev && v.ev.fx ? 5 : 0); r.push(erow('P', 'PROBABILITY', [`If someone buys your ask ${myQ.ask}, the total ends above it ${pc(pa.hi)} of the time.`, 'A quote is safe when both sides are near 50%: nobody gains much by hitting it.'])); }
    r.push(erow('R', 'RISK', [`8 deals in 10 settle between <b>${X.range.lo}</b> and <b>${X.range.hi}</b>. One more unit ${X.pos >= 0 ? 'long' : 'short'} could cost up to ${S.round1(X.pos >= 0 ? X.e - X.range.lo : X.range.hi - X.e)} in a bad 1-in-10 deal.`, `Position ${X.pos || 0}, tokens ${X.tokens}. Extremes ${X.range.min} to ${X.range.max}.`]));
    r.push(erow('I', 'INFORMATION', [X.mkt == null ? 'No quotes yet: nothing to read from the other desks.' : `Other desks' quotes centre near <b>${S.round1(X.mkt)}</b>. Bayesian reader's estimate: <b>${S.round1(X.bayesE)}</b>.`, 'Bluffer (Zed) quotes are discounted: he quotes against his own card.']));
    return r.join('');
  }
  function treSug(X, quoting) {
    if (quoting) return `➜ Estimate method: quote ${X.sugg.bid} / ${X.sugg.ask}.`;
    const k = X.kBuy >= 0.1 ? 'BUY' : X.kSell >= 0.1 ? 'SELL' : 'PASS';
    return `➜ Kelly: <b>${k}</b>${k === 'PASS' ? ' (odds under 55% either way)' : ' (' + pc(k === 'BUY' ? X.pBuy : X.pSell) + ')'}.`;
  }
  function treLast(x) {
    if (x.t === 'quote') { const mid = (x.bid + x.ask) / 2, d = S.round1(mid - x.e); return epriBox('YOUR LAST QUOTE', `<p class="small" style="margin:4px 2px">You quoted ${x.bid} / ${x.ask} with estimate ${x.e}. Centred quote was ${x.sugg.bid} / ${x.sugg.ask}.</p>`, Math.abs(d) <= 1.5 ? '✓ Centred on your estimate: a fair two-way price.' : `✗ ${Math.abs(d)} ${d > 0 ? 'above' : 'below'} your estimate: you are inviting ${d > 0 ? 'sellers' : 'buyers'}.`, Math.abs(d) <= 1.5); }
    const ok = x.v === x.kelly, w = x.v.toUpperCase();
    return epriBox('YOUR LAST DECISION', `<p class="small" style="margin:4px 2px">Quote ${x.q.bid} / ${x.q.ask}, your estimate ${x.e}. Buy wins ${pc(x.pBuy)}, sell wins ${pc(x.pSell)}.</p>`, ok ? `✓ ${w} matches Kelly.` : `✗ You chose ${w}; Kelly says ${x.kelly.toUpperCase()}.`, ok);
  }
  function treReadings(v, me) {
    const L = LRN(), s = v.seats[me], R = (s.tlog || []).filter(x => x.r === v.round && x.t === 'resp'), hist = v.history[v.history.length - 1];
    let h = '';
    if (R.length) { const k = R.filter(x => x.v === x.kelly).length, e = R.filter(x => x.v === x.est).length; h += `<div class="card fm-read"><div class="eyebrow">YOUR DECISIONS VS THE METHODS · ROUND ${v.round}</div><p class="small">Of your ${R.length} responses, <b>${k}</b> matched Kelly and <b>${e}</b> matched the plain estimate.</p>${R.map(x => `<div class="small">${x.q.bid}/${x.q.ask}: you <b>${x.v}</b> · Kelly ${x.kelly} · Estimate ${x.est} ${x.v === x.kelly ? '<span class="pos">✓</span>' : '<span class="neg">✗</span>'}</div>`).join('')}</div>`; }
    const cpu = v.seats.map((q, i) => ({ q, i })).filter(z => z.q.method);
    if (cpu.length && hist) h += `<div class="card fm-read"><div class="eyebrow">THE METHOD DESKS THIS ROUND</div>${cpu.map(z => `<div class="fm-cp">${mDot(z.q.method)}<b>${esc(z.q.name)}</b> · ${L.M[z.q.method].method} · round <b class="${cls(hist.seats[z.i].b.final)}">${fmt(hist.seats[z.i].b.final)}</b> · total ${fmt(z.q.score)}</div>`).join('')}</div>`;
    return h;
  }

  /* End-of-game method scoreboard in the report */
  function learnReport(r) {
    const X = r.learn; if (!X) return '';
    const L = LRN();
    let h = `<div class="card fm-rep"><div class="eyebrow">SPREAD INTELLIGENCE · METHOD SCOREBOARD</div>`;
    if (X.style) h += `<p><b>Your style was closest to: ${esc(X.style)}</b></p>`;
    if (X.kind === 'casual' && X.rows && X.rows.length && X.rounds) h += `<p class="small muted">If each method had played <b>your</b> seat with your information (you: ${X.mine.right} of ${X.mine.n} right):</p><table class="t fm-t"><tr><th>METHOD</th><th>RIGHT</th><th>TOKENS</th><th>LIKE YOU</th></tr>${X.rows.map(z => `<tr><td>${mDot(z.id)}${esc(z.name)}</td><td>${z.right}/${z.n}</td><td class="${cls(z.tok)}">${fmt(z.tok)}</td><td>${z.match}</td></tr>`).join('')}</table>`;
    if (X.cpu && X.cpu.length) h += `<div class="eyebrow" style="margin-top:10px">THE METHOD PLAYERS</div>${X.cpu.map(c => `<div class="fm-cp"><b>${esc(c.name)}</b> · ${esc(c.method)} · ${X.kind === 'casual' ? c.tokens + ' tokens · ' + c.right + '/' + c.n + ' right' : fmt(c.score) + ' points'}</div>`).join('')}`;
    if (X.inf && X.inf.length) h += `<div class="eyebrow" style="margin-top:10px">INFERENCES</div><ul class="l">${X.inf.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    h += `<details><summary>WHAT THOUSANDS OF TEST GAMES SHOW</summary><div>${X.facts.map(f => `<p class="small"><b>${esc(f[0])}</b>: ${esc(f[1])}</p>`).join('')}<p class="small muted">One game is luck. The method that wins over many games is the lesson.</p></div></details></div>`;
    return h;
  }

  /* Academy */
  function academy() {
    const L = LRN(), Q = A.acad, d = L.DRILLS.filter(x => x.id === Q.id)[0];
    let h = `${topbar('ACADEMY · ' + d.name.toUpperCase())}<div class="scr">`;
    if (Q.n >= 5) {
      const best = S.load('academy', {}); if (best[Q.id] == null || Q.score > best[Q.id]) { best[Q.id] = Q.score; S.save('academy', best); }
      return h + `<div class="card" style="background:var(--lime)"><div class="eyebrow" style="color:var(--ink)">DRILL COMPLETE</div><h2 style="font-size:34px">${Q.score} / 5</h2><p class="small">${Q.score === 5 ? 'Perfect. Try it live in a Free Mode game.' : Q.score >= 3 ? 'Solid. Read the working on the ones you missed.' : 'Keep going: run it again, the numbers change every time.'}</p></div><button class="btn blue" data-a="drill" data-id="${Q.id}">RUN IT AGAIN ▸</button><button class="btn" data-a="acadBack">ALL DRILLS</button></div>`;
    }
    const q = Q.q;
    h += `<div class="fm-prog">${[0, 1, 2, 3, 4].map(i => `<i class="${i < Q.n ? (Q.res[i] ? 'ok' : 'no') : i === Q.n ? 'cur' : ''}"></i>`).join('')}<span>QUESTION ${Q.n + 1} OF 5 · SCORE ${Q.score}</span></div>
      <div class="card"><div class="fm-cards">${q.cards.map(c => `<img src="${S.cardImg(c)}">`).join('')}</div><h3 style="font-size:20px;margin-top:8px">${esc(q.q)}</h3></div>
      <div class="fm-opts">${q.opts.map(o => { const st = Q.ans == null ? '' : o === q.ans ? 'ok' : o === Q.ans ? 'no' : 'dim'; return `<button class="btn ${st}" data-a="acadAns" data-v="${esc(o)}" ${Q.ans != null ? 'disabled' : ''}>${esc(o)}</button>`; }).join('')}</div>`;
    if (Q.ans != null) h += `<div class="card ${Q.ans === q.ans ? 'fm-ok' : 'fm-no'}"><div class="eyebrow">${Q.ans === q.ans ? '✓ RIGHT' : '✗ THE ANSWER IS ' + esc(q.ans)}</div><p class="small" style="margin:0">${esc(q.why)}</p></div><button class="btn blue" data-a="acadNext">${Q.n >= 4 ? 'SEE MY SCORE ▸' : 'NEXT QUESTION ▸'}</button>`;
    return h + '</div>';
  }

  /* =================== v23: DESK LEVELS AND HELPERS =================== */
  const LEVEL_INFO = {
    junior: ['JUNIOR', 'Start here. One lap of 4 quotes, spread fixed at 2, 10 tokens. No powers or events. Your quote is suggested for you.'],
    desk: ['DESK', 'Two laps of quotes. You choose the spread. 6 tokens. No powers or events.'],
    senior: ['SENIOR', 'The full game with powers and market events, plus the helpers.'],
    classic: ['CLASSIC', 'The original game exactly as before (Version XXII), with no helpers.']
  };
  function levelPicker(s) {
    const lv = s.level || 'junior';
    return `<label class="lbl">DESK LEVEL</label><div class="seg">${Object.keys(LEVEL_INFO).map(k => `<button class="${lv === k ? 'on' : ''}" data-a="set" data-f="level" data-v="${k}">${LEVEL_INFO[k][0]}</button>`).join('')}</div><p class="small muted" style="margin-top:6px">${LEVEL_INFO[lv][1]}</p>`;
  }
  function hasAids(v) { return !!v.level && v.level !== 'classic'; }
  function priceLine(e, mkt, lo, hi, cap) {
    const vals = [e, mkt, lo, hi].filter(x => x != null && isFinite(x));
    const mn = Math.floor(Math.min.apply(null, vals) - 4), mx = Math.ceil(Math.max.apply(null, vals) + 4);
    const P = x => S.clamp((x - mn) / (mx - mn) * 100, 0, 100).toFixed(1);
    const band = lo != null ? `<div class="pl-band" style="left:${P(lo)}%;width:${(P(hi) - P(lo)) || 1}%"></div><div class="pl-q" style="left:${P(lo)}%">${lo}</div><div class="pl-q" style="left:${P(hi)}%">${hi}</div>` : '';
    return `<div class="pline"><div class="pl-track"></div>${band}
      <div class="pl-mk mkt" style="left:${P(mkt)}%"><i></i></div>
      <div class="pl-mk pyou" style="left:${P(e)}%"><i></i></div>
      <div class="pl-end l">${mn}</div><div class="pl-end r">${mx}</div></div>
      <div class="pl-key"><span><i class="k-est"></i>YOUR ESTIMATE ${S.round1(e)}</span><span><i class="k-mkt"></i>MARKET ${S.round1(mkt)}</span>${lo != null ? `<span><i class="k-band"></i>PRICES ${lo}–${hi}</span>` : ''}</div>${cap ? `<p class="small pl-cap">${cap}</p>` : ''}`;
  }

  const PVIEWS = [['ladder', 'LADDER'], ['gauge', 'GAUGE'], ['cards', 'CARDS'], ['track', 'BEAR–BULL']];
  function pvMode() { if (A.settings.minimal) return 'off'; return A.settings.pview === 'off' || PVIEWS.some(p => p[0] === A.settings.pview) ? A.settings.pview : 'ladder'; }
  function pvFmt(x) { x = S.round1(x); return Math.abs(x - Math.round(x)) === 0.5 ? Math.floor(x) + '½' : String(x); }
  function priceViz(e, mkt, lo, hi, mode, force) {
    const pv = force || pvMode();
    if (pv === 'off') return '';
    const sw = '';
    const R = mode === 'respond';
    const loL = R ? 'BID · YOU SELL' : 'YOU BUY AT', hiL = R ? 'ASK · YOU BUY' : 'YOU SELL AT';
    const mid = (lo + hi) / 2, diff = S.round1(R ? (e > hi ? e - hi : lo > e ? e - lo : 0) : e - mid);
    const verdict = R
      ? (e - hi > 1.5 ? `Their ask is <b>${S.round1(e - hi)}</b> below your estimate: buying looks cheap.` : lo - e > 1.5 ? `Their bid is <b>${S.round1(lo - e)}</b> above your estimate: selling looks rich.` : e - hi > 0 || lo - e > 0 ? `Only <b>${S.round1(Math.max(e - hi, lo - e))}</b> of edge: too close to be worth a token.` : 'Your estimate sits inside their prices: no clear bargain.')
      : (Math.abs(diff) < 0.6 ? 'Your quote is centred on your estimate.' : diff > 0 ? `Your quote sits <b>${Math.abs(diff)}</b> below your estimate: you lean to buying.` : `Your quote sits <b>${Math.abs(diff)}</b> above your estimate: you lean to selling.`);
    let h = '';
    if (pv === 'ladder') {
      const vals = [e, mkt, lo, hi], mn = Math.floor(Math.min.apply(null, vals)) - 1, mx = Math.ceil(Math.max.apply(null, vals)) + 1;
      const keys = new Set(); for (let x = mx; x >= mn; x--) if (mx - mn <= 11 || vals.some(v => Math.abs(v - x) <= 1)) keys.add(x);
      vals.forEach(v => keys.add(S.round1(v)));
      let prev = null;
      const rows = Array.from(keys).sort((a, b) => b - a).map(x => {
        const gap = prev != null && prev - x > 1.01 ? '<div class="pv-r gap"><span class="pv-p">⋮</span></div>' : ''; prev = x;
        const t = [];
        if (Math.abs(x - S.round1(e)) < 0.05) t.push('<span class="pv-c pvy">◆ YOUR ESTIMATE</span>');
        if (x === hi) t.push(`<span class="pv-c ask">${hiL}</span>`);
        if (x === lo) t.push(`<span class="pv-c bid">${loL}</span>`);
        if (Math.abs(x - S.round1(mkt)) < 0.05) t.push('<span class="pv-c mkt">MARKET</span>');
        return gap + `<div class="pv-r ${t.length ? 'hit' : ''}"><span class="pv-p">${pvFmt(x)}</span>${t.join('')}</div>`;
      }).join('');
      h = `<div class="pv-lad"><div class="pv-rows">${rows}</div><div class="pv-side">${verdict}</div></div>`;
    } else if (pv === 'gauge') {
      const d = S.clamp(diff, -6, 6), ang = (d / 6) * 80, rad = (ang - 90) * Math.PI / 180, x2 = 150 + 62 * Math.cos(rad), y2 = 150 + 62 * Math.sin(rad);
      const col = Math.abs(diff) < 0.6 ? 'inherit' : diff > 0 ? '#2b9348' : '#d62828';
      h = `<div class="pv-g"><svg viewBox="0 0 300 172"><path class="pv-al" d="M30 150 A120 120 0 0 1 150 30" fill="none" stroke-width="26"/><path class="pv-ar" d="M150 30 A120 120 0 0 1 270 150" fill="none" stroke-width="26"/>
        <text x="150" y="16" text-anchor="middle" font-family="Rubik" font-weight="700" font-size="10" fill="currentColor">FAIR</text><text x="30" y="170" font-family="Rubik" font-weight="700" font-size="10" fill="#d62828">${R ? 'RICH · SELL' : 'LEAN SELL'}</text><text x="270" y="170" text-anchor="end" font-family="Rubik" font-weight="700" font-size="10" fill="#2b9348">${R ? 'CHEAP · BUY' : 'LEAN BUY'}</text>
        <line x1="150" y1="150" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="150" cy="150" r="10" fill="currentColor"/></svg>
        <div class="pv-gc"><small>${R ? 'THEIR PRICES VS YOUR ESTIMATE' : 'YOUR QUOTE VS YOUR ESTIMATE'}</small><b style="color:${col}">${diff > 0 ? '+' : ''}${diff}</b></div></div>
        <div class="pv-lg"><span><i style="background:#1f2ee8"></i>YOU ${S.round1(e)}</span><span><i style="background:#2b9348"></i>BID ${lo}</span><span><i style="background:#ff5a2b"></i>ASK ${hi}</span><span><i style="background:#999"></i>MKT ${S.round1(mkt)}</span></div>`;
    } else if (pv === 'cards') {
      h = `<div class="pv-cb"><div class="pv-cd s"><span>${R ? 'THEY BUY AT' : 'YOU BUY AT'}</span><b>${lo}</b><small>${R ? 'YOU SELL' : 'BID'}</small></div>
        <div class="pv-mid"><div class="pv-gap">SPREAD ${hi - lo}</div><div class="pv-you"><small>YOUR ESTIMATE</small><b>${S.round1(e)}</b></div><div class="pv-mk">market ${S.round1(mkt)}</div></div>
        <div class="pv-cd a"><span>${R ? 'THEY SELL AT' : 'YOU SELL AT'}</span><b>${hi}</b><small>${R ? 'YOU BUY' : 'ASK'}</small></div></div>`;
    } else {
      const vals = [e, mkt, lo, hi], mn = Math.floor(Math.min.apply(null, vals) - 4), mx = Math.ceil(Math.max.apply(null, vals) + 4);
      const P = x => (12 + S.clamp((x - mn) / (mx - mn), 0, 1) * 76).toFixed(1);
      h = `<div class="pv-tr"><div class="pv-bar"></div><img class="pv-end l" src="assets/cards/plus_NM10.webp"><img class="pv-end r" src="assets/cards/plus_N20.webp">
        <div class="pv-chip b" style="left:${P(lo)}%">${lo}</div><div class="pv-chip a" style="left:${P(hi)}%">${hi}</div>
        <div class="pv-pin" style="left:${P(e)}%"><span>YOU ${S.round1(e)}</span><i></i></div><div class="pv-m" style="left:${P(mkt)}%">▲ MARKET ${S.round1(mkt)}</div></div>`;
    }
    const body = h + (pv === 'ladder' || !R ? '' : `<p class="small pl-cap">${verdict}</p>`);
    if (force) return body;
    const nm = (PVIEWS.filter(p => p[0] === pv)[0] || PVIEWS[0])[1];
    return `<div class="pv-panel"><div class="pv-h"><span>BID/ASK PICTURE · ${nm}</span><button data-a="pvOpen">CHANGE ⚙</button></div>${body}</div>`;
  }

  function pvName() { const m = A.settings.pview || 'ladder'; return m === 'off' ? 'OFF' : (PVIEWS.filter(p => p[0] === m)[0] || PVIEWS[0])[1]; }
  function pvChooser(sel) {
    A.pvPick = sel;
    const opts = PVIEWS.concat([['off', 'OFF']]);
    const demo = m => m === 'off' ? `<div class="pv-offdemo"><b>OFF</b><span>Plain screen: just the prices and your buttons, as before.</span></div>` : priceViz(58, 53.5, 54, 56, 'respond', m);
    const cur = A.settings.minimal ? 'off' : (A.settings.pview || 'ladder');
    openModal(`<h3>BID/ASK PICTURE</h3><p class="small muted" style="margin:0 0 8px">Preview each look with an example: they quote 54 / 56, your estimate is 58. Nothing changes until you tap USE THIS.</p>
      <div class="pv-big">${demo(sel)}</div>
      <div class="pv-tiles">${opts.map(o => `<button class="pv-tile ${sel === o[0] ? 'on' : ''}" data-a="pvPick" data-v="${o[0]}"><div class="mini">${demo(o[0])}</div><b>${o[1]}${cur === o[0] ? ' · IN USE' : ''}</b></button>`).join('')}</div>
      ${A.settings.minimal && sel !== 'off' ? '<p class="small muted">Minimal table is on, so pictures stay hidden until you turn it off.</p>' : ''}
      <button class="btn blue" data-a="pvUse" style="margin-top:10px">USE THIS: ${(opts.filter(o => o[0] === sel)[0] || opts[0])[1]}</button>`);
  }
  function aidQuote(v, me, s) {
    const T = S.Treasury, g = T.suggest(v, me), fixed = v.fixSpread;
    if (A.form.bid == null) { A.form.bid = g.bid; A.form.spread = g.w; }
    if (fixed) A.form.spread = fixed;
    const bid = A.form.bid, sp = A.form.spread, isSug = bid === g.bid && sp === g.w;
    const pub = T.publicEst(v);
    const why = `Centred on your estimate ${S.round1(g.e)}` + (s.pos ? (s.pos > 0 ? ', shaded down because you own ' + s.pos : ', shaded up because you owe ' + (-s.pos)) : '') + '.';
    return `<div class="act"><div class="eyebrow">YOUR TURN TO QUOTE</div><h3>SET YOUR TWO PRICES</h3>
      <div class="quote"><div class="q bid"><small>I'LL BUY AT</small><b>${bid}</b></div><div class="q ask"><small>I'LL SELL AT</small><b>${bid + sp}</b></div></div>
      ${priceViz(g.e, pub, bid, bid + sp, 'quote')}
      <div class="sugg ${isSug ? 'on' : ''}">${isSug ? '✓ SUGGESTED QUOTE' : `Suggested: <b>${g.bid} / ${g.ask}</b> <button data-a="sugg">USE IT</button>`}<br><span class="small">${why}</span></div>
      <div class="row" style="align-items:center"><div class="stepper"><button data-a="bid" data-d="-1">−</button><div class="small" style="flex:1;text-align:center">MOVE<br>BOTH</div><button data-a="bid" data-d="1">+</button></div>
      ${fixed ? `<div class="small muted" style="flex:1;text-align:center">GAP FIXED AT <b>${fixed}</b><br>(this level)</div>` : `<div class="stepper"><button data-a="spread" data-d="-1">−</button><div class="small" style="flex:1;text-align:center">GAP<br><b>${sp}</b></div><button data-a="spread" data-d="1">+</button></div>`}</div>
      <div style="height:10px"></div><button class="btn blue" data-a="quote">SEND ${bid} / ${bid + sp} ▸</button>${powerPanel(v, me)}</div>`;
  }
  function aidRespond(v, me, s, borrow) {
    const T = S.Treasury, q = v.quote, e = T.est(v, me).e, adv = A.G.hints ? T.advice(v, me) : null;
    const gb = S.round1(e - q.ask), gs = S.round1(q.bid - e);
    const cap = q.ask < e ? `Their selling price <b>${q.ask}</b> is <b>below</b> your estimate: buying looks cheap.` : q.bid > e ? `Their buying price <b>${q.bid}</b> is <b>above</b> your estimate: selling looks rich.` : `Your estimate sits inside their prices: no clear bargain.`;
    const hint = x => adv === x ? ' hint' : '';
    return `<div class="act"><div class="eyebrow">${esc(v.seats[q.seat].name.toUpperCase())} QUOTES ${q.bid} / ${q.ask}</div>
      ${priceViz(e, T.publicEst(v), q.bid, q.ask, 'respond')}
      <div class="row"><button class="btn${hint('buy')}" style="background:#dcf5e6" data-a="act" data-t="resp" data-v="buy">BUY FROM THEM AT ${q.ask}<small class="sub">if the total ends at ${S.round1(e)}: ${gb >= 0 ? '+' : ''}${gb}</small></button>
      <button class="btn${hint('sell')}" style="background:#ffe1e1" data-a="act" data-t="resp" data-v="sell">SELL TO THEM AT ${q.bid}<small class="sub">if the total ends at ${S.round1(e)}: ${gs >= 0 ? '+' : ''}${gs}</small></button></div>
      <button class="btn ghost${hint('pass')}" data-a="act" data-t="resp" data-v="pass">PASS · KEEP MY TOKEN</button>
      ${adv ? `<p class="small muted" style="margin:6px 0 0;text-align:center">Hint: ${adv} (edge ${adv === 'pass' ? 'under' : 'over'} 1.5)</p>` : ''}${borrow}${powerPanel(v, me)}</div>`;
  }
  function helpSheet() {
    const v = curView(); if (!v || v.kind !== 'treasury') return;
    const items = S.Treasury.help(v, v.me);
    openModal(`<h3>HELP · WHAT TO DO NOW</h3>${guide('treasury', { quote: 1, respond: 2, close: 5, reveal: 3, scored: 3 }[v.phase] || 0)}${items.map(x => `<div class="card"><b>${esc(x.h)}</b><p class="small" style="margin:4px 0 0">${esc(x.p)}</p></div>`).join('')}<details><summary>RULES OF THE TREASURY GAME</summary><div class="rules">${S.RULES.treasury}</div></details>`);
  }
  function menuSheet() {
    openModal(`<h3>MENU</h3>${isLocal() ? `<button class="btn ${A.settings.showAll ? 'lime' : ''}" data-a="toggleAll">SHOW ALL CARDS: ${A.settings.showAll ? 'ON' : 'OFF'}</button>` : ''}<button class="btn ${A.settings.lantern ? 'lime' : ''}" data-a="toggleLan">LANTERN MODE: ${A.settings.lantern ? 'ON' : 'OFF'}</button><button class="btn ${A.settings.minimal ? 'lime' : ''}" data-a="toggleMin">MINIMAL TABLE: ${A.settings.minimal ? 'ON' : 'OFF'}</button>${A.G && A.G.kind === 'treasury' && hasAids(A.G.st) ? `<button class="btn ${A.G.hints ? 'lime' : ''}" data-a="toggleHints">HINT COLOURS: ${A.G.hints ? 'ON' : 'OFF'}</button>` : ''}${A.G && A.G.kind === 'treasury' && hasAids(A.G.st) ? `<button class="btn" data-a="pvOpen">BID/ASK PICTURE: ${pvName()} ▸</button>` : ''}${A.G && A.G.st && A.G.st.free && S.Learn ? `<button class="btn ${intelOn() ? 'lime' : ''}" data-a="fmIntelM">SPREAD INTELLIGENCE: ${intelOn() ? 'ON' : 'OFF'}</button>${intelOn() ? `<div class="fm-styles">${Object.keys(STYLE_INFO).map(k => `<button class="${fmStyle() === k ? 'on' : ''}" data-a="fmStyleM" data-v="${k}"><b>${STYLE_INFO[k][0]}</b><small>${STYLE_INFO[k][1]}</small></button>`).join('')}</div>` : ''}` : ''}<button class="btn" data-a="rulesModal">HOW TO PLAY</button><button class="btn orange" data-a="quit">${A.G && A.G.net !== 'local' ? 'LEAVE THE ROOM' : 'QUIT THIS GAME'}</button>`);
  }

  /* =================== REPORT =================== */
  function reportView(r, fromHistory) {
    const meName = r.me || (r.humans && r.humans[0]);
    const mine = r.players.filter(p => p.name === meName)[0] || r.players[0];
    const tre = r.kind === 'treasury';
    let h = `${topbar(fromHistory ? 'GAME REPORT' : 'GAME OVER', fromHistory)}<div class="scr">`;
    h += `<div class="card" style="background:var(--lime)"><div class="eyebrow" style="color:var(--ink)">${esc(r.mode)}${r.online ? ' · ONLINE' : ''} · ${new Date(r.date).toLocaleString()}</div><h2 style="font-size:30px">${esc(r.winner)} WINS</h2><p class="small" style="margin:4px 0 0">You finished #${mine.rank} with ${mine.score} ${tre ? 'points' : 'tokens'} · ${r.rounds} round${r.rounds > 1 ? 's' : ''}.</p></div>`;
    h += `<div class="style"><div class="badge">${mine.style[0].split(' ').pop()[0]}</div><div><div class="small" style="letter-spacing:1px;color:#ccc">YOUR PLAYING STYLE</div><h2>${esc(mine.style[0].toUpperCase())}</h2><div class="small">${esc(mine.style[1])}</div></div></div>`;
    h += learnReport(r);
    if (mine.mistakes.length) h += `<div class="card"><div class="eyebrow">WHERE IT WENT WRONG</div><ul class="l">${mine.mistakes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    if (mine.good.length) h += `<div class="card"><div class="eyebrow" style="color:var(--green)">WHAT WENT WELL</div><ul class="l">${mine.good.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    h += `<div class="card"><div class="eyebrow">YOUR NUMBERS</div><table class="t">${mine.stats.map(s => `<tr><td>${esc(s[0])}</td><td style="text-align:right"><b>${esc(s[1])}</b></td></tr>`).join('')}</table></div>`;
    h += `<div class="card"><div class="eyebrow">EVERY PLAYER'S STYLE</div>${r.players.slice().sort((a, b) => a.rank - b.rank).map(p => `<div style="padding:8px 0;border-bottom:1px solid #ddd"><b>#${p.rank} ${esc(p.name)}</b> · ${p.score} · <span style="color:var(--blue);font-weight:700">${esc(p.style[0])}</span><div class="small muted">${esc(p.style[1])}</div>${p.name !== meName && p.mistakes[0] ? `<div class="small">✗ ${esc(p.mistakes[0])}</div>` : ''}</div>`).join('')}</div>`;
    if (r.awards && r.awards.length) h += `<div class="card"><div class="eyebrow">AFTER-HOURS AWARDS · FOR LAUGHS ONLY</div>${r.awards.map(a => `<div class="award"><img src="assets/cards/${a.id}.webp"><div><b>${esc(a.title)}</b> · ${esc(a.who)}<div class="small muted">${esc(a.tag)}</div></div></div>`).join('')}</div>`;
    if (r.lessons && r.lessons.length) h += `<div class="card"><div class="eyebrow">WHAT THIS GAME TAUGHT</div>${r.lessons.map(id => { const L = S.lessonFor(id); return L ? `<div class="lrow" data-a="lesson" data-id="${id}"><img src="assets/cards/${id}.webp"><div><b>${esc(L.theme)}</b><div class="small">${esc(L.ask)}</div></div></div>` : ''; }).join('')}</div>`;
    if (r.learned && r.learned.length) h += `<div class="card"><div class="eyebrow">WHAT THE COMPUTER PLAYERS LEARNED</div><ul class="l">${r.learned.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
    if (tre && r.roundsData) h += `<details><summary>ROUND BY ROUND</summary><div><table class="t"><tr><th>R</th><th>SETTLE</th>${r.players.map(p => `<th>${esc(p.name.slice(0, 6))}</th>`).join('')}</tr>${r.roundsData.map(x => `<tr><td>${x.r}</td><td>${x.settle}</td>${x.scores.map(s => `<td class="${cls(s)}">${fmt(s)}</td>`).join('')}</tr>`).join('')}</table>${r.roundsData.map(x => x.ev ? `<p class="small">R${x.r}: ${esc(x.ev)}</p>` : '').join('')}</div></details>`;
    if (!tre && r.roundsData) h += `<details><summary>ROUND BY ROUND</summary><div><table class="t"><tr><th>R</th><th>TOTAL</th><th>RESULT</th>${r.players.map(p => `<th>${esc(p.name.slice(0, 6))}</th>`).join('')}</tr>${r.roundsData.map(x => `<tr><td>${x.r}</td><td>${x.total}</td><td>${x.res}</td>${x.seats.map(s => `<td class="${s.result === 'right' ? 'pos' : s.result === 'wrong' ? 'neg' : ''}">${s.call || ''}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
    h += `<details><summary>FULL GAME LOG (${r.log.length} entries)</summary><div class="logbox" style="max-height:none;margin:0">${r.log.map(l => `<div class="${l[2]}">${l[0] ? 'R' + l[0] + ' · ' : ''}${esc(l[1])}</div>`).join('')}</div></details>`;
    if (!fromHistory) h += `<button class="btn blue" data-a="again">PLAY AGAIN ▸</button>`;
    h += `<button class="btn" data-a="home">HOME</button></div>`;
    return h;
  }

  /* =================== HISTORY / STATS =================== */
  function history() {
    const h = S.history();
    return `${topbar('HISTORY')}<div class="scr">${h.length ? h.map((r, i) => { const me = r.players.filter(p => p.name === (r.me || r.humans[0]))[0] || r.players[0]; return `<button class="hist" data-a="hist" data-i="${i}"><div><div class="m">${esc(r.mode)}${r.online ? ' · ONLINE' : ''}</div><div class="small muted">${new Date(r.date).toLocaleDateString()} · ${esc(me.style[0])} · winner ${esc(r.winner)}</div></div><div class="r">#${me.rank}</div></button>`; }).join('') + '<button class="btn ghost" data-a="clearHist">CLEAR HISTORY</button>' : '<p class="muted">No games yet. Every game you finish is saved here with its report and full log.</p>'}</div>`;
  }
  function stats() {
    const h = S.history();
    const by = {};
    h.forEach(r => { const me = r.players.filter(p => p.name === (r.me || r.humans[0]))[0]; if (!me) return; const k = r.mode; by[k] = by[k] || { g: 0, w: 0, styles: {} }; by[k].g++; if (me.rank === 1) by[k].w++; by[k].styles[me.style[0]] = (by[k].styles[me.style[0]] || 0) + 1; });
    const top = o => Object.keys(o).sort((a, b) => o[b] - o[a])[0];
    return `${topbar('MY STATS')}<div class="scr">${Object.keys(by).length ? Object.keys(by).map(k => `<div class="card"><div class="eyebrow">${esc(k)}</div><h2 style="font-size:28px">${by[k].w} / ${by[k].g} WINS</h2><p class="small">Most frequent style: <b>${esc(top(by[k].styles))}</b></p><div class="small muted">${Object.keys(by[k].styles).map(s => esc(s) + ' ×' + by[k].styles[s]).join(' · ')}</div></div>`).join('') : '<p class="muted">Play a game to start your record.</p>'}</div>`;
  }

  /* =================== AGENTS =================== */
  function agents() {
    return `${topbar('THE DESK')}<div class="scr"><p class="small muted">Six computer players. Each one adjusts its personality after every game from its own results, and builds a read of how you play.</p>${S.agentList().map(id => { const p = S.agentProfile(id); return `<button class="hist" data-a="agent" data-id="${id}"><span class="opp" style="border:0;padding:0;background:none"><span class="av" style="background:${p.color}">${p.name[0]}</span></span><div><div class="m">${p.name} · ${p.title}</div><div class="small muted">${p.level} · ${p.games} games · ${p.wins} wins</div></div><div class="r" style="font-size:16px">▸</div></button>`; }).join('')}<button class="btn ghost" data-a="resetAgents">RESET ALL COMPUTER PLAYERS</button></div>`;
  }
  function agentDetail() {
    const p = S.agentProfile(A.agent), me = S.profileName() || 'You', rd = p.reads[me];
    return `${topbar(p.name.toUpperCase())}<div class="scr"><div class="style" style="background:${p.color}"><div class="badge">${p.name[0]}</div><div><h2 style="color:#fff">${p.title.toUpperCase()}</h2><div class="small">${p.bio}</div></div></div>
      <div class="card"><div class="eyebrow">RECORD</div><p class="small" style="margin:0">${p.level} · ${p.games} games · ${p.wins} wins · Casual ${p.stats.casual.w}/${p.stats.casual.g} · Treasury ${p.stats.treasury.w}/${p.stats.treasury.g}${p.stats.treasury.g ? ' (' + fmt(p.stats.treasury.pnl) + ' pts)' : ''} · decision noise ${S.round1(p.noise)}</p></div>
      <div class="card"><div class="eyebrow">PERSONALITY · BAR = NOW, ORANGE MARK = WHERE IT STARTED</div>${Object.keys(S.TRAIT_LABEL).map(k => `<div class="small"><b>${S.TRAIT_LABEL[k]}</b> ${Math.round(p.t[k] * 100)}</div><div class="bar"><i style="width:${p.t[k] * 100}%"></i><u style="left:${p.start[k] * 100}%"></u></div>`).join('')}</div>
      <div class="card"><div class="eyebrow">ITS READ ON ${esc(me.toUpperCase())}</div>${rd ? `<p class="small" style="margin:0">Trusts your table talk: <b>${Math.round(rd.talk * 100)}%</b> (${rd.talkN} talks seen)<br>Your Treasury quotes vs settlement: <b>${rd.quoteN ? fmt(rd.quoteBias) : 'not enough data'}</b><br>How often you take quotes: <b>${Math.round((rd.aggr || 0) * 100)}%</b></p>` : '<p class="small muted" style="margin:0">Has not played against you yet.</p>'}</div>
      <div class="card"><div class="eyebrow">LESSONS LEARNED</div>${p.lessons.length ? `<ul class="l">${p.lessons.map(l => `<li>${esc(l.text)} <span class="muted small">(${new Date(l.d).toLocaleDateString()})</span></li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">Nothing yet.</p>'}</div></div>`;
  }

  /* =================== VISUAL HOW-TO-PLAY =================== */
  const ci = (id, w, r, extra) => `<img src="assets/cards/${id}.webp" style="width:${w}px;border-radius:${Math.round(w / 14)}px;border:1.5px solid #111;box-shadow:2px 3px 0 rgba(0,0,0,.25);transform:rotate(${r || 0}deg);${extra || ''}">`;
  function guideSlides(kind) {
    const B = [
      { v: `<div class="gfan">${['NM10', 'N1', 'N5', 'N7', 'N12', 'N15', 'N20'].map((c, i) => ci(c, 52, (i - 3) * 7, 'margin:0 -10px;transform-origin:50% 120%')).join('')}</div>`, h: '17 CARDS ADD UP TO 130', p: 'One each of −10, 1 to 15 and 20. The average card is about 7.6.' },
      { v: `<div class="grow2">${ci('N11', 70, -4)}<div><div class="gsmall">TABLE</div>${ci('B_NUMBER', 38, -5)}${ci('B_NUMBER', 38, 0)}${ci('B_NUMBER', 38, 5)}<div class="gsmall" style="margin-top:4px">PLAYERS</div>${ci('B_NUMBER', 30, 0)}${ci('B_NUMBER', 30, 0)}${ci('B_NUMBER', 30, 0)}</div></div>`, h: 'MOST CARDS ARE HIDDEN', p: 'Everyone gets one private card and three go face down on the table. Only the dealt cards count.' },
      { v: `<div class="geq">${ci('N11', 48, -4)}<b>+</b><span>6 unseen<br>× 7.4</span><b>=</b><em>55.6</em></div>`, h: 'ESTIMATE THE HIDDEN TOTAL', p: 'What you know, plus the average of the cards you cannot see. Your estimate shows live during play.' }
    ];
    const C = [
      { v: `<div class="gprice"><span class="tag">PRICE 54</span><span class="gb buy">👍 BUY<small>total above</small></span><span class="gb sell">👎 SELL<small>total below</small></span></div>`, h: 'HIGHER OR LOWER?', p: 'Each round, call BUY if you think the total of all dealt cards ends above the price, SELL if below.' },
      { v: `<div class="gring">${['1', '2', '3', '★'].map((n, i) => `<span style="--a:${i * 90}deg"><i>${n}</i></span>`).join('')}<div class="gmid">⟳<small>clockwise</small></div></div>`, h: 'TALK, THEN CALL ROUND THE TABLE', p: 'Say which way you lean (bluffing allowed). Calls start left of the dealer ★; the dealer calls last.' },
      { v: `<div class="gtok"><span>●</span><span>●</span><span>●</span><b>🏆</b></div>`, h: 'FIRST TO 3 TOKENS WINS', p: 'Right call: +1 token. Wrong call: nothing. Total exactly on the price: nobody scores.' }
    ];
    const LITE = { v: `<div class="grow1">${ci('P02', 62, -6)}${ci('P01', 62, 0)}${ci('P03', 62, 6)}</div>`, h: 'ONE BOOST FOR THE GAME', p: 'Once per game, after a deal: peek at a table card, see a player\'s card, or turn a table card up for all.' };
    const PLUS = { v: `<div class="ggrid">${['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08'].map(id => ci(S.powImg(id, 'casual').replace('assets/cards/', '').replace('.webp', ''), 40, 0)).join('')}</div>`, h: 'ONE SECRET POWER EACH', p: 'Each player holds one power for the whole game and uses it once. Tap your power card during play to read it.' };
    const FREE = { v: `<div class="grow1">${ci('plus_P07', 58, -6)}<b style="font-size:26px">⇄</b>${ci('plus_P04', 58, 6)}</div>`, h: 'FREE MODE', p: 'Every power is face up. Switch yours any time to try them all.' };
    const T = [
      { v: `<div class="quote" style="margin:0"><div class="q bid"><small>BID · YOU BUY</small><b>53</b></div><div class="q ask"><small>ASK · YOU SELL</small><b>56</b></div></div><div class="gsmall" style="margin-top:6px">SPREAD 3 · MAX 4</div>`, h: 'QUOTE A TWO-WAY PRICE', p: 'Four desks take turns to quote. Two laps, so eight quotes a round.' },
      { v: `<div class="gprice"><span class="gb buy">BUY 56</span><span class="gb sell">SELL 53</span><span class="gb">PASS</span></div><div class="gsmall" style="margin-top:8px">EACH TRADE COSTS 1 OF YOUR 6 TOKENS</div>`, h: 'OTHERS BUY, SELL OR PASS', p: 'The other desks answer privately. Trade only when the price is clearly away from your estimate.' },
      { v: `<div class="gpl"><div>Bought at <b>57</b></div><div>Settles at <b>61</b></div><div class="pos">Buyer +4</div><div class="neg">Seller −4</div></div>`, h: 'THE TOTAL SETTLES EVERY TRADE', p: 'At the reveal, all 7 cards are added up. Buyers gain if it ends higher, sellers if lower.' },
      { v: `<div class="grow1">${ci('P07', 48, -8)}${ci('P04', 48, -3)}${ci('F01', 48, 3)}${ci('F10', 48, 8)}</div>`, h: 'POWERS AND MARKET EVENTS', p: 'One power each, used once. The dealer may call Fast Market, FX Alert, a Liquidity Squeeze and more.' },
      { v: `<div class="gprice"><span class="tag">CLOSING VIEW +5</span><span class="gb" style="background:var(--ink);color:#fff">HELP</span></div>`, h: 'CLOSING VIEW AND HELP', p: 'Closest final estimate earns +5. Tap HELP any time for a suggested quote and what to do now.' }
    ];
    if (kind === 'basics') return B;
    if (kind === 'treasury') return B.slice(2).concat(T);
    if (kind === 'lite') return C.concat([LITE]);
    if (kind === 'plus') return C.concat([PLUS]);
    if (kind === 'free') return C.concat([PLUS, FREE]);
    return B.concat(C, [LITE, PLUS, FREE], T);
  }
  let gid = 0;
  function guide(kind, start) {
    const sl = guideSlides(kind), id = 'g' + (++gid);
    setTimeout(() => { const t = document.getElementById(id); if (t && start) t.scrollLeft = start * t.clientWidth; }, 30);
    return `<div class="guide"><div class="gtrack" id="${id}">${sl.map((x, i) => `<div class="gslide"><div class="gvis">${x.v}</div><div class="gnum">${i + 1} / ${sl.length}</div><h3>${x.h}</h3><p>${x.p}</p></div>`).join('')}</div>
      <div class="gnav"><button data-a="gstep" data-id="${id}" data-d="-1">‹</button><div class="gdots" data-for="${id}">${sl.map((x, i) => `<i class="${i === (start || 0) ? 'on' : ''}"></i>`).join('')}</div><button data-a="gstep" data-id="${id}" data-d="1">›</button></div></div>`;
  }
  function phaseGuide(v) {
    if (v.kind === 'treasury') { const m = { quote: 1, respond: 2, close: 5, reveal: 3, scored: 3 }; openModal(`<h3>HOW IT WORKS</h3>${guide('treasury', m[v.phase] || 0)}`); return; }
    const k = v.free ? 'free' : v.mode === 'plus' ? 'plus' : 'lite', m = { info: 3, talk: 1, announce: 3, calls: 1, calllast: 1, reveal1: 3, cover: 3, scored: 2 };
    openModal(`<h3>HOW IT WORKS</h3>${guide(k, m[v.phase] || 0)}`);
  }
  document.addEventListener('scroll', e => {
    const t = e.target; if (!t.classList || !t.classList.contains('gtrack')) return;
    const i = Math.round(t.scrollLeft / t.clientWidth), d = document.querySelector('.gdots[data-for="' + t.id + '"]');
    if (d) Array.from(d.children).forEach((x, k) => x.classList.toggle('on', k === i));
  }, true);

  function lessonsList() {
    const ids = ['P02', 'P01', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'F01', 'F02', 'F03', 'F09', 'F10', 'F08'];
    return `<p class="small muted">What each power and market event teaches about real treasury and dealing-room practice. Tap one for the full link and a debrief question.</p>` + ids.map(id => { const L = S.lessonFor(id), nm = S.POW[id] ? S.POW[id].kit + (S.POW[id].cas !== S.POW[id].kit ? ' / ' + S.POW[id].cas : '') : { F01: 'Fast Market', F02: 'Rate Surprise', F03: 'Liquidity Window', F09: 'Liquidity Squeeze', F10: 'FX Alert', F08: 'Closing View' }[id]; return `<div class="lrow card" data-a="lesson" data-id="${id}"><img src="assets/cards/${id}.webp"><div><div class="small muted">${esc(nm)}</div><b>${esc(L.theme)}</b><div class="small">${esc(L.real)}</div></div></div>`; }).join('');
  }

  /* =================== CARD GALLERY =================== */
  const NUMV = [-10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20];
  const FAC = ['Fast Market', 'Rate Surprise', 'Liquidity Window', 'Price Discovery', 'Desk Huddle', 'Desk Briefing', 'Desk Rehearsal', 'Closing View', 'Liquidity Squeeze', 'FX Alert'];
  const AWD = ['The Confidently Wrong', 'The Silent Shark', 'The Spread Monster', 'The U-Turn Champion', 'The Almost Millionaire'];
  function galCards() {
    const G = [];
    NUMV.forEach(v => {
      G.push({ g: 'numbers', id: v === -10 ? 'NM10' : 'N' + v, n: v === -10 ? '−10 (Treasury)' : v === 20 ? '20 (Treasury)' : 'Number ' + v, back: 'B_NUMBER' });
      if (v === -10) G.push({ g: 'numbers', id: 'plus_NM10', n: '−10 The Bear (Casual)', back: 'B_NUMBER' });
      if (v === 20) G.push({ g: 'numbers', id: 'plus_N20', n: '20 The Bull (Casual)', back: 'B_NUMBER' });
    });
    Object.keys(S.POW).forEach(id => G.push({ g: 'powers', id, n: S.POW[id].kit, back: 'B_POWER', p: id, m: 'treasury' }));
    ['P04', 'P05', 'P06', 'P07', 'P08'].forEach(id => G.push({ g: 'casual', id: 'plus_' + id, n: S.POW[id].cas + ' (Casual)', back: 'B_POWER', p: id, m: 'casual' }));
    FAC.forEach((n, i) => G.push({ g: 'facilitator', id: 'F' + String(i + 1).padStart(2, '0'), n, back: 'B_EVENT' }));
    ['Power Rules', 'Read the Room', 'Position Check'].forEach((n, i) => G.push({ g: 'reference', id: 'R0' + (i + 1), n, back: 'B_REFERENCE' }));
    AWD.forEach((n, i) => G.push({ g: 'awards', id: 'A0' + (i + 1), n, back: 'B_AWARD' }));
    ['B_NUMBER', 'B_POWER', 'B_EVENT', 'B_REFERENCE', 'B_AWARD'].forEach(b => G.push({ g: 'backs', id: b, n: b.replace('B_', '').toLowerCase() + ' back', back: b }));
    return G;
  }
  function galIdx(c) { return galCards().findIndex(x => x.id === c.id); }
  function galList() { const all = galCards(); return A.gal.group === 'all' ? all : all.filter(c => c.g === A.gal.group); }
  function gallery() {
    const g = A.gal, all = galCards(), list = galList();
    const groups = [['all', 'All ' + all.length], ['numbers', 'Numbers'], ['powers', 'Powers'], ['casual', 'Casual art'], ['facilitator', 'Facilitator'], ['reference', 'Reference'], ['awards', 'Awards'], ['backs', 'Backs']];
    g.pos = Math.max(0, Math.min(list.length - 1, Math.round(g.pos)));
    const head = `${topbar('CARD GALLERY')}<div class="scr" style="padding-left:10px;padding-right:10px">
      <div class="tabs">${groups.map(x => `<button class="${g.group === x[0] ? 'on' : ''}" data-a="galgroup" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
      <div class="seg" style="margin-bottom:10px"><button class="${g.view === 'reel' ? 'on' : ''}" data-a="galview" data-v="reel">REEL</button><button class="${g.view === 'grid' ? 'on' : ''}" data-a="galview" data-v="grid">GRID</button></div>`;
    if (g.view === 'reel') {
      setTimeout(initReel, 0);
      return head + `<div class="reel" id="reel">${list.map((c, i) => `<div class="rc" data-i="${i}"><img src="assets/cards/${c.id}.webp" draggable="false"></div>`).join('')}<div class="reel-floor"></div></div>
        <div class="reel-cap"><b id="reelname">${esc(list[g.pos].n)}</b><span id="reelnum">${g.pos + 1} / ${list.length}</span></div>
        <div class="reel-nav"><button data-a="reelstep" data-d="-1">‹</button><button class="btn blue" data-a="reelopen" style="margin:0;flex:1">OPEN CARD</button><button data-a="reelstep" data-d="1">›</button></div>
        <p class="small muted" style="text-align:center">Swipe to spin. The reel never ends: after the last card the first comes round.</p></div>`;
    }
    const one = list.map((c, i) => `<div class="gcard" style="--i:${i}" data-a="galcard" data-i="${all.indexOf(c)}"><img src="assets/cards/${c.id}.webp"><span>${esc(c.n)}</span></div>`).join('');
    setTimeout(initGrid, 0);
    return head + `<div class="gal-tools"><button class="zb" data-a="gzoom" data-d="1" aria-label="Zoom out">−</button><input type="range" min="1" max="10" step="1" value="${11 - g.cols}" data-range="galzoom"><button class="zb" data-a="gzoom" data-d="-1" aria-label="Zoom in">+</button><button class="tg ${g.fit ? 'on' : ''}" data-a="gfit">FIT ALL</button></div>
      <p class="small muted" style="margin:0 0 6px" id="galhint">${list.length} cards · ${g.fit ? 'every card on one screen' : 'scroll forever: after the last card the first comes round again'}</p>
      <div class="gal-stage ${g.fit ? 'fit' : 'loop'}" id="galstage">${g.fit ? `<div class="gal-plane" style="--cols:${g.cols}">${one}</div>` : [0, 1, 2].map(k => `<div class="gal-plane" data-copy="${k}" style="--cols:${g.cols}">${one}</div><div class="gal-loop">↻ ROUND AGAIN</div>`).join('')}</div></div>`;
  }
  function initGrid() {
    const st = document.getElementById('galstage'); if (!st) return;
    const g = A.gal, top = st.getBoundingClientRect().top;
    const H = Math.max(300, window.innerHeight / (parseFloat(document.body.style.zoom) || 1) - top - 14);
    st.style.height = H + 'px';
    if (g.fit) {
      const N = galList().length, W = st.clientWidth - 4, gap = 6; let c = 1;
      for (c = 1; c < 16; c++) { const cw = (W - gap * (c - 1)) / c, rows = Math.ceil(N / c); if (rows * cw * 1.43 + gap * (rows - 1) <= H - 6) break; }
      g.cols = c; st.querySelectorAll('.gal-plane').forEach(p => p.style.setProperty('--cols', c));
      const r = document.querySelector('[data-range=galzoom]'); if (r) r.value = Math.max(1, 11 - Math.min(10, c));
      return;
    }
    const copies = st.querySelectorAll('.gal-plane');
    const span = () => copies[1].offsetTop - copies[0].offsetTop;
    st.scrollTop = span() + (g.scrollIn || 0);
    st.onscroll = () => { const L = span(); if (st.scrollTop < L * 0.5) st.scrollTop += L; else if (st.scrollTop > L * 1.5) st.scrollTop -= L; g.scrollIn = st.scrollTop - L; };
  }
  function setCols(c) {
    const g = A.gal; c = Math.max(1, Math.min(10, c)); if (c === g.cols && !g.fit) return;
    const st = document.getElementById('galstage'), L0 = st && !g.fit ? st.querySelectorAll('.gal-plane')[1].offsetTop - st.querySelectorAll('.gal-plane')[0].offsetTop : 0;
    const frac = st && L0 ? (g.scrollIn || 0) / L0 : 0;
    const wasFit = g.fit; g.fit = false; g.cols = c;
    if (wasFit || !st) { g.scrollIn = 0; render(); return; }
    st.querySelectorAll('.gal-plane').forEach(p => p.style.setProperty('--cols', c));
    const r = document.querySelector('[data-range=galzoom]'); if (r) r.value = 11 - c;
    const L = st.querySelectorAll('.gal-plane')[1].offsetTop - st.querySelectorAll('.gal-plane')[0].offsetTop;
    g.scrollIn = frac * L; st.scrollTop = L + g.scrollIn;
  }
  function initReel() {
    const el = document.getElementById('reel'); if (!el) return;
    const g = A.gal, list = galList(), cards = Array.from(el.querySelectorAll('.rc')), N = list.length;
    const W = el.clientWidth, cw = Math.min(W * 0.42, 190), step = 34, Rr = cw * 1.45;
    cards.forEach(c => { c.style.width = cw + 'px'; c.style.marginLeft = (-cw / 2) + 'px'; });
    let pos = g.pos, vel = 0, raf = 0, down = false, sx = 0, moved = 0, lastT = 0;
    const draw = () => {
      cards.forEach((c, i) => {
        let di = ((i - pos) % N + N) % N; if (di > N / 2) di -= N;
        const a = di * step, ar = a * Math.PI / 180;
        if (Math.abs(a) > 80) { c.style.visibility = 'hidden'; return; }
        c.style.visibility = 'visible';
        const x = Math.sin(ar) * Rr, z = (Math.cos(ar) - 1) * Rr;
        c.style.transform = `perspective(900px) translateX(${x}px) translateZ(${z}px) rotateY(${a}deg)`;
        c.style.zIndex = 100 - Math.round(Math.abs(a));
        c.style.filter = `brightness(${1 - Math.min(0.45, Math.abs(a) / 160)})`;
      });
      const k = ((Math.round(pos) % N) + N) % N;
      const nm = document.getElementById('reelname'), nu = document.getElementById('reelnum');
      if (nm) nm.textContent = list[k].n; if (nu) nu.textContent = (k + 1) + ' / ' + N;
    };
    const snap = to => { cancelAnimationFrame(raf); to = Math.round(to); const from = pos, t0 = performance.now();
      const st = t => { const q = Math.min(1, (t - t0) / 380), e = 1 - Math.pow(1 - q, 3); pos = from + (to - from) * e; draw(); if (q < 1) raf = requestAnimationFrame(st); else { pos = ((to % N) + N) % N; g.pos = pos; draw(); } }; raf = requestAnimationFrame(st); };
    el._snap = snap; el._pos = () => ((Math.round(pos) % N) + N) % N;
    el.addEventListener('pointerdown', e => { down = true; moved = 0; sx = e.clientX; lastT = performance.now(); vel = 0; cancelAnimationFrame(raf); try { el.setPointerCapture(e.pointerId); } catch (x) {} });
    el.addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx, t = performance.now(); sx = e.clientX; moved += Math.abs(dx); const d = -dx / (cw * 0.55); pos = pos + d; vel = d / Math.max(1, t - lastT) * 16; lastT = t; draw(); });
    const up = e => { if (!down) return; down = false;
      if (moved < 8) { const r = el.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2; const k = Math.round(pos);
        if (Math.abs(x) < cw / 2) { viewCard(galIdx(list[((k % N) + N) % N])); return; } snap(k + (x > 0 ? 1 : -1)); return; }
      snap(pos + vel * 6); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { down = false; snap(pos); });
    draw();
  }
  function viewCard(i) {
    const c = galCards()[i];
    const info = c.p ? `<p class="small" style="margin:8px 0 0"><b>When:</b> ${(c.m === 'casual' ? S.CAS_TEXT : S.TRE_TEXT)[c.p][0]} · ${(c.m === 'casual' ? S.CAS_TEXT : S.TRE_TEXT)[c.p][1]}</p>` : '';
    openModal(`<h3 style="text-align:center">${esc(c.n.toUpperCase())}</h3><div class="viewer" id="viewer"><div class="flip" id="flip"><img id="flipimg" src="assets/cards/${c.id}.webp"></div></div>
      <p class="small muted" style="text-align:center;margin:6px 0">Drag the card to turn it in 3D.</p>${info}${lessonHTML(c.p || c.id, true)}
      <div class="row" style="margin-top:10px"><button class="btn" data-a="flipcard">↺ FLIP</button><button class="btn lime" data-a="spincard">⟳ SPIN</button></div>`);
    const v = document.getElementById('viewer'), f = document.getElementById('flip'), img = document.getElementById('flipimg');
    const sh = modal.querySelector('.sheet'); if (sh) { sh.scrollTop = 0; requestAnimationFrame(() => { sh.scrollTop = 0; }); }
    const front = 'assets/cards/' + c.id + '.webp', back = 'assets/cards/' + c.back + '.webp';
    new Image().src = back;
    let rx = 0, ry = 0, sx = 0, sy = 0, down = false, raf = 0, spinning = false;
    const draw = () => {
      const a = ((ry % 360) + 360) % 360, showBack = a > 90 && a < 270;
      const want = showBack ? back : front;
      if (img.getAttribute('src') !== want) img.setAttribute('src', want);
      img.style.transform = showBack ? 'scaleX(-1)' : 'none';
      f.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    };
    const anim = (to, ms) => { cancelAnimationFrame(raf); const from = ry, t0 = performance.now(); const step = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); ry = from + (to - from) * e; rx = rx * (1 - e); draw(); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
    const spin = () => { spinning = true; let last = performance.now(); const step = t => { if (!spinning) return; ry += (t - last) * 0.09; last = t; draw(); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
    f._flip = () => { spinning = false; anim(Math.round(ry / 180) * 180 + 180, 650); };
    f._spin = () => { cancelAnimationFrame(raf); spin(); };
    ry = -35; draw(); anim(0, 700);
    v.addEventListener('pointerdown', e => { down = true; spinning = false; cancelAnimationFrame(raf); sx = e.clientX; sy = e.clientY; try { v.setPointerCapture(e.pointerId); } catch (x) {} });
    v.addEventListener('pointermove', e => { if (!down) return; ry += (e.clientX - sx) * 0.6; rx = Math.max(-40, Math.min(40, rx - (e.clientY - sy) * 0.4)); sx = e.clientX; sy = e.clientY; draw(); });
    const up = () => { down = false; };
    v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
  }
  // pinch to zoom on the gallery
  (function () {
    let d0 = 0, c0 = 4;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    document.addEventListener('touchstart', e => { if (A.screen === 'gallery' && e.touches.length === 2) { d0 = dist(e.touches); c0 = A.gal.cols; } }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (A.screen !== 'gallery' || e.touches.length !== 2 || !d0) return;
      const c = Math.max(1, Math.min(10, Math.round(c0 * d0 / dist(e.touches))));
      if (c !== A.gal.cols && A.gal.view === 'grid') setCols(c);
    }, { passive: true });
    document.addEventListener('touchend', () => { d0 = 0; });
  })();

  /* =================== SETTINGS & ABOUT =================== */
  function settings() {
    const t = (k, label, sub) => `<button class="opp ${A.settings[k] ? 'on' : ''}" style="width:100%;margin-bottom:8px" data-a="setting" data-k="${k}"><span class="av" style="background:${A.settings[k] ? 'var(--ink)' : '#bbb'}">${A.settings[k] ? '✓' : ''}</span><span><b>${label}: ${A.settings[k] ? 'ON' : 'OFF'}</b><small>${sub}</small></span></button>`;
    return `${topbar('SETTINGS')}<div class="scr">
      <div class="card"><div class="eyebrow">YOUR NAME</div><input class="field" data-bind="name" maxlength="14" value="${esc(A.form.name != null ? A.form.name : S.profileName())}" placeholder="Trading name"></div>
      <div class="card"><div class="eyebrow">YOUR RECORD</div><div class="row"><button class="btn" data-a="go" data-s="history">HISTORY${S.history().length ? ' (' + S.history().length + ')' : ''}</button><button class="btn" data-a="go" data-s="stats">MY STATS</button></div></div>
      <div class="card"><div class="eyebrow">LOOK · 7 READY-MADE POP THEMES</div><div class="looks">${LOOKS.map((L, i) => `<button class="look ${A.settings.look === L[0] ? 'on' : ''}" data-a="look" data-v="${L[0]}"><span class="lsw" style="background:${L[2].home.hdr || '#1f2ee8'};font-family:${{ anton: 'Anton', bangers: 'Bangers', sedgwick: 'Sedgwick', marker: 'Marker' }[L[2].home.font]};color:${L[3]}">SPREAD</span><span class="lbg" style="background:${L[2].bg || '#f4efe6'}"><i style="background:${L[4]}"></i><i style="background:${L[5]}"></i></span><b>${i + 1}. ${L[1]}</b></button>`).join('')}</div></div>
      <div class="card"><div class="eyebrow">NIGHT TABLE</div>${t('lantern', 'Lantern mode', 'A dark, quiet table lit by one lamp. Your cards are the only colour. Best for solo play; switch off for classroom sessions.')}<div class="lmoods">${LMOODS.map(m => `<button class="${(A.settings.lmood || 'gold') === m[0] ? 'on' : ''}" data-a="lmood" data-v="${m[0]}"><i style="background:${m[2]}"></i>${m[1]}</button>`).join('')}</div></div>
      <div class="card risk"><button class="riskbtn" data-a="${A.form.adv ? 'advhide' : 'advask'}"><span class="rsign">⚠</span><span><b>${A.form.adv ? 'HIDE ADVANCED OPTIONS' : 'ADVANCED CUSTOMISATION'}</b><small>${A.form.adv ? 'Your changes are kept.' : 'Handle with care · at your own risk'}</small></span><i>${A.form.adv ? '▴' : '›'}</i></button>
      ${A.form.adv ? `<div class="riskbody">      <div class="card"><div class="eyebrow">HOME SCREEN</div><button class="btn blue" data-a="go" data-s="designer">DESIGN THE HOME SCREEN</button><div class="hsel" style="margin-bottom:10px">${heroCards().map(id => `<img src="assets/cards/${id}.webp">`).join('')}</div><div class="row"><button class="btn" data-a="herocards" style="margin-bottom:0">CHANGE CARDS</button><button class="btn ${A.settings.lockHero ? 'lime' : ''}" data-a="lockhero" style="margin-bottom:0">${A.settings.lockHero ? '🔒 CARDS LOCKED' : '🔓 CARDS UNLOCKED'}</button></div><p class="small muted" style="margin:8px 0 0">${A.settings.lockHero ? 'Locked: tapping a home card shows it large instead of opening the picker.' : 'Unlocked: tapping the home cards opens the card picker.'}</p></div>
            <div class="card"><div class="eyebrow">THEME · MATCH THE CARD BACKS</div><div class="themes">${THEMES.map(t => `<button class="${A.settings.theme === t[0] ? 'on' : ''}" data-a="theme" data-v="${t[0]}"><img src="assets/cards/${t[2]}.webp">${t[1]}</button>`).join('')}</div></div>
      <div class="card"><div class="eyebrow">BACKGROUND COLOUR</div>
        <div class="row" style="margin-bottom:10px"><button class="btn" style="margin:0" data-a="bgmatch">MATCH MY THEME</button><button class="btn ${A.settings.autoContrast !== false ? 'lime' : ''}" style="margin:0" data-a="autoc">AUTO CONTRAST: ${A.settings.autoContrast !== false ? 'ON' : 'OFF'}</button></div>
        <p class="small muted" style="margin:0 0 10px">Auto contrast switches page text to white on dark backgrounds. ${(() => { const b = A.settings.bg || '#f4efe6', L = lum(b); return L < 0.42 ? 'Current background is dark.' : L > 0.8 ? 'Current background is light: best contrast.' : 'Current background is mid-tone: text stays dark.'; })()}</p>
        <div class="bgs">${BGS.map(b => `<button class="${(A.settings.bg || '') === b[0] ? 'on' : ''}" data-a="setbg" data-v="${b[0]}"><i style="background:${b[2]}"></i>${b[1]}</button>`).join('')}</div></div>
</div>` : ''}</div>
      <div class="card"><div class="eyebrow">GAMEPLAY</div>
        ${t('minimal', 'Minimal table', 'A calm, text-only table: names, numbers and your decision. No card art, coach panel or lessons during play. Round results and game reports stay the same.')}
        ${t('showAll', 'Show all cards', 'Practice mode: every player\'s card, the table cards and all powers face up. Works in solo games only, never online.')}
        <div class="lbl" style="margin-top:10px">TREASURY BID/ASK PICTURE</div><button class="btn" data-a="pvOpen">${pvName()} · PREVIEW AND CHANGE ▸</button><p class="small muted" style="margin:4px 0 10px">How bids, asks and your estimate are drawn when you quote or respond. Choose OFF for the plain screen. Also in the in-game menu.</p>
        ${t('coach', 'Live coach tips', 'Comments on each quote, trade and call while you play. Round reviews and game reports stay on.')}</div>
      <div class="card"><div class="eyebrow">DATA ON THIS PHONE</div><button class="btn" data-a="resetAgents">RESET COMPUTER PLAYERS</button><button class="btn" data-a="clearHist">CLEAR GAME HISTORY</button></div>
      <p class="small muted" style="text-align:center;margin:18px 0 6px">✦ Not everything on this desk is on the menu. ✦</p></div>`;
  }
  function about() {
    return `<div class="card about"><div class="egg-note">✦ SEVEN TAPS, LIKE THE SEVEN CARDS THAT SETTLE EVERY ROUND. YOU FOUND THE DEALER'S BACK ROOM. ✦</div><div class="eyebrow">ABOUT SPREAD</div>
      <img src="assets/icon.png" style="width:72px;border-radius:16px;border:2px solid var(--ink);float:right;margin:0 0 8px 10px">
      <h2 style="font-size:26px">SPREAD ✦ THE TREASURY GAME</h2><p class="small muted">Version XXIV · Price the unknown.</p>${window.SPREAD_GATE && !/github\.io$/i.test(location.hostname) ? `<div class="card" style="background:var(--lime);clear:both"><div class="eyebrow" style="color:var(--ink)">FACILITATOR · WEBSITE ENTRY CODE</div><h2 style="font-size:34px">${window.SPREAD_GATE.today()}</h2><p class="small" style="margin:4px 0 0">Today (${window.SPREAD_GATE.day()}, India time) for arruffato-coder.github.io/spread-game. Tomorrow: <b>${window.SPREAD_GATE.tomorrow()}</b>. Changes at midnight IST.</p></div>` : ''}
      <h3 class="disp" style="font-size:18px;margin-top:12px">MADE BY</h3>
      <p><b>Antariksh Raj Chauhan</b><br>Chief Manager (Faculty)<br>Union Learning Academy – Corporate &amp; Treasury</p>
      <p class="small">A career banker across branches, forex desks, corporate relationships, cash management and supply chain finance, who now designs games so that classrooms argue about numbers instead of sleeping through them.</p>
      <h3 class="disp" style="font-size:18px;margin-top:14px">A SHORT, MOSTLY TRUE HISTORY</h3>
      <ul class="l">
        <li>It started with a famous trading-floor game: deal some cards face down and ask clever people what they add up to. Thirty bankers gave thirty confident answers. Two were close. Neither could explain why.</li>
        <li>The game then changed its name more often than a dealer changes a quote: <i>Open Outcry</i>, <i>Dealer's Edge</i>, <i>Long &amp; Short</i>, and finally <b>SPREAD</b>, the only thing every dealer agrees on.</li>
        <li>Powers were added because bankers, given any choice, will always ask for an option.</li>
        <li>A dice roll was tried first. The dice were sacked for showing no judgement and replaced by power cards.</li>
        <li>Early playtests proved that everyone who says "I'm just following the estimate" is bluffing.</li>
        <li>The six computer players were hired without an interview. Rex has been warned about Double Down twice. Pip is still on probation. Zed has never once told the truth in table talk.</li>
        <li>The −10 card has ended more friendships than any audit observation.</li>
        <li>No real money, real P&amp;L or real careers were harmed in the making of this game. Your pride may not be so lucky.</li>
      </ul>
      <p class="small muted">Built for experiential learning at ULA – C&amp;T. Card art and rules © the maker.</p></div>`;
  }

  /* =================== RULES =================== */
  function rules() {
    const t = A.rulesTab;
    const gk = { basics: 'basics', casual: 'free', treasury: 'treasury' }[t];
    return `${topbar('HOW TO PLAY')}<div class="scr"><div class="tabs">${[['basics', 'Basics'], ['casual', 'Casual'], ['treasury', 'Treasury'], ['lessons', 'Lessons'], ['app', 'Coach, AI & online']].map(x => `<button class="${t === x[0] ? 'on' : ''}" data-a="rtab" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>${t === 'lessons' ? lessonsList() : gk ? guide(gk) + `<details><summary>FULL RULES</summary><div class="rules">${S.RULES[t]}</div></details>` : `<div class="rules card">${S.RULES[t]}</div>`}</div>`;
  }

  /* =================== ONLINE =================== */
  function online() {
    return `${topbar('PLAY ONLINE')}<div class="scr"><div class="card"><div class="eyebrow">HOST A ROOM</div><p class="small">Your phone runs the game and must stay open. Empty seats are filled with computer players.</p>
      <label class="lbl">GAME</label><div class="seg">${[['treasury', 'Treasury'], ['lite', 'Lite'], ['plus', 'Plus'], ['free', 'Free']].map(x => `<button class="${(A.form.omode || 'plus') === x[0] ? 'on' : ''}" data-a="omode" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
      ${(A.form.omode || 'plus') === 'treasury' ? `<label class="lbl">ROUNDS</label><div class="seg">${[1, 3, 6].map(r => `<button class="${(A.form.orounds || 3) === r ? 'on' : ''}" data-a="oround" data-v="${r}">${r}</button>`).join('')}</div>` : `<label class="lbl">TABLE SIZE</label><div class="seg">${[4, 5, 6, 7].map(n => `<button class="${(A.form.on || 4) === n ? 'on' : ''}" data-a="on" data-v="${n}">${n}</button>`).join('')}</div>`}
      <button class="btn blue" data-a="host">CREATE ROOM ▸</button></div>
      <div class="card"><div class="eyebrow">JOIN A ROOM</div><input class="field" data-bind="jcode" maxlength="5" style="text-transform:uppercase;letter-spacing:6px;text-align:center;font-size:24px" placeholder="CODE" value="${esc(A.form.jcode || '')}"><div style="height:10px"></div><button class="btn orange" data-a="join">JOIN AS ${esc(myName().toUpperCase())} ▸</button></div>
      <p class="small muted">All phones need internet. Some office or campus Wi-Fi blocks direct phone-to-phone links; mobile data usually works.</p></div>`;
  }
  function hostRoom() {
    const kind = A.form.omode || 'plus';
    S.save('name', myName());
    A.room = S.Net.host({
      onChange: () => { if (A.screen === 'lobbyHost') render(); },
      onAct: (peerId, a) => { const G = A.G; if (!G) return; const seat = Object.keys(G.seats).filter(k => G.seats[k] === peerId)[0]; if (seat == null) return; if (G.E.act(G.st, +seat, a)) pump(); },
      onLeave: p => {
        toast(p.name + ' left the room.');
        const G = A.G; if (!G) return;
        const seat = Object.keys(G.seats).filter(k => G.seats[k] === p.id)[0]; if (seat == null) return;
        const used = G.st.seats.map(s => s.agent).filter(Boolean), free = S.agentList().filter(id => used.indexOf(id) < 0), ag = free[0] || 'pip';
        const s = G.st.seats[+seat]; s.type = 'cpu'; s.agent = ag; s.brain = S.brain(ag); s.name = s.name + ' (CPU)';
        if (G.kind === 'casual' && !G.st.learn[ag]) G.st.learn[ag] = { dd: [0, 0], herd: [0, 0], contra: [0, 0], info: [0, 0], bluff: 0, talks: 0, honest: {} };
        delete G.seats[seat]; pump();
      }
    });
    A.room.hostName = myName();
    A.room.kind = kind; A.room.max = kind === 'treasury' ? 3 : (A.form.on || 4) - 1;
    A.room.modeLabel = { treasury: 'Treasury', lite: 'Casual Lite', plus: 'Casual Plus', free: 'Free Mode' }[kind];
    go('lobbyHost');
  }
  function lobbyHost() {
    const R = A.room; if (!R) return home();
    const kind = R.kind, size = kind === 'treasury' ? 4 : (A.form.on || 4);
    return `${topbar('HOST · ' + R.modeLabel.toUpperCase())}<div class="scr">${R.error ? `<div class="card" style="background:#ffe1e1">${esc(R.error)}</div>` : ''}
      <div class="card"><div class="eyebrow">ROOM CODE · SHARE THIS</div>${R.open ? `<div class="code">${R.code}</div>` : '<p><span class="spin"></span> Opening the room…</p>'}</div>
      <div class="card"><div class="eyebrow">PLAYERS · ${1 + R.players.length} OF ${size}</div><p style="margin:0">★ ${esc(R.hostName)} (host)</p>${R.players.map(p => `<p style="margin:4px 0 0">• ${esc(p.name)}</p>`).join('')}${size - 1 - R.players.length > 0 ? `<p class="small muted">${size - 1 - R.players.length} seat(s) will be filled by computer players.</p>` : ''}</div>
      <button class="btn blue" data-a="hoststart" ${R.open ? '' : 'disabled'}>START THE GAME ▸</button><button class="btn ghost" data-a="quit">CLOSE ROOM</button></div>`;
  }
  function hostStart() {
    const R = A.room, kind = R.kind, size = kind === 'treasury' ? 4 : (A.form.on || 4);
    R.started = true;
    const humans = [{ name: R.hostName, type: 'human' }].concat(R.players.map(p => ({ name: p.name, type: 'remote', id: p.id })));
    const cpuIds = S.shuffle(S.agentList()).slice(0, size - humans.length);
    const players = humans.concat(cpuIds.map(id => ({ name: S.agentBase(id).name, type: 'cpu', agent: id })));
    const seats = { 0: 'local' }; humans.forEach((h, i) => { if (i > 0) seats[i] = h.id; });
    const cfg = kind === 'treasury' ? { rounds: A.form.orounds || 3, events: true, players, online: true } : { mode: kind === 'lite' ? 'lite' : 'plus', free: kind === 'free', players, online: true };
    startGame(kind === 'treasury' ? 'treasury' : 'casual', cfg, { net: 'host', seats });
  }
  function joinRoom() {
    const code = (A.form.jcode || '').trim().toUpperCase();
    if (code.length < 5) { toast('Enter the 5-letter room code.'); return; }
    S.save('name', myName());
    A.guest = S.Net.join(code, myName(), {
      onChange: () => {
        const g = A.guest; if (!g) return;
        if (g.status === 'game') { if (!A.G) { A.G = { net: 'guest', notes: [], sel: {}, kind: g.view.kind }; A.form.bid = null; A.form.view = null; A.stack = ['home']; A.screen = 'game'; } A.G.kind = g.view.kind; if (A.screen === 'game') render(); }
        else if (g.status === 'over' && g.report) { S.addHistory(g.report); A.report = g.report; A.G = null; S.Net.leave(g); A.guest = null; A.stack = ['home']; A.screen = 'report'; render(); }
        else if (A.screen === 'lobbyGuest') render();
      },
      onToast: toast
    });
    go('lobbyGuest');
  }
  function lobbyGuest() {
    const g = A.guest; if (!g) return home();
    return `${topbar('ROOM ' + esc(g.code))}<div class="scr">${g.status === 'error' ? `<div class="card" style="background:#ffe1e1">${esc(g.error)}</div><button class="btn" data-a="quit">BACK</button>` :
      g.status === 'connecting' ? '<p><span class="spin"></span> Connecting to the host…</p>' :
        `<div class="card"><div class="eyebrow">${esc(g.lobby ? g.lobby.mode : '')} · WAITING FOR THE HOST TO START</div><p style="margin:0">★ ${esc(g.lobby ? g.lobby.host : '')} (host)</p>${(g.lobby ? g.lobby.players : []).map(p => `<p style="margin:4px 0 0">• ${esc(p)}${p === g.name ? ' (you)' : ''}</p>`).join('')}</div><button class="btn ghost" data-a="quit">LEAVE</button>`}</div>`;
  }

  /* =================== SHELL =================== */
  function topbar(t, showBack) { return `<div class="top"><button class="back" data-a="back">‹</button><h2>${t}</h2></div>`; }
  function render() {
    const s = A.screen;
    let h = '';
    if (s === 'home') h = home(); else if (s === 'setup') h = setup(); else if (s === 'academy') h = academy(); else if (s === 'game') h = game(); else if (s === 'report') h = reportView(A.report, false);
    else if (s === 'history') h = history(); else if (s === 'histDetail') h = reportView(A.hist, true); else if (s === 'stats') h = stats(); else if (s === 'agents') h = agents(); else if (s === 'agentDetail') h = agentDetail();
    else if (s === 'rules') h = rules(); else if (s === 'settings') h = settings(); else if (s === 'about') h = `${topbar('✦ THE BACK ROOM')}<div class="scr egg-in">${about()}</div>`; else if (s === 'designer') h = designer(); else if (s === 'gallery') h = gallery(); else if (s === 'online') h = online(); else if (s === 'lobbyHost') h = lobbyHost(); else if (s === 'lobbyGuest') h = lobbyGuest();
    const focus = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-bind');
    document.body.classList.toggle('lantern', !!A.settings.lantern);
    LMOODS.forEach(m => document.body.classList.toggle('lm-' + m[0], !!A.settings.lantern && (A.settings.lmood || 'gold') === m[0]));
    document.body.classList.toggle('minplay', s === 'game' && !!A.settings.minimal);
    root.innerHTML = h;
    if (focus) { const el = root.querySelector('[data-bind="' + focus + '"]'); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) {} } }
    if (s === 'game' && A.G && A.G.net === 'guest' && A.guest && A.guest.view && A.guest.view.phase === 'over') {}
  }

  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.range === 'galzoom') { setCols(11 - +e.target.value); return; } const k = e.target.getAttribute && e.target.getAttribute('data-bind'); if (k) { A.form[k] = e.target.value; if (k === 'name') S.save('name', e.target.value.trim()); } });
  document.addEventListener('toggle', e => { if (e.target.getAttribute && e.target.getAttribute('data-a') === 'logtoggle') A.form.logOpen = e.target.open; }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'DETAILS') return;
    const a = b.getAttribute('data-a'), d = b.dataset, G = A.G;
    switch (a) {
      case 'go': go(d.s); break;
      case 'pview': A.settings.pview = d.v; saveSettings(); render(); break;
      case 'pvOpen': pvChooser(A.settings.minimal ? 'off' : (A.settings.pview || 'ladder')); break;
      case 'pvPick': pvChooser(d.v); break;
      case 'pvUse': A.settings.pview = A.pvPick; saveSettings(); closeModal(); toast(A.pvPick === 'off' ? 'Picture off' : 'Picture: ' + pvName()); render(); break;
      case 'egg': { A.egg = (A.egg || 0) + 1; clearTimeout(A.eggT); A.eggT = setTimeout(() => { A.egg = 0; }, 2500); if (A.egg >= 7) { A.egg = 0; toast('✦ You found the back room'); go('about'); } else if (A.egg >= 4) toast((7 - A.egg) + (7 - A.egg === 1 ? ' more tap…' : ' more taps…')); break; }
      case 'back': if (A.screen === 'lobbyHost' || A.screen === 'lobbyGuest') { quitGame(); return; } if (A.screen === 'report') { A.stack = []; A.screen = 'home'; render(); return; } back(); break;
      case 'home': A.stack = []; A.screen = 'home'; render(); break;
      case 'setup': S.save('name', myName()); openSetup(d.k); break;
      case 'set': A.setup[d.f] = d.f === 'events' ? d.v === '1' : d.f === 'level' ? d.v : +d.v; render(); break;
      case 'toggleHints': if (A.G) A.G.hints = !A.G.hints; closeModal(); render(); break;
      case 'sugg': { const v = curView(); if (v) { const g = S.Treasury.suggest(v, v.me); A.form.bid = g.bid; A.form.spread = g.w; } render(); break; }
      case 'opp': { const s = A.setup, i = s.opps.indexOf(d.id), need = s.kind === 'treasury' ? 3 : s.n - 1, ch = s.opps.slice(0, need); if (ch.indexOf(d.id) >= 0) { s.opps.splice(i, 1); s.opps.push(d.id); } else { if (i >= 0) s.opps.splice(i, 1); s.opps.splice(Math.min(need - 1, ch.length), 0, d.id); } render(); break; }
      case 'start': startLocal(); break;
      case 'fmIntel': A.settings.fmIntel = !intelOn(); saveSettings(); render(); break;
      case 'fmStyle': A.settings.fmStyle = d.v; saveSettings(); render(); break;
      case 'fmIntelM': A.settings.fmIntel = !intelOn(); saveSettings(); closeModal(); render(); break;
      case 'fmStyleM': A.settings.fmStyle = d.v; saveSettings(); closeModal(); render(); break;
      case 'fmTable': A.setup.table = d.v; render(); break;
      case 'mopp': { const s = fmDefaults(A.setup), tre = s.table === 'treasury', key = tre ? 'mt' : 'mc', L = S.Learn, list = s[key], need = tre ? 3 : s.n - 1, ch = list.slice(0, need), i = list.indexOf(d.id); if (ch.indexOf(d.id) >= 0) { list.splice(i, 1); list.push(d.id); } else { if (i >= 0) list.splice(i, 1); list.splice(Math.min(need - 1, ch.length), 0, d.id); } s[key] = list.concat((tre ? L.TRE : L.CAS).filter(x => list.indexOf(x) < 0)); render(); break; }
      case 'drill': A.acad = { id: d.id, n: 0, score: 0, res: [], ans: null, q: S.Learn.drill(d.id) }; if (A.screen === 'academy') render(); else go('academy'); break;
      case 'acadAns': { const Q = A.acad; if (Q.ans != null) break; Q.ans = d.v; const ok = d.v === Q.q.ans; Q.res.push(ok); if (ok) Q.score++; render(); break; }
      case 'acadNext': { const Q = A.acad; Q.n++; Q.ans = null; if (Q.n < 5) Q.q = S.Learn.drill(Q.id); render(); window.scrollTo(0, 0); break; }
      case 'acadBack': back(); break;
      case 'act': { const t = d.t, act = { t }; if (d.v) act.v = d.v; if (d.dd) act.dd = true; if (d.flip) act.flip = true; if (d.use) act.use = true; if (t === 'ready') { A.form.bid = null; A.form.view = null; A.form.reason = ''; G.sel = {}; } if (t === 'call' || t === 'talk' || t === 'resp') G.sel = {}; doAct(act); break; }
      case 'sel': G.sel[d.k] = isNaN(+d.v) ? d.v : +d.v; if (d.k === 'info') G.sel.target = null; render(); break;
      case 'useinfo': doAct({ t: 'info', id: d.id, target: G.sel.target }); G.sel = {}; break;
      case 'backgo': doAct({ t: 'announce', back: G.sel.back }); G.sel = {}; break;
      case 'setpow': doAct({ t: 'setpow', id: d.id }); break;
      case 'bid': A.form.bid += +d.d; render(); break;
      case 'spread': A.form.spread = S.clamp(A.form.spread + +d.d, 0, 4); render(); break;
      case 'quote': doAct({ t: 'quote', bid: A.form.bid, ask: A.form.bid + A.form.spread }); A.form.bid = null; break;
      case 'cv': A.form.view += +d.d; render(); break;
      case 'submitview': doAct({ t: 'view', v: A.form.view, reason: A.form.reason || '' }); A.form.view = null; A.form.reason = ''; break;
      case 'tpow': { const act = { t: 'power' }; if (d.target != null) act.target = +d.target; if (d.side) act.side = d.side; doAct(act); break; }
      case 'help': helpSheet(); break;
      case 'menu': menuSheet(); break;
      case 'quit': quitGame(); break;
      case 'closeModal': closeModal(); break;
      case 'rulesModal': openModal(`<h3>HOW TO PLAY</h3><div class="rules">${S.RULES.basics}${A.G && A.G.kind === 'treasury' ? S.RULES.treasury : S.RULES.casual}</div>`); break;
      case 'again': if (A.setup && !A.report.online) startLocal(); else { A.stack = []; A.screen = 'home'; render(); } break;
      case 'hist': A.hist = S.history()[+d.i]; go('histDetail'); break;
      case 'clearHist': if (confirm('Delete all saved games?')) { S.clearHistory(); render(); } break;
      case 'agent': A.agent = d.id; go('agentDetail'); break;
      case 'resetAgents': if (confirm('Reset all six computer players to their starting personalities? Their learning will be lost.')) { S.resetAgents(); render(); } break;
      case 'rtab': A.rulesTab = d.v; render(); break;
      case 'setting': A.settings[d.k] = !A.settings[d.k]; saveSettings(); render(); break;
      case 'theme': A.settings.theme = d.v; saveSettings(); applyTheme(); applyBg(); render(); break;
      case 'hpreset': { const p = HOME_PRESETS.find(x => x[0] === d.v); A.settings.home = Object.assign({}, p[2], { preset: p[0] }); saveSettings(); render(); break; }
      case 'hset': { const h = Object.assign(homeCfg(), { preset: 'custom' }); h[d.k] = d.k === 'tag' ? d.v === '1' : d.v; A.settings.home = h; saveSettings(); render(); break; }
      case 'hreset': A.settings.home = null; saveSettings(); render(); break;
      case 'lockhero': A.settings.lockHero = !A.settings.lockHero; saveSettings(); render(); break;
      case 'heropop': { const im = e.target.closest('img'); if (im) { const c = galCards().find(x => x.id === im.dataset.id); cardPop('assets/cards/' + im.dataset.id + '.webp', c ? c.n : ''); } break; }
      case 'bgmatch': A.settings.bg = THEME_MATCH[A.settings.theme] || ''; saveSettings(); applyBg(); render(); break;
      case 'autoc': A.settings.autoContrast = A.settings.autoContrast === false; saveSettings(); applyBg(); render(); break;
      case 'tileset': A.settings.tiles = d.v; saveSettings(); applyTiles(); render(); break;
      case 'setbg': A.settings.bg = d.v || ''; saveSettings(); applyBg(); render(); break;
      case 'galgroup': A.gal.group = d.v; A.gal.pos = 0; render(); break;
      case 'gstep': { const t = document.getElementById(d.id); if (t) t.scrollBy({ left: +d.d * t.clientWidth, behavior: 'smooth' }); break; }
      case 'lesson': { const L = S.lessonFor(d.id); if (L) openModal(`<div class="pcard"><img src="assets/cards/${d.id}.webp" style="width:110px"><div><h3>${esc(L.theme.toUpperCase())}</h3></div></div>${lessonHTML(d.id, true)}`); break; }
      case 'standings': standings(); break;
      case 'pguide': { const v = curView(); if (v) phaseGuide(v); break; }
      case 'herocards': A.heroSel = null; heroPicker(); break;
      case 'heropick': { const sel = A.heroSel, k = sel.indexOf(d.id); if (k >= 0) sel.splice(k, 1); else if (sel.length < 5) sel.push(d.id); else toast('Five cards maximum. Tap a chosen card to remove it.'); const sc = modal.querySelector('.sheet').scrollTop; heroPicker(); modal.querySelector('.sheet').scrollTop = sc; break; }
      case 'herorand': A.heroSel = S.shuffle(galCards().filter(c => c.g !== 'backs').map(c => c.id)).slice(0, 5); heroPicker(); break;
      case 'heroreset': A.heroSel = HERO_DEFAULT.slice(); heroPicker(); break;
      case 'herosave': A.settings.hero = A.heroSel.slice(); saveSettings(); closeModal(); render(); break;
      case 'firstok': A.settings.seenGuide = true; saveSettings(); closeModal(); break;
      case 'galview': A.gal.view = d.v; render(); break;
      case 'gzoom': setCols(A.gal.cols + +d.d); break;
      case 'gfit': A.gal.fit = !A.gal.fit; if (!A.gal.fit) A.gal.cols = 4; A.gal.scrollIn = 0; render(); break;
      case 'reelstep': { const el = document.getElementById('reel'); if (el && el._snap) el._snap(el._pos() + +d.d); break; }
      case 'reelopen': { const el = document.getElementById('reel'); if (el) viewCard(galIdx(galList()[el._pos()])); break; }
      case 'pop': cardPop(d.src, d.cap); break;
      case 'itab': if (A.G) { A.G.itab = d.v; A.G.ipin = true; A.G.icollapsed = false; } render(); break;
      case 'icol': if (A.G) A.G.icollapsed = !A.G.icollapsed_now; render(); break;
      case 'galcard': viewCard(+d.i); break;
      case 'flipcard': { const f = document.getElementById('flip'); if (f) f._flip(); break; }
      case 'spincard': { const f = document.getElementById('flip'); if (f) f._spin(); break; }
      case 'look': { const L = LOOKS.find(x => x[0] === d.v); if (L) { A.settings.look = L[0]; A.settings.theme = L[2].theme; A.settings.tiles = L[2].tiles; A.settings.bg = L[2].bg; A.settings.home = Object.assign({}, L[2].home, { preset: 'look-' + L[0] }); saveSettings(); applyTheme(); applyBg(); applyTiles(); render(); } break; }
      case 'advask': openModal(`<div class="riskwarn"><div class="rbig">⚠</div><h3>HANDLE WITH CARE</h3><p>Advanced customisation lets you mix any header, font, background and tile colour. Some mixes can make text hard to read or clash with the cards.</p><p class="small muted">You can always go back: tap any of the 7 Looks to reset everything.</p><button class="btn riskgo" data-a="advgo">⚠ I UNDERSTAND · SHOW ALL OPTIONS</button></div>`); break;
      case 'advgo': A.form.adv = true; closeModal(); render(); break;
      case 'advhide': A.form.adv = false; render(); break;
      case 'lmood': A.settings.lmood = d.v; A.settings.lantern = true; saveSettings(); render(); break;
      case 'toggleLan': A.settings.lantern = !A.settings.lantern; saveSettings(); closeModal(); render(); break;
      case 'toggleMin': A.settings.minimal = !A.settings.minimal; saveSettings(); closeModal(); render(); break;
      case 'toggleAll': A.settings.showAll = !A.settings.showAll; saveSettings(); closeModal(); render(); break;
      case 'powinfo': powInfo(d.id, d.m); break;
      case 'litemenu': openModal(`<h3>YOUR INFORMATION BOOST</h3><p>Use it once in the whole game, after any deal, on one of these:</p>${S.Casual.LITE_MENU.map(id => `<div class="pcard"><img src="${S.powImg(id)}"><p class="small"><b>${S.POW[id].cas}</b><br>${S.CAS_TEXT[id][1]}</p></div>`).join('')}`); break;
      case 'omode': A.form.omode = d.v; render(); break;
      case 'oround': A.form.orounds = +d.v; render(); break;
      case 'on': A.form.on = +d.v; render(); break;
      case 'host': hostRoom(); break;
      case 'hoststart': hostStart(); break;
      case 'join': joinRoom(); break;
    }
  });
  function hardwareBack() {
    if (modal.classList.contains('on')) { closeModal(); return; }
    if (A.screen === 'game') { menuSheet(); return; }
    if (A.screen === 'lobbyHost' || A.screen === 'lobbyGuest') { quitGame(); return; }
    if (A.screen === 'report') { A.stack = []; A.screen = 'home'; render(); return; }
    if (A.screen === 'home') { const P = window.Capacitor && window.Capacitor.Plugins; if (P && P.App) P.App.exitApp(); return; }
    back();
  }
  try { const P = window.Capacitor && window.Capacitor.Plugins; if (P && P.App) P.App.addListener('backButton', hardwareBack); } catch (e) {}
  if (!A.settings.seenGuide) setTimeout(() => { openModal(`<h3>WELCOME TO SPREAD</h3>${guide('basics')}<button class="btn blue" data-a="firstok">LET'S PLAY ▸</button>`); }, 400);
  render();
})();
