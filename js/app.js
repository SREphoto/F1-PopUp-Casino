// F1 Pop-Up Casino: shell, credits, sound, router and lobby.
import * as A from './art.js?v=5';
import { bank, fmt, getJackpot, bumpJackpot } from './bank.mjs?v=1';
import { mountVault } from './vault-ui.mjs?v=1';

export { bank, fmt };

// ---------- Credits (shared play money) ----------
const creditsNum = document.getElementById('credits-num');
let shown = bank.get();
let tweenRaf = 0;
bank.onChange((v) => {
  cancelAnimationFrame(tweenRaf);
  const from = shown, t0 = performance.now(), dur = Math.min(900, 250 + Math.abs(v - from) / 4);
  const el = document.getElementById('credits');
  el.classList.toggle('up', v > from);
  el.classList.toggle('down', v < from);
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    shown = from + (v - from) * (1 - Math.pow(1 - k, 3));
    creditsNum.textContent = fmt(shown);
    if (k < 1) tweenRaf = requestAnimationFrame(step);
    else { shown = v; setTimeout(() => el.classList.remove('up', 'down'), 300); }
  };
  tweenRaf = requestAnimationFrame(step);
});
creditsNum.textContent = fmt(bank.get());

// ---------- Sound (tiny Web Audio synth, no files) ----------
let ctx = null;
let muted = localStorage.getItem('f1casino.muted') === '1';
const muteBtn = document.getElementById('mute-btn');
const syncMute = () => {
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sounds');
  muteBtn.classList.toggle('off', muted);
};
syncMute();
muteBtn.addEventListener('click', () => {
  muted = !muted;
  localStorage.setItem('f1casino.muted', muted ? '1' : '0');
  syncMute();
  if (!muted) sfx('click');
});
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.1, at = 0, hp = 800 } = {}) {
  const c = ac(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(c.currentTime + at);
}
export function sfx(name) {
  if (muted) return;
  // Browsers only allow audio after the player has tapped or clicked something.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  switch (name) {
    case 'click': tone(880, 0.05, { type: 'triangle', vol: 0.06 }); break;
    case 'spin': for (let i = 0; i < 6; i++) tone(200 + i * 60, 0.09, { type: 'sawtooth', vol: 0.03, at: i * 0.05, slide: 300 }); break;
    case 'stop': tone(140, 0.09, { type: 'square', vol: 0.05 }); noise(0.05, { vol: 0.05, hp: 2000 }); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.09, at: i * 0.08 })); break;
    case 'big': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, { type: 'square', vol: 0.05, at: i * 0.09 })); break;
    case 'lose': tone(300, 0.25, { type: 'triangle', vol: 0.06, slide: -140 }); break;
    case 'card': noise(0.07, { vol: 0.12, hp: 1500 }); break;
    case 'chip': tone(2400, 0.04, { type: 'sine', vol: 0.05 }); tone(3100, 0.05, { type: 'sine', vol: 0.04, at: 0.03 }); break;
    case 'dice': for (let i = 0; i < 7; i++) noise(0.04, { vol: 0.14 * (1 - i / 8), at: i * 0.11 + Math.random() * 0.04, hp: 900 }); break;
    case 'light': tone(660, 0.18, { type: 'square', vol: 0.05 }); break;
    case 'go': tone(1320, 0.35, { type: 'square', vol: 0.06 }); break;
    case 'gun': noise(0.12, { vol: 0.18, hp: 400 }); tone(90, 0.1, { type: 'sawtooth', vol: 0.06 }); break;
    case 'bonus': [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.08, at: i * 0.07 })); break;
    case 'tick': tone(1480, 0.025, { type: 'triangle', vol: 0.035 }); break;
    case 'tease': for (let i = 0; i < 6; i++) tone(320 + i * 70, 0.14, { type: 'sawtooth', vol: 0.035, at: i * 0.14, slide: 90 }); break;
    default: break;
  }
}

// ---------- Toast + modal helpers ----------
const toastEl = document.getElementById('toast');
let toastT = 0;
export function toast(msg, kind = '') {
  toastEl.textContent = msg;
  toastEl.className = 'toast show ' + kind;
  clearTimeout(toastT);
  toastT = setTimeout(() => (toastEl.className = 'toast'), 2600);
}
export function modal(html, cls = '') {
  const wrapEl = document.createElement('div');
  wrapEl.className = 'modal-wrap';
  wrapEl.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrapEl);
  requestAnimationFrame(() => wrapEl.classList.add('in'));
  return {
    el: wrapEl.firstElementChild,
    close() { wrapEl.classList.remove('in'); setTimeout(() => wrapEl.remove(), 300); },
  };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Lobby art ----------
