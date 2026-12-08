// Gremlins: Midnight Mayhem (Dual-Screen Video Cabinet)
// Upper deck: persistent still/video stage with frame-hold swapper (enable AI-generated .mp4 clips in STAGE_CLIPS).
// Lower deck: 3x5 reels, full-column character wilds, 4 in-cabinet bonus rounds (no pop-up modals).

import {
  LINES, PAY, BETS, NLINES, grid as makeGrid, evaluate, scatterTeaseFrom, isScatter,
  expandGrid, colMults, baseExpandPlan, COL_CHARS, COL_MULT, applyMeter, METER_CAP,
  SHOWDOWN_STAGES, showdownStage, showdownStep, showdownTotal, SUNLIGHT_MULT,
  FREE_SPINS, FREE_RETRIGGER, freeSpinStep, RULES_LADDER, RULES_STEP, FREE_CAP,
  HS_TRIGGER, HS_RESPINS, HS_LAND_P, JACKPOTS, clockPrize, landCell, hsTotal, clockCells,
  chaosTiles, scoreChaos, finaleMult,
} from './gremlins-math.mjs?v=1';

import {
  pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin,
} from '../../js/play-controls.mjs?v=1';

import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';

const ASSET_V = '1';
const art = (file) => new URL(`../../assets/gremlins/${file}?v=${ASSET_V}`, import.meta.url).href;
const media = art;

// Populate STAGE_CLIPS keys (e.g. 'loop1', 'showdown', 'portal', 'midnight', 'chaos') when AI-generated .mp4 clips are added.
const STAGE_CLIPS = {};
const hasStageClip = (k) => Boolean(STAGE_CLIPS[k]);

const ART = {
  // Regular symbols
  blender: art('blender.webp'),
  snack:   art('snack.webp'),
  box:     art('box.webp'),
  car:     art('car.webp'),
  kate:    art('kate.webp'),
  rand:    art('rand.webp'),
  mrwing:  art('mrwing.webp'),
  billy:   art('billy.webp'),
  gizmo:   art('gizmo.webp'),
  wild:    art('wild.webp'),
  // Scatters
  stripe:  art('stripe.webp'),
  portal:  art('portal.webp'),
  clock:   art('clock.webp'),
  rules:   art('rules.webp'),
  // Helpers & bonus props
  brain:       art('brain.webp'),
  cinema:      art('cinema.webp'),
  daffy:       art('daffy.webp'),
  traffic:     art('traffic.webp'),
  'gizmo-box': art('gizmo-box.webp'),
  'gizmo-pack':art('gizmo-pack.webp'),
  'gizmo-vent':art('gizmo-vent.webp'),
  'gizmo-santa':art('gizmo-santa.webp'),
  'gizmo-rambo':art('gizmo-rambo.webp'),
  'stripe-saw': art('stripe-saw.webp'),
  // Hosts
  hostStripe:   art('tall-stripe.webp'),
  hostLabGizmo: art('tall-labgizmo.webp'),
  hostBrain:    art('tall-brain.webp'),
  hostDaffy:    art('tall-daffy.webp'),
};

const MEDIA = {
  loopPoster: art('stage-loop-1.webp'),
  loops: [1, 2, 3, 4, 5].filter((n) => hasStageClip(`loop${n}`)).map((n) => media(`stage-loop-${n}.mp4`)),
  bonus: {
    showdown: hasStageClip('showdown') ? media('stage-bonus-showdown.mp4') : '',
    portal:   hasStageClip('portal')   ? media('stage-bonus-portal.mp4')   : '',
    midnight: hasStageClip('midnight') ? media('stage-bonus-midnight.mp4') : '',
    chaos:    hasStageClip('chaos')    ? media('stage-bonus-chaos.mp4')    : '',
  },
  colPoster: {
    gizmo:  art('tall-gizmo.webp'),
    billy:  art('tall-billy.webp'),
    mrwing: art('tall-mrwing.webp'),
    stripe: art('tall-stripe.webp'),
  },
};

const NAME = {
  blender: 'Slime Blender',
  snack:   'Midnight Snack',
  box:     'Mogwai Chest',
  car:     'Gizmo Convertible',
  kate:    'Kate Beringer',
  rand:    'Randall Peltzer',
  mrwing:  'Mr. Wing',
  billy:   'Billy Peltzer',
  gizmo:   'Gizmo',
  wild:    'Mogwai Crest Wild',
  stripe:  'Stripe',
  portal:  'Chinatown Portal',
  clock:   'Midnight Clock',
  rules:   'Three Rules Lantern',
};

const COL_META = {
  gizmo:  { color: '#ffd93d', short: 'RAMBO GIZMO' },
  billy:  { color: '#52e5ff', short: 'BILLY PELTZER' },
  mrwing: { color: '#ffaa2b', short: 'MR. WING' },
  stripe: { color: '#2dff96', short: 'STRIPE' },
};

const LINE_COLORS = ['#2dff96', '#ffd93d', '#ff385c', '#52e5ff', '#ffaa2b', '#b97aff', '#ff6ec7', '#7bd8ff', '#a8ff60', '#ffa3f4'];
const METER_KEY = 'gremlins.midnight.v1';
const SPECIALS = new Set(['stripe', 'portal', 'clock', 'rules']);

// ---------- Audio Synth ----------
let ctxAudio = null;
let muted = localStorage.getItem('f1casino.muted') === '1';
function ac() {
  if (muted) return null;
  if (!ctxAudio) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) ctxAudio = new C();
  }
  if (ctxAudio && ctxAudio.state === 'suspended') ctxAudio.resume().catch(() => {});
  return ctxAudio;
}
function tone(f, dur, { type = 'triangle', vol = 0.07, at = 0, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, c.currentTime + at);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), c.currentTime + at + dur);
  g.gain.setValueAtTime(vol, c.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + at + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + at); o.stop(c.currentTime + at + dur + 0.02);
}
function sfx(name) {
  if (muted) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  switch (name) {
    case 'click': tone(860, 0.05, { vol: 0.05 }); break;
    case 'chip': tone(1960, 0.04, { type: 'sine', vol: 0.05 }); tone(2640, 0.05, { type: 'sine', vol: 0.04, at: 0.03 }); break;
    case 'spin': [311, 415, 523, 622].forEach((f, i) => tone(f, 0.08, { type: 'sine', vol: 0.04, at: i * 0.04 })); break;
    case 'tick': tone(1420, 0.022, { vol: 0.03 }); break;
    case 'stop': tone(165, 0.08, { type: 'triangle', vol: 0.06 }); break;
    case 'star': tone(880, 0.16, { type: 'sine', vol: 0.07, slide: 240 }); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { vol: 0.08, at: i * 0.07 })); break;
    case 'big': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, { vol: 0.08, at: i * 0.08 })); break;
    case 'bonus': [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.08, at: i * 0.07 })); break;
    case 'tease': [392, 466, 554, 659, 784].forEach((f, i) => tone(f, 0.14, { type: 'sawtooth', vol: 0.03, at: i * 0.14, slide: 75 })); break;
    case 'go': tone(1240, 0.28, { type: 'triangle', vol: 0.07 }); break;
    case 'lose': tone(260, 0.24, { type: 'sawtooth', vol: 0.05, slide: -110 }); break;
    case 'beam': tone(620, 0.3, { type: 'sine', vol: 0.06, slide: 860 }); tone(1240, 0.2, { type: 'triangle', vol: 0.035, at: 0.06, slide: 540 }); break;
    case 'chime': [988, 1245, 1480].forEach((f, i) => tone(f, 0.2, { type: 'sine', vol: 0.06, at: i * 0.05 })); break;
    case 'lock': tone(494, 0.12, { type: 'square', vol: 0.035 }); tone(988, 0.22, { type: 'sine', vol: 0.06, at: 0.05 }); break;
    case 'stare': [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.28, { type: 'sine', vol: 0.06, at: i * 0.06 })); break;
    default: break;
  }
}

// ---------- Bank & Toast ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const creditsNum = document.getElementById('credits-num');
const creditsEl = document.getElementById('credits');
creditsNum.textContent = fmt(bank.get());
bank.onChange((v) => {
  const prev = Number((creditsNum.textContent || '0').replace(/,/g, '')) || 0;
  creditsNum.textContent = fmt(v);
  creditsEl.classList.remove('up', 'down');
  if (v > prev) creditsEl.classList.add('up');
  else if (v < prev) creditsEl.classList.add('down');
  setTimeout(() => creditsEl.classList.remove('up', 'down'), 420);
});
mountVault({ button: '#vault-btn' });

const toastEl = document.getElementById('toast');
let toastT = 0;
function toast(msg, kind = '') {
  toastEl.textContent = msg;
  toastEl.className = 'toast show ' + kind;
  clearTimeout(toastT);
  toastT = setTimeout(() => (toastEl.className = 'toast'), 2600);
}

const muteBtn = document.getElementById('mute-btn');
const syncMuteBtn = () => {
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.classList.toggle('off', muted);
};
syncMuteBtn();
muteBtn.addEventListener('click', () => {
  muted = !muted;
  localStorage.setItem('f1casino.muted', muted ? '1' : '0');
  syncMuteBtn();
  if (!muted) sfx('click');
});

(function sparksBg() {
  const cv = document.getElementById('sparks');
  const g = cv.getContext('2d');
  let w, h, dots = [];
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = innerWidth * dpr; h = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    const n = Math.round((innerWidth * innerHeight) / 5800);
    dots = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 1.4 + 0.4) * dpr,
      p: Math.random() * Math.PI * 2, s: 0.6 + Math.random() * 2.0,
      c: Math.random() < 0.45 ? '45,255,150' : Math.random() < 0.5 ? '240,194,92' : '255,56,92',
    }));
  };
  resize(); addEventListener('resize', resize);
  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    for (const d of dots) {
      const a = 0.2 + 0.75 * Math.pow(Math.max(0, Math.sin(d.p + t * 0.001 * d.s)), 6);
      g.fillStyle = `rgba(${d.c},${a.toFixed(3)})`;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill();
    }
    if (!document.hidden) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// ---------- Midnight Rule Meter ----------
