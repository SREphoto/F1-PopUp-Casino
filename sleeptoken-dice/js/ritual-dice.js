// Sleep Token · Ritual Dice: three bespoke 3D gothic relic dice rendered in Three.js
import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';
// Faces: 1 Ritual Bell, 2 Lunar Moth, 3 Eden Chalice, 4 Winged Token, 5 Blood Ruby, 6 Crimson Seal
// Deep gothic cathedral velvet felt, AI band/fan tablemates, and The Offering bonus round.

const FACES = [
  null,
  { key: 'bell',    name: 'Ritual Bell',  file: 'bell.webp' },
  { key: 'moth',    name: 'Lunar Moth',   file: 'moth.webp' },
  { key: 'chalice', name: 'Eden Chalice', file: 'chalice-gems.webp' },
  { key: 'token',   name: 'Winged Token', file: 'wing-token.webp' },
  { key: 'ruby',    name: 'Blood Ruby',   file: 'ruby-heart.webp' },
  { key: 'seal',    name: 'Crimson Seal', file: 'seal-wild.webp' },
];

const DICE_STYLES = [
  { body: '#191426', body2: '#33294a', ink: '#f2e8ff', edge: '#d4d0de', shadow: '#07050c' },
  { body: '#8f0b22', body2: '#cf1938', ink: '#ffe8a8', edge: '#e0b050', shadow: '#3d020c' },
  { body: '#b58624', body2: '#eab94e', ink: '#140c02', edge: '#fff0be', shadow: '#543805' },
];

const AI_ROSTER = [
  { name: 'Vessel',  tag: 'VS', color: '#c91834' },
  { name: 'II',      tag: 'II', color: '#148f5a' },
  { name: 'III',     tag: '3B', color: '#1d6fd6' },
  { name: 'IV',      tag: '4G', color: '#8a38d6' },
  { name: 'Jerry',   tag: 'JR', color: '#3b3248' },
  { name: 'Eden',    tag: 'ED', color: '#b58624' },
  { name: 'Granite', tag: 'GR', color: '#6b3a5e' },
  { name: 'Rain',    tag: 'RN', color: '#2b598a' },
];
const AI_BETS_POOL = ['bell', 'moth', 'chalice', 'token', 'ruby', 'seal', 'low', 'high', 'triple'];

const CHIP_DEFS = [
  { value: 10,  bg: '#2c253d', rim: '#d4d0de' },
  { value: 25,  bg: '#8f0b22', rim: '#f0cb75' },
  { value: 100, bg: '#0f4c3a', rim: '#ffe69a' },
  { value: 500, bg: '#b58624', rim: '#fff2c2' },
];

const NORMALS = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
const MAT_ORDER = [2, 5, 1, 6, 3, 4];
const DIE = 1.5;

// ---------- Shared Fun Credits Wallet ----------
const creditsNum = document.getElementById('credits-num');
let shownCred = bank.get(), credRaf = 0;
mountVault({ button: '#vault-btn' });
bank.onChange((v) => {
  const el = document.getElementById('credits');
  cancelAnimationFrame(credRaf);
  const from = shownCred, t0 = performance.now(), dur = Math.min(820, 220 + Math.abs(v - from) / 4);
  el.classList.toggle('up', v > from);
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    shownCred = from + (v - from) * (1 - Math.pow(1 - k, 3));
    creditsNum.textContent = fmt(shownCred);
    if (k < 1) credRaf = requestAnimationFrame(step);
    else { shownCred = v; creditsNum.textContent = fmt(v); setTimeout(() => el.classList.remove('up'), 300); }
  };
  credRaf = requestAnimationFrame(step);
});
creditsNum.textContent = fmt(credits);

// ---------- Sound Synth ----------
let ctx = null;
let muted = localStorage.getItem('f1casino.muted') === '1';
const muteBtn = document.getElementById('mute-btn');
const syncMute = () => {
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.classList.toggle('off', muted);
};
syncMute();
muteBtn.addEventListener('click', () => {
  muted = !muted; localStorage.setItem('f1casino.muted', muted ? '1' : '0'); syncMute();
  if (!muted) sfx('click');
});
function ac() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, { type = 'sine', vol = 0.1, at = 0, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.1, at = 0, hp = 850 } = {}) {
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
function sfx(name) {
  if (muted) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  switch (name) {
    case 'click': tone(560, 0.05, { type: 'triangle', vol: 0.06 }); break;
    case 'chip': tone(1900, 0.04, { type: 'sine', vol: 0.05 }); tone(2500, 0.05, { type: 'sine', vol: 0.04, at: 0.03 }); break;
    case 'dice': for (let i = 0; i < 7; i++) noise(0.045, { vol: 0.14 * (1 - i / 8), at: i * 0.11 + Math.random() * 0.04, hp: 900 }); break;
    case 'win': [293, 349, 440, 587].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.09, at: i * 0.08 })); break;
    case 'big': [293, 349, 440, 587, 659, 880].forEach((f, i) => tone(f, 0.26, { type: 'triangle', vol: 0.09, at: i * 0.08 })); break;
    case 'bonus': [220, 293, 349, 440, 523, 659, 880].forEach((f, i) => tone(f, 0.25, { type: 'sine', vol: 0.09, at: i * 0.07 })); break;
    case 'lose': tone(240, 0.25, { type: 'triangle', vol: 0.06, slide: -100 }); break;
    default: break;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toastEl = document.getElementById('toast');
