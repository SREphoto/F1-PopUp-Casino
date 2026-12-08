// Care Bears: Care-a-Lot Kingdom — Dual-Screen Video Cabinet (v2)
// Upper deck: one blessed <video> + <canvas> frame-hold loop swapper (direct HTTPS, zero blob: URLs).
// Lower deck: 3x5 reels with full-column Stomach-Power Bear wild videos and 4 in-cabinet bonus rounds.
import {
  LINES, PAY, BETS, NLINES, grid as makeGrid, evaluate, starOrder, scatterTeaseFrom,
  applyMeter, FREE_SPINS, FREE_RETRIGGER, FREE_MULT, STAR_SPINS, PICKS, PICK_LABELS, PICK_BEAMS, BONUS_CAP, METER_CAP,
  expandGrid, baseExpandCols, freeExpandCols, COL_BEARS,
  heartPrize, HS_RESPINS, HS_LAND_P, JACKPOTS, chargeTiles, scoreCharge, CHARGE_PICKS, CHARGE_MAX_MULT,
} from './carebears-math.mjs?v=6';

import {
  pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin,
} from '../../js/play-controls.mjs';

import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';

const ASSET_V = '2'; // bump with re-encoded clips so phones drop stale cached media
const art = (file) => new URL(`../../assets/carebears/${file}`, import.meta.url).href;
const media = (file) => new URL(`../../assets/carebears/${file}?v=${ASSET_V}`, import.meta.url).href;
const ART = {
  shake: art('share-shake.webp'),
  goodluck: art('goodluck.webp'),
  funshine: art('funshine.webp'),
  grumpy: art('grumpy.webp'),
  cheer: art('cheer.webp'),
  tenderheart: art('tenderheart.webp'),
  share: art('share.webp'),
  bedtime: art('bedtime.webp'),
  lovealot: art('lovealot.webp'),
  wild: art('rainbow-wild.webp'),
  castle: art('cloud-castle.webp'),
  car: art('cloud-mobile.webp'),
  heart: art('care-heart.webp'),
  meterFrame: art('heart-meter-frame.webp'),
  topper: media('cabinet-topper.webp'),
  star: {
    off: art('star-off.webp'),
    red: art('star-red.webp'),
    yellow: art('star-yellow.webp'),
    green: art('star-green.webp'),
  },
};
const MEDIA = {
  loops: ['stage-loop-1', 'stage-loop-2', 'stage-loop-3', 'stage-loop-4'].map((k) => media(`${k}.mp4`)),
  loopPoster: media('stage-loop-1.webp'),
  blast: media('stage-stare-blast.mp4'),
  blastPoster: media('stage-stare-blast.webp'),
  col: Object.fromEntries(COL_BEARS.map((k) => [k, media(`col-${k}.mp4`)])),
  colPoster: Object.fromEntries(COL_BEARS.map((k) => [k, media(`col-${k}.webp`)])),
};
const NAME = {
  shake: 'Share Shake',
  goodluck: 'Good Luck Bear',
  funshine: 'Funshine Bear',
  grumpy: 'Grumpy Bear',
  cheer: 'Cheer Bear',
  tenderheart: 'Tenderheart Bear',
  share: 'Share Bear',
  bedtime: 'Bedtime Bear',
  lovealot: 'Love-a-Lot Bear',
  wild: 'Rainbow Heart Wild',
  castle: 'Care-a-Lot Castle',
  car: 'Cloud-Mobile',
  star: 'Wishing Star',
  heart: 'Care Heart',
};
const COL_META = {
  tenderheart: { color: '#ff3352', short: 'RUBY HEART' },
  cheer: { color: '#ff6ec7', short: 'RAINBOW' },
  grumpy: { color: '#44a8ff', short: 'CLOUD SPARKS' },
  funshine: { color: '#ffd93d', short: 'SUNBURST' },
};
const LINE_COLORS = ['#ff4fa8', '#44e5ff', '#ffd93d', '#2bff8c', '#ff8c42', '#b97aff', '#ff5470', '#7bd8ff', '#f4ff5c', '#ffa3f4'];
const METER_KEY = 'carebears.meters.v2';
const METERS_META = [
  { key: 'green', cls: 'meter-green' },
  { key: 'yellow', cls: 'meter-yellow' },
  { key: 'red', cls: 'meter-red' },
];
const SPECIALS = new Set(['castle', 'car', 'star', 'heart']);
const BEAM_COLORS = ['#ff6ec7', '#ff3352', '#ffd93d', '#44a8ff', '#2bff8c', '#b97aff'];

// ---------- Audio Synth ----------
let ctxAudio = null;
let muted = false;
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
    case 'click': tone(920, 0.05, { vol: 0.05 }); break;
    case 'chip': tone(2100, 0.04, { type: 'sine', vol: 0.05 }); tone(2800, 0.05, { type: 'sine', vol: 0.04, at: 0.03 }); break;
    case 'spin': [330, 440, 554, 659].forEach((f, i) => tone(f, 0.08, { type: 'sine', vol: 0.04, at: i * 0.04 })); break;
    case 'tick': tone(1480, 0.022, { vol: 0.03 }); break;
    case 'stop': tone(180, 0.08, { type: 'triangle', vol: 0.06 }); break;
    case 'star': tone(880, 0.16, { type: 'sine', vol: 0.07, slide: 220 }); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { vol: 0.08, at: i * 0.07 })); break;
    case 'big': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, { vol: 0.08, at: i * 0.08 })); break;
    case 'bonus': [440, 554, 659, 880, 1108, 1318].forEach((f, i) => tone(f, 0.22, { type: 'sine', vol: 0.08, at: i * 0.07 })); break;
    case 'tease': [440, 523, 622, 740, 880].forEach((f, i) => tone(f, 0.14, { type: 'sawtooth', vol: 0.03, at: i * 0.14, slide: 80 })); break;
    case 'go': tone(1320, 0.3, { type: 'triangle', vol: 0.07 }); break;
    case 'lose': tone(280, 0.22, { vol: 0.06, slide: -100 }); break;
    case 'beam': tone(660, 0.32, { type: 'sine', vol: 0.06, slide: 900 }); tone(1320, 0.22, { type: 'triangle', vol: 0.035, at: 0.06, slide: 600 }); break;
    case 'chime': [1047, 1319, 1568].forEach((f, i) => tone(f, 0.2, { type: 'sine', vol: 0.06, at: i * 0.05 })); break;
    case 'lock': tone(523, 0.12, { type: 'square', vol: 0.035 }); tone(1046, 0.22, { type: 'sine', vol: 0.06, at: 0.05 }); break;
    case 'stare': [392, 523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.3, { type: 'sine', vol: 0.06, at: i * 0.06 })); break;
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

document.getElementById('mute-btn').addEventListener('click', (e) => {
  muted = !muted;
  e.currentTarget.textContent = muted ? '🔇' : '🔊';
  e.currentTarget.classList.toggle('off', muted);
});