const slotArt = (file) => new URL(`../assets/slots/${file}`, import.meta.url).href;
const cbArt = (file) => new URL(`../assets/carebears/${file}`, import.meta.url).href;
const stArt = (file) => new URL(`../assets/sleeptoken/${file}`, import.meta.url).href;
const gbArt = (file) => new URL(`../assets/ghostbusters/${file}`, import.meta.url).href;
const heroKing = document.getElementById('hero-king');
if (heroKing) heroKing.innerHTML = A.bigCourtCard('K');
const heroQueen = document.getElementById('hero-queen');
if (heroQueen) heroQueen.innerHTML = A.bigCourtCard('Q');
const img = (svg, cls = '') => `<img class="${cls}" alt="" src="${A.toDataURI(svg)}" draggable="false">`;
const slotsBay = document.getElementById('bay-art-slots');
if (slotsBay) slotsBay.innerHTML = `
  <div class="mini-cab">
    <div class="mini-marquee">777</div>
    <div class="mini-reels">
      <img alt="" src="${slotArt('seven.webp')}" draggable="false">
      <img alt="" src="${slotArt('seven.webp')}" draggable="false">
      <img alt="" src="${slotArt('seven.webp')}" draggable="false">
    </div>
    <div class="mini-deck"><span></span></div>
  </div>`;
const bjBay = document.getElementById('bay-art-bj');
if (bjBay) bjBay.innerHTML = `
  <div class="mini-fan">
    <div class="mini-card c1">${A.cardBack()}</div>
    <div class="mini-card c2">${A.bigCourtCard('K')}</div>
    <div class="mini-card c3">${A.bigCourtCard('Q')}</div>
  </div>
  <div class="mini-chips">${img(A.chip(100, 'soft'))}${img(A.chip(25, 'medium'))}${img(A.chip(500, 'hard'))}</div>`;
const lobbyDie = (file, color, rot) => `<div class="mini-die" style="--die:${color};transform:rotate(${rot}deg)">
  <div class="mini-die-med"><img alt="" src="${slotArt(file)}" draggable="false"></div></div>`;
const diceBay = document.getElementById('bay-art-dice');
if (diceBay) diceBay.innerHTML = `<div class="mini-dice">
  ${lobbyDie('helmet.webp', '#0a1d5c', -14)}
  ${lobbyDie('trophy.webp', '#9e061c', 9)}
  ${lobbyDie('tyre-soft.webp', '#e2a800', -4)}</div>`;
const cbBay = document.getElementById('bay-art-carebears');
if (cbBay) {
  cbBay.innerHTML = `
  <div class="mini-cab mini-cab-cb">
    <div class="mini-marquee">CARE</div>
    <div class="mini-reels">
      <img alt="" src="${cbArt('tenderheart.webp')}" draggable="false">
      <img alt="" src="${cbArt('rainbow-wild.webp')}" draggable="false">
      <img alt="" src="${cbArt('cheer.webp')}" draggable="false">
    </div>
    <div class="mini-deck"><span></span></div>
  </div>`;
}
const stBay = document.getElementById('bay-art-sleeptoken');
if (stBay) {
  stBay.innerHTML = `
  <div class="mini-cab mini-cab-st">
    <div class="mini-marquee">EDEN</div>
    <div class="mini-reels">
      <img alt="" src="${stArt('st-vessel-mic.webp')}" draggable="false">
      <img alt="" src="${stArt('st-drummer.webp')}" draggable="false">
      <img alt="" src="${stArt('st-vessel-bike.webp')}" draggable="false">
    </div>
    <div class="mini-deck"><span></span></div>
  </div>`;
}
const stDiceBay = document.getElementById('bay-art-stdice');
if (stDiceBay) {
  const stDie = (file, color, rot) => `<div class="mini-die" style="--die:${color};transform:rotate(${rot}deg)">
    <div class="mini-die-med"><img alt="" src="${stArt(file)}" draggable="false"></div></div>`;
  stDiceBay.innerHTML = `<div class="mini-dice">
    ${stDie('moth.webp', '#1d152e', -14)}
    ${stDie('wing-token.webp', '#8f0b22', 9)}
    ${stDie('chalice-gems.webp', '#b58624', -4)}</div>`;
}
const gbBay = document.getElementById('bay-art-ghostbusters');
if (gbBay) {
  gbBay.innerHTML = `
  <div class="mini-cab mini-cab-gb">
    <div class="mini-marquee">ECTO</div>
    <div class="mini-reels">
      <img alt="" src="${gbArt('gb-slimer.webp')}" draggable="false">
      <img alt="" src="${gbArt('gb-wild.webp')}" draggable="false">
      <img alt="" src="${gbArt('gb-staypuft.webp')}" draggable="false">
    </div>
    <div class="mini-deck"><span></span></div>
  </div>`;
}


