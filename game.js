// 火箭發射｜春酒連打大賽
(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const cvs = $('#game');
const ctx = cvs.getContext('2d');

// ---------- 畫面大小（低解析度點陣畫布，放大顯示） ----------
let W = 0, H = 0, SCALE = 2, GROUND = 0;
function resize() {
  const iw = innerWidth, ih = innerHeight;
  SCALE = Math.max(2, Math.floor(Math.min(iw / 120, ih / 200)));
  W = Math.ceil(iw / SCALE); H = Math.ceil(ih / SCALE);
  // 以螢幕實際像素繪製（文字清晰），每個點陣像素 = K 個裝置像素
  const K = Math.max(1, Math.round(SCALE * (window.devicePixelRatio || 1)));
  cvs.width = W * K; cvs.height = H * K;
  cvs.style.width = W * SCALE + 'px'; cvs.style.height = H * SCALE + 'px';
  ctx.setTransform(K, 0, 0, K, 0, 0);
  ctx.imageSmoothingEnabled = false;
  GROUND = H - 26;
}
addEventListener('resize', resize); resize();

// ---------- 素材 ----------
const IMG = {};
const loadImg = n => new Promise(r => { const i = new Image(); i.onload = () => { IMG[n] = i; r(); }; i.onerror = r; i.src = `assets/${n}.png`; });

const COLORS = [
  { name: '紅', light: [230, 57, 70],  dark: [164, 22, 26],  css: '#e63946' },
  { name: '藍', light: [58, 134, 255], dark: [29, 78, 137],  css: '#3a86ff' },
  { name: '綠', light: [46, 196, 118], dark: [20, 116, 70],  css: '#2ec476' },
  { name: '紫', light: [155, 93, 229], dark: [90, 42, 156],  css: '#9b5de5' },
];
const KEYS = ['KeyA', 'KeyL', 'KeyZ', 'KeyM'];
const KEY_LABEL = ['A', 'L', 'Z', 'M'];

function tintRocket(c) {
  const img = IMG.rocket;
  const oc = document.createElement('canvas'); oc.width = img.width; oc.height = img.height;
  const o = oc.getContext('2d'); o.drawImage(img, 0, 0);
  try {
    const d = o.getImageData(0, 0, oc.width, oc.height); const p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i] === 230 && p[i + 1] === 57 && p[i + 2] === 70) [p[i], p[i + 1], p[i + 2]] = c.light;
      else if (p[i] === 164 && p[i + 1] === 22 && p[i + 2] === 26) [p[i], p[i + 1], p[i + 2]] = c.dark;
    }
    o.putImageData(d, 0, 0);
  } catch (e) { /* file:// 開啟時無法改色，用原色 */ }
  return oc;
}

// ---------- 音效 ----------
let AC = null, muted = localStorage.getItem('rocket-mute') === '1';
const ac = () => (AC ||= new (window.AudioContext || window.webkitAudioContext)());
function beep(freq, dur = 0.08, type = 'square', vol = 0.06, slide = 0) {
  if (muted) return;
  const a = ac(), t0 = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur = 0.6, vol = 0.12, freq = 800) {
  if (muted) return;
  const a = ac(), n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.buffer = b; s.connect(f).connect(g).connect(a.destination); s.start();
}
const sfx = {
  tap: r => beep(260 + Math.min(r, 14) * 45, 0.05, 'square', 0.045),
  count: () => beep(520, 0.15, 'square', 0.08),
  go: () => { beep(880, 0.35, 'square', 0.08); noise(0.8, 0.15, 600); },
  end: () => { beep(1200, 0.5, 'triangle', 0.09, -700); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'square', 0.07), i * 120)),
  pop: () => { beep(200 + Math.random() * 300, 0.25, 'triangle', 0.05, 600); noise(0.3, 0.06, 2000); },
};
const muteBtn = $('#mute');
const syncMute = () => muteBtn.textContent = muted ? '音效 關' : '音效 開';
muteBtn.onclick = () => { muted = !muted; localStorage.setItem('rocket-mute', muted ? '1' : '0'); syncMute(); muteBtn.blur(); };
syncMute();