let toastT = 0;
function toast(msg, kind = '') {
  toastEl.textContent = msg;
  toastEl.className = 'toast show ' + kind;
  clearTimeout(toastT);
  toastT = setTimeout(() => (toastEl.className = 'toast'), 2600);
}
function modal(html, cls = '') {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  return { el: wrap.firstElementChild, close() { wrap.classList.remove('in'); setTimeout(() => wrap.remove(), 280); } };
}

// Ambient embers
(function embersBg() {
  const cv = document.getElementById('embers');
  const g = cv.getContext('2d');
  let w = 0, h = 0, pts = [];
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = innerWidth * dpr; h = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    pts = Array.from({ length: 48 }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 1.8 + 0.5) * dpr,
      vy: -(0.14 + Math.random() * 0.34) * dpr, p: Math.random() * Math.PI * 2,
      c: Math.random() < 0.55 ? '230,28,58' : '255,212,132',
    }));
  };
  resize(); addEventListener('resize', resize);
  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    for (const d of pts) {
      d.y += d.vy; if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
      const a = 0.2 + 0.55 * Math.abs(Math.sin(d.p + t * 0.0012));
      g.fillStyle = `rgba(${d.c},${a.toFixed(3)})`;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, Math.PI * 2); g.fill();
    }
    if (!document.hidden) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