function loadMeter() {
  try {
    const s = JSON.parse(localStorage.getItem(METER_KEY) || '');
    if (s && s.v === 1) return { charge: Math.min(METER_CAP - 1, Math.max(0, s.charge | 0)) };
  } catch { /* fresh */ }
  return { charge: Math.round(METER_CAP * 0.35) };
}
function saveMeter(m) { try { localStorage.setItem(METER_KEY, JSON.stringify({ v: 1, charge: m.charge })); } catch { /* noop */ } }
function visualPct(c) {
  const k = Math.max(0, Math.min(1, c / METER_CAP));
  return Math.round(18 + 80 * Math.sqrt(k));
}

// ---------- Mount Gremlins Dual-Screen Cabinet ----------
const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
const state = {
  betIdx: 3, spinning: false, grid: makeGrid('base'), free: 0, freeTotal: 0, freeWon: 0, freeBet: 0, fs: null,
  mode: 'base', bonusTest: false, bonusIdx: 0, forceBonus: null, assist: false, expanded: {}, inBonus: false,
};
const meterState = loadMeter();
let lineTimer = 0;
let lastEval = null;
let lastMult = 1;
const lineBet = () => BETS[state.betIdx];
const totalBet = () => lineBet() * NLINES;

const ptOrder = ['wild', 'gizmo', 'billy', 'mrwing', 'rand', 'kate', 'car', 'box', 'snack', 'blender'];
const ptRowsHTML = ptOrder.map((k) => `<div class="pt-row"><img src="${ART[k]}" alt=""><span>${NAME[k]}</span><b>${PAY[k][2] || '-'}</b><b>${PAY[k][3] || '-'}</b><b>${PAY[k][4]}</b><b>${PAY[k][5]}</b></div>`).join('');
const railHTML = (from, to, side) => `<div class="line-tags ${side}" role="group" aria-label="Paylines ${from + 1} to ${to}">${LINES.slice(from, to).map((_, k) => {
  const i = from + k;
  return `<span data-line="${i}" style="--c:${LINE_COLORS[i]}" role="button" tabindex="0" aria-label="Preview payline ${i + 1}" title="Tap or hover to preview payline ${i + 1}">${i + 1}</span>`;
}).join('')}</div>`;

root.innerHTML = `
  <div class="cabinet" id="top">
    <div class="cab-topper">
      <div class="topper-lights" aria-hidden="true">${'<i></i>'.repeat(22)}</div>
      <div class="topper-arch">
        <img class="topper-medallion" src="${ART.gizmo}" alt="" draggable="false">
        <div class="topper-titles">
          <h1>GREMLINS</h1>
          <p>Midnight Mayhem · 3 Rules · 10 Paylines</p>
        </div>
        <img class="topper-medallion" src="${ART.stripe}" alt="" draggable="false">
      </div>
    </div>
    <div class="cab-video-stage upper-video" aria-label="Mr. Wing's Chinatown shop stage">
      <div class="uv-idle">
        <img class="uv-still" src="${MEDIA.loopPoster}" alt="Mr. Wing's Chinatown antique shop" draggable="false">
        <canvas class="uv-hold" aria-hidden="true"></canvas>
      </div>
      <div class="uv-flare" aria-hidden="true"></div>
      <div class="uv-vignette" aria-hidden="true"></div>
      <button class="uv-play-pill" type="button" hidden aria-label="Play stage video">▶ PLAY STAGE</button>
      <div class="uv-host" hidden aria-hidden="true"><img alt="" draggable="false"><span></span></div>
      <div class="bonus-strip" hidden><span class="bs-kicker"></span><b class="bs-title"></b><span class="bs-stats"></span></div>
    </div>
    <div class="cab-body">
      <div class="cab-pillar cab-pillar-l" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
      <div class="cab-stage">
        <div class="meters-wrap" aria-label="Midnight Rule Meter"></div>
        <div class="cab-screen-bezel">
          <div class="reel-zone">
            ${railHTML(0, 5, 'l')}
            <div class="reels">
              ${[0, 1, 2, 3, 4].map((i) => `<div class="reel"><div class="strip" data-r="${i}"></div></div>`).join('')}
              <div class="expand-layer"></div>
              <div class="lock-layer"></div>
              <div class="hs-layer" hidden></div>
              <svg class="lines-overlay" preserveAspectRatio="none"></svg>
              <div class="fx-layer" aria-hidden="true"></div>
              <canvas class="coin-canvas"></canvas>
              <div class="win-flash"><span></span></div>
              <div class="screen-glass" aria-hidden="true"></div>
            </div>
            ${railHTML(5, 10, 'r')}
          </div>
        </div>
        <div class="bonus-layer" hidden></div>
      </div>
      <div class="cab-pillar cab-pillar-r" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
    </div>
    <div class="cab-deck">
      <div class="status-bar">
        <div class="msg-box"><div class="msg">10 PAYLINES · STRIPE, PORTALS, CLOCKS &amp; RULES TRIGGER 4 BONUSES</div></div>
        <div class="spin-well">
          <button class="spin-btn" type="button" data-act="spin" aria-label="Spin"><span>Spin</span></button>
        </div>
        <div class="win-box"><span>Win</span><b class="win-n">0</b></div>
      </div>
      <div class="controls">
        <div class="bet-ctl cut-box">
          <button class="round-btn" type="button" data-act="minus" aria-label="Lower bet">−</button>
          <div class="bet-read"><span>Line bet</span><b class="line-bet">5</b></div>
          <button class="round-btn" type="button" data-act="plus" aria-label="Raise bet">+</button>
        </div>
        <div class="bet-read total cut-box"><span>Total bet</span><b class="total-bet">50</b></div>
        ${autoSpinHTML()}
      </div>
      <div class="cab-deck-lip" aria-hidden="true"></div>
    </div>
    <div class="cab-belly">
      <i class="cab-grille" aria-hidden="true"></i>
      <button class="drawer-handle" type="button" data-act="drawer" aria-expanded="false">
        <span>GREMLINS · 10 PAYLINES · PAYTABLE DRAWER</span>
        <em class="drawer-chevron">▾</em>
      </button>
      <i class="cab-grille" aria-hidden="true"></i>
    </div>
    <div class="pt-drawer" id="pt-drawer" aria-hidden="true">
      <div class="pt-drawer-inner">
        <div class="pt-drawer-head">
          <div>
            <span class="kicker">Pull-Down Drawer</span>
            <h3>Gremlins Midnight Mayhem Paytable</h3>
          </div>
          <button class="pill-btn" type="button" data-act="drawer">Close ▴</button>
        </div>
        <p class="pt-drawer-note">Wins pay left to right (line bet × multiplier). Tap or hover the colored numbers beside the reels (1 to 5 left, 6 to 10 right) to preview a payline. A Mogwai Crest Wild on reels 2 to 4 expands into a full-column character wild: Rambo Gizmo ×3, Billy, Mr. Wing or Stripe ×2 (combined up to ×8).</p>
        <div class="pt-head"><span></span><span>Symbol</span><b>×2</b><b>×3</b><b>×4</b><b>×5</b></div>
        ${ptRowsHTML}
        <div class="pt-scatters-grid">
          <div class="pt-scatter"><img src="${ART.stripe}" alt=""><div><b>1 · 3+ Stripe Scatters</b><br>Department Store Showdown: pick hiding spots across 3 stages. Dodge Stripe's ambush (Rambo Gizmo's match arrow can save you) and pull the skylight curtain for ×${SUNLIGHT_MULT}.</div></div>
          <div class="pt-scatter"><img src="${ART.portal}" alt=""><div><b>2 · 3+ Chinatown Portals</b><br>Chinatown Portal Free Spins: ${FREE_SPINS[3]} / ${FREE_SPINS[4]} / ${FREE_SPINS[5]} spins. Mr. Wing's lantern turns lows wild, Gizmo sticks for 2 spins and climbs the 3-Rules ladder (×${RULES_LADDER.join(' → ×')}), and Billy + Gizmo beam a wild row.</div></div>
          <div class="pt-scatter"><img src="${ART.clock}" alt=""><div><b>3 · ${HS_TRIGGER}+ Midnight Clocks</b><br>After Midnight Hold &amp; Spin on the reels: ${HS_RESPINS} respins that reset, Brain collects neighbors, Cinema Gremlin boosts every clock, Gizmo Convertible drops mystery prizes. Full board wins ×${JACKPOTS.GRAND} GRAND.</div></div>
          <div class="pt-scatter"><img src="${ART.rules}" alt=""><div><b>4 · 3 Rules on reels 1, 3, 5</b><br>Clamp Tower Chaos Pick (also when the Midnight Rule Meter fills): open 12 crates for coins and multipliers until the second Water Splash, then a Chaos Finale multiplies it all.</div></div>
        </div>
        <div class="pt-test-bar">
          <div class="pt-test-copy">
            <b>Auto Test</b>
            <span>Hands-free tour of all 4 bonuses: Department Store Showdown, Portal Free Spins, After Midnight Hold &amp; Spin, Chaos Pick.</span>
          </div>
          <button class="pill-btn test-mode-btn" type="button" data-act="test-mode" aria-pressed="false">Auto Test</button>
        </div>
      </div>
    </div>
  </div>`;

const $ = (s) => root.querySelector(s);
const strips = [...root.querySelectorAll('.strip')];
const msg = $('.msg');
const winN = $('.win-n');
const spinBtn = $('.spin-btn');
const upperEl = $('.upper-video');
const bonusLayer = $('.bonus-layer');
const fxLayer = $('.fx-layer');
const hsLayer = $('.hs-layer');
const cabinetEl = $('.cabinet');