// ---------- 世界 ----------
const PX_PER_RATE = 60;           // 每秒按 1 下 = 60 像素高
const TIERS = [
  { r: 0,  name: '還在暖機中…',   color: '#cfd2f0' },
  { r: 3,  name: '衝上雲霄！',     color: '#ffffff' },
  { r: 5,  name: '突破大氣層！',   color: '#4cc9f0' },
  { r: 7,  name: '登陸月球！',     color: '#ffe9a8' },
  { r: 9,  name: '火星殖民！',     color: '#ff8c5a' },
  { r: 11, name: '銀河傳說！！',   color: '#c77dff' },
];
const tierOf = r => TIERS.reduce((a, t) => (r >= t.r ? t : a), TIERS[0]);
const MOON = 7 * PX_PER_RATE, MARS = 9 * PX_PER_RATE, RINGED = 11 * PX_PER_RATE;

let rnd = 12345; const srand = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const STARS = Array.from({ length: 260 }, () => ({ x: srand(), alt: 120 + srand() * 1600, tw: srand() * 6.28, big: srand() < 0.12 }));
const CLOUDS = Array.from({ length: 14 }, (_, i) => ({ x: srand(), alt: 50 + i * 18 + srand() * 20, sp: 2 + srand() * 4, flip: srand() < 0.5 }));

const SKY = [[0, [142, 202, 230]], [150, [91, 143, 214]], [300, [61, 58, 140]], [450, [26, 22, 64]], [650, [7, 6, 26]]];
function skyAt(alt) {
  if (alt <= SKY[0][0]) return SKY[0][1];
  for (let i = 1; i < SKY.length; i++) if (alt < SKY[i][0]) {
    const [a0, c0] = SKY[i - 1], [a1, c1] = SKY[i], k = (alt - a0) / (a1 - a0);
    return c0.map((v, j) => Math.round(v + (c1[j] - v) * k));
  }
  return SKY[SKY.length - 1][1];
}

// ---------- 遊戲狀態 ----------
let state = 'menu';      // menu | countdown | play | finish | result
let mode = 'single', duration = 10, nPlayers = 2;
let players = [], particles = [], fireworks = [];
let timeLeft = 0, cd = 0, finishT = 0, camAlt = 0, T = 0, shake = 0, goFlash = 0;
let lastNames = [];

const toScreen = (alt, par = 1) => GROUND - (alt - camAlt * par);
const laneW = () => W / players.length;
const laneX = i => laneW() * (i + 0.5);

function makePlayers() {
  const n = mode === 'single' ? 1 : nPlayers;
  players = Array.from({ length: n }, (_, i) => {
    const c = COLORS[i];
    return {
      i, color: c, img: tintRocket(c), name: (lastNames[i] || '').trim() || (n === 1 ? '挑戰者' : `${c.name}色`),
      key: n === 1 ? 'SPACE' : KEY_LABEL[i], taps: 0, alt: 0, times: [], hit: 0, rate: 0,
    };
  });
}

function startGame() {
  ac(); document.activeElement && document.activeElement.blur();
  makePlayers(); particles = []; fireworks = [];
  camAlt = 0; cd = 3.999; timeLeft = duration; state = 'countdown';
  showPanel(null); sfx.count();
}

function tap(i) {
  if (state !== 'play') return;
  const p = players[i]; if (!p) return;
  p.taps++; p.times.push(T); p.hit = 1;
  sfx.tap(p.rate);
  const x = laneX(i), a = p.alt + 6;
  for (let k = 0; k < 3; k++) particles.push({ x: x + (Math.random() - 0.5) * 10, alt: a, vx: (Math.random() - 0.5) * 30, va: -10 - Math.random() * 25, life: 0.6 + Math.random() * 0.5, max: 1.1, kind: 'smoke' });
  particles.push({ x: x + (Math.random() - 0.5) * 6, alt: a - 2, vx: (Math.random() - 0.5) * 50, va: -40 - Math.random() * 30, life: 0.35, max: 0.35, kind: 'spark' });
}

// ---------- 輸入 ----------
addEventListener('keydown', e => {
  if (e.repeat) return;
  if (state === 'countdown' || state === 'play' || state === 'finish') {
    if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
    if (players.length === 1) {
      if (['Space', 'Enter', 'KeyA', 'ArrowUp'].includes(e.code)) tap(0);
    } else {
      const k = KEYS.indexOf(e.code); if (k >= 0 && k < players.length) tap(k);
    }
  } else if (state === 'result' && (e.code === 'Enter')) {
    e.preventDefault(); startGame();
  }
});
cvs.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (state !== 'play') return;
  if (players.length === 1) return tap(0);
  const lane = Math.min(players.length - 1, Math.floor((e.clientX / SCALE) / laneW()));
  tap(lane);
});
cvs.addEventListener('contextmenu', e => e.preventDefault());