(function stardust() {
  const cv = document.getElementById('stardust');
  const g = cv.getContext('2d');
  let w, h, dots = [];
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = innerWidth * dpr; h = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    const n = Math.round((innerWidth * innerHeight) / 5600);
    dots = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 1.4 + 0.4) * dpr,
      p: Math.random() * Math.PI * 2, s: 0.6 + Math.random() * 2.0,
      c: Math.random() < 0.4 ? '255,140,210' : Math.random() < 0.5 ? '255,224,110' : '115,235,255',
    }));
  };
  resize(); addEventListener('resize', resize);
  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    for (const d of dots) {
      const a = 0.22 + 0.78 * Math.pow(Math.max(0, Math.sin(d.p + t * 0.001 * d.s)), 6);
      g.fillStyle = `rgba(${d.c},${a.toFixed(3)})`;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill();
    }
    if (!document.hidden) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// ---------- Perceived-Persistence Trio Heart Meters ----------
function visualMeterPct(charges) {
  const c = Math.max(0, charges);
  if (c === 0) return 22;
  if (c === 1) return 44;
  if (c === 2) return 64;
  if (c === 3) return 80;
  if (c === 4) return 89;
  return Math.min(99, 91 + Math.min(8, (c - 4) * 1.35));
}
function loadMeters() {
  try {
    const s = JSON.parse(localStorage.getItem(METER_KEY) || '');
    if (s && s.v === 1 && Array.isArray(s.tanks) && s.tanks.length === 3) {
      return { charge: Math.min(METER_CAP - 1, s.charge | 0), tanks: s.tanks.map((t) => Math.max(0, t | 0)) };
    }
  } catch { /* fresh */ }
  return { charge: 8, tanks: [3, 4, 3] };
}
function saveMeters(m) {
  try { localStorage.setItem(METER_KEY, JSON.stringify({ v: 1, charge: m.charge, tanks: m.tanks })); } catch { /* noop */ }
}

// ---------- Mount Care Bears Dual-Screen Cabinet ----------
const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
const state = {
  betIdx: 3, spinning: false, grid: makeGrid('base'), free: 0, freeTotal: 0, freeWon: 0, freeBet: 0,
  mode: 'base', bonusTest: false, bonusIdx: 0, forceBonus: null, assist: false, sticky: null, expanded: {}, inBonus: false,
};
const meterState = loadMeters();
const locks = [0, 1, 2, 3, 4].map(() => [false, false, false]);
let lineTimer = 0;
let lastEval = null;
let lastMult = 1;
const lineBet = () => BETS[state.betIdx];
const totalBet = () => lineBet() * NLINES;

const ptOrder = ['wild', 'tenderheart', 'cheer', 'grumpy', 'funshine', 'goodluck', 'shake'];
const ptRowsHTML = ptOrder.map((k) => `<div class="pt-row"><img src="${ART[k]}" alt=""><span>${NAME[k]}</span><b>${PAY[k][2] || '—'}</b><b>${PAY[k][3] || '—'}</b><b>${PAY[k][4]}</b><b>${PAY[k][5]}</b></div>`).join('');
const railHTML = (from, to, side) => `<div class="line-tags ${side}" role="group" aria-label="Paylines ${from + 1}–${to}">${LINES.slice(from, to).map((_, k) => {
  const i = from + k;
  return `<span data-line="${i}" style="--c:${LINE_COLORS[i]}" role="button" tabindex="0" aria-label="Preview payline ${i + 1}" title="Tap or hover to preview payline ${i + 1}">${i + 1}</span>`;
}).join('')}</div>`;