function cellHTML(sym) {
  return `<div class="cell" data-s="${sym}"><img src="${ART[sym]}" alt="${NAME[sym]}" draggable="false"></div>`;
}
function paint() {
  strips.forEach((st, i) => {
    st.innerHTML = state.grid[i].map((s) => cellHTML(s)).join('');
    st.style.transform = 'translate3d(0,0,0)';
  });
}
function setCell(c, r, sym, cls = '') {
  const cell = strips[c].children[r];
  if (!cell) return;
  cell.dataset.s = sym;
  const img = cell.querySelector('img');
  img.src = ART[sym]; img.alt = NAME[sym] || sym;
  if (cls) { cell.classList.remove(cls); void cell.offsetWidth; cell.classList.add(cls); }
}
function paintMeters() {
  const wrap = $('.meters-wrap');
  if (state.fs) {
    const lv = state.fs.level, drops = state.fs.drops % RULES_STEP;
    wrap.innerHTML = `<div class="meter-card">
      <div class="rules-row">
        <img class="rule-icon" src="${ART.traffic}" alt="" draggable="false">
        <div class="rules-ladder">${RULES_LADDER.map((m, i) => `<span class="${i <= lv ? 'lit' : ''} ${i === lv ? 'now' : ''}">×${m}</span>`).join('')}</div>
      </div>
      <div class="meter-tagline">3-RULES LADDER · ${lv >= RULES_LADDER.length - 1 ? 'MAXED ×8' : `${drops} / ${RULES_STEP} GIZMO DROPS TO NEXT LEVEL`}</div>
    </div>`;
    return;
  }
  const pct = visualPct(meterState.charge);
  wrap.innerHTML = `<div class="meter-card ${pct >= 88 ? 'hot' : ''}">
    <div class="rule-row">
      <img class="rule-icon" src="${ART.clock}" alt="" draggable="false">
      <div class="rule-glass"><div class="rule-fill" style="width:${pct}%"></div><div class="meter-ticks">${'<i></i>'.repeat(9)}</div></div>
      <img class="rule-icon" src="${ART.traffic}" alt="" draggable="false">
    </div>
    <div class="meter-tagline">MIDNIGHT CLOCKS CHARGE THE RULE METER · FULL = CHAOS PICK</div>
  </div>`;
}
function syncBet() {
  $('.line-bet').textContent = fmt(lineBet());
  $('.total-bet').textContent = fmt(totalBet());
}
paint(); paintMeters(); syncBet();

function clearWins() {
  clearInterval(lineTimer);
  lastEval = null;
  $('.lines-overlay').innerHTML = '';
  root.querySelectorAll('.cell.win, .cell.cell-land, .line-tags span.on').forEach((c) => c.classList.remove('win', 'cell-land', 'on'));
  $('.reels').classList.remove('has-win');
  $('.cabinet')?.classList.remove('win-pulse');
}
function previewLine(lineIdx) {
  if (state.spinning) return;
  clearInterval(lineTimer);
  const reelsEl = $('.reels');
  const W = reelsEl.clientWidth, H = reelsEl.clientHeight;
  const overlay = $('.lines-overlay');
  overlay.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cw = W / 5, ch = H / 3;
  const pts = LINES[lineIdx].map((r, i) => `${(i + 0.5) * cw},${(r + 0.5) * ch}`).join(' ');
  const c = LINE_COLORS[lineIdx];
  root.querySelectorAll('.cell.win, .line-tags span.on').forEach((el) => el.classList.remove('win', 'on'));
  LINES[lineIdx].forEach((r, i) => strips[i].children[r]?.classList.add('win'));
  root.querySelectorAll(`.line-tags span[data-line="${lineIdx}"]`).forEach((t) => t.classList.add('on'));
  reelsEl.classList.add('has-win');
  const px = 2.5 * cw, py = (LINES[lineIdx][2] + 0.5) * ch;
  overlay.innerHTML = `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="11" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
    <g class="line-pill" transform="translate(${px},${py})">
      <rect x="-40" y="-13" width="80" height="26" rx="13" fill="#040814" stroke="${c}" stroke-width="2"/>
      <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="13">LINE ${lineIdx + 1}</text>
    </g>`;
}
function endPreviewLine() {
  if (state.spinning) return;
  root.querySelectorAll('.cell.win, .line-tags span.on').forEach((el) => el.classList.remove('win', 'on'));
  if (lastEval && lastEval.wins?.length) showWins(lastEval, lastMult);
  else { $('.lines-overlay').innerHTML = ''; $('.reels').classList.remove('has-win'); }
}
function showWins(res, mult = 1) {
  lastEval = res; lastMult = mult;
  const reelsEl = $('.reels');
  const W = reelsEl.clientWidth, H = reelsEl.clientHeight;
  const overlay = $('.lines-overlay');
  overlay.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cw = W / 5, ch = H / 3;
  const draw = (list) => list.map((w) => {
    const pts = LINES[w.line].map((r, i) => `${(i + 0.5) * cw},${(r + 0.5) * ch}`).join(' ');
    const c = LINE_COLORS[w.line];
    LINES[w.line].slice(0, w.n).forEach((r, i) => strips[i].children[r]?.classList.add('win'));
    root.querySelectorAll(`.line-tags span[data-line="${w.line}"]`).forEach((t) => t.classList.add('on'));
    const midIdx = Math.min(w.n - 1, 1);
    const px = (midIdx + 0.5) * cw, py = (LINES[w.line][midIdx] + 0.5) * ch;
    const payout = fmt(Math.round(w.pay * lineBet() * mult));
    return `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="11" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline class="ln" points="${pts}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
      <g class="line-pill" transform="translate(${px},${py})">
        <rect x="-34" y="-13" width="68" height="26" rx="13" fill="#040814" stroke="${c}" stroke-width="2"/>
        <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="14">+${payout}</text>
      </g>`;
  }).join('');
  overlay.innerHTML = draw(res.wins);
  if (res.wins.length) reelsEl.classList.add('has-win');
  if (res.wins.length > 1) {
    let i = 0;
    lineTimer = setInterval(() => {
      root.querySelectorAll('.cell.win, .line-tags span.on').forEach((c) => c.classList.remove('win', 'on'));
      overlay.innerHTML = draw([res.wins[i % res.wins.length]]);
      i++;
    }, 1150);
  }
}