// ---------- UI 面板 ----------
const PANELS = ['menu', 'setup', 'result', 'board', 'help'];
function showPanel(id) { PANELS.forEach(p => $('#' + p).classList.toggle('hidden', p !== id)); if (id) state = id === 'result' ? 'result' : 'menu'; }

$$('[data-dur]').forEach(b => b.onclick = () => { duration = +b.dataset.dur; $$('[data-dur]').forEach(x => x.classList.toggle('on', x === b)); });
$$('[data-n]').forEach(b => b.onclick = () => { nPlayers = +b.dataset.n; $$('[data-n]').forEach(x => x.classList.toggle('on', x === b)); renderNames(); });
$$('[data-back]').forEach(b => b.onclick = () => showPanel('menu'));

function renderNames() {
  const n = mode === 'single' ? 1 : nPlayers, box = $('#names'); box.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const c = COLORS[i], row = document.createElement('label'); row.className = 'name-row';
    row.innerHTML = `<span class="dot" style="background:${c.css}"></span>${n > 1 ? `<kbd>${KEY_LABEL[i]}</kbd>` : ''}<input maxlength="10" placeholder="${n === 1 ? '輸入你的名字' : c.name + '色火箭'}">`;
    const inp = row.querySelector('input'); inp.value = lastNames[i] || '';
    inp.oninput = () => (lastNames[i] = inp.value);
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); startGame(); } };
    box.appendChild(row);
  }
}
$('#btnSingle').onclick = () => { mode = 'single'; $('#setupTitle').textContent = '單人挑戰'; $('#countRow').classList.add('hidden'); renderNames(); showPanel('setup'); setTimeout(() => $('#names input')?.focus(), 50); };
$('#btnMulti').onclick = () => { mode = 'multi'; $('#setupTitle').textContent = '多人對戰'; $('#countRow').classList.remove('hidden'); renderNames(); showPanel('setup'); };
$('#btnGo').onclick = startGame;
$('#btnAgain').onclick = startGame;
$('#btnNext').onclick = () => { lastNames[0] = ''; $('#btnSingle').onclick(); };
$('#btnBoard').onclick = () => { renderBoard(); showPanel('board'); };
$('#btnHelp').onclick = () => showPanel('help');
$('#btnClear').onclick = () => { if (confirm('確定清除所有排行榜紀錄？')) { localStorage.removeItem('rocket-lb'); renderBoard(); } };