function makeChipURI(c) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <circle cx="40" cy="40" r="37" fill="${c.bg}" stroke="${c.rim}" stroke-width="5"/>
    <circle cx="40" cy="40" r="29" fill="none" stroke="${c.rim}" stroke-width="2" stroke-dasharray="6 5"/>
    <circle cx="40" cy="40" r="22" fill="#090612" stroke="${c.rim}" stroke-width="1.5"/>
    <text x="40" y="46" text-anchor="middle" fill="#fff5d4" font-family="Oswald, sans-serif" font-weight="700" font-size="18">${c.value}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function loadImg(url) {
  return new Promise((res, rej) => {
    const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url;
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function faceCanvases(value, style, artImg) {
  const S = 512;
  const mapCv = document.createElement('canvas');
  mapCv.width = mapCv.height = S;
  const g = mapCv.getContext('2d');

  // Rich gothic metallic enamel cube chassis
  const grd = g.createLinearGradient(0, 0, S, S);
  grd.addColorStop(0, style.body2);
  grd.addColorStop(0.55, style.body);
  grd.addColorStop(1, style.shadow);
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);

  const edgeShade = g.createRadialGradient(S * 0.42, S * 0.4, S * 0.25, S * 0.5, S * 0.5, S * 0.72);
  edgeShade.addColorStop(0, 'rgba(255,255,255,0.14)');
  edgeShade.addColorStop(0.75, 'rgba(0,0,0,0)');
  edgeShade.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = edgeShade;
  g.fillRect(0, 0, S, S);

  const pad = 36, size = S - pad * 2, rad = 56;
  roundRect(g, pad - 5, pad - 5, size + 10, size + 10, rad + 4);
  g.fillStyle = style.shadow;
  g.fill();

  g.save();
  roundRect(g, pad + 3, pad + 3, size - 6, size - 6, rad - 4);
  g.clip();
  // Dark obsidian well behind every relic
  g.fillStyle = '#070a1b';
  g.fillRect(pad, pad, size, size);
  const iw = artImg.naturalWidth || artImg.width;
  const ih = artImg.naturalHeight || artImg.height;
  const crop = 0.04;
  g.drawImage(artImg, iw * crop, ih * crop, iw * (1 - crop * 2), ih * (1 - crop * 2), pad + 4, pad + 4, size - 8, size - 8);

  const gloss = g.createLinearGradient(pad, pad, pad + size * 0.7, pad + size * 0.7);
  gloss.addColorStop(0, 'rgba(255,255,255,0.12)');
  gloss.addColorStop(0.42, 'rgba(255,255,255,0.02)');
  gloss.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = gloss;
  g.fillRect(pad, pad, size, size);
  g.restore();

  // Brushed gold/silver metallic rim
  const rim = g.createLinearGradient(pad, pad, pad + size, pad + size);
  rim.addColorStop(0, '#fff4c4');
  rim.addColorStop(0.45, style.edge);
  rim.addColorStop(1, '#7a5418');
  roundRect(g, pad, pad, size, size, rad);
  g.lineWidth = 7;
  g.strokeStyle = rim;
  g.stroke();

  // Matching bump relief map
  const bumpCv = document.createElement('canvas');
  bumpCv.width = bumpCv.height = S;
  const bg = bumpCv.getContext('2d');
  bg.fillStyle = '#c8c8c8'; bg.fillRect(0, 0, S, S);
  roundRect(bg, pad - 5, pad - 5, size + 10, size + 10, rad + 4);
  bg.fillStyle = '#202020'; bg.fill();
  roundRect(bg, pad + 3, pad + 3, size - 6, size - 6, rad - 4);
  bg.fillStyle = '#686868'; bg.fill();
  roundRect(bg, pad, pad, size, size, rad);
  bg.lineWidth = 8; bg.strokeStyle = '#f8f8f8'; bg.stroke();

  return { mapCv, bumpCv };
}

function gothicFeltCanvas() {
  const W = 2048, H = 1280, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');

  // Deep cathedral velvet obsidian-burgundy felt
  const grd = g.createRadialGradient(W / 2, H * 0.48, 60, W / 2, H / 2, W * 0.65);
  grd.addColorStop(0, '#260e28');
  grd.addColorStop(0.5, '#12081a');
  grd.addColorStop(1, '#05030a');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);

  // Subtle gothic diamond lattice
  g.strokeStyle = 'rgba(217, 177, 95, .07)'; g.lineWidth = 2;
  for (let i = -H; i < W + H; i += 88) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke();
    g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.stroke();
  }

  // Central Sleep Token Ritual Rune Circle etched in crimson & antique gold
  const cx = W / 2, cy = H / 2;
  g.strokeStyle = 'rgba(230, 28, 58, .35)'; g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cy, 360, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(217, 177, 95, .42)'; g.lineWidth = 2.5;
  g.beginPath(); g.arc(cx, cy, 326, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(cx, cy, 240, 0, Math.PI * 2); g.stroke();

  // Geometric Sleep Token-inspired Gothic Star & Runes around the circle
  const runes = ['ᛉ', 'ᚹ', '◇', 'ᛟ', 'ᛉ', 'ᚹ', '◇', 'ᛟ', 'ᛉ', 'ᚹ', '◇', 'ᛟ'];
  g.font = '700 44px serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255, 180, 160, .32)';
  for (let i = 0; i < runes.length; i++) {
    const a = (i / runes.length) * Math.PI * 2;
    g.fillText(runes[i], cx + Math.cos(a) * 282, cy + Math.sin(a) * 282);
  }
  g.strokeStyle = 'rgba(230, 28, 58, .22)'; g.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2;
    const a1 = ((i + 2) / 6) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a0) * 240, cy + Math.sin(a0) * 240);
    g.lineTo(cx + Math.cos(a1) * 240, cy + Math.sin(a1) * 240);
    g.stroke();
  }

  // Ornate border trim & right throw-zone rune strip
  g.strokeStyle = 'rgba(217, 177, 95, .36)'; g.lineWidth = 4;
  g.strokeRect(48, 48, W - 96, H - 96);
  g.strokeStyle = 'rgba(230, 28, 58, .4)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(W - 150, 72); g.lineTo(W - 150, H - 72); g.stroke();

  return cv;
}