function banner(text, cls, hold) {
  const f = $('.win-flash');
  f.firstElementChild.textContent = text;
  f.className = 'win-flash show ' + cls;
  setTimeout(() => { if (f.classList.contains('show')) f.className = 'win-flash'; }, hold);
}
function burst(mult) {
  if (mult <= 0) return;
  const cv = $('.coin-canvas');
  const ctx = cv.getContext('2d');
  cv.width = cv.clientWidth; cv.height = cv.clientHeight;
  const n = Math.max(30, Math.min(160, Math.round(30 + 14 * mult)));
  const colors = ['#2dff96', '#ffd93d', '#ff385c', '#52e5ff', '#fff4c2'];
  const bits = Array.from({ length: n }, (_, idx) => ({
    x: cv.width * (0.15 + Math.random() * 0.7), y: cv.height * (0.35 + Math.random() * 0.35),
    vx: (Math.random() - 0.5) * 8.5, vy: -5.5 - Math.random() * 7.5,
    r: 3.5 + Math.random() * 4.5, rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 0.28,
    coin: idx % 3 !== 0, c: colors[idx % colors.length],
  }));
  const dur = Math.min(2200, 1100 + mult * 45);
  const t0 = performance.now();
  const frame = (now) => {
    const dt = now - t0;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, dt - dur * 0.65) / (dur * 0.35));
    bits.forEach((b) => {
      b.x += b.vx; b.y += b.vy; b.vy += 0.24; b.rot += b.vrot;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      if (b.coin) {
        ctx.scale(Math.max(0.25, Math.abs(Math.cos(b.rot))), 1);
        ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd93d'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff9de'; ctx.stroke();
      } else {
        ctx.fillStyle = b.c; ctx.fillRect(-b.r * 0.7, -b.r * 0.7, b.r * 1.4, b.r * 1.4);
      }
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    if (dt < dur) requestAnimationFrame(frame); else ctx.clearRect(0, 0, cv.width, cv.height);
  };
  requestAnimationFrame(frame);
}
async function rollup(amount) {
  const ms = Math.min(3000, 480 + 36 * (amount / Math.max(1, totalBet())));
  const t0 = performance.now();
  let nextTick = 0;
  await new Promise((res) => {
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      winN.textContent = fmt(Math.round(amount * k));
      if (now > nextTick) { sfx('tick'); nextTick = now + 70; }
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
function flyToMeter(from) {
  const img = from.querySelector('img');
  const tube = root.querySelector('.rule-glass');
  if (!img || !tube) return;
  const a = img.getBoundingClientRect();
  const dest = tube.getBoundingClientRect();
  const ghost = img.cloneNode();
  ghost.className = 'pole-ghost';
  ghost.style.left = a.left + 'px'; ghost.style.top = a.top + 'px';
  document.body.appendChild(ghost);
  ghost.animate([
    { transform: 'translate(0,0) scale(1.1)' },
    { transform: `translate(${(dest.left + dest.width * 0.7) - a.left - 24}px, ${(dest.top + dest.height / 2) - a.top - 24}px) scale(.32)` },
  ], { duration: 620, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).finished.then(() => {
    ghost.remove();
    const card = $('.meter-card');
    if (card) { card.classList.remove('surge'); void card.offsetWidth; card.classList.add('surge'); }
  });
}

// ---------- 60fps Physical Reel Engine ----------
function spinReel(i, col, dur) {
  const st = strips[i];
  const reel = st.parentElement;
  const h = (reel.clientHeight || 270) / 3;
  const fast = reel.classList.contains('will-tease');
  const prevCol = (state.grid?.[i]?.length === 3) ? state.grid[i] : col;
  const n = Math.round((16 + i * 5) * (fast ? 2.2 : 1));
  const filler = Array.from({ length: n }, () => makeGrid(state.mode)[i][0]);
  const seq = [...col, ...filler, ...prevCol];

  st.innerHTML = seq.map((s) => cellHTML(s)).join('');
  const startY = -(seq.length - 3) * h;
  const windUp = Math.min(105, dur * 0.14);
  const bounceDur = Math.min(185, dur * 0.24);
  const rollDur = Math.max(120, dur - windUp - bounceDur);
  const pullPx = h * 0.26;
  const overPx = h * 0.28;

  st.style.transition = 'none';
  st.style.transform = `translate3d(0, ${startY}px, 0)`;
  reel.classList.add('spinning');

  return new Promise((resolve) => {
    const t0 = performance.now();
    let lastRow = -1, lastTickAt = 0;

    const step = (now) => {
      const el = now - t0;
      let y = 0;
      if (el < windUp) {
        y = startY - Math.sin((el / windUp) * Math.PI * 0.5) * pullPx;
      } else if (el < windUp + rollDur) {
        const k = (el - windUp) / rollDur;
        const ease = k < 0.18 ? 2.2 * k * k : 1 - Math.pow(1 - k, 2.35) * 0.9288;
        y = (startY - pullPx) + (overPx - (startY - pullPx)) * Math.min(1, ease);
        st.classList.toggle('blur', k > 0.06 && k < 0.84);
        const curRow = Math.floor(Math.abs(y) / h);
        if (curRow !== lastRow && (i === 0 || fast) && now - lastTickAt > (fast ? 45 : 75)) {
          lastRow = curRow; lastTickAt = now; sfx('tick');
        }
      } else if (el < dur) {
        st.classList.remove('blur');
        const k = (el - windUp - rollDur) / bounceDur;
        y = overPx * Math.cos(k * Math.PI * 1.35) * Math.pow(1 - k, 1.35);
      } else {
        st.classList.remove('blur');
        st.style.transform = 'translate3d(0, 0, 0)';
        st.innerHTML = col.map((s) => cellHTML(s)).join('');
        reel.classList.remove('spinning', 'tease', 'will-tease', 'reel-thud');
        void reel.offsetWidth;
        reel.classList.add('reel-thud');
        [...st.children].forEach((cell) => {
          const sym = cell.dataset.s;
          if (SPECIALS.has(sym) || sym === 'wild') {
            cell.classList.add('cell-land');
            const ring = document.createElement('b');
            ring.className = 'lamp-ring';
            cell.appendChild(ring);
            if (sym === 'wild') sfx('star');
          }
        });
        sfx('stop');
        resolve();
        return;
      }
      st.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

// ---------- Upper Stage Video/Still Deck ----------
const stageVideo = (() => {
  const wrap = upperEl.querySelector('.uv-idle');
  const hold = wrap.querySelector('.uv-hold');
  const pill = upperEl.querySelector('.uv-play-pill');
  if (!MEDIA.loops.length) {
    return {
      setBonus(on) { upperEl.classList.toggle('bonus-on', on); },
      unlock() {},
      get mode() { return 'still'; },
    };
  }
  const MIN_SEGMENT_S = 11;
  const v = document.createElement('video');
  v.className = 'uv-vid';
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto';
  for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'autoplay', 'disablepictureinpicture']) v.setAttribute(a, '');
  v.poster = MEDIA.loopPoster;
  v.src = MEDIA.loops[0];
  hold.after(v);

  let idx = 0, passes = 0, needPasses = 1, lastT = 0;
  let bonusUrl = '', mode = 'idle', playPending = false, swapping = false, live = false;

  const markLive = () => {
    pill.hidden = true;
    if (!live) { live = true; upperEl.classList.add('video-live'); }
  };
  function play() {
    if (playPending) return;
    playPending = true;
    let p;
    try { p = v.play(); } catch { playPending = false; return; }
    if (p && p.then) {
      p.then(() => { playPending = false; markLive(); }, () => {
        playPending = false;
        if (v.paused) pill.hidden = false;
      });
    } else playPending = false;
  }
  function paintHold() {
    if (!v.videoWidth || v.readyState < 2) return false;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = Math.max(2, Math.round(wrap.clientWidth * dpr)), ch = Math.max(2, Math.round(wrap.clientHeight * dpr));
    if (hold.width !== cw || hold.height !== ch) { hold.width = cw; hold.height = ch; }
    const s = Math.max(cw / v.videoWidth, ch / v.videoHeight);
    const dw = v.videoWidth * s, dh = v.videoHeight * s;
    try { hold.getContext('2d').drawImage(v, (cw - dw) / 2, (ch - dh) / 2, dw, dh); } catch { return false; }
    return true;
  }
  function swapTo(url) {
    if (!url) return;
    swapping = true;
    if (paintHold()) hold.classList.add('on');
    v.src = url;
    play();
  }
  function next() {
    if (swapping) return;
    if (mode === 'bonus' && bonusUrl) { swapTo(bonusUrl); return; }
    idx = (idx + 1) % MEDIA.loops.length;
    swapTo(MEDIA.loops[idx]);
  }
  const releaseHold = () => {
    if (!swapping) return;
    const done = () => { swapping = false; hold.classList.remove('on'); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => setTimeout(done, 60));
    setTimeout(done, 220);
  };
  v.addEventListener('loadedmetadata', () => {
    passes = 0; lastT = 0;
    if (mode === 'bonus') { v.loop = true; return; }
    needPasses = Math.max(1, Math.ceil(MIN_SEGMENT_S / (v.duration || 6)));
    v.loop = needPasses > 1;
  });
  v.addEventListener('playing', () => { markLive(); releaseHold(); });
  v.addEventListener('timeupdate', () => {
    if (v.currentTime > 0.05) { markLive(); releaseHold(); }
    if (mode === 'idle' && v.currentTime + 0.25 < lastT) {
      passes++;
      if (passes >= needPasses - 1) v.loop = false;
    }
    lastT = v.currentTime;
  });
  v.addEventListener('ended', next);
  pill.addEventListener('click', (e) => { e.stopPropagation(); v.muted = true; play(); });
  setTimeout(() => { if (v.paused || v.currentTime < 0.05) pill.hidden = false; }, 1600);
  play();

  return {
    setBonus(on, url = '') {
      const want = on ? 'bonus' : 'idle';
      bonusUrl = url;
      mode = want;
      upperEl.classList.toggle('bonus-on', on);
      swapping = false;
      if (on && url) swapTo(url);
      else if (!on) { idx = (idx + 1) % MEDIA.loops.length; swapTo(MEDIA.loops[idx]); }
    },
    unlock() { if (v.ended && !swapping) next(); else if (v.paused && !playPending) play(); },
    get mode() { return mode; },
  };
})();

function unlockMedia() { stageVideo.unlock(); }
addEventListener('click', unlockMedia, { capture: true, passive: true });

// Expanded columns: { [col]: { char, mult } }
function paintExpanded() {
  const layer = $('.expand-layer');
  const want = state.expanded;
  layer.querySelectorAll('.exp-col').forEach((el) => {
    const info = want[el.dataset.col];
    if (!info || info.char !== el.dataset.char) el.remove();
  });
  for (const c of Object.keys(want)) {
    const info = want[c];
    if (layer.querySelector(`.exp-col[data-col="${c}"]`)) continue;
    const meta = COL_META[info.char];
    const el = document.createElement('div');
    el.className = 'exp-col';
    el.dataset.col = c; el.dataset.char = info.char;
    el.style.setProperty('--c', c);
    el.style.setProperty('--ec', meta.color);
    el.innerHTML = `<img class="exp-fallback" src="${MEDIA.colPoster[info.char]}" alt="${meta.short}" draggable="false">
      <div class="exp-frame"></div>
      <div class="exp-flare"></div>
      <div class="exp-badge"><b>WILD${info.mult > 1 ? ` ×${info.mult}` : ''}</b><span>${meta.short}</span></div>`;
    layer.appendChild(el);
  }
}
function clearExpanded() { state.expanded = {}; paintExpanded(); }

// ---------- Magic beam & spark FX ----------
function relRect(el) {
  const c = cabinetEl.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
}
function upperFlare(color) {
  const f = upperEl.querySelector('.uv-flare');
  f.style.setProperty('--fc', color);
  f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}
function skyBeam(targetEl, color, ms = 720) {
  const s = relRect(upperEl), t = relRect(targetEl);
  const x0 = s.x + s.w * (0.3 + Math.random() * 0.4), y0 = s.y + s.h * 0.78;
  const x1 = t.x + t.w / 2, y1 = t.y + t.h * 0.5;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI - 90;
  const b = document.createElement('div');
  b.className = 'sky-beam';
  b.style.cssText = `left:${x0}px;top:${y0}px;height:${len}px;--bc:${color};transform:rotate(${ang}deg)`;
  cabinetEl.appendChild(b);
  upperFlare(color);
  sfx('beam');
  b.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 1 }, { clipPath: 'inset(0 0 0% 0)', opacity: 1, offset: 0.45 }, { clipPath: 'inset(0 0 0% 0)', opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' })
    .finished.then(() => b.remove());
  return sleep(ms * 0.45);
}
function elementBeam(fromEl, toEl, color, { fromY = 0.5, ms = 620, width = 12 } = {}) {
  const s = relRect(fromEl), t = relRect(toEl);
  const x0 = s.x + s.w / 2, y0 = s.y + s.h * fromY;
  const x1 = t.x + t.w / 2, y1 = t.y + t.h / 2;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI - 90;
  const b = document.createElement('div');
  b.className = 'sky-beam';
  b.style.cssText = `left:${x0}px;top:${y0}px;height:${len}px;--bc:${color};--bw:${width}px;transform:rotate(${ang}deg)`;
  cabinetEl.appendChild(b);
  b.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 1 }, { clipPath: 'inset(0 0 0% 0)', opacity: 1, offset: 0.5 }, { clipPath: 'inset(0 0 0% 0)', opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' })
    .finished.then(() => b.remove());
  return sleep(ms * 0.5);
}
function sparkle(el, color, n = 16) {
  const r = relRect(el);
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'spark';
    const a = Math.random() * Math.PI * 2, d = 24 + Math.random() * 46;
    p.style.cssText = `left:${r.x + r.w / 2}px;top:${r.y + r.h / 2}px;--sc:${i % 3 === 0 ? '#fff6d6' : color}`;
    cabinetEl.appendChild(p);
    p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(.2)`, opacity: 0 }], { duration: 620 + Math.random() * 380, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' })
      .finished.then(() => p.remove());
  }
}
function floatText(el, text, color = '#fff6d6') {
  const r = relRect(el);
  const t = document.createElement('b');
  t.className = 'float-pop';
  t.textContent = text;
  t.style.cssText = `left:${r.x + r.w / 2}px;top:${r.y + r.h * 0.3}px;--pc:${color}`;
  cabinetEl.appendChild(t);
  t.animate([{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-14px) scale(1.1)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-46px) scale(1)', opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'forwards' })
    .finished.then(() => t.remove());
}
function cellAt(c, r) {
  const reels = $('.reels');
  const W = reels.clientWidth, H = reels.clientHeight;
  const d = document.createElement('i');
  d.className = 'cell-probe';
  d.style.cssText = `left:${(c * W) / 5}px;top:${(r * H) / 3}px;width:${W / 5}px;height:${H / 3}px`;
  fxLayer.appendChild(d);
  return d;
}
function magicWave(c, r, color) {
  const probe = cellAt(c, r);
  probe.classList.add('magic-wave');
  probe.style.setProperty('--wc', color);
  sparkle(probe, color, 14);
  setTimeout(() => probe.remove(), 1100);
}

// ---------- Upper-deck bonus ribbon & host ----------
function bonusStrip(on, { kicker = '', title = '', stats = '' } = {}) {
  const s = upperEl.querySelector('.bonus-strip');
  if (!on) { s.hidden = true; return; }
  s.hidden = false;
  s.querySelector('.bs-kicker').textContent = kicker;
  s.querySelector('.bs-title').textContent = title;
  s.querySelector('.bs-stats').textContent = stats;
}
function setStripStats(stats) { upperEl.querySelector('.bs-stats').textContent = stats; }
const BONUS_HOST = {
  'showdown-mode': { img: 'hostStripe',   name: 'STRIPE' },
  'free-mode':     { img: 'hostLabGizmo', name: 'CHINATOWN PORTAL' },
  'hs-mode':       { img: 'hostBrain',    name: 'BRAIN GREMLIN' },
  'chaos-mode':    { img: 'hostDaffy',    name: 'DAFFY GREMLIN' },
};
function showHost(cls) {
  const h = upperEl.querySelector('.uv-host');
  const host = cls && BONUS_HOST[cls];
  if (!host) { h.hidden = true; h.classList.remove('in'); return; }
  h.querySelector('img').src = ART[host.img];
  h.querySelector('span').textContent = host.name;
  h.hidden = false;
  h.classList.remove('in'); void h.offsetWidth; h.classList.add('in');
}
function enterBonus(cls, strip, url = '') {
  state.inBonus = true;
  document.body.classList.add('bonus-mode', cls);
  stageVideo.setBonus(true, url);
  bonusStrip(true, strip);
  showHost(cls);
}
function exitBonus(cls) {
  state.inBonus = false;
  document.body.classList.remove('bonus-mode', cls);
  bonusStrip(false);
  showHost(null);
  stageVideo.setBonus(false);
}

// ---------- Spin waiter ----------
let spinWaiter = null;
function waitForSpin({ label = 'Respin', autoMs = 0 } = {}) {
  return new Promise((resolve) => {
    let t = 0;
    const done = () => { clearTimeout(t); spinWaiter = null; spinBtn.querySelector('span').textContent = 'Spin'; spinBtn.disabled = true; resolve(); };
    spinWaiter = done;
    spinBtn.querySelector('span').textContent = label;
    spinBtn.disabled = false;
    const ms = state.bonusTest ? Math.min(autoMs || 900, 900) : autoMs;
    if (ms) t = setTimeout(done, ms);
  });
}
function pressSpin() {
  unlockMedia();
  if (spinWaiter) { sfx('click'); spinWaiter(); return; }
  spin();
}

function resultCard({ kicker, title, value, sub = '', ms = 2600 }) {
  return new Promise((resolve) => {
    bonusLayer.hidden = false;
    bonusLayer.className = 'bonus-layer bl-result';
    bonusLayer.innerHTML = `<div class="bl-card">
      <span class="bl-kicker">${kicker}</span>
      <h3 class="bl-title">${title}</h3>
      <div class="bl-value">${value}</div>
      ${sub ? `<p class="bl-sub">${sub}</p>` : ''}
      <span class="bl-tap">Tap to continue</span>
    </div>`;
    requestAnimationFrame(() => bonusLayer.classList.add('show'));
    let t = 0;
    const close = () => {
      clearTimeout(t);
      bonusLayer.removeEventListener('click', close);
      bonusLayer.classList.remove('show');
      setTimeout(() => { bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer'; resolve(); }, 260);
    };
    t = setTimeout(close, state.bonusTest ? Math.min(ms, 2000) : ms);
    setTimeout(() => bonusLayer.addEventListener('click', close), 350);
  });
}

async function presentWin(res, amount, mult = 1) {
  if (amount <= 0) return;
  showWins(res, mult);
  const betMult = amount / totalBet();
  burst(betMult);
  if (betMult >= 3) cabinetEl.classList.add('win-pulse');
  if (betMult >= 100) banner(`MIDNIGHT EPIC · ${fmt(amount)}`, 'epic', 3200);
  else if (betMult >= 35) banner(`GIZMO MEGA · ${fmt(amount)}`, 'mega', 2500);
  else if (betMult >= 12) banner(`BIG WIN · ${fmt(amount)}`, 'big', 1900);
  else if (betMult >= 3.5) banner(`NICE WIN · +${fmt(amount)}`, 'big', 1300);
  if (betMult >= 12) sfx('big'); else sfx('win');
  await rollup(amount);
}

// ======================================================================================
// BONUS 1: Department Store Showdown (3+ Stripe scatters)
// ======================================================================================
const HELPED = ['Gizmo', 'Billy', 'Kate', 'Randall', 'Mr. Wing'];
async function showdownBonus() {
  const base = totalBet();
  enterBonus('showdown-mode', { kicker: 'BONUS 1 · 3 STRIPE SCATTERS', title: 'DEPARTMENT STORE SHOWDOWN', stats: 'STAGE 1 / 3' }, MEDIA.bonus.showdown);
  sfx('bonus');
  banner('DEPARTMENT STORE SHOWDOWN!', 'epic', 1300);
  await sleep(1300);
  let s = { credits: 0, mult: 1, cleared: 0, over: false, escaped: false, stage: 0 };
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer bl-showdown';
  requestAnimationFrame(() => bonusLayer.classList.add('show'));
  const hud = () => `<div class="sd-hud"><span>CLEARED <b>${s.cleared}</b></span><span>CREDITS <b>${fmt(s.credits * base)}</b></span><span>BOOST <b>×${s.mult}</b></span></div>`;
  while (!s.over) {
    const st = SHOWDOWN_STAGES[s.stage];
    const tiles = showdownStage(s.stage);
    setStripStats(`STAGE ${s.stage + 1} / 3 · ${st.name.toUpperCase()} · CLEARED ${s.cleared} · ×${s.mult}`);
    msg.textContent = `STAGE ${s.stage + 1}: ${st.name.toUpperCase()} · PICK A HIDING SPOT AND DODGE STRIPE!`;
    bonusLayer.innerHTML = `
      <div class="bl-head"><span class="bl-kicker">Showdown · Stage ${s.stage + 1} of 3 · ${st.name}</span><span class="bl-picks">${st.spots.length} SPOTS · 1 AMBUSH</span></div>
      <div class="sd-path">${SHOWDOWN_STAGES.map((x, i) => `<span class="${i < s.stage ? 'done' : i === s.stage ? 'now' : ''}">${x.name}</span>`).join('<i></i>')}<i></i><span class="sun">SKYLIGHT ×${SUNLIGHT_MULT}</span></div>
      <div class="sd-grid n${st.spots.length}">${st.spots.map((k, i) => `
        <button type="button" class="sd-spot" data-i="${i}"><span class="sd-art"><img src="${ART[k]}" alt="Hiding spot" draggable="false"></span><span class="sd-res"></span></button>`).join('')}</div>
      ${hud()}`;
    const btns = [...bonusLayer.querySelectorAll('.sd-spot')];
    const choice = await new Promise((resolve) => {
      let done = false;
      const tap = (i) => { if (done) return; done = true; resolve(i); };
      btns.forEach((b) => b.addEventListener('click', () => tap(Number(b.dataset.i))));
      if (state.bonusTest) setTimeout(() => tap(Math.floor(Math.random() * btns.length)), 700);
    });
    const tile = tiles[choice];
    const btn = btns[choice];
    btn.classList.add('picked');
    const prev = s;
    s = showdownStep(s, tile);
    const res = btn.querySelector('.sd-res');
    if (tile.kind === 'safe') {
      res.textContent = `+${fmt(tile.v * base)} · ${HELPED[prev.cleared % HELPED.length]} safe!`;
      btn.classList.add('safe'); sparkle(btn, '#2dff96', 18); sfx('chime');
    } else if (tile.kind === 'gizmo-boost') {
      res.textContent = 'RAMBO GIZMO! +1×';
      btn.classList.add('boost'); sparkle(btn, '#ffd34a', 26); sfx('beam'); banner('RAMBO GIZMO FIRES! +1×', 'mega', 1200);
    } else {
      res.textContent = s.saved ? 'RAMBO ARROW SAVES YOU!' : 'STRIPE AMBUSH!';
      btn.classList.add('ambush'); sfx(s.saved ? 'chime' : 'lose');
      banner(s.saved ? 'LUCKY SHOT! GIZMO SAVES THE STAGE' : 'AMBUSHED BY STRIPE!', s.saved ? 'big' : 'mega', 1200);
    }
    await sleep(650);
    btns.forEach((b, i) => {
      if (i === choice) return;
      const t = tiles[i];
      b.classList.add('reveal', t.kind === 'gizmo-boost' ? 'boost' : t.kind);
      b.querySelector('.sd-res').textContent = t.kind === 'safe' ? `+${fmt(t.v * base)}` : t.kind === 'gizmo-boost' ? '+1× BOOST' : 'STRIPE';
    });
    const h = bonusLayer.querySelector('.sd-hud'); if (h) h.outerHTML = hud();
    await sleep(state.bonusTest ? 900 : 1400);
  }
  const winBets = showdownTotal(s);
  const win = Math.round(winBets * base);
  bonusLayer.classList.remove('show');
  await sleep(260);
  bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer';
  bank.add(win);
  burst(winBets);
  const rp = rollup(win);
  await resultCard({ kicker: s.escaped ? 'Skylight Opened!' : 'Showdown Complete', title: s.escaped ? `SUNLIGHT FINALE · ×${SUNLIGHT_MULT}` : `${s.cleared} spots cleared`, value: fmt(win), sub: `${fmt(s.credits * base)} credits × ${s.mult} boost${s.escaped ? ` × ${SUNLIGHT_MULT}` : ''}` });
  await rp;
  winN.textContent = fmt(win);
  msg.textContent = `SHOWDOWN PAID ${fmt(win)} CREDITS!`;
  exitBonus('showdown-mode');
}

// ======================================================================================
// BONUS 2: Chinatown Portal Free Spins (3+ Portal scatters)
// ======================================================================================
function updateFs() {
  const n = state.freeTotal - state.free + (state.spinning ? 0 : 1);
  const m = state.fs ? RULES_LADDER[state.fs.level] : 1;
  setStripStats(`SPIN ${Math.min(state.freeTotal, Math.max(1, n))} / ${state.freeTotal} · 3-RULES ×${m} · WON ${fmt(state.freeWon)}`);
}
async function triggerFree(n, during) {
  sfx('bonus');
  if (during) {
    state.free += FREE_RETRIGGER; state.freeTotal += FREE_RETRIGGER;
    banner(`+${FREE_RETRIGGER} FREE SPINS!`, 'epic', 1200);
    updateFs();
    await sleep(1000);
    return;
  }
  const add = state.bonusTest ? 4 : FREE_SPINS[Math.min(n, 5)];
  state.freeBet = lineBet();
  state.free = add; state.freeTotal = add; state.freeWon = 0;
  state.fs = { sticky: new Map(), drops: 0, level: 0 };
  enterBonus('free-mode', { kicker: 'BONUS 2 · 3 CHINATOWN PORTALS', title: `PORTAL FREE SPINS · ${add} SPINS`, stats: '' }, MEDIA.bonus.portal);
  paintMeters();
  updateFs();
  banner(`${add} PORTAL FREE SPINS!`, 'epic', 1600);
  msg.textContent = 'MR. WING LIGHTS WILDS · GIZMO STICKS FOR 2 SPINS AND CLIMBS THE 3-RULES LADDER!';
  await sleep(1600);
}
function paintSticky() {
  const layer = $('.lock-layer');
  if (!state.fs) { layer.innerHTML = ''; return; }
  layer.innerHTML = [...state.fs.sticky.entries()].map(([k, left]) => {
    const [c, r] = k.split(',').map(Number);
    return `<i class="sticky-gizmo" style="--i:${c};--j:${r};--lc:#2dff96"><img src="${ART.gizmo}" alt="Sticky Gizmo wild"><em>WILD · ${left}</em></i>`;
  }).join('');
}
async function endFree() {
  const won = state.freeWon;
  const lv = state.fs ? RULES_LADDER[state.fs.level] : 1;
  state.freeTotal = 0; state.free = 0; state.fs = null;
  paintSticky(); paintMeters();
  await resultCard({ kicker: 'Chinatown Portal Complete', title: `3-Rules Ladder reached ×${lv}`, value: fmt(won), sub: 'Lantern wilds, sticky Gizmo wilds, and Billy flashlight beams' });
  winN.textContent = fmt(won);
  msg.textContent = `PORTAL FREE SPINS PAID ${fmt(won)} CREDITS!`;
  exitBonus('free-mode');
}
async function playFreeEffects(step) {
  if (step.lantern.length) {
    msg.textContent = "MR. WING'S LANTERN TURNS SYMBOLS WILD!";
    for (const [c, r] of step.lantern) {
      const probe = cellAt(c, r);
      await skyBeam(probe, '#ffaa2b', 540);
      setCell(c, r, 'wild', 'cell-land');
      magicWave(c, r, '#ffaa2b');
      probe.remove();
    }
    sfx('chime');
    await sleep(200);
  }
  for (const [c, r] of step.fresh) {
    magicWave(c, r, '#2dff96');
    const probe = cellAt(c, r);
    floatText(probe, '+1 RULE', '#2dff96');
    setTimeout(() => probe.remove(), 1200);
    sfx('lock');
  }
  if (step.levelUps) {
    paintMeters();
    banner(`3-RULES ×${step.mult}! +${step.extraSpins} SPINS`, 'epic', 1400);
    state.free += step.extraSpins; state.freeTotal += step.extraSpins;
    await sleep(850);
  }
  if (step.beam.length) {
    banner('FLASHLIGHT BEAM! ROW TURNS WILD', 'mega', 1300);
    const first = step.beam[0], last = step.beam[step.beam.length - 1];
    const a = cellAt(first[0], first[1]), b = cellAt(last[0], last[1]);
    await elementBeam(a, b, '#ffd93d', { fromY: 0.5, ms: 720, width: 14 });
    a.remove(); b.remove();
    for (const [c, r] of step.beam) { setCell(c, r, 'wild', 'cell-land'); magicWave(c, r, '#52e5ff'); }
    sfx('stare');
    await sleep(360);
  }
  for (const k of state.fs.sticky.keys()) { const [c, r] = k.split(',').map(Number); setCell(c, r, 'wild'); }
  paintSticky();
}

// ======================================================================================
// BONUS 3: After Midnight Hold & Spin (6+ Midnight Clocks)
// ======================================================================================
const HELPER_ART = { collector: 'brain', booster: 'cinema', mystery: 'car' };
const HELPER_NAME = { collector: 'BRAIN COLLECTS', booster: 'CINEMA BOOSTS', mystery: 'GIZMO DROP' };
function clockLabel(p, tb) {
  if (p.kind === 'jp') return { top: p.name, val: fmt(p.v * tb) };
  return { top: p.helper ? HELPER_NAME[p.helper] : `${p.v}×`, val: fmt(p.v * tb) };
}
async function midnightHoldSpin(startCells) {
  const tb = totalBet();
  const cells = Array(15).fill(null);
  enterBonus('hs-mode', { kicker: `BONUS 3 · ${startCells.length} MIDNIGHT CLOCKS`, title: 'AFTER MIDNIGHT HOLD & SPIN', stats: '' }, MEDIA.bonus.midnight);
  sfx('bonus');
  banner('AFTER MIDNIGHT HOLD & SPIN!', 'epic', 1400);
  await sleep(1300);
  clearWins(); clearExpanded();
  hsLayer.hidden = false;
  hsLayer.innerHTML = Array.from({ length: 15 }, (_, i) => {
    const c = Math.floor(i / 3), r = i % 3;
    return `<div class="hs-slot" data-i="${i}" style="--i:${c};--j:${r}"><span class="hs-cloud"></span></div>`;
  }).join('');
  $('.reels').classList.add('hs-on');
  const slots = [...hsLayer.querySelectorAll('.hs-slot')];
  const pot = () => cells.reduce((a, p) => a + (p ? p.v : 0), 0) * tb;
  let respins = HS_RESPINS;
  const status = () => {
    const locked = cells.filter(Boolean).length;
    const t = `RESPINS ${respins} · CLOCKS ${locked} / 15 · POT ${fmt(pot())}`;
    msg.textContent = t;
    setStripStats(t);
  };
  const paintSlot = (i) => {
    const prize = cells[i];
    const slot = slots[i];
    const lab = clockLabel(prize, tb);
    const img = prize.helper ? ART[HELPER_ART[prize.helper]] : ART.clock;
    slot.className = `hs-slot locked ${prize.kind === 'jp' ? `jp jp-${prize.name.toLowerCase()}` : ''} ${prize.helper ? `helper h-${prize.helper}` : ''}`;
    slot.innerHTML = `<img src="${img}" alt="Clock" draggable="false"><b class="hs-top">${lab.top}</b><b class="hs-val">${lab.val}</b>`;
  };
  const lockAt = async (i, beam = true) => {
    const { prize, fx } = landCell(cells, i);
    const color = prize.kind === 'jp' ? '#fff6d6' : prize.helper === 'mystery' ? '#ff6ec7' : prize.helper ? '#2dff96' : '#ff385c';
    if (beam) await skyBeam(slots[i], color, 540);
    paintSlot(i);
    slots[i].style.setProperty('--hc', color);
    sparkle(slots[i], color, 12);
    sfx('lock');
    if (prize.helper === 'booster') {
      banner('CINEMA 3D BOOSTS EVERY CLOCK +1×', 'big', 1100);
      fx.boosted.forEach((j) => { if (j !== i) { paintSlot(j); sparkle(slots[j], '#2dff96', 6); } });
    } else if (prize.helper === 'collector') banner(`BRAIN COLLECTS ${fmt(prize.v * tb)}!`, 'big', 1100);
    else if (prize.helper === 'mystery') banner(`GIZMO CONVERTIBLE: ${prize.kind === 'jp' ? prize.name : `${prize.v}×`}!`, 'mega', 1100);
    status();
  };
  for (const i of startCells) {
    cells[i] = clockPrize();
    paintSlot(i);
    slots[i].style.setProperty('--hc', '#ff385c');
    sparkle(slots[i], '#ff385c', 10);
    sfx('lock');
    await sleep(150);
  }
  status();
  const free = () => cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  while (respins > 0 && free().length) {
    await waitForSpin({ label: 'Respin', autoMs: 1300 });
    const empties = free();
    empties.forEach((i) => slots[i].classList.add('rolling'));
    sfx('spin');
    await sleep(700);
    empties.forEach((i) => slots[i].classList.remove('rolling'));
    const p = state.bonusTest ? HS_LAND_P * 3 : HS_LAND_P;
    const landed = empties.filter(() => Math.random() < p);
    for (const i of landed) { await lockAt(i); await sleep(120); }
    respins = landed.length ? HS_RESPINS : respins - 1;
    if (landed.length) { banner('RESPINS RESET TO 3!', 'big', 900); sfx('chime'); } else sfx('stop');
    status();
  }
  const { total: totBets, full } = hsTotal(cells);
  const total = Math.round(totBets * tb);
  sfx('stare');
  upperFlare('#ffffff');
  slots.forEach((s, i) => setTimeout(() => s.classList.add('cashout'), i * 55));
  await sleep(1050);
  bank.add(total);
  burst(totBets);
  const rp = rollup(total);
  await resultCard({ kicker: full ? 'All 15 Midnight Clocks!' : 'After Midnight Complete', title: full ? `GRAND MAYHEM ${JACKPOTS.GRAND}×` : 'Midnight Bonus', value: fmt(total), sub: `${cells.filter(Boolean).length} clocks locked${full ? ` + GRAND ${fmt(JACKPOTS.GRAND * tb)}` : ''}`, ms: 2800 });
  await rp;
  winN.textContent = fmt(total);
  hsLayer.hidden = true; hsLayer.innerHTML = '';
  $('.reels').classList.remove('hs-on');
  paint();
  msg.textContent = `AFTER MIDNIGHT PAID ${fmt(total)} CREDITS!`;
  exitBonus('hs-mode');
}

// ======================================================================================
// BONUS 4: Clamp Tower Chaos Pick (3 Rules or full Midnight Rule Meter)
// ======================================================================================
async function chaosPickBonus(source) {
  const base = totalBet();
  const tiles = chaosTiles();
  enterBonus('chaos-mode', { kicker: source === 'meter' ? 'BONUS 4 · RULE METER FULL' : 'BONUS 4 · 3 RULES LANTERNS', title: 'CLAMP TOWER CHAOS PICK', stats: 'SPLASHES 0 / 2' }, MEDIA.bonus.chaos);
  sfx('bonus');
  banner('CLAMP TOWER CHAOS PICK!', 'epic', 1300);
  await sleep(1300);
  msg.textContent = 'OPEN CRATES FOR COINS AND MULTIPLIERS · THE SECOND WATER SPLASH ENDS IT!';
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer bl-chaos';
  bonusLayer.innerHTML = `
    <div class="bl-head"><span class="bl-kicker"><img class="daffy-face" src="${ART.daffy}" alt="Daffy"> Clamp Tower Chaos Pick</span><span class="bl-picks">SPLASHES <b class="cp-splashes">0</b> / 2</span></div>
    <div class="cp-grid">${tiles.map((_, i) => `<button type="button" class="cp-box" data-i="${i}"><img src="${ART['gizmo-vent']}" alt="Crate" draggable="false"><span class="cp-res"></span></button>`).join('')}</div>
    <div class="bl-foot"><span>COINS <b class="cp-credits">0</b></span><span>×<b class="cp-mult">1</b></span><span>= <b class="cp-total">0</b></span></div>`;
  requestAnimationFrame(() => bonusLayer.classList.add('show'));
  const btns = [...bonusLayer.querySelectorAll('.cp-box')];
  const picked = [];
  let order = 0;
  const update = () => {
    const sc = scoreChaos(picked);
    const raw = picked.filter((t) => t.kind !== 'mult' && t.kind !== 'splash').reduce((a, t) => a + t.v, 0);
    bonusLayer.querySelector('.cp-credits').textContent = fmt(raw * base);
    bonusLayer.querySelector('.cp-mult').textContent = sc.mult;
    bonusLayer.querySelector('.cp-total').textContent = fmt(raw * sc.mult * base);
    bonusLayer.querySelector('.cp-splashes').textContent = sc.splashes;
    setStripStats(`SPLASHES ${sc.splashes} / 2 · COINS ${fmt(raw * base)} · ×${sc.mult}`);
    return sc;
  };
  await new Promise((resolve) => {
    let busy = false, finished = false, autoT = 0;
    const tap = async (btn) => {
      if (busy || finished || btn.classList.contains('open')) return;
      busy = true;
      const t = tiles[order++];
      picked.push(t);
      btn.classList.add('open', `k-${t.kind}`);
      const res = btn.querySelector('.cp-res');
      if (t.kind === 'splash') {
        res.textContent = 'SPLASH!';
        sparkle(btn, '#52e5ff', 24);
        sfx('lose');
        cabinetEl.classList.remove('shake'); void cabinetEl.offsetWidth; cabinetEl.classList.add('shake');
      } else if (t.kind === 'mult') {
        res.textContent = '+1×';
        sparkle(btn, '#2dff96', 16);
        sfx('beam');
      } else if (t.kind === 'daffy') {
        res.textContent = `DAFFY +${fmt(t.v * base)}`;
        sparkle(btn, '#2dff96', 14);
        sfx('chime');
        banner('DAFFY JOINS THE CHAOS!', 'big', 1000);
      } else {
        res.textContent = `+${fmt(t.v * base)}`;
        sparkle(btn, t.kind === 'gold' ? '#ffd34a' : '#2dff96', 14);
        sfx('chime');
      }
      const sc = update();
      await sleep(300);
      busy = false;
      if (sc.splashes >= 2) { finished = true; clearInterval(autoT); setTimeout(resolve, 650); }
    };
    btns.forEach((b) => b.addEventListener('click', () => tap(b)));
    autoT = setInterval(() => {
      if (!state.bonusTest || finished || busy) return;
      const left = btns.filter((x) => !x.classList.contains('open'));
      if (left.length) tap(left[Math.floor(Math.random() * left.length)]);
    }, 420);
  });
  const fin = finaleMult();
  banner('CHAOS FINALE!', 'epic', 1200);
  const gridEl = bonusLayer.querySelector('.cp-grid');
  gridEl.insertAdjacentHTML('beforeend', `<div class="cp-mega"><img src="${ART.gizmo}" alt="Chaos Finale"><b>×${fin}</b></div>`);
  sfx('stare');
  await sleep(1400);
  const sc = scoreChaos(picked, fin);
  const win = Math.round(sc.totalBets * base);
  bonusLayer.classList.remove('show');
  await sleep(260);
  bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer';
  bank.add(win);
  burst(sc.totalBets);
  const rp = rollup(win);
  await resultCard({ kicker: 'Clamp Tower Chaos Complete', title: `Chaos Finale ×${fin}`, value: fmt(win), sub: `${fmt(sc.credits * base)} coins × ${sc.mult} × ${fin}` });
  await rp;
  winN.textContent = fmt(win);
  msg.textContent = `CHAOS PICK PAID ${fmt(win)} CREDITS!`;
  exitBonus('chaos-mode');
}

// ======================================================================================
// Main spin choreography
// ======================================================================================
async function spin(forced) {
  if (state.spinning || (state.inBonus && state.free === 0)) return;
  const isFree = state.free > 0;
  if (!isFree && !bank.take(totalBet())) {
    toast('Not enough credits. Open your vault to withdraw or collect a refill.', 'bad');
    if (autoSpin.running) autoSpin.stop();
    return;
  }
  state.spinning = true; state.mode = isFree ? 'free' : 'base';
  spinBtn.disabled = true;
  clearWins(); winN.textContent = '0';
  if (isFree) updateFs();
  msg.textContent = isFree ? 'PORTAL SPINNING IN CHINATOWN…' : 'SPINNING THE MIDNIGHT REELS…';

  const raw = forced || takeForcedGrid() || (state.bonusTest && !isFree ? nextBonusTestGrid() : makeGrid(state.mode));
  const plan = isFree ? { cols: [], chars: [], surge: false } : baseExpandPlan(raw);
  clearExpanded();
  sfx('spin');

  const teaseAt = ['stripe', 'portal', 'rules'].map((k) => scatterTeaseFrom(raw, k)).find((x) => x != null);
  const stops = raw.map((_, i) => 1020 + 280 * i);
  if (teaseAt != null && !state.bonusTest) {
    for (let i = teaseAt + 1; i < 5; i++) {
      strips[i].parentElement.classList.add('will-tease');
      stops[i] = stops[teaseAt] + 1250 * (i - teaseAt);
    }
    setTimeout(() => { sfx('tease'); for (let i = teaseAt + 1; i < 5; i++) strips[i].parentElement.classList.add('tease'); }, stops[teaseAt]);
  }
  await Promise.all(raw.map((col, i) => spinReel(i, col, stops[i])));
  state.grid = raw;
  const sc = evaluate(raw);

  let ev, mult = 1, amount = 0;
  const lb = isFree ? state.freeBet : lineBet();
  if (isFree) {
    const step = freeSpinStep(state.fs, Math.random, raw);
    await playFreeEffects(step);
    ev = step.ev; mult = step.mult;
    const capLeft = Math.max(0, FREE_CAP * lb * NLINES - state.freeWon);
    amount = Math.min(capLeft, Math.round(ev.lineBets * lb * mult));
  } else {
    let g = raw, cm = null;
    if (plan.cols.length) {
      if (plan.surge) { banner('MOGWAI SURGE!', 'mega', 1100); await sleep(500); }
      const reelsEls = [...root.querySelectorAll('.reel')];
      for (let k = 0; k < plan.cols.length; k++) {
        const c = plan.cols[k];
        const ch = plan.chars[k];
        await skyBeam(reelsEls[c], COL_META[ch].color, 720);
        state.expanded[c] = { char: ch, mult: COL_MULT[ch] };
        paintExpanded();
        sfx('chime');
        sparkle(reelsEls[c], COL_META[ch].color, 20);
        await sleep(240);
      }
      g = expandGrid(raw, plan.cols);
      cm = colMults(plan.cols, plan.chars);
    }
    ev = evaluate(g, cm);
    amount = Math.round(ev.lineBets * lb);
  }
  if (amount > 0) {
    bank.add(amount);
    if (isFree) state.freeWon += amount;
    msg.textContent = `${ev.wins.length} WINNING LINE${ev.wins.length > 1 ? 'S' : ''} PAID ${fmt(amount)} CREDITS!`;
    await presentWin(ev, amount, mult);
  } else {
    msg.textContent = isFree ? 'THE PORTAL STAYS OPEN · NEXT SPIN!' : 'NO LINE THIS SPIN · CLOCKS CHARGE THE RULE METER!';
  }

  let fills = 0;
  if (!isFree && sc.clock > 0) {
    root.querySelectorAll('.cell[data-s="clock"]').forEach((cell) => flyToMeter(cell));
    sfx('chip');
    await sleep(620);
    fills = applyMeter(meterState, sc.clock);
    saveMeter(meterState); paintMeters();
  }

  if (isFree) { state.free--; updateFs(); }
  state.spinning = false;
  if (!isFree && sc.stripe >= 3) await showdownBonus();
  if (sc.portal >= 3) await triggerFree(sc.portal, isFree);
  if (!isFree && sc.clock >= HS_TRIGGER) await midnightHoldSpin(clockCells(raw));
  if (!isFree && sc.rules >= 3) await chaosPickBonus('rules');
  for (let f = 0; f < fills; f++) await chaosPickBonus('meter');

  spinBtn.disabled = false;
  if (state.free > 0) { await sleep(state.bonusTest ? 650 : 520); spin(); return; }
  if (state.freeTotal > 0) await endFree();
  spinBtn.disabled = false;
  autoTest.afterSpin(amount > 0);
  autoSpin.afterBaseSpin(amount > 0);
  if (!state.bonusTest) state.assist = false;
}

// ---------- Drawer, Payline Rails & Controls ----------
function toggleDrawer(forceOpen) {
  const drawer = $('#pt-drawer');
  const handle = $('.drawer-handle');
  const open = typeof forceOpen === 'boolean' ? forceOpen : !drawer.classList.contains('open');
  drawer.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', String(!open));
  handle?.setAttribute('aria-expanded', String(open));
  if (open) setTimeout(() => drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 140);
}
document.getElementById('top-pt-btn').addEventListener('click', () => { sfx('click'); toggleDrawer(); });

let previewing = null;
root.querySelectorAll('.line-tags span[data-line]').forEach((tag) => {
  const idx = Number(tag.dataset.line);
  tag.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !state.spinning) { previewing = idx; previewLine(idx); } });
  tag.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && previewing === idx) { previewing = null; endPreviewLine(); } });
  tag.addEventListener('click', (e) => {
    if (state.spinning) return;
    e.stopPropagation();
    sfx('tick');
    if (previewing === idx && e.pointerType !== 'mouse') { previewing = null; endPreviewLine(); return; }
    previewing = idx;
    previewLine(idx);
  });
  tag.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); previewing = idx; previewLine(idx); } });
});
document.addEventListener('click', (e) => {
  if (previewing === null || e.target.closest('.line-tags')) return;
  previewing = null;
  endPreviewLine();
});

const decks = {
  win: [['car', 'gizmo', 'snack'], ['box', 'gizmo', 'kate'], ['snack', 'gizmo', 'car'], ['kate', 'gizmo', 'box'], ['car', 'gizmo', 'snack']],
  expand: [['car', 'billy', 'snack'], ['box', 'wild', 'kate'], ['snack', 'billy', 'car'], ['kate', 'box', 'box'], ['car', 'snack', 'billy']],
  showdown: [['stripe', 'car', 'snack'], ['box', 'kate', 'blender'], ['snack', 'stripe', 'car'], ['kate', 'blender', 'box'], ['car', 'snack', 'stripe']],
  free: [['portal', 'car', 'snack'], ['box', 'kate', 'blender'], ['snack', 'portal', 'car'], ['kate', 'blender', 'box'], ['car', 'snack', 'portal']],
  hold: [['clock', 'car', 'clock'], ['box', 'clock', 'blender'], ['snack', 'kate', 'clock'], ['clock', 'blender', 'box'], ['car', 'clock', 'snack']],
  chaos: [['rules', 'car', 'snack'], ['box', 'kate', 'blender'], ['snack', 'rules', 'car'], ['kate', 'blender', 'box'], ['car', 'snack', 'rules']],
};
const BONUS_LIST = [
  { id: 'showdown', name: 'Department Store Showdown' },
  { id: 'free',     name: 'Chinatown Portal Free Spins' },
  { id: 'hold',     name: 'After Midnight Hold & Spin' },
  { id: 'chaos',    name: 'Clamp Tower Chaos Pick' },
];
function bonusGrid(key) {
  return decks[key].map((c) => c.slice());
}
function nextBonusTestGrid() {
  const cycle = BONUS_LIST.map((b) => b.id);
  const key = cycle[state.bonusIdx % cycle.length];
  state.bonusIdx = (state.bonusIdx + 1) % cycle.length;
  return bonusGrid(key);
}
function takeForcedGrid() {
  if (!state.forceBonus) return null;
  const key = state.forceBonus;
  state.forceBonus = null;
  return bonusGrid(key);
}
function startChosenBonus(key) {
  if (state.spinning || state.inBonus || state.free > 0) { toast('Wait for this spin to finish, then pick a bonus.'); return; }
  if (autoSpin.running) autoSpin.stop();
  if (state.bonusTest) toggleBonusTestMode(false);
  state.assist = true;
  state.forceBonus = key;
  spin();
}

const pickSlot = document.getElementById('pick-bonus-slot');
if (pickSlot) pickSlot.outerHTML = pickBonusHTML(BONUS_LIST);
initPlayMenus();

const autoSpin = createAutoSpin({
  canSpin: () => !state.spinning && !state.inBonus && state.free === 0,
  spin: () => { if (!state.spinning && !state.inBonus && state.free === 0) pressSpin(); },
  getCredits: () => bank.get(),
  totalBet,
  toast,
});

const autoTestBtn = document.getElementById('auto-test-btn');
function syncTestButtons() {
  const on = state.bonusTest;
  for (const b of [autoTestBtn, $('.test-mode-btn')]) {
    if (!b) continue;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? 'Stop Test' : 'Auto Test';
  }
}
const autoTest = (() => {
  let timer = 0;
  return {
    afterSpin(hadWin) {
      clearTimeout(timer);
      if (!state.bonusTest) return;
      timer = setTimeout(() => { if (state.bonusTest && !state.spinning && !state.inBonus) spin(); }, hadWin ? 2400 : 1600);
    },
    stop() { clearTimeout(timer); timer = 0; },
  };
})();
function toggleBonusTestMode(force) {
  state.bonusTest = typeof force === 'boolean' ? force : !state.bonusTest;
  syncTestButtons();
  if (state.bonusTest) {
    if (autoSpin.running) autoSpin.stop();
    state.bonusIdx = 0;
    state.assist = true;
    toggleDrawer(false);
    toast('Auto Test ON: cycling through all 4 Gremlins bonuses.', 'good');
    if (!state.spinning && !state.inBonus) setTimeout(() => { if (state.bonusTest && !state.spinning && !state.inBonus) spin(); }, 300);
  } else {
    autoTest.stop();
    if (!state.forceBonus) state.assist = false;
    toast('Auto Test OFF: back to manual play.');
  }
}
autoTestBtn?.addEventListener('click', (e) => { e.stopPropagation(); sfx('click'); toggleBonusTestMode(); });
document.querySelector('.top-tools')?.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  handlePlayAct(el.dataset.act, el, { startBonus: startChosenBonus, autoSpin, sfx });
});

syncTestButtons();

root.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  if (act === 'spin') pressSpin();
  if (act === 'drawer') { sfx('click'); toggleDrawer(); }
  if (act === 'test-mode') { sfx('click'); toggleBonusTestMode(); }
  if (handlePlayAct(act, e.target.closest('[data-act]'), { startBonus: startChosenBonus, autoSpin, sfx })) return;
  if ((act === 'minus' || act === 'plus') && !state.spinning && !state.inBonus && !autoSpin.running) {
    state.betIdx = Math.max(0, Math.min(BETS.length - 1, state.betIdx + (act === 'plus' ? 1 : -1)));
    sfx('chip'); syncBet();
  }
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') {
    const tag = document.activeElement?.tagName;
    if ((tag === 'BUTTON' || tag === 'A') && e.code === 'Enter') return;
    e.preventDefault();
    pressSpin();
  }
});

window.__gremlins = { spin, pressSpin, state, meterState, toggleDrawer, previewLine, toggleBonusTestMode, startChosenBonus, autoSpin, decks, stageVideo, paintExpanded };
if (decks[demo]) setTimeout(() => spin(decks[demo].map((c) => c.slice())), 500);