// ---------- 排行榜 ----------
const loadLB = () => { try { return JSON.parse(localStorage.getItem('rocket-lb')) || []; } catch { return []; } };
function saveLB(entries) {
  const lb = loadLB().concat(entries).sort((a, b) => b.rate - a.rate).slice(0, 50);
  localStorage.setItem('rocket-lb', JSON.stringify(lb)); return lb;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function renderBoard() {
  const lb = loadLB().slice(0, 10), ol = $('#boardList');
  ol.innerHTML = lb.length ? lb.map(e => `<li><span>${esc(e.name)}<br><small>${e.taps} 下 / ${e.dur} 秒</small></span><span class="r">${e.rate.toFixed(1)}/秒</span></li>`).join('')
    : '<li style="grid-template-columns:1fr"><small>還沒有紀錄，快來當第一名！</small></li>';
}

// ---------- 結果 ----------
function showResult() {
  const ranked = [...players].sort((a, b) => b.taps - a.taps);
  const entries = players.map(p => ({ name: p.name, taps: p.taps, dur: duration, rate: p.taps / duration, t: Date.now() }));
  const lb = saveLB(entries.filter(e => e.taps > 0));
  const body = $('#resBody');
  if (players.length === 1) {
    const p = players[0], r = p.taps / duration, t = tierOf(r);
    const rank = lb.findIndex(e => e.t === entries[0].t && e.name === entries[0].name) + 1;
    $('#resTitle').textContent = '時間到！';
    body.innerHTML = `<div class="note">${esc(p.name)}</div><div class="big-score">${p.taps}<small style="font-size:20px"> 下</small></div>
      <div class="tier" style="color:${t.color}">${t.name}</div>
      <div class="note">每秒 ${r.toFixed(1)} 下 ・ 高度 ${(p.taps * 3).toLocaleString()} 公里</div>
      ${rank > 0 && rank <= 10 ? `<div class="tier" style="color:#ffd23f">排行榜第 ${rank} 名！</div>` : ''}`;
  } else {
    const top = ranked[0], tie = ranked[1] && ranked[1].taps === top.taps;
    $('#resTitle').textContent = tie ? '平手！再來一局！' : `${top.name} 獲勝！`;
    let rank = 0, prev = -1;
    body.innerHTML = ranked.map((p, i) => { if (p.taps !== prev) rank = i + 1; prev = p.taps; const t = tierOf(p.taps / duration);
      return `<div class="res-row ${rank === 1 ? 'first' : ''}"><span class="rank">${rank}</span>
        <span class="who"><span style="color:${p.color.css}">■</span> ${esc(p.name)}<small>${t.name}</small></span>
        <span class="num">${p.taps}<small>${(p.taps / duration).toFixed(1)}/秒</small></span></div>`; }).join('');
  }
  $('#btnNext').classList.toggle('hidden', players.length !== 1);
  showPanel('result');
}

// ---------- 更新 ----------
function update(dt) {
  T += dt;
  if (state === 'countdown') {
    const before = Math.ceil(cd); cd -= dt; const after = Math.ceil(cd);
    if (cd <= 0) { state = 'play'; goFlash = 0.8; sfx.go(); }
    else if (after !== before) sfx.count();
  } else if (state === 'play') {
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; state = 'finish'; finishT = 0; sfx.end(); }
  } else if (state === 'finish') {
    finishT += dt;
    if (finishT > 0.6 && finishT - dt <= 0.6) { const best = Math.max(...players.map(p => p.taps)); players.forEach(p => { if (p.taps === best && best > 0) burst(laneX(p.i), p.alt + 40, 5); }); sfx.win(); }
    if (finishT > 2.6) showResult();
  }
  goFlash = Math.max(0, goFlash - dt);

  let maxRate = 0, maxAlt = 0;
  for (const p of players) {
    p.times = p.times.filter(t => T - t < 1);
    p.rate += (p.times.length - p.rate) * Math.min(1, dt * 8);
    p.alt += (p.taps * PX_PER_RATE / duration - p.alt) * Math.min(1, dt * 5);
    p.hit = Math.max(0, p.hit - dt * 8);
    maxRate = Math.max(maxRate, p.rate); maxAlt = Math.max(maxAlt, p.alt);
  }
  shake = state === 'play' ? Math.min(2, maxRate / 6) : 0;
  const camTarget = Math.max(0, maxAlt - H * 0.22);
  camAlt += (camTarget - camAlt) * Math.min(1, dt * 10);

  for (const q of particles) { q.life -= dt; q.x += q.vx * dt; q.alt += q.va * dt; q.vx *= 0.96; if (q.kind === 'smoke') q.va *= 0.92; }
  particles = particles.filter(q => q.life > 0);
  for (const f of fireworks) { f.life -= dt; f.x += f.vx * dt; f.alt += f.va * dt; f.va -= 40 * dt; }
  fireworks = fireworks.filter(f => f.life > 0);

  // 選單背景：偶爾放煙火
  if ((state === 'menu' || state === 'result') && Math.random() < dt * 0.8) burst(W * (0.15 + Math.random() * 0.7), camAlt + H * (0.3 + Math.random() * 0.4), 1, true);
}

function burst(x, alt, n = 1, quiet = false) {
  for (let k = 0; k < n; k++) {
    const cx = x + (Math.random() - 0.5) * 60 * (n > 1), ca = alt + Math.random() * 40 * (n > 1);
    const col = ['#ffd23f', '#e63946', '#4cc9f0', '#2ec476', '#ff8ad8', '#ffffff'][Math.floor(Math.random() * 6)];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, s = 35 + Math.random() * 25; fireworks.push({ x: cx, alt: ca, vx: Math.cos(a) * s, va: Math.sin(a) * s, life: 0.9 + Math.random() * 0.5, col }); }
  }
  if (!quiet) sfx.pop();
}