// ---------- Glitter background ----------
(function glitter() {
  const cv = document.getElementById('glitter');
  const g = cv.getContext('2d');
  let w, h, dots = [];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = innerWidth * dpr; h = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    const n = Math.round((innerWidth * innerHeight) / 5200);
    dots = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 1.3 + 0.3) * dpr,
      p: Math.random() * Math.PI * 2, s: 0.6 + Math.random() * 2.2,
      c: Math.random() < 0.65 ? '233,196,106' : Math.random() < 0.5 ? '255,120,220' : '140,220,255',
    }));
  };
  resize(); addEventListener('resize', resize);
  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    for (const d of dots) {
      const a = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(d.p + t * 0.001 * d.s)), 6);
      g.fillStyle = `rgba(${d.c},${a.toFixed(3)})`;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill();
      if (a > 0.85) {
        g.strokeStyle = `rgba(${d.c},${((a - 0.85) * 4).toFixed(3)})`; g.lineWidth = 1;
        g.beginPath(); g.moveTo(d.x - d.r * 5, d.y); g.lineTo(d.x + d.r * 5, d.y);
        g.moveTo(d.x, d.y - d.r * 5); g.lineTo(d.x, d.y + d.r * 5); g.stroke();
      }
    }
    if (!reduce && !document.hidden) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !reduce) requestAnimationFrame(draw); });
})();

// ---------- Topbar actions & Router (games load only when opened) ----------
const topLobbyBtn = document.getElementById('top-lobby-btn');
const topHelpBtn = document.getElementById('top-help-btn');
let helpHandler = null;
topHelpBtn.addEventListener('click', () => {
  if (helpHandler) { sfx('click'); helpHandler(); }
});
function setTopAction(label, fn) {
  helpHandler = fn || null;
  topHelpBtn.textContent = label || '';
  topHelpBtn.hidden = !label || !fn;
}

const loaders = {
  slots: () => import('./slots.js?v=34'),
  blackjack: () => import('./blackjack.js?v=19'),
  dice: () => import('./dice.js?v=21'),
};
const mounted = {};
let current = null;
async function route() {
  const name = (location.hash || '#lobby').slice(1).split('?')[0] || 'lobby';
  const view = loaders[name] ? name : 'lobby';
  if (current && mounted[current]?.hide) mounted[current].hide();
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.dataset.view !== view));
  document.body.dataset.view = view;
  current = view;
  topLobbyBtn.hidden = (view === 'lobby');
  setTopAction('', null);
  scrollTo(0, 0);
  if (view === 'lobby') return;
  const el = document.getElementById('view-' + view);
  if (!mounted[view]) {
    el.innerHTML = '<div class="loading"><span></span>Rolling into the garage…</div>';
    try {
      const mod = await loaders[view]();
      el.innerHTML = '';
      mounted[view] = await mod.mount(el, { bank, sfx, toast, modal, fmt, sleep, setTopAction });
    } catch (err) {
      console.warn('[casino] failed to load', view, err);
      el.innerHTML = `<div class="loading">Could not open this table. Check your connection and try again.<br><a class="ghost-btn" href="#lobby">Back to lobby</a></div>`;
      return;
    }
  }
  if (current === view) mounted[view]?.show?.();
}
addEventListener('hashchange', route);
route();

// ---------- Vault, jackpot ticker, cabinet videos ----------
mountVault({ button: '#vault-btn' });

(function jackpot() {
  const el = document.getElementById('jackpot-num');
  if (!el) return;
  let n = getJackpot();
  el.textContent = fmt(n);
  const tick = () => {
    n = bumpJackpot(1 + Math.floor(Math.random() * 17));
    el.textContent = fmt(n);
  };
  setInterval(tick, 900);
})();

(function cabinetVideos() {
  const vids = document.querySelectorAll('.hall-cab-screen video');
  if (!vids.length) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }
  }, { threshold: 0.25 });
  vids.forEach((v) => io.observe(v));
})();