async function init() {
  const root = document.getElementById('app');
  const relicUrl = (file) => new URL(`../../assets/sleeptoken/${file}`, import.meta.url).href;
  const icons = {
    bell:    relicUrl('bell.webp'),
    moth:    relicUrl('moth.webp'),
    chalice: relicUrl('chalice-gems.webp'),
    token:   relicUrl('wing-token.webp'),
    ruby:    relicUrl('ruby-heart.webp'),
    seal:    relicUrl('seal-wild.webp'),
    low:     relicUrl('moth.webp'),
    triple:  relicUrl('seal-wild.webp'),
    high:    relicUrl('wing-token.webp'),
  };

  const openRules = () => {
    const m = modal(`<p class="kicker">How to play</p><h2>SLEEP TOKEN · RITUAL DICE</h2>
      <div class="dice-legend">${FACES.slice(1).map((f, i) => `<div><img src="${icons[f.key]}" alt="${f.name}"><b>${i + 1} · ${f.name}</b><span>Counts as ${i + 1}</span></div>`).join('')}</div>
      <p style="text-align:left">Each 3D gothic die carries six Sleep Token relics numbered 1 (Ritual Bell) through 6 (Crimson Seal).
      Bet on any relic to win <b>1 to 1</b> for one die, <b>2 to 1</b> for two, and <b>10 to 1</b> for all three.
      <b>Low Ritual</b> wins on totals 4–10; <b>High Ritual</b> wins on totals 11–17. Any three alike pays <b>The Summoning 30 to 1</b>.
      Landing <b>2+ Blood Rubies</b> or any <b>Triple</b> triggers <b>The Offering</b> bonus: 3 free throws building a multiplier!</p>
      <div class="row"><button class="btn crimson" type="button">Begin Ritual</button></div>`);
    m.el.querySelector('.btn').onclick = () => m.close();
  };
  document.getElementById('rules-btn').addEventListener('click', () => { sfx('click'); openRules(); });

  const chipImg = Object.fromEntries(CHIP_DEFS.map((c) => [c.value, makeChipURI(c)]));

  root.innerHTML = `
  <div class="game-head">
    <h1>RITUAL DICE</h1>
    <div class="sub">three custom 3d sleep token relic dice · the offering bonus</div>
  </div>
  <div class="dice-layout">
    <div class="dice-stage">
      <div class="stage-banner">The Summoning Triple pays 30 to 1 · The Offering Bonus</div>
      <div class="dice-rail" aria-label="Ritual table players"></div>
      <canvas class="dice-canvas"></canvas>
      <div class="vl-hud" hidden><b>The Offering</b><span class="vl-throw">Throw 1 of 3</span><span class="vl-meter">Multiplier <em>1×</em></span></div>
      <div class="roll-readout"></div>
      <div class="stage-loading"><span></span>Forging 3D Relic Dice…</div>
    </div>

    <div class="dice-board">
      <div class="board-head">
        <span>Choose a chip, then tap any relic</span>
        <div class="chip-pick">${CHIP_DEFS.map((c, i) => `<button type="button" class="cp ${i === 1 ? 'on' : ''}" data-v="${c.value}" aria-label="Chip ${c.value}"><img src="${chipImg[c.value]}" alt=""></button>`).join('')}</div>
      </div>

      <div class="spots">
        ${FACES.slice(1).map((f, i) => `<button type="button" class="spot motif" data-bet="${f.key}">
          <span class="spot-num">${i + 1}</span>
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="${f.name}" src="${icons[f.key]}">
          <span class="spot-name">${f.name}</span>
          <span class="spot-pay">1 to 1</span>
          <span class="spot-cond">per die (10:1 triple)</span>
          <span class="spot-stack"></span>
          <span class="spot-amt"></span></button>`).join('')}
        <button type="button" class="spot wide" data-bet="low">
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="" src="${icons.low}">
          <span class="spot-copy"><span class="spot-name">Low Ritual</span><span class="spot-pay">1 to 1</span><span class="spot-cond">Pips 4 to 10</span></span>
          <span class="spot-stack"></span><span class="spot-amt"></span></button>
        <button type="button" class="spot wide podium" data-bet="triple">
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="" src="${icons.triple}">
          <span class="spot-copy"><span class="spot-name">Summoning</span><span class="spot-pay">30 to 1</span><span class="spot-cond">Any three alike</span></span>
          <span class="spot-stack"></span><span class="spot-amt"></span></button>
        <button type="button" class="spot wide" data-bet="high">
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="" src="${icons.high}">
          <span class="spot-copy"><span class="spot-name">High Ritual</span><span class="spot-pay">1 to 1</span><span class="spot-cond">Pips 11 to 17</span></span>
          <span class="spot-stack"></span><span class="spot-amt"></span></button>
      </div>

      <div class="board-foot">
        <div class="stake">Stake <b class="stake-n">0</b></div>
        <button class="btn dark" type="button" data-act="clear">Clear</button>
        <button class="btn dark" type="button" data-act="rebet">Rebet</button>
        <button class="btn crimson roll-btn" type="button" data-act="roll">Roll Dice</button>
      </div>
      <p class="board-note">Two <b>Blood Rubies</b> or any <b>Three Alike</b> awakens <b>The Offering</b> bonus: three free throws where Blood Rubies (+1×) and Crimson Seals (+2×) multiply your stake.</p>
    </div>
  </div>`;

  const $ = (s) => root.querySelector(s);

  // ---------- Dynamic AI Tablemates ----------
  const diceAI = [null, null, null];
  function pickAIBets() {
    const k1 = AI_BETS_POOL[Math.floor(Math.random() * AI_BETS_POOL.length)];
    const amt1 = [25, 50, 100][Math.floor(Math.random() * 3)];
    const out = { [k1]: amt1 };
    if (Math.random() < 0.45) {
      const k2 = AI_BETS_POOL[Math.floor(Math.random() * AI_BETS_POOL.length)];
      if (k2 !== k1) out[k2] = 25;
    }
    return out;
  }
  function makeDiceAI() {
    const taken = new Set(diceAI.filter(Boolean).map((p) => p.name));
    const pool = AI_ROSTER.filter((p) => !taken.has(p.name));
    const p = pool[Math.floor(Math.random() * pool.length)] || AI_ROSTER[0];
    return { ...p, stack: 800 + Math.floor(Math.random() * 12) * 100, rollsLeft: 3 + Math.floor(Math.random() * 3), bets: pickAIBets(), note: 'Ready', leaving: false };
  }
  function renderDiceAI() {
    const rail = $('.dice-rail');
    if (rail) {
      rail.innerHTML = diceAI.map((p, i) => {
        if (!p) return `<div class="dr-pill empty"><span>Seat ${i + 1} · Open</span></div>`;
        const bText = Object.entries(p.bets).map(([k, v]) => `${k.toUpperCase()} ${fmt(v)}`).join(' · ');
        return `<div class="dr-pill${p.winFlash ? ' win' : ''}">
          <span class="dr-dot" style="background:${p.color}">${p.tag}</span>
          <div class="dr-copy"><b>${p.name}</b><span>${p.note === 'Ready' ? bText : p.note}</span></div>
        </div>`;
      }).join('');
    }
    root.querySelectorAll('.spot').forEach((s) => {
      const key = s.dataset.bet;
      const markers = diceAI.filter((p) => p && !p.leaving && p.bets[key])
        .map((p) => `<i style="background:${p.color}" title="${p.name}: ${fmt(p.bets[key])}">${p.tag}</i>`).join('');
      const el = s.querySelector('.spot-ai');
      if (el) el.innerHTML = markers;
    });
  }
  diceAI[0] = makeDiceAI(); diceAI[1] = makeDiceAI();
  renderDiceAI();

  // ---------- Preload Relic .webp Art & Setup Three.js 3D Dice ----------
  const faceImgs = await Promise.all(FACES.slice(1).map((f) => loadImg(relicUrl(f.file))));
  const THREE = await import('three');
  const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');

  const canvas = $('.dice-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#06030b');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 100);

  // Cathedral Velvet Felt + Obsidian & Antique Gold Rails
  const feltTex = new THREE.CanvasTexture(gothicFeltCanvas());
  feltTex.colorSpace = THREE.SRGBColorSpace;
  feltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const felt = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 10),
    new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.92, metalness: 0.04, envMapIntensity: 0.25 }),
  );
  felt.rotation.x = -Math.PI / 2; felt.receiveShadow = true; scene.add(felt);

  const railMat = new THREE.MeshStandardMaterial({ color: '#140c16', roughness: 0.4, metalness: 0.22 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#d9b15f', roughness: 0.28, metalness: 0.92 });
  const addRail = (w, d, x, z) => {
    const r = new THREE.Mesh(new RoundedBoxGeometry(w, 0.72, d, 3, 0.24), railMat);
    r.position.set(x, 0.36, z); r.castShadow = r.receiveShadow = true; scene.add(r);
    const t = new THREE.Mesh(new THREE.BoxGeometry(w * (w > d ? 0.98 : 0.2), 0.045, d * (d > w ? 0.98 : 0.2)), trimMat);
    t.position.set(x, 0.74, z); scene.add(t);
  };
  addRail(16.6, 0.8, 0, -5.3); addRail(16.6, 0.8, 0, 5.3);
  addRail(0.8, 10.6, -8.3, 0); addRail(0.8, 10.6, 8.3, 0);

  // Candlelit Cathedral Lighting
  scene.add(new THREE.HemisphereLight('#886699', '#0d060a', 0.28));
  const key = new THREE.SpotLight('#fff0dc', 135, 28, 0.5, 0.55, 0.9);
  key.position.set(-4.2, 14, 7.2); key.target.position.set(0, 0, 0.2);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#b59ad6', 0.42); fill.position.set(4, 6, 5); scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffe4b0', 0.9); rim.position.set(7, 9, -6); scene.add(rim);
  const crimsonPt = new THREE.PointLight('#e61c3a', 8, 16, 1.8); crimsonPt.position.set(-5.8, 2.5, -1.8); scene.add(crimsonPt);
  const violetPt = new THREE.PointLight('#a855f7', 5.5, 16, 1.8); violetPt.position.set(5.8, 2.3, -1.8); scene.add(violetPt);

  // Build 3 Physical 3D Gothic Enamel Dice with Inlaid Relic Art & Bump Maps
  const geo = new RoundedBoxGeometry(1, 1, 1, 6, 0.13);
  const dice = [];
  for (let i = 0; i < 3; i++) {
    const style = DICE_STYLES[i];
    const mats = MAT_ORDER.map((v) => {
      const { mapCv, bumpCv } = faceCanvases(v, style, faceImgs[v - 1]);
      const tex = new THREE.CanvasTexture(mapCv);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const bumpTex = new THREE.CanvasTexture(bumpCv); bumpTex.anisotropy = 4;
      return new THREE.MeshPhysicalMaterial({
        map: tex, bumpMap: bumpTex, bumpScale: 0.028,
        roughness: 0.26, metalness: 0.18, clearcoat: 0.65, clearcoatRoughness: 0.14, envMapIntensity: 0.48,
      });
    });
    const m = new THREE.Mesh(geo, mats);
    m.castShadow = true; m.receiveShadow = true; m.scale.setScalar(DIE);
    scene.add(m); dice.push(m);
  }

  const UP = new THREE.Vector3(0, 1, 0);
  const TEX_UP = { 1: [0, 0, -1], 6: [0, 0, 1], 2: [0, 1, 0], 5: [0, 1, 0], 3: [0, 1, 0], 4: [0, 1, 0] };
  const targetQuat = (v, jitter) => {
    const n = new THREE.Vector3(...NORMALS[v]);
    const q = new THREE.Quaternion().setFromUnitVectors(n, UP);
    const u = new THREE.Vector3(...TEX_UP[v]).applyQuaternion(q);
    const yaw = Math.PI - Math.atan2(u.x, u.z) + jitter;
    return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(q);
  };
  const REST_Y = DIE / 2;

  const shadowCv = document.createElement('canvas');
  shadowCv.width = shadowCv.height = 256;
  {
    const sg = shadowCv.getContext('2d');
    const grd = sg.createRadialGradient(128, 128, 18, 128, 128, 124);
    grd.addColorStop(0, 'rgba(0,0,0,0.9)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.5)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = grd; sg.fillRect(0, 0, 256, 256);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCv);
  const shadows = dice.map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; scene.add(m); return m;
  });
  function parkShadows() {
    dice.forEach((d, i) => {
      const lift = Math.max(0, d.position.y - REST_Y);
      const fade = Math.max(0, 1 - lift / 2.6);
      const s = shadows[i];
      s.position.x = d.position.x; s.position.z = d.position.z;
      s.scale.setScalar(0.92 + lift * 0.22); s.material.opacity = 0.9 * fade; s.visible = fade > 0.04;
    });
  }
  function showFacesReadout(vals, lineHtml) {
    $('.roll-readout').innerHTML = `<div class="rr-faces">${vals.map((v, i) => `<span style="--c:${DICE_STYLES[i].body2};--i:${DICE_STYLES[i].ink}"><b>${v}</b>${FACES[v].name}</span>`).join('')}</div>
      <div class="rr-line">${lineHtml}</div>`;
    $('.roll-readout').classList.add('show');
  }

  // Park initial showcase roll showing Winged Token (4), Lunar Moth (2), Eden Chalice (3)
  [4, 2, 3].forEach((v, i) => {
    dice[i].quaternion.copy(targetQuat(v, (i - 1) * 0.32));
    dice[i].position.set(-2.3 + i * 2.3, REST_Y, 0.45 + (i === 1 ? -0.55 : 0));
  });
  showFacesReadout([4, 2, 3], 'Total 9 · Place a chip on any relic and roll');
  parkShadows();

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const phone = w < 520 || h < 300;
    camera.fov = phone ? 35 : camera.aspect < 1.5 ? 34 : 30;
    camera.position.set(0, phone ? 9.2 : 11, phone ? 5.6 : 6.2);
    camera.lookAt(0, 0, phone ? 0.25 : 0.35);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  $('.stage-loading').remove();

  let animating = false;
  function rollTo(values) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const plans = dice.map((d, i) => ({
        T: 1480 + i * 140 + Math.random() * 120,
        x0: 6.6 + Math.random() * 0.4, z0: 2.4 - i * 1.4, y0: 2.4 + Math.random() * 0.6,
        xf: -2.4 + i * 2.4 + (Math.random() - 0.5) * 0.5,
        zf: 0.3 + (Math.random() - 0.5) * 1.35,
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        spin: Math.PI * (5 + Math.random() * 3),
        q: targetQuat(values[i], (Math.random() - 0.5) * 0.65),
      }));
      animating = true;
      sfx('dice');
      const tmp = new THREE.Quaternion();
      const frame = (now) => {
        let done = true;
        plans.forEach((p, i) => {
          const k = Math.min(1, (now - t0) / p.T);
          if (k < 1) done = false;
          const e = 1 - Math.pow(1 - k, 3);
          const d = dice[i];
          d.position.x = p.x0 + (p.xf - p.x0) * e;
          d.position.z = p.z0 + (p.zf - p.z0) * e;
          d.position.y = REST_Y + p.y0 * Math.pow(1 - e, 2) * Math.abs(Math.cos(Math.PI * 2.5 * e));
          tmp.setFromAxisAngle(p.axis, p.spin * Math.pow(1 - e, 2));
          d.quaternion.copy(p.q).multiply(tmp);
        });
        parkShadows();
        renderer.render(scene, camera);
        if (!done) requestAnimationFrame(frame);
        else { animating = false; resolve(); }
      };
      requestAnimationFrame(frame);
    });
  }

  // ---------- Betting & Settlement ----------
  const bets = {}; let lastBets = {}; let chipV = 25; let busy = false;
  const stake = () => Object.values(bets).reduce((a, b) => a + b, 0);
  function stackHTML(amount) {
    const parts = []; let left = amount;
    for (const c of [...CHIP_DEFS].reverse()) {
      while (left >= c.value && parts.length < 5) { parts.push(c.value); left -= c.value; }
    }
    if (amount && !parts.length) parts.push(CHIP_DEFS[0].value);
    return parts.map((v) => `<img src="${chipImg[v]}" alt="">`).join('');
  }
  function syncBoard() {
    root.querySelectorAll('.spot').forEach((s) => {
      const v = bets[s.dataset.bet] || 0;
      s.querySelector('.spot-amt').textContent = v ? fmt(v) : '';
      s.querySelector('.spot-stack').innerHTML = v ? stackHTML(v) : '';
      s.classList.toggle('has', v > 0);
    });
    $('.stake-n').textContent = fmt(stake());
    $('[data-act="roll"]').disabled = busy || stake() === 0;
    $('[data-act="clear"]').disabled = busy || stake() === 0;
    $('[data-act="rebet"]').disabled = busy || !Object.keys(lastBets).length;
  }
  syncBoard();

  function settleBets(vals, betMap) {
    const counts = {}; vals.forEach((v) => (counts[FACES[v].key] = (counts[FACES[v].key] || 0) + 1));
    const sum = vals.reduce((a, b) => a + b, 0);
    const triple = vals[0] === vals[1] && vals[1] === vals[2];
    let paid = 0; const winners = [];
    for (const [k, amt] of Object.entries(betMap)) {
      let mult = 0;
      if (FACES.some((f) => f && f.key === k)) { const c = counts[k] || 0; mult = c === 3 ? 10 : c; }
      else if (k === 'low') mult = !triple && sum <= 10 ? 1 : 0;
      else if (k === 'high') mult = !triple && sum >= 11 ? 1 : 0;
      else if (k === 'triple') mult = triple ? 30 : 0;
      if (mult > 0) { paid += amt * (mult + 1); winners.push(k); }
    }
    return { paid, sum, triple, counts, winners };
  }

  async function roll(forced = null) {
    if (busy || animating) return;
    const total = stake();
    if (!total) { toast('Place a chip on any relic first.'); return; }
    if (!bank.take(total)) { toast('Not enough credits for these bets.', 'bad'); return; }
    busy = true; syncBoard();
    $('.roll-readout').classList.remove('show');
    root.querySelectorAll('.spot.won').forEach((s) => s.classList.remove('won'));

    const vals = forced || [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6));
    await rollTo(vals);
    const res = settleBets(vals, bets);
    if (res.paid) { bank.add(res.paid); sfx(res.paid >= total * 5 ? 'big' : 'win'); } else sfx('lose');

    showFacesReadout(vals, `Total ${res.sum}${res.triple ? ' · THE SUMMONING!' : ''} · ${res.paid ? `<b class="up">Paid ${fmt(res.paid)}</b>` : '<b class="dn">No win</b>'}`);
    root.querySelectorAll('.spot').forEach((s) => s.classList.toggle('won', res.winners.includes(s.dataset.bet)));

    diceAI.forEach((p) => {
      if (!p) return;
      const staked = Object.values(p.bets).reduce((a, b) => a + b, 0);
      const aiRes = settleBets(vals, p.bets);
      const net = aiRes.paid - staked;
      p.winFlash = net > 0;
      p.note = aiRes.triple && aiRes.paid ? 'SUMMONED!!' : net > 0 ? `+${fmt(net)}!` : 'Next throw';
    });
    renderDiceAI();
    setTimeout(() => {
      diceAI.forEach((p) => { if (p) { p.winFlash = false; p.bets = pickAIBets(); p.note = 'Ready'; } });
      renderDiceAI();
    }, 3200);

    lastBets = { ...bets };
    const rubies = vals.filter((v) => v === 5).length;
    if (res.triple || rubies >= 2) { await sleep(850); await runOfferingBonus(total); }
    busy = false; syncBoard();
  }

  async function runOfferingBonus(base) {
    sfx('bonus');
    await new Promise((resolve) => {
      const m = modal(`<p class="kicker">Bonus Ritual Awakened</p><h2>THE OFFERING</h2>
        <div class="vl-dice">${[icons.ruby, icons.seal, icons.token].map((u) => `<img src="${u}" alt="">`).join('')}</div>
        <p>Three free throws! Every <b>Blood Ruby</b> adds <b>+1×</b> and every <b>Crimson Seal</b> adds <b>+2×</b> to the multiplier. Your ${fmt(base)} stake pays out at the final multiplier!</p>
        <div class="row"><button class="btn crimson" type="button">Begin Offering</button></div>`);
      m.el.querySelector('.btn').onclick = () => { sfx('click'); m.close(); resolve(); };
    });
    const hud = $('.vl-hud'); hud.hidden = false; document.body.classList.add('offering-on');
    let mult = 1;
    hud.querySelector('em').textContent = '1×';
    for (let t = 1; t <= 3; t++) {
      hud.querySelector('.vl-throw').textContent = `Throw ${t} of 3`;
      await sleep(600);
      const vals = [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6));
      await rollTo(vals);
      const add = vals.filter((v) => v === 5).length + vals.filter((v) => v === 6).length * 2;
      mult += add;
      hud.querySelector('em').textContent = `${mult}×`;
      if (add) { hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump'); sfx('win'); } else sfx('click');
      showFacesReadout(vals, add ? `<b class="up">+${add}× added to Offering!</b>` : 'No rubies or seals this throw');
      await sleep(1050);
    }
    const win = base * mult;
    bank.add(win); sfx('big');
    await new Promise((resolve) => {
      const m = modal(`<p class="kicker">Ritual Complete</p><h2>THE OFFERING PAID</h2><div class="big-win">+${fmt(win)}</div>
        <p>Multiplier finished at <b>${mult}×</b> on your ${fmt(base)} stake.</p>
        <div class="row"><button class="btn crimson" type="button">Return to Table</button></div>`);
      m.el.querySelector('.btn').onclick = () => { m.close(); resolve(); };
    });
    hud.hidden = true; document.body.classList.remove('offering-on');
  }

  root.addEventListener('click', (e) => {
    const cp = e.target.closest('.cp');
    if (cp) { chipV = +cp.dataset.v; root.querySelectorAll('.cp').forEach((c) => c.classList.toggle('on', c === cp)); sfx('chip'); return; }
    const spot = e.target.closest('.spot');
    if (spot && !busy) {
      if (stake() + chipV > bank.get()) { toast('That exceeds your fun credits.', 'bad'); return; }
      bets[spot.dataset.bet] = (bets[spot.dataset.bet] || 0) + chipV; sfx('chip'); syncBoard(); return;
    }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'roll') roll();
    if (a === 'clear' && !busy) { for (const k in bets) delete bets[k]; syncBoard(); sfx('click'); }
    if (a === 'rebet' && !busy) { for (const k in bets) delete bets[k]; Object.assign(bets, lastBets); syncBoard(); sfx('chip'); }
  });

  document.getElementById('bonus-test-btn').addEventListener('click', () => {
    if (busy || animating) return;
    if (stake() === 0) { bets.ruby = 25; syncBoard(); }
    roll([5, 5, 6]);
  });

  addEventListener('keydown', (e) => {
    if (document.querySelector('.modal-wrap')) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); roll(); }
  });

  window.__ritualDice = { roll, rollTo, bets, syncBoard };
}

init();