root.innerHTML = `
  <div class="cabinet">
    <div class="cab-topper">
      <img class="topper-img" src="${ART.topper}" alt="" draggable="false">
      <div class="topper-lights" aria-hidden="true">${'<i></i>'.repeat(22)}</div>
      <div class="topper-ribbon"><span>Care-a-Lot Kingdom</span></div>
    </div>
    <div class="cab-video-stage upper-video" aria-label="Care-a-Lot animated stage">
      <div class="uv-idle"><canvas class="uv-hold" aria-hidden="true"></canvas></div>
      <div class="uv-flare" aria-hidden="true"></div>
      <div class="uv-vignette" aria-hidden="true"></div>
      <button class="uv-play-pill" type="button" hidden aria-label="Play the Care-a-Lot stage video">▶ PLAY STAGE</button>
      <div class="bonus-strip" hidden><span class="bs-kicker"></span><b class="bs-title"></b><span class="bs-stats"></span></div>
    </div>
    <div class="cab-body">
      <div class="cab-pillar cab-pillar-l" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
      <div class="cab-stage">
        <div class="meters-wrap" aria-label="Care Heart Meters"></div>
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
        <div class="msg-box"><div class="msg">10 PAYLINES · CASTLES, WISHING STARS, CLOUD-MOBILES &amp; CARE HEARTS TRIGGER 4 BONUSES</div></div>
        <div class="spin-well">
          <button class="spin-btn" type="button" data-act="spin" aria-label="Spin to win"><span>Spin to Win</span></button>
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
        <span>CARE-A-LOT · 10 PAYLINES · PAYTABLE DRAWER</span>
        <em class="drawer-chevron">▾</em>
      </button>
      <i class="cab-grille" aria-hidden="true"></i>
    </div>
    <div class="pt-drawer" id="pt-drawer" aria-hidden="true">
      <div class="pt-drawer-inner">
        <div class="pt-drawer-head">
          <div>
            <span class="kicker">Pull-Down Drawer</span>
            <h3>Care-a-Lot Paytable</h3>
          </div>
          <button class="pill-btn" type="button" data-act="drawer">Close ▴</button>
        </div>
        <p class="pt-drawer-note">Wins pay left to right (line bet × multiplier). Tap or hover the colored numbers beside the reels (1–5 left, 6–10 right) to preview a payline. A Rainbow Heart Wild on reels 2–4 expands into a full-column animated Stomach-Power Bear wild!</p>
        <div class="pt-head"><span></span><span>Symbol</span><b>×2</b><b>×3</b><b>×4</b><b>×5</b></div>
        ${ptRowsHTML}
        <div class="pt-scatters-grid">
          <div class="pt-scatter"><img src="${ART.car}" alt=""><div><b>1 · 3+ Cloud-Mobiles</b><br>Care Bear Stare Rainbow Charge: tap 5 of 8 bears to blast belly beams into the Rainbow Prism (up to ×5).</div></div>
          <div class="pt-scatter"><img src="${ART.castle}" alt=""><div><b>2 · 3+ Cloud Castles</b><br>8 / 12 / 15 Free Spins at ×2 pay. Belly beams expand 1–2 reels into animated bear wilds every spin. +5 retrigger.</div></div>
          <div class="pt-scatter"><img src="${ART.star.yellow}" alt=""><div><b>3 · 3 Wishing Stars</b><br>Pick a bear for 10 Belly-Power Sticky Spins — every landing locks in place.</div></div>
          <div class="pt-scatter"><img src="${ART.heart}" alt=""><div><b>4 · Winged Care Hearts</b><br>Fill the heart meters for Care Heart Overdrive Hold &amp; Spin: MINI 25× · MINOR 50× · MAJOR 150× · GRAND 500× line bet.</div></div>
        </div>
        <div class="pt-test-bar">
          <div class="pt-test-copy">
            <b>Auto Test</b>
            <span>Hands-free tour of all 4 bonuses: Rainbow Charge → Castle Free Spins → Wishing Star Sticky Spins → Heart Overdrive Hold &amp; Spin.</span>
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

function srcFor(sym, lamp = 'yellow') {
  if (sym === 'star') return ART.star[lamp] || ART.star.off;
  return ART[sym];
}
function cellHTML(sym, lamp = 'yellow', extra = '') {
  return `<div class="cell ${extra}" data-s="${sym}"><img src="${srcFor(sym, lamp)}" alt="${NAME[sym]}" draggable="false"></div>`;
}
function paint() {
  const plan = starOrder(state.grid);
  strips.forEach((st, i) => {
    st.innerHTML = state.grid[i].map((s) => cellHTML(s, s === 'star' ? (plan.color[i] || 'yellow') : 'yellow')).join('');
    st.style.transform = 'translate3d(0,0,0)';
  });
}
function paintMeters() {
  const items = METERS_META.map((m, idx) => {
    const pct = visualMeterPct(meterState.tanks[idx]);
    const hot = pct >= 85 ? 'hot' : '';
    return `<div class="meter-unit ${m.cls} ${hot}" data-m="${idx}">
      <img class="meter-frame-img" src="${ART.meterFrame}" alt="" draggable="false">
      <div class="meter-glass">
        <div class="meter-fill" style="width:${pct}%"></div>
        <div class="meter-ticks">${'<i></i>'.repeat(9)}</div>
      </div>
    </div>`;
  }).join('');
  $('.meters-wrap').innerHTML = `<div class="meter-card">
    <div class="meters-trio">${items}</div>
    <div class="meter-tagline">CHARGE HEARTS TO WIN BONUS</div>
  </div>`;
}
function paintLocks() {
  const layer = $('.lock-layer');
  const items = [];
  for (let r = 0; r < 5; r++) {
    for (let row = 0; row < 3; row++) {
      if (locks[r][row]) items.push(`<i style="--i:${r};--j:${row};--lc:${PICK_BEAMS[state.sticky]?.color || '#ffe88a'}"><img src="${ART[state.sticky]}" alt=""></i>`);
    }
  }
  layer.innerHTML = items.join('');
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
      <rect x="-40" y="-13" width="80" height="26" rx="13" fill="#060c2c" stroke="${c}" stroke-width="2"/>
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
        <rect x="-34" y="-13" width="68" height="26" rx="13" fill="#060c2c" stroke="${c}" stroke-width="2"/>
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
  const colors = ['#ff4fa8', '#ffd93d', '#2bff8c', '#44e5ff', '#fff4c2'];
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
function flyHeart(from, colIdx = 1) {
  const img = from.querySelector('img');
  if (!img) return;
  const a = img.getBoundingClientRect();
  const targetIdx = colIdx <= 1 ? 0 : colIdx === 2 ? 1 : 2;
  const unit = root.querySelectorAll('.meter-unit')[targetIdx] || root.querySelector('.meter-unit');
  if (!unit) return;
  const dest = unit.getBoundingClientRect();
  const ghost = img.cloneNode();
  ghost.className = 'pole-ghost';
  ghost.style.left = a.left + 'px'; ghost.style.top = a.top + 'px';
  document.body.appendChild(ghost);
  ghost.animate([
    { transform: 'translate(0,0) scale(1.15)' },
    { transform: `translate(${(dest.left + dest.width / 2) - a.left - 24}px, ${(dest.top + dest.height / 2) - a.top - 24}px) scale(.38)` },
  ], { duration: 620, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).finished.then(() => {
    ghost.remove();
    unit.classList.remove('surge'); void unit.offsetWidth; unit.classList.add('surge');
    const card = $('.meter-card');
    if (card) { card.classList.remove('surge'); void card.offsetWidth; card.classList.add('surge'); }
  });
}

// ---------- Pure 60fps requestAnimationFrame Physical Reel Engine ----------
function spinReel(i, col, dur, starColors) {
  const st = strips[i];
  const reel = st.parentElement;
  const h = (reel.clientHeight || 270) / 3;
  const fast = reel.classList.contains('will-tease');
  const prevCol = (state.grid?.[i]?.length === 3) ? state.grid[i] : col;
  const n = Math.round((16 + i * 5) * (fast ? 2.2 : 1));
  const filler = Array.from({ length: n }, () => makeGrid(state.mode)[i][0]);
  const seq = [...col, ...filler, ...prevCol];

  st.innerHTML = seq.map((s, idx) => {
    const isFinal = idx < 3;
    const lamp = s === 'star' ? (isFinal ? (starColors[i] || 'yellow') : 'off') : 'yellow';
    return cellHTML(s, lamp, s === 'star' && isFinal ? 'lamp-off' : '');
  }).join('');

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
        st.innerHTML = col.map((s) => cellHTML(s, s === 'star' ? (starColors[i] || 'yellow') : 'yellow')).join('');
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
            if (sym === 'star') sfx('star');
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

paint(); paintMeters(); syncBet();

// ---------- Polite sequential media preloader (warms the HTTP cache only; elements stream the real URL) ----------
const preloadedMedia = new Set();
const mediaPreloader = (() => {
  const queue = [...MEDIA.loops.slice(1), MEDIA.blast, ...COL_BEARS.map((k) => MEDIA.col[k])];
  let started = false, done = 0;
  async function run() {
    for (const url of queue) {
      try {
        const res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) throw new Error(String(res.status));
        await res.arrayBuffer();
        preloadedMedia.add(url);
      } catch { /* the element will just stream it */ }
      done++;
    }
  }
  return {
    start(delay = 600) { if (started) return; started = true; setTimeout(run, delay); },
    get done() { return done; },
    get queue() { return queue.slice(); },
  };
})();

// ---------- Upper Video Deck: ONE persistent <video> + <canvas> frame-hold over src swaps ----------
const stageVideo = (() => {
  const wrap = upperEl.querySelector('.uv-idle');
  const hold = wrap.querySelector('.uv-hold');
  const pill = upperEl.querySelector('.uv-play-pill');
  const MIN_SEGMENT_S = 11; // each 6s seamless loop plays twice, then rotates
  const v = document.createElement('video');
  v.className = 'uv-vid';
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto';
  for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'autoplay', 'disablepictureinpicture']) v.setAttribute(a, '');
  v.poster = MEDIA.loopPoster;
  v.src = MEDIA.loops[0];
  hold.after(v);

  let idx = 0, passes = 0, needPasses = 1, lastT = 0, swaps = 0;
  let mode = 'idle', playPending = false, swapping = false, live = false, lastError = '';

  const markLive = () => {
    pill.hidden = true;
    if (!live) {
      live = true;
      upperEl.classList.add('video-live');
      v.removeAttribute('poster');
      mediaPreloader.start(600);
    }
  };
  function play() {
    if (playPending) return;
    playPending = true;
    let p;
    try { p = v.play(); } catch (e) { playPending = false; lastError = e?.name || 'Error'; return; }
    if (p && p.then) {
      p.then(() => { playPending = false; lastError = ''; markLive(); }, (e) => {
        playPending = false; lastError = e?.name || 'Error';
        if (v.paused) pill.hidden = false;
      });
    } else playPending = false;
  }
  function setupPasses() {
    passes = 0; lastT = 0;
    if (mode === 'bonus') { v.loop = true; return; }
    needPasses = Math.max(1, Math.ceil(MIN_SEGMENT_S / (v.duration || 6)));
    v.loop = needPasses > 1;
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
    swapping = true;
    if (paintHold()) hold.classList.add('on');
    swaps++;
    v.src = url;
    play();
  }
  function next() {
    if (swapping) return;
    if (mode === 'bonus') { swapTo(MEDIA.blast); return; }
    idx = (idx + 1) % MEDIA.loops.length;
    swapTo(MEDIA.loops[idx]);
  }
  const releaseHold = () => {
    if (!swapping) return;
    const done = () => { swapping = false; hold.classList.remove('on'); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => setTimeout(done, 60));
    setTimeout(done, 220);
  };
  v.addEventListener('loadedmetadata', setupPasses);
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
  upperEl.addEventListener('click', () => { if (v.paused) { v.muted = true; play(); } });
  setTimeout(() => { if (v.paused || v.currentTime < 0.05) pill.hidden = false; }, 1600);
  play();

  return {
    setBonus(on) {
      const want = on ? 'bonus' : 'idle';
      if (want === mode) return;
      mode = want;
      upperEl.classList.toggle('bonus-on', on);
      swapping = false;
      if (on) swapTo(MEDIA.blast);
      else { idx = (idx + 1) % MEDIA.loops.length; swapTo(MEDIA.loops[idx]); }
    },
    unlock() { if (v.ended && !swapping) next(); else if (v.paused && !playPending) play(); },
    get video() { return v; },
    get index() { return idx; },
    get mode() { return mode; },
    get swaps() { return swaps; },
    get lastError() { return lastError; },
  };
})();

// ---------- Full-column Stomach-Power Bear wild videos (pool of persistent, tap-unlocked elements) ----------
const colPool = (() => {
  const pool = document.createElement('div');
  pool.className = 'col-vid-pool';
  pool.setAttribute('aria-hidden', 'true');
  $('.reels').appendChild(pool);
  const vids = {};
  const makeVid = (k) => {
    const v = document.createElement('video');
    v.className = 'exp-vid';
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture', 'loop']) v.setAttribute(a, '');
    v.dataset.bear = k;
    return v;
  };
  const ensureSrc = (v) => { if (!v.dataset.url) { v.dataset.url = MEDIA.col[v.dataset.bear]; v.preload = 'auto'; v.src = v.dataset.url; } };
  for (const k of COL_BEARS) { vids[k] = makeVid(k); pool.appendChild(vids[k]); }
  const inUse = (v) => v.parentElement !== pool;
  let blessed = false;
  return {
    // Synchronously inside the SPIN tap — never touches the upper stage video.
    primeForSpin(bears) {
      const list = blessed ? [...new Set(bears)] : COL_BEARS;
      for (const k of list) {
        const v = vids[k];
        if (!v || inUse(v)) continue;
        ensureSrc(v);
        v.muted = true;
        const p = v.play();
        if (p && p.then) p.then(() => { if (!inUse(v) && !bears.includes(k)) v.pause(); }, () => {});
      }
      blessed = true;
    },
    take(k) {
      const v = vids[k];
      if (inUse(v)) { const extra = makeVid(k); extra.dataset.extra = '1'; ensureSrc(extra); return extra; }
      ensureSrc(v);
      return v;
    },
    release(v) {
      if (!v) return;
      v.pause();
      if (v.dataset.extra) { v.removeAttribute('src'); v.load(); v.remove(); return; }
      pool.appendChild(v);
    },
    unlock() { root.querySelectorAll('.exp-col video').forEach((v) => { if (v.paused) v.play().catch(() => {}); }); },
    get videos() { return vids; },
  };
})();

function unlockMedia() { stageVideo.unlock(); colPool.unlock(); }
addEventListener('click', unlockMedia, { capture: true, passive: true });

// Expanded columns: { [col]: { bear, mult } }
function paintExpanded() {
  const layer = $('.expand-layer');
  const want = state.expanded;
  layer.querySelectorAll('.exp-col').forEach((el) => {
    const info = want[el.dataset.col];
    if (!info || info.bear !== el.dataset.bear) { colPool.release(el.querySelector('video')); el.remove(); }
  });
  for (const c of Object.keys(want)) {
    const info = want[c];
    if (layer.querySelector(`.exp-col[data-col="${c}"]`)) continue;
    const meta = COL_META[info.bear];
    const el = document.createElement('div');
    el.className = `exp-col exp-${info.bear}`;
    el.dataset.col = c; el.dataset.bear = info.bear;
    el.style.setProperty('--c', c);
    el.style.setProperty('--ec', meta.color);
    el.innerHTML = `<img class="exp-fallback" src="${MEDIA.colPoster[info.bear]}" alt="" draggable="false">
      <div class="exp-frame"></div>
      <div class="exp-flare"></div>
      <div class="exp-badge"><b>WILD${info.mult > 1 ? ` ×${info.mult}` : ''}</b><span>${meta.short}</span></div>`;
    const v = colPool.take(info.bear);
    v.setAttribute('aria-label', `${meta.short} stomach-power full-column wild`);
    layer.appendChild(el);
    el.insertBefore(v, el.querySelector('.exp-frame'));
    const markOn = () => { if (v.parentElement === el) el.classList.add('vid-on'); };
    if (!v.paused && v.readyState >= 2) markOn();
    v.addEventListener('playing', markOn, { once: true });
    v.addEventListener('timeupdate', markOn, { once: true });
    try { v.currentTime = 0; } catch { /* not loaded yet */ }
    const p = v.play();
    if (p && p.catch) p.catch(() => { /* poster stays visible */ });
  }
}
function clearExpanded() { state.expanded = {}; paintExpanded(); }

// ---------- Stomach-power beam FX ----------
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
// A beam from the upper video deck down onto a target element (reel column or Hold & Spin slot).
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
// Beam from a source element to a target element (both inside the cabinet).
function elementBeam(fromEl, toEl, color, { fromY = 0.62, ms = 620, width = 9 } = {}) {
  const s = relRect(fromEl), t = relRect(toEl);
  const x0 = s.x + s.w / 2, y0 = s.y + s.h * fromY;
  const x1 = t.x + t.w / 2, y1 = t.y + t.h / 2;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI - 90;
  const b = document.createElement('div');
  b.className = 'sky-beam belly-beam';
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
function bellyWave(c, r, color) {
  const probe = cellAt(c, r);
  probe.classList.add('belly-wave');
  probe.style.setProperty('--wc', color);
  sparkle(probe, color, 14);
  setTimeout(() => probe.remove(), 1100);
}

// ---------- Upper-deck bonus ribbon ----------
function bonusStrip(on, { kicker = '', title = '', stats = '' } = {}) {
  const s = upperEl.querySelector('.bonus-strip');
  if (!on) { s.hidden = true; return; }
  s.hidden = false;
  s.querySelector('.bs-kicker').textContent = kicker;
  s.querySelector('.bs-title').textContent = title;
  s.querySelector('.bs-stats').textContent = stats;
}
function setStripStats(stats) { upperEl.querySelector('.bs-stats').textContent = stats; }
function enterBonus(cls, strip) {
  state.inBonus = true;
  document.body.classList.add('bonus-mode', cls);
  stageVideo.setBonus(true);
  bonusStrip(true, strip);
}
function exitBonus(cls) {
  state.inBonus = false;
  document.body.classList.remove('bonus-mode', cls);
  bonusStrip(false);
  stageVideo.setBonus(false);
}

// ---------- Spin waiter (RESPIN / CONTINUE prompts inside the cabinet) ----------
let spinWaiter = null;
function waitForSpin({ label = 'Respin', autoMs = 0 } = {}) {
  return new Promise((resolve) => {
    let t = 0;
    const done = () => { clearTimeout(t); spinWaiter = null; spinBtn.querySelector('span').textContent = 'Spin to Win'; spinBtn.disabled = true; resolve(); };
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

// In-cabinet result card on the reel glass (auto-dismiss; tap to skip).
function resultCard({ kicker, title, value, sub = '', theme = 'rainbow', ms = 2600 }) {
  return new Promise((resolve) => {
    bonusLayer.hidden = false;
    bonusLayer.className = `bonus-layer bl-result theme-${theme}`;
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
  if (betMult >= 100) banner(`CARE BEAR EPIC · ${fmt(amount)}`, 'epic', 3200);
  else if (betMult >= 35) banner(`RAINBOW MEGA · ${fmt(amount)}`, 'mega', 2500);
  else if (betMult >= 12) banner(`BIG WIN · ${fmt(amount)}`, 'big', 1900);
  else if (betMult >= 3.5) banner(`NICE WIN · +${fmt(amount)}`, 'big', 1300);
  if (betMult >= 12) sfx('big'); else sfx('win');
  await rollup(amount);
}

// ======================================================================================
// BONUS 1 — Care Bear Stare Rainbow Charge (3+ Cloud-Mobiles)
// ======================================================================================
const SQUAD = [
  { key: 'tenderheart', name: 'Tenderheart', color: '#ff3352' },
  { key: 'cheer', name: 'Cheer', color: '#ff6ec7' },
  { key: 'grumpy', name: 'Grumpy', color: '#44a8ff' },
  { key: 'funshine', name: 'Funshine', color: '#ffd93d' },
  { key: 'goodluck', name: 'Good Luck', color: '#2bff8c' },
  { key: 'share', name: 'Share', color: '#b97aff' },
  { key: 'bedtime', name: 'Bedtime', color: '#44e5ff' },
  { key: 'lovealot', name: 'Love-a-Lot', color: '#ff4fa8' },
];
async function rainbowChargeBonus() {
  const base = totalBet();
  const tiles = chargeTiles();
  enterBonus('charge-mode', { kicker: 'BONUS 1 · 3 CLOUD-MOBILES', title: 'CARE BEAR STARE RAINBOW CHARGE', stats: `PICKS LEFT ${CHARGE_PICKS} · PRISM ×1` });
  sfx('bonus');
  banner('RAINBOW CHARGE!', 'epic', 1300);
  await sleep(1300);
  msg.textContent = 'TAP 5 CARE BEARS · BELLY BEAMS CHARGE THE RAINBOW PRISM UP TO ×5!';
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer bl-charge';
  bonusLayer.innerHTML = `
    <div class="bl-head"><span class="bl-kicker">Care Bear Stare · Rainbow Charge</span><span class="bl-picks">PICKS LEFT <b>${CHARGE_PICKS}</b></span></div>
    <div class="prism" aria-label="Rainbow Prism Multiplier Meter">
      <div class="prism-gem"><b class="prism-mult">×1</b></div>
      <div class="prism-steps">${[1, 2, 3, 4, 5].map((m) => `<span data-m="${m}" class="${m === 1 ? 'lit' : ''}">×${m}</span>`).join('')}</div>
    </div>
    <div class="charge-grid">${SQUAD.map((b, i) => `
      <button type="button" class="cbear" data-i="${i}" style="--bc:${b.color}">
        <span class="cbear-art"><img src="${ART[b.key]}" alt="${b.name} Bear" draggable="false"><i class="belly-glow"></i></span>
        <span class="cbear-name">${b.name}</span>
        <span class="cbear-prize"></span>
      </button>`).join('')}</div>
    <div class="bl-foot"><span>CREDITS <b class="cf-credits">0</b></span><span>×<b class="cf-mult">1</b></span><span>= <b class="cf-total">0</b></span></div>`;
  requestAnimationFrame(() => bonusLayer.classList.add('show'));
  const btns = [...bonusLayer.querySelectorAll('.cbear')];
  const prismGem = bonusLayer.querySelector('.prism-gem');
  const picked = [];
  let order = 0;
  const update = () => {
    const s = scoreCharge(picked);
    bonusLayer.querySelector('.prism-mult').textContent = `×${s.mult}`;
    bonusLayer.querySelectorAll('.prism-steps span').forEach((el) => el.classList.toggle('lit', Number(el.dataset.m) <= s.mult));
    bonusLayer.querySelector('.bl-picks b').textContent = Math.max(s.credits > 0 ? 0 : 1, CHARGE_PICKS - picked.length);
    bonusLayer.querySelector('.cf-credits').textContent = fmt(s.credits * base);
    bonusLayer.querySelector('.cf-mult').textContent = s.mult;
    bonusLayer.querySelector('.cf-total').textContent = fmt(s.credits * s.mult * base);
    setStripStats(`PICKS LEFT ${Math.max(0, CHARGE_PICKS - picked.length)} · PRISM ×${s.mult}`);
    return s;
  };
  await new Promise((resolve) => {
    let busy = false, finished = false, autoT = 0;
    const tap = async (btn) => {
      if (busy || finished || btn.classList.contains('fired')) return;
      busy = true;
      const i = Number(btn.dataset.i);
      const tile = tiles[order++];
      picked.push(tile);
      btn.classList.add('fired');
      const b = SQUAD[i];
      sfx('beam');
      await elementBeam(btn.querySelector('.cbear-art'), prismGem, b.color, { fromY: 0.68, ms: 560, width: 10 });
      sparkle(prismGem, b.color, 18);
      prismGem.style.setProperty('--pc', b.color);
      prismGem.classList.remove('charge'); void prismGem.offsetWidth; prismGem.classList.add('charge');
      const label = tile.kind === 'credit' ? `+${fmt(tile.v * base)}` : '+1 PRISM';
      btn.querySelector('.cbear-prize').textContent = label;
      btn.classList.add(tile.kind === 'credit' ? 'won-credit' : 'won-mult');
      floatText(prismGem, label, tile.kind === 'credit' ? '#fff6d6' : b.color);
      sfx('chime');
      const s = update();
      busy = false;
      if ((picked.length >= CHARGE_PICKS || s.mult >= CHARGE_MAX_MULT) && s.credits > 0) {
        finished = true;
        clearInterval(autoT);
        if (s.mult >= CHARGE_MAX_MULT) banner('PRISM OVERCHARGE ×5!', 'epic', 1400);
        setTimeout(resolve, 700);
      }
    };
    btns.forEach((btn) => btn.addEventListener('click', () => tap(btn)));
    const auto = () => {
      if (!state.bonusTest || finished || busy) return;
      const left = btns.filter((x) => !x.classList.contains('fired'));
      if (left.length) tap(left[Math.floor(Math.random() * left.length)]);
    };
    autoT = setInterval(auto, 420);
    if (demo === 'car') window.__careBearsChargeTap = () => auto();
  });
  // Full Care Bear Stare: every bear fires in sync
  const s = scoreCharge(picked);
  const win = Math.round(s.credits * s.mult * base);
  sfx('stare');
  bonusLayer.classList.add('stare');
  btns.forEach((btn, i) => setTimeout(() => elementBeam(btn.querySelector('.cbear-art'), prismGem, SQUAD[i].color, { fromY: 0.68, ms: 900, width: 12 }), i * 70));
  upperFlare('#ffffff');
  await sleep(1100);
  bonusLayer.classList.remove('show');
  await sleep(260);
  bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer';
  bank.add(win);
  burst(s.mult * 6);
  const rp = rollup(win);
  await resultCard({ kicker: 'Full Care Bear Stare!', title: s.mult >= CHARGE_MAX_MULT ? 'PRISM OVERCHARGED ×5' : `Rainbow Prism ×${s.mult}`, value: fmt(win), sub: `${fmt(s.credits * base)} credits × ${s.mult} prism multiplier` });
  await rp;
  winN.textContent = fmt(win);
  msg.textContent = `RAINBOW CHARGE PAID ${fmt(win)} CREDITS!`;
  exitBonus('charge-mode');
}

// ======================================================================================
// BONUS 2 — Cloud Castle Free Spins + Belly-Power Wild Beams (3+ Cloud Castles)
// ======================================================================================
function updateFs() {
  const n = state.freeTotal - state.free + (state.spinning ? 0 : 1);
  setStripStats(`SPIN ${Math.min(state.freeTotal, Math.max(1, n))} / ${state.freeTotal} · WINS ×${FREE_MULT} · WON ${fmt(state.freeWon)}`);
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
  enterBonus('free-mode', { kicker: 'BONUS 2 · CLOUD CASTLE FREE SPINS', title: `${add} FREE SPINS · ALL WINS ×${FREE_MULT}`, stats: '' });
  updateFs();
  banner(`${add} FREE SPINS · BELLY BEAMS!`, 'epic', 1700);
  msg.textContent = `CLOUD CASTLE FREE SPINS · BELLY BEAMS EXPAND 1–2 REELS INTO ANIMATED BEAR WILDS EVERY SPIN!`;
  await sleep(1800);
}
async function endFree() {
  const won = state.freeWon;
  state.freeTotal = 0; state.free = 0;
  clearExpanded();
  await resultCard({ kicker: 'Cloud Castle Free Spins Complete', title: 'Belly-Power Total', value: fmt(won), sub: `All wins paid ×${FREE_MULT}` });
  winN.textContent = fmt(won);
  msg.textContent = `FREE SPINS PAID ${fmt(won)} CREDITS!`;
  exitBonus('free-mode');
}

// ======================================================================================
// BONUS 3 — Wishing Star Belly-Power Sticky Spins (3 Wishing Stars)
// ======================================================================================
async function wishingStarBonus(triggerBet) {
  enterBonus('star-mode', { kicker: 'BONUS 3 · 3 WISHING STARS', title: 'WISHING STAR BELLY-POWER STICKY SPINS', stats: 'CHOOSE YOUR CARE BEAR' });
  sfx('bonus');
  banner('WISHING STAR STICKY SPINS!', 'epic', 1300);
  await sleep(1300);
  msg.textContent = 'PICK A CARE BEAR · EVERY LANDING LOCKS WITH A BELLY-POWER WAVE!';
  const keys = Object.keys(PICKS);
  const order = ['tenderheart', 'cheer', 'grumpy', 'funshine', 'goodluck'].filter((k) => keys.includes(k));
  const pickSym = await new Promise((resolve) => {
    bonusLayer.hidden = false;
    bonusLayer.className = 'bonus-layer bl-picker';
    bonusLayer.innerHTML = `<div class="bl-head"><span class="bl-kicker">Wishing Star · Choose your bear</span><span class="bl-picks">${state.bonusTest ? 5 : STAR_SPINS} STICKY SPINS</span></div>
      <div class="picker-row">${order.map((k) => `<button type="button" class="pbear" data-p="${k}" style="--bc:${PICK_BEAMS[k].color}">
        <span class="cbear-art"><img src="${ART[k]}" alt="${NAME[k]}" draggable="false"><i class="belly-glow"></i></span>
        <b>${NAME[k].replace(' Bear', '')}</b><em>${PICK_BEAMS[k].beam}</em><small>${PICK_LABELS[k].split(': ')[1] || ''}</small></button>`).join('')}</div>`;
    requestAnimationFrame(() => bonusLayer.classList.add('show'));
    let done = false;
    const choose = (k) => {
      if (done) return; done = true;
      const btn = bonusLayer.querySelector(`.pbear[data-p="${k}"]`);
      btn?.classList.add('chosen');
      sfx('chime');
      if (btn) sparkle(btn, PICK_BEAMS[k].color, 20);
      setTimeout(() => {
        bonusLayer.classList.remove('show');
        setTimeout(() => { bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer'; resolve(k); }, 260);
      }, 650);
    };
    bonusLayer.querySelectorAll('.pbear').forEach((b) => b.addEventListener('click', () => choose(b.dataset.p)));
    if (state.bonusTest) setTimeout(() => choose(order[Math.floor(Math.random() * order.length)]), 900);
  });
  state.sticky = pickSym;
  const beam = PICK_BEAMS[pickSym];
  locks.forEach((c) => c.fill(false));
  const spinsN = state.bonusTest ? 5 : STAR_SPINS;
  const cap = BONUS_CAP * triggerBet * NLINES;
  let won = 0;
  bonusStrip(true, { kicker: 'BONUS 3 · WISHING STAR STICKY SPINS', title: `${NAME[pickSym].toUpperCase()} · ${beam.beam.toUpperCase()}`, stats: '' });
  for (let n = 1; n <= spinsN; n++) {
    clearWins();
    const lockedCount = locks.flat().filter(Boolean).length;
    setStripStats(`STICKY SPIN ${n} / ${spinsN} · LOCKED ${lockedCount} · WON ${fmt(won)}`);
    msg.textContent = `STICKY SPIN ${n} OF ${spinsN} · ${NAME[pickSym].toUpperCase()} LOCKS WITH A ${beam.beam.toUpperCase()}!`;
    paintLocks();
    const g = makeGrid('bonus', Math.random, pickSym);
    for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) {
      if (!locks[r][row] && Math.random() < PICKS[pickSym] * (state.bonusTest ? 1.8 : 1)) g[r][row] = pickSym;
    }
    const fresh = [];
    for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (!locks[r][row] && g[r][row] === pickSym) fresh.push([r, row]);
    state.mode = 'bonus';
    await Promise.all(g.map((col, i) => spinReel(i, col, 640 + i * 85, {})));
    for (const [r, row] of fresh) {
      locks[r][row] = true;
      bellyWave(r, row, beam.color);
      sfx('lock');
      paintLocks();
      await sleep(240);
    }
    for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (locks[r][row]) g[r][row] = pickSym;
    state.grid = g;
    const ev = evaluate(g);
    const pay = Math.max(0, Math.min(Math.round(ev.lineBets * triggerBet), cap - won));
    if (pay > 0) { won += pay; bank.add(pay); winN.textContent = fmt(won); showWins(ev); sfx('win'); }
    setStripStats(`STICKY SPIN ${n} / ${spinsN} · LOCKED ${locks.flat().filter(Boolean).length} · WON ${fmt(won)}`);
    if (n < spinsN) await waitForSpin({ label: 'Next Spin', autoMs: pay > 0 ? 1500 : 900 });
  }
  await sleep(700);
  clearWins();
  locks.forEach((c) => c.fill(false));
  paintLocks();
  state.mode = 'base';
  await resultCard({ kicker: 'Wishing Star Sticky Spins Complete', title: `${NAME[pickSym]} · ${beam.beam}`, value: fmt(won), sub: `${spinsN} belly-power sticky spins` });
  winN.textContent = fmt(won);
  msg.textContent = `WISHING STAR STICKY SPINS PAID ${fmt(won)} CREDITS!`;
  exitBonus('star-mode');
}

// ======================================================================================
// BONUS 4 — Care Heart Overdrive Hold & Spin (Heart meters full)
// ======================================================================================
const HEART_TONES = ['#2bff8c', '#ffd93d', '#ff3352', '#ff6ec7', '#44a8ff', '#b97aff'];
function heartLabel(p, lb) {
  if (p.kind === 'jp') return { top: p.name, val: fmt(p.x * lb) };
  return { top: `${p.x}×`, val: fmt(p.x * lb * NLINES) };
}
async function heartOverdrive() {
  const lb = lineBet();
  const cells = Array(15).fill(null); // index = col * 3 + row
  enterBonus('hs-mode', { kicker: 'BONUS 4 · HEART METERS FULL', title: 'CARE HEART OVERDRIVE HOLD & SPIN', stats: '' });
  sfx('bonus');
  banner('CARE HEART OVERDRIVE!', 'epic', 1500);
  await sleep(1400);
  clearWins(); clearExpanded();
  hsLayer.hidden = false;
  hsLayer.innerHTML = Array.from({ length: 15 }, (_, i) => {
    const c = Math.floor(i / 3), r = i % 3;
    return `<div class="hs-slot" data-i="${i}" style="--i:${c};--j:${r}"><span class="hs-cloud"></span></div>`;
  }).join('') + `<div class="hs-jackpots">${Object.entries(JACKPOTS).map(([k, v]) => `<span class="jp-${k.toLowerCase()}"><em>${k}</em><b>${fmt(v * lb)}</b></span>`).join('')}</div>`;
  $('.reels').classList.add('hs-on');
  const slots = [...hsLayer.querySelectorAll('.hs-slot')];
  const pot = () => cells.reduce((a, p) => a + (p ? (p.kind === 'jp' ? p.x * lb : p.x * lb * NLINES) : 0), 0);
  let respins = HS_RESPINS;
  const status = () => {
    const locked = cells.filter(Boolean).length;
    const t = `RESPINS LEFT: ${respins} · LOCKED HEARTS: ${locked} · BONUS POT: ${fmt(pot())}`;
    msg.textContent = t;
    setStripStats(t);
  };
  const lockHeart = async (i, prize, beam = true) => {
    cells[i] = prize;
    const slot = slots[i];
    const color = prize.kind === 'jp' ? '#fff6d6' : HEART_TONES[i % HEART_TONES.length];
    if (beam) await skyBeam(slot, color, 620);
    const lab = heartLabel(prize, lb);
    slot.className = `hs-slot locked ${prize.kind === 'jp' ? `jp jp-${prize.name.toLowerCase()}` : ''}`;
    slot.style.setProperty('--hc', color);
    slot.innerHTML = `<img src="${ART.heart}" alt="Care Heart" draggable="false"><b class="hs-top">${lab.top}</b><b class="hs-val">${lab.val}</b>`;
    sparkle(slot, color, 12);
    sfx('lock');
    status();
  };
  const start = 4 + (Math.random() < 0.5 ? 1 : 0);
  const free = () => cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  for (let k = 0; k < start; k++) {
    const f = free();
    await lockHeart(f[Math.floor(Math.random() * f.length)], heartPrize(), k === 0);
    await sleep(180);
  }
  status();
  while (respins > 0 && free().length) {
    await waitForSpin({ label: 'Respin', autoMs: 1300 });
    const empties = free();
    empties.forEach((i) => slots[i].classList.add('rolling'));
    sfx('spin');
    await sleep(720);
    empties.forEach((i) => slots[i].classList.remove('rolling'));
    const p = state.bonusTest ? HS_LAND_P * 2.2 : HS_LAND_P;
    const landed = empties.filter(() => Math.random() < p);
    for (const i of landed) { await lockHeart(i, heartPrize()); await sleep(120); }
    respins = landed.length ? HS_RESPINS : respins - 1;
    if (landed.length) { banner('RESPINS RESET TO 3!', 'big', 900); sfx('chime'); }
    else sfx('stop');
    status();
  }
  const full = free().length === 0;
  let total = pot();
  if (full) total += JACKPOTS.GRAND * lb;
  total = Math.round(total);
  sfx('stare');
  upperFlare('#ffffff');
  slots.forEach((s, i) => setTimeout(() => s.classList.add('cashout'), i * 60));
  await sleep(1100);
  bank.add(total);
  burst(total / totalBet());
  const rp = rollup(total);
  await resultCard({ kicker: full ? 'All 15 Care Hearts!' : 'Care Heart Overdrive Complete', title: full ? 'GRAND RAINBOW OVERDRIVE' : 'Care Bear Stare Celebration', value: fmt(total), sub: `${cells.filter(Boolean).length} locked Care Hearts${full ? ` + GRAND ${fmt(JACKPOTS.GRAND * lb)}` : ''}`, theme: 'hearts', ms: 3000 });
  await rp;
  winN.textContent = fmt(total);
  hsLayer.hidden = true; hsLayer.innerHTML = '';
  $('.reels').classList.remove('hs-on');
  paint();
  msg.textContent = `HEART OVERDRIVE PAID ${fmt(total)} CREDITS!`;
  exitBonus('hs-mode');
}

// ======================================================================================
// Main spin choreography
// ======================================================================================
function pickBear() { return COL_BEARS[Math.floor(Math.random() * COL_BEARS.length)]; }
async function spin(forced) {
  if (state.spinning || state.inBonus && state.free === 0) return;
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
  msg.textContent = isFree ? 'BELLY BEAMS CHARGING · ALL WINS ×2!' : 'SPINNING THE CLOUD REELS…';

  // Decide the whole outcome synchronously (still inside the tap) so column videos can be primed.
  const raw = forced || takeForcedGrid() || (state.bonusTest && !isFree ? nextBonusTestGrid() : makeGrid(state.mode));
  let plan = { cols: [], surge: false };
  if (isFree) plan = { cols: freeExpandCols(), surge: false };
  else plan = baseExpandCols(raw);
  const bears = plan.cols.map(() => pickBear());
  colPool.primeForSpin(bears);
  clearExpanded();
  sfx('spin');

  const sp = starOrder(raw);
  const castleHold = scatterTeaseFrom(raw, 'castle');
  const carHold = scatterTeaseFrom(raw, 'car');
  const stops = raw.map((_, i) => 1020 + 280 * i);
  const teaseAt = sp.teaseFrom ?? castleHold ?? carHold;
  if (teaseAt != null && !state.bonusTest) {
    for (let i = teaseAt + 1; i < 5; i++) {
      strips[i].parentElement.classList.add('will-tease');
      stops[i] = stops[teaseAt] + 1250 * (i - teaseAt);
    }
    setTimeout(() => { sfx('tease'); for (let i = teaseAt + 1; i < 5; i++) strips[i].parentElement.classList.add('tease'); }, stops[teaseAt]);
  }
  await Promise.all(raw.map((col, i) => spinReel(i, col, stops[i], sp.color)));
  state.grid = raw;
  const sc = evaluate(raw);

  // Expanding full-column Stomach-Power Bear wilds
  let g = raw;
  if (plan.cols.length) {
    if (plan.surge) { banner('STOMACH POWER SURGE!', 'mega', 1100); await sleep(500); }
    const reelsEls = [...root.querySelectorAll('.reel')];
    for (let k = 0; k < plan.cols.length; k++) {
      const c = plan.cols[k];
      await skyBeam(reelsEls[c], COL_META[bears[k]].color, 760);
      state.expanded[c] = { bear: bears[k], mult: isFree ? FREE_MULT : 1 };
      paintExpanded();
      sfx('chime');
      sparkle(reelsEls[c], COL_META[bears[k]].color, 22);
      await sleep(260);
    }
    g = expandGrid(raw, plan.cols);
  }
  const ev = evaluate(g);
  const mult = isFree ? FREE_MULT : 1;
  const lb = isFree ? state.freeBet : lineBet();
  const amount = Math.round(ev.lineBets * lb * mult);
  if (amount > 0) {
    bank.add(amount);
    if (isFree) state.freeWon += amount;
    msg.textContent = `${ev.wins.length} WINNING LINE${ev.wins.length > 1 ? 'S' : ''} PAID ${fmt(amount)} CREDITS!`;
    await presentWin(ev, amount, mult);
  } else {
    msg.textContent = isFree ? 'FREE SPINS KEEP GOING — SPINNING NEXT!' : 'NO LINE THIS SPIN · CHARGE CARE HEARTS FOR OVERDRIVE!';
  }

  // Winged Care Hearts charge the meters
  const hearts = [...root.querySelectorAll('.cell[data-s="heart"]')];
  if (hearts.length) {
    hearts.forEach((cell) => {
      const colIdx = Number(cell.parentElement?.dataset.r || 1);
      const mIdx = colIdx <= 1 ? 0 : colIdx === 2 ? 1 : 2;
      meterState.tanks[mIdx] += 1;
      flyHeart(cell, colIdx);
    });
    sfx('chip');
    await sleep(700);
  }
  const fills = applyMeter(meterState, sc.heart);
  if (fills > 0) meterState.tanks = [2, 2, 2];
  saveMeters(meterState); paintMeters();

  if (isFree) { state.free--; updateFs(); }
  state.spinning = false;
  if (sc.car >= 3 && !isFree) await rainbowChargeBonus();
  if (sc.castle >= 3) await triggerFree(sc.castle, isFree);
  if (sc.star >= 3 && !isFree) await wishingStarBonus(lineBet());
  for (let f = 0; f < fills; f++) await heartOverdrive();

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
  win: [['cheer', 'tenderheart', 'shake'], ['grumpy', 'tenderheart', 'funshine'], ['shake', 'tenderheart', 'goodluck'], ['funshine', 'tenderheart', 'cheer'], ['goodluck', 'tenderheart', 'shake']],
  expand: [['cheer', 'tenderheart', 'shake'], ['grumpy', 'wild', 'funshine'], ['shake', 'tenderheart', 'goodluck'], ['funshine', 'grumpy', 'cheer'], ['goodluck', 'shake', 'tenderheart']],
  car: [['car', 'cheer', 'shake'], ['grumpy', 'car', 'funshine'], ['shake', 'goodluck', 'car'], ['tenderheart', 'cheer', 'grumpy'], ['funshine', 'shake', 'goodluck']],
  castle: [['castle', 'cheer', 'shake'], ['grumpy', 'castle', 'funshine'], ['shake', 'goodluck', 'castle'], ['tenderheart', 'cheer', 'grumpy'], ['funshine', 'shake', 'goodluck']],
  star: [['star', 'cheer', 'shake'], ['grumpy', 'star', 'funshine'], ['shake', 'goodluck', 'star'], ['tenderheart', 'cheer', 'grumpy'], ['funshine', 'shake', 'goodluck']],
  meter: [['heart', 'cheer', 'shake'], ['grumpy', 'funshine', 'goodluck'], ['tenderheart', 'shake', 'cheer'], ['shake', 'grumpy', 'funshine'], ['goodluck', 'cheer', 'shake']],
};
const BONUS_LIST = [
  { id: 'car', name: 'Rainbow Charge' },
  { id: 'castle', name: 'Cloud Castle Free Spins' },
  { id: 'star', name: 'Wishing Star Sticky Spins' },
  { id: 'meter', name: 'Heart Overdrive Hold & Spin' },
];
function bonusGrid(key) {
  if (key === 'meter') { meterState.charge = METER_CAP - 1; meterState.tanks = [7, 8, 7]; paintMeters(); }
  return decks[key];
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

// ---------- Auto Test: hands-free tour of all 4 bonuses ----------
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
    toast('Auto Test ON — Rainbow Charge → Castle Free Spins → Wishing Stars → Heart Overdrive, hands-free!', 'good');
    if (!state.spinning && !state.inBonus) setTimeout(() => { if (state.bonusTest && !state.spinning && !state.inBonus) spin(); }, 300);
  } else {
    autoTest.stop();
    if (!state.forceBonus) state.assist = false;
    toast('Auto Test OFF — back to normal manual play.');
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

window.__careBearsSlots = { spin, pressSpin, state, meterState, toggleDrawer, previewLine, toggleBonusTestMode, startChosenBonus, autoSpin, decks, stageVideo, colPool, mediaPreloader, preloadedMedia, paintExpanded };
if (decks[demo]) setTimeout(() => spin(decks[demo]), 500);