// ---------- 繪圖 ----------
function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function disc(cx, cy, r, c, shadow) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y; if (d > r * r) continue;
    ctx.fillStyle = shadow && (x + y) > r * 0.5 ? shadow : c; ctx.fillRect(Math.round(cx) + x, Math.round(cy) + y, 1, 1);
  }
}
function text(s, x, y, size = 11, color = '#fff', align = 'center', outline = '#2b2d42') {
  ctx.font = `${size}px Cubic11, "Microsoft JhengHei", sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  x = Math.round(x); y = Math.round(y);
  if (outline) { ctx.fillStyle = outline; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) ctx.fillText(s, x + dx, y + dy); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function drawSky() {
  for (let y = 0; y < H; y += 3) { const c = skyAt(camAlt + (GROUND - y)); px(0, y, W, 3, `rgb(${c})`); }
  // 星星
  const vis = Math.min(1, Math.max(0, (camAlt + H - 200) / 200));
  if (vis > 0) for (const s of STARS) {
    const y = toScreen(s.alt, 0.6); if (y < -2 || y > H) continue;
    const a = vis * (0.5 + 0.5 * Math.sin(T * 3 + s.tw));
    ctx.globalAlpha = a; px(s.x * W, y, 1, 1, '#fff');
    if (s.big) { px(s.x * W - 1, y, 3, 1, '#fff'); px(s.x * W, y - 1, 1, 3, '#fff'); }
  }
  ctx.globalAlpha = 1;
  // 星球
  const my = toScreen(MOON + 40, 0.85); if (my > -30 && my < H + 30) { disc(W * 0.78, my, 14, '#f4efe3', '#cfc7b0'); disc(W * 0.78 - 4, my - 3, 3, '#cfc7b0'); disc(W * 0.78 + 5, my + 4, 2, '#cfc7b0'); }
  const ry = toScreen(MARS + 40, 0.85); if (ry > -30 && ry < H + 30) { disc(W * 0.2, ry, 11, '#e2703a', '#a4401a'); px(W * 0.2 - 6, ry - 2, 5, 1, '#a4401a'); }
  const sy = toScreen(RINGED + 40, 0.85); if (sy > -40 && sy < H + 40) { disc(W * 0.7, sy, 12, '#c77dff', '#7b3fbf'); px(W * 0.7 - 22, sy, 44, 2, '#ffd23f'); px(W * 0.7 - 18, sy - 1, 36, 1, '#ffe9a8'); }
  // 雲
  for (const c of CLOUDS) {
    const y = toScreen(c.alt, 0.8); if (y < -14 || y > H + 2 || !IMG.cloud) continue;
    let x = ((c.x * (W + 40) + T * c.sp) % (W + 40)) - 36;
    ctx.save(); if (c.flip) { ctx.translate(Math.round(x) * 2 + 32, 0); ctx.scale(-1, 1); }
    ctx.drawImage(IMG.cloud, Math.round(x), Math.round(y)); ctx.restore();
  }
}

function drawGround() {
  const gy = toScreen(0); if (gy > H + 2) return;
  px(0, gy, W, H - gy + 2, '#6b4a2e');
  px(0, gy, W, 5, '#3fa34d'); px(0, gy + 5, W, 2, '#2c7a3a');
  for (let x = 0; x < W; x += 7) { px(x, gy - 1, 1, 1, '#3fa34d'); px(x + 3, gy + 9, 2, 1, '#55361f'); px(x + 5, gy + 14, 1, 1, '#8a6542'); }
  // 燈籠串
  if (IMG.lantern) for (let x = 6; x < W - 6; x += 46) { const b = Math.round(Math.sin(T * 2 + x) * 1); px(x - 6, gy - 54, 24, 1, '#5a1020'); ctx.drawImage(IMG.lantern, x, gy - 54 + b); }
}

function drawLanes() {
  const lw = laneW();
  players.forEach((p, i) => {
    const cx = laneX(i);
    if (players.length > 1 && i > 0) { ctx.globalAlpha = 0.25; for (let y = 0; y < H; y += 4) px(lw * i, y, 1, 2, '#fff'); ctx.globalAlpha = 1; }
    // 發射台
    const gy = toScreen(0);
    if (IMG.pad && gy < H + 14) { const pw = Math.min(40, Math.floor(lw) - 2); ctx.drawImage(IMG.pad, Math.round(cx - pw / 2), gy - 12, pw, 12); }
    // 火箭
    const bottom = toScreen(p.alt + 12);
    let rx = Math.round(cx - 12), ry = Math.round(bottom - 30);
    if (state === 'play' && p.rate > 4) { rx += Math.round((Math.random() - 0.5) * shake); }
    if (ry > H - 6) { // 掉出畫面：箭頭提示
      text('▼', cx, H - 26, 11, p.color.css);
    } else {
      // 火焰
      const firing = (state === 'play' && (p.rate > 0.3 || p.hit > 0)) || (state === 'finish' && finishT < 0.8 && p.taps > 0);
      if (firing && IMG.flame) {
        const s = 1 + Math.min(1.4, p.rate / 8) + p.hit * 0.3, fw = Math.round(12 * s), fh = Math.round(16 * s), f = Math.floor(T * 14) % 3;
        ctx.drawImage(IMG.flame, f * 12, 0, 12, 16, Math.round(cx - fw / 2), ry + 28, fw, fh);
      }
      ctx.drawImage(p.img, rx, ry);
    }
  });
}

function drawParticles() {
  for (const q of particles) {
    const y = toScreen(q.alt), k = q.life / q.max;
    if (q.kind === 'smoke') { const s = Math.round(2 + (1 - k) * 4); ctx.globalAlpha = k * 0.8; px(q.x - s / 2, y - s / 2, s, s, k > 0.6 ? '#ffffff' : '#c2c3c7'); }
    else { ctx.globalAlpha = k; px(q.x, y, 1, 2, '#ffd23f'); }
  }
  for (const f of fireworks) { ctx.globalAlpha = Math.min(1, f.life * 1.5); px(f.x, toScreen(f.alt), 2, 2, f.col); }
  ctx.globalAlpha = 1;
}

function drawHUD() {
  if (state === 'menu' || state === 'result') return;
  const lw = laneW(), single = players.length === 1;
  // 計時器
  const tl = state === 'countdown' ? duration : timeLeft;
  px(W / 2 - 26, 4, 52, 22, '#2b2d42'); px(W / 2 - 25, 5, 50, 20, '#3b3f6b');
  text(tl.toFixed(1), W / 2, 15, 22, tl <= 3 && state === 'play' ? '#ff6b6b' : '#ffd23f', 'center', null);
  // 每位玩家
  players.forEach((p, i) => {
    const cx = laneX(i), y = single ? 44 : 38;
    if (!single) { ctx.font = '11px Cubic11, sans-serif'; let nm = p.name; while (nm.length > 1 && ctx.measureText(nm).width > lw - 4) nm = nm.slice(0, -1); text(nm === p.name ? nm : nm.slice(0, -1) + '…', cx, 32, 11, p.color.css); }
    text(String(p.taps), cx, y + (single ? 6 : 8), single ? 33 : 22, '#fff');
    // 速度表
    const bw = Math.min(lw - 8, 50), bx = Math.round(cx - bw / 2), by = y + (single ? 26 : 22), fill = Math.min(1, p.rate / 12);
    px(bx - 1, by - 1, bw + 2, 6, '#2b2d42'); px(bx, by, bw, 4, '#3b3f6b');
    px(bx, by, Math.round(bw * fill), 4, fill > 0.75 ? '#ff6b6b' : fill > 0.45 ? '#ffd23f' : '#2ec476');
    text(`${p.rate.toFixed(0)}/秒`, cx, by + 11, 11, '#cfd2f0');
    // 按鍵提示
    const ky = H - 10, kw = single ? 96 : Math.min(lw - 6, 40);
    const pressed = p.hit > 0.3;
    px(cx - kw / 2, ky - 9 + (pressed ? 2 : 0), kw, 16, '#2b2d42');
    px(cx - kw / 2 + 1, ky - 8 + (pressed ? 2 : 0), kw - 2, pressed ? 13 : 12, pressed ? '#ffd23f' : p.color.css);
    text(single ? '空白鍵 / 點擊' : p.key, cx, ky - 2 + (pressed ? 2 : 0), 11, '#fff');
  });
  // 倒數
  if (state === 'countdown') {
    const n = Math.ceil(cd), k = cd - Math.floor(cd);
    ctx.fillStyle = 'rgba(26,22,64,0.35)'; ctx.fillRect(0, 0, W, H);
    text(String(n), W / 2, H / 2 - 10, Math.round(44 + k * 22), '#ffd23f');
    text('準備連打！', W / 2, H / 2 + 26, 11, '#fff');
  }
  if (goFlash > 0) text('發射！', W / 2, H / 2 - 10, 44, '#ff6b6b');
  if (state === 'finish') text('時間到！', W / 2, H / 2 - 20, 33, '#ffd23f');
}

function drawTitleBg() {
  if (state !== 'menu' && state !== 'result') return;
  // 主選單時讓火箭在發射台上待命
}

function render() {
  ctx.save();
  if (shake > 0.3) ctx.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
  drawSky(); drawGround(); drawLanes(); drawParticles(); drawTitleBg();
  ctx.restore();
  drawHUD();
}

// ---------- 主迴圈 ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render(); requestAnimationFrame(loop);
}

Promise.all(['rocket', 'flame', 'cloud', 'pad', 'lantern'].map(loadImg)).then(() => {
  mode = 'single'; makePlayers(); requestAnimationFrame(loop);
});
document.fonts && document.fonts.load('11px Cubic11');
})();
