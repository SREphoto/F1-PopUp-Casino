// Mushroom Hollow (Bay 08): Dual-Screen Video Cabinet
// Original characters: Elder Bramble, Primrose, Boulder, Grumbles, Quill, Jinx, Wizard Grimwold and Marmalade the cat.
// Upper deck: one persistent <video> + <canvas> frame-hold loop swapper (direct URLs, never blob:).
// Lower deck: 3x5 reels, full-column character wild videos, 4 in-cabinet bonus rounds (no pop-up modals).
// ART NOTE: character and symbol art is Samuel's own (../../assets/smurfs/). Hiding spots, farmer and stork tiles are original generated art in the same style.
// Column wilds show the tall portrait (tall-<name>.webp) as a still. To add an animated clip, drop in col-<name>.mp4
// (320x576 H.264) and add the name to COL_CLIPS below, then bump ASSET_V.
import {
  LINES, PAY, BETS, NLINES, grid as makeGrid, evaluate, scatterTeaseFrom, isScatter,
  expandGrid, colMults, baseExpandPlan, COL_CHARS, COL_MULT, applyMeter, METER_CAP,
  ESCAPE_STAGES, escapeStage, escapeStep, escapeTotal, GATE_MULT,
  FREE_SPINS, FREE_RETRIGGER, freeSpinStep, CAULDRON_LADDER, CAULDRON_STEP, FREE_CAP,
  HS_TRIGGER, HS_RESPINS, HS_LAND_P, JACKPOTS, berryPrize, landCell, hsTotal, basketCells,
  presentTiles, scorePresents, megaMult,
} from './smurfs-math.mjs?v=3';

import {
  pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin,
} from '../../js/play-controls.mjs';

import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';

const ASSET_V = '3'; // bump when re-encoding clips or swapping art so phones drop stale cached media
const art = (file) => new URL(`../../assets/smurfs/${file}?v=${ASSET_V}`, import.meta.url).href;
const media = art;
// Characters that have an animated column clip (assets/smurfs/col-<name>.mp4). Empty = all column wilds use still portraits.
const COL_CLIPS = [];
const hasClip = (k) => COL_CLIPS.includes(k);
const ART = {
  elder: art('elder.webp'), girl: art('girl.webp'), strong: art('strong.webp'), grumpy: art('grumpy.webp'),
  clever: art('clever.webp'), jokester: art('jokester.webp'),
  house: art('house.webp'), pie: art('pie.webp'), leaf: art('leaf.webp'), capflute: art('cap-flute.webp'),
  wild: art('crown-wild.webp'), moon: art('moon.webp'), basket: art('basket.webp'), gift: art('gift.webp'), wizard: art('wizard-cat.webp'),
  baker: art('helper-baker.webp'), farmer: art('helper-farmer.webp'), stork: art('helper-stork.webp'),
  'hide-oak': art('hide-oak.webp'), 'hide-toadstool': art('hide-toadstool.webp'), 'hide-bush': art('hide-bush.webp'),
  'hide-well': art('hide-well.webp'), 'hide-barrow': art('hide-barrow.webp'),
  topper: art('cabinet-topper.webp'),
  berry: art('berry-emblem.webp'), present: art('gift-alt.webp'), cauldron: art('cauldron-gold.webp'),
  hostWizard: art('tall-wizard-cat.webp'), hostPotion: art('tall-potion.webp'), hostBaker: art('tall-baker.webp'), hostJinx: art('tall-jokester.webp'),
  tubeL: art('elixir-cap-l.webp'), tubeGlass: art('elixir-glass.webp'), tubeR: art('elixir-cap-r.webp'),
};
const MEDIA = {
  loops: [1, 2, 3, 4, 5].map((n) => media(`stage-loop-${n}.mp4`)),
  loopPoster: media('stage-loop-1.webp'),
  bonus: media('stage-bonus.mp4'),
  hovel: media('stage-loop-4.mp4'),
  col: Object.fromEntries(COL_CHARS.filter(hasClip).map((k) => [k, media(`col-${k}.mp4`)])),
  colPoster: Object.fromEntries(COL_CHARS.map((k) => [k, art(`tall-${k}.webp`)])),
};
const NAME = {
  elder: 'Elder Bramble', girl: 'Primrose', strong: 'Boulder', grumpy: 'Grumbles', clever: 'Quill',
  house: 'Mushroom House', pie: 'Berry Pie', leaf: 'Sorrel Leaf', capflute: 'Cap & Flute',
  wild: 'Moonberry Crown Wild', moon: 'Blue Moon', basket: 'Berry Basket', gift: "Jinx's Gift", wizard: 'Grimwold & Marmalade',
};
const COL_META = {
  elder: { color: '#ff4a5a', short: 'ELDER BRAMBLE' },
  girl: { color: '#ffe08a', short: 'PRIMROSE' },
  strong: { color: '#5cf07a', short: 'BOULDER' },
  clever: { color: '#4ad8ff', short: 'QUILL' },
};
const LINE_COLORS = ['#ff4a5a', '#4ad8ff', '#ffd34a', '#5cf07a', '#ff8c42', '#b97aff', '#ff5ab0', '#7bd8ff', '#f4ff5c', '#ffa3f4'];
const METER_KEY = 'smurfs.elixir.v1';
const SPECIALS = new Set(['wizard', 'moon', 'basket', 'gift']);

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
      c: Math.random() < 0.4 ? '140,190,255' : Math.random() < 0.5 ? '255,224,110' : '200,255,190',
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

// ---------- Elixir tube (perceived persistence) ----------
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
  return Math.round(18 + 80 * Math.sqrt(k)); // fills fast early, slows near the top
}

// ---------- Mount Mushroom Hollow Dual-Screen Cabinet ----------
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

const ptOrder = ['wild', 'elder', 'girl', 'strong', 'grumpy', 'clever', 'house', 'pie', 'leaf', 'capflute'];
const ptRowsHTML = ptOrder.map((k) => `<div class="pt-row"><img src="${ART[k]}" alt=""><span>${NAME[k]}</span><b>${PAY[k][2] || '-'}</b><b>${PAY[k][3] || '-'}</b><b>${PAY[k][4]}</b><b>${PAY[k][5]}</b></div>`).join('');
const railHTML = (from, to, side) => `<div class="line-tags ${side}" role="group" aria-label="Paylines ${from + 1} to ${to}">${LINES.slice(from, to).map((_, k) => {
  const i = from + k;
  return `<span data-line="${i}" style="--c:${LINE_COLORS[i]}" role="button" tabindex="0" aria-label="Preview payline ${i + 1}" title="Tap or hover to preview payline ${i + 1}">${i + 1}</span>`;
}).join('')}</div>`;

root.innerHTML = `
  <div class="cabinet">
    <div class="cab-topper">
      <img class="topper-img" src="${ART.topper}" alt="Mushroom Hollow" draggable="false">
      <div class="topper-lights" aria-hidden="true">${'<i></i>'.repeat(22)}</div>
    </div>
    <div class="cab-video-stage upper-video" aria-label="Mushroom Hollow animated village stage">
      <div class="uv-idle"><canvas class="uv-hold" aria-hidden="true"></canvas></div>
      <div class="uv-flare" aria-hidden="true"></div>
      <div class="uv-vignette" aria-hidden="true"></div>
      <button class="uv-play-pill" type="button" hidden aria-label="Play the village stage video">▶ PLAY STAGE</button>
      <div class="uv-host" hidden aria-hidden="true"><img alt="" draggable="false"><span></span></div>
      <div class="bonus-strip" hidden><span class="bs-kicker"></span><b class="bs-title"></b><span class="bs-stats"></span></div>
    </div>
    <div class="cab-body">
      <div class="cab-pillar cab-pillar-l" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
      <div class="cab-stage">
        <div class="meters-wrap" aria-label="Berry Elixir Tube"></div>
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
        <div class="msg-box"><div class="msg">10 PAYLINES · WIZARDS, BLUE MOONS, BERRY BASKETS &amp; GIFTS TRIGGER 4 BONUSES</div></div>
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
        <span>MUSHROOM HOLLOW · 10 PAYLINES · PAYTABLE DRAWER</span>
        <em class="drawer-chevron">▾</em>
      </button>
      <i class="cab-grille" aria-hidden="true"></i>
    </div>
    <div class="pt-drawer" id="pt-drawer" aria-hidden="true">
      <div class="pt-drawer-inner">
        <div class="pt-drawer-head">
          <div>
            <span class="kicker">Pull-Down Drawer</span>
            <h3>Mushroom Hollow Paytable</h3>
          </div>
          <button class="pill-btn" type="button" data-act="drawer">Close ▴</button>
        </div>
        <p class="pt-drawer-note">Wins pay left to right (line bet × multiplier). Tap or hover the colored numbers beside the reels (1 to 5 left, 6 to 10 right) to preview a payline. A Moonberry Crown Wild on reels 2 to 4 expands into a full-column character wild: Elder Bramble ×3, Primrose, Boulder or Quill ×2 (combined up to ×8).</p>
        <div class="pt-head"><span></span><span>Symbol</span><b>×2</b><b>×3</b><b>×4</b><b>×5</b></div>
        ${ptRowsHTML}
        <div class="pt-scatters-grid">
          <div class="pt-scatter"><img src="${ART.wizard}" alt=""><div><b>1 · 3+ Wizard &amp; Cat</b><br>Grimwold's Cage Escape: pick a hiding spot through 3 forest stages. Safe spots free villagers, Jinx's gift booms add +1×, Marmalade's pounce ends it unless Tumble trips the wizard. Escape the gate for ×${GATE_MULT}.</div></div>
          <div class="pt-scatter"><img src="${ART.moon}" alt=""><div><b>2 · 3+ Blue Moons</b><br>Potion Lab Free Spins: ${FREE_SPINS[3]} / ${FREE_SPINS[4]} / ${FREE_SPINS[5]} spins. Elder Bramble's potions turn low symbols wild, Primrose sticks as a wild for 2 spins and fills the cauldron (×${CAULDRON_LADDER.join(' → ×')}), and together they cast a wild beam. +${FREE_RETRIGGER} retrigger.</div></div>
          <div class="pt-scatter"><img src="${ART.basket}" alt=""><div><b>3 · ${HS_TRIGGER}+ Berry Baskets</b><br>Berry Harvest Hold &amp; Spin on the reels: ${HS_RESPINS} respins that reset, Crumb collects neighbors, Sprout boosts every berry, the stork drops mystery prizes. MINI ${JACKPOTS.MINI}× · MINOR ${JACKPOTS.MINOR}× · MAJOR ${JACKPOTS.MAJOR}× · GRAND ${JACKPOTS.GRAND}× total bet for a full board.</div></div>
          <div class="pt-scatter"><img src="${ART.gift}" alt=""><div><b>4 · 3 Gifts on reels 1, 3, 5</b><br>Jinx's Exploding Present Pick (also when the Berry Elixir tube fills): open 12 presents for coins and multipliers until the second boom, then the Mega Present multiplies it all.</div></div>
        </div>
        <div class="pt-test-bar">
          <div class="pt-test-copy">
            <b>Auto Test</b>
            <span>Hands-free tour of all 4 bonuses: Cage Escape, Potion Lab Free Spins, Berry Harvest, Present Pick.</span>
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

function cellHTML(sym, _lamp = '', extra = '') {
  return `<div class="cell ${extra}" data-s="${sym}"><img src="${ART[sym]}" alt="${NAME[sym]}" draggable="false"></div>`;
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
    const lv = state.fs.level, drops = state.fs.drops % CAULDRON_STEP;
    wrap.innerHTML = `<div class="meter-card cauldron-card">
      <div class="cauldron-row"><img class="cauldron-icon" src="${ART.cauldron}" alt="" draggable="false"><div class="cauldron-ladder">${CAULDRON_LADDER.map((m, i) => `<span class="${i <= lv ? 'lit' : ''} ${i === lv ? 'now' : ''}">×${m}</span>`).join('')}</div></div>
      <div class="meter-tagline">CAULDRON · ${lv >= CAULDRON_LADDER.length - 1 ? 'MAXED ×8' : `${drops} / ${CAULDRON_STEP} PRIMROSE DROPS TO NEXT LEVEL`}</div>
    </div>`;
    return;
  }
  const pct = visualPct(meterState.charge);
  wrap.innerHTML = `<div class="meter-card elixir-card ${pct >= 88 ? 'hot' : ''}">
    <div class="elixir-tube"><img class="elixir-cap l" src="${ART.tubeL}" alt="" draggable="false"><div class="elixir-glass"><div class="elixir-fill" style="width:${pct}%"></div><div class="meter-ticks">${'<i></i>'.repeat(9)}</div><i class="elixir-glass-img" style="background-image:url('${ART.tubeGlass}')"></i></div><img class="elixir-cap r" src="${ART.tubeR}" alt="" draggable="false"></div>
    <div class="meter-tagline">BASKETS FILL THE ELIXIR · FULL TUBE = PRESENTS</div>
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
function flyToTube(from) {
  const img = from.querySelector('img');
  const tube = root.querySelector('.elixir-glass');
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



// ---------- Polite sequential media preloader (warms the HTTP cache only; elements stream the real URL) ----------
const preloadedMedia = new Set();
const mediaPreloader = (() => {
  const queue = [...MEDIA.loops.slice(1), MEDIA.bonus, ...COL_CHARS.filter(hasClip).map((k) => MEDIA.col[k])];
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
  let bonusUrl = MEDIA.bonus;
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
    if (mode === 'bonus') { swapTo(bonusUrl); return; }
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
    setBonus(on, url = MEDIA.bonus) {
      const want = on ? 'bonus' : 'idle';
      if (want === mode && (!on || url === bonusUrl)) return;
      bonusUrl = url;
      mode = want;
      upperEl.classList.toggle('bonus-on', on);
      swapping = false;
      if (on) swapTo(bonusUrl);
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

// ---------- Full-column character wild videos (pool of persistent, tap-unlocked elements) ----------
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
  for (const k of COL_CHARS.filter(hasClip)) { vids[k] = makeVid(k); pool.appendChild(vids[k]); }
  const inUse = (v) => v.parentElement !== pool;
  let blessed = false;
  return {
    // Synchronously inside the SPIN tap — never touches the upper stage video.
    primeForSpin(bears) {
      const list = (blessed ? [...new Set(bears)] : COL_CHARS).filter(hasClip);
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
      if (!hasClip(k)) return null;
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
    el.className = `exp-col exp-${info.bear}${hasClip(info.bear) ? '' : ' exp-still'}`;
    el.dataset.col = c; el.dataset.bear = info.bear;
    el.style.setProperty('--c', c);
    el.style.setProperty('--ec', meta.color);
    el.innerHTML = `<img class="exp-fallback" src="${MEDIA.colPoster[info.bear]}" alt="" draggable="false">
      <div class="exp-frame"></div>
      <div class="exp-flare"></div>
      <div class="exp-badge"><b>WILD${info.mult > 1 ? ` ×${info.mult}` : ''}</b><span>${meta.short}</span></div>`;
    const v = colPool.take(info.bear);
    if (!v) { layer.appendChild(el); continue; } // still portrait (no clip yet): CSS glow, sparkle and expand effects only
    v.setAttribute('aria-label', `${meta.short} full-column character wild`);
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

// ---------- Magic beam FX ----------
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
const BONUS_HOST = {
  'escape-mode': { img: 'hostWizard', name: 'GRIMWOLD & MARMALADE' },
  'free-mode': { img: 'hostPotion', name: 'POTION LAB' },
  'hs-mode': { img: 'hostBaker', name: 'CRUMB THE BAKER' },
  'present-mode': { img: 'hostJinx', name: 'JINX' },
};
function showHost(cls) {
  const h = upperEl.querySelector('.uv-host');
  const host = cls && BONUS_HOST[cls];
  if (!host) { h.hidden = true; h.classList.remove('in'); return; }
  h.querySelector('img').src = ART[host.img];
  h.querySelector('span').textContent = host.name;
  h.dataset.host = cls;
  h.hidden = false;
  h.classList.remove('in'); void h.offsetWidth; h.classList.add('in');
}
function enterBonus(cls, strip, url) {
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

// ---------- Spin waiter (RESPIN / CONTINUE prompts inside the cabinet) ----------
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
  if (betMult >= 100) banner(`HOLLOW EPIC · ${fmt(amount)}`, 'epic', 3200);
  else if (betMult >= 35) banner(`MOONBERRY MEGA · ${fmt(amount)}`, 'mega', 2500);
  else if (betMult >= 12) banner(`BIG WIN · ${fmt(amount)}`, 'big', 1900);
  else if (betMult >= 3.5) banner(`NICE WIN · +${fmt(amount)}`, 'big', 1300);
  if (betMult >= 12) sfx('big'); else sfx('win');
  await rollup(amount);
}

// ======================================================================================
// BONUS 1: Grimwold's Cage Escape (3+ Wizard & Cat scatters), 3-stage pick-a-path
// ======================================================================================
const RESCUED = ['Quill', 'Boulder', 'Grumbles', 'Jinx', 'Primrose', 'Tumble'];
async function cageEscapeBonus() {
  const base = totalBet();
  enterBonus('escape-mode', { kicker: 'BONUS 1 · 3 WIZARD SCATTERS', title: "GRIMWOLD'S CAGE ESCAPE", stats: 'STAGE 1 / 3' }, MEDIA.hovel);
  sfx('bonus');
  banner("GRIMWOLD'S CAGE ESCAPE!", 'epic', 1300);
  await sleep(1300);
  let s = { credits: 0, mult: 1, freed: 0, over: false, escaped: false, stage: 0 };
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer bl-escape';
  requestAnimationFrame(() => bonusLayer.classList.add('show'));
  const hud = () => `<div class="esc-hud"><span>FREED <b>${s.freed}</b></span><span>CREDITS <b>${fmt(s.credits * base)}</b></span><span>BOOM <b>×${s.mult}</b></span></div>`;
  while (!s.over) {
    const st = ESCAPE_STAGES[s.stage];
    const tiles = escapeStage(s.stage);
    setStripStats(`STAGE ${s.stage + 1} / 3 · ${st.name.toUpperCase()} · FREED ${s.freed} · ×${s.mult}`);
    msg.textContent = `STAGE ${s.stage + 1}: ${st.name.toUpperCase()} · PICK A HIDING SPOT AND DODGE MARMALADE THE CAT!`;
    bonusLayer.innerHTML = `
      <div class="bl-head"><span class="bl-kicker">Cage Escape · Stage ${s.stage + 1} of 3 · ${st.name}</span><span class="bl-picks">${st.spots.length} SPOTS · 1 CAT</span></div>
      <div class="esc-path">${ESCAPE_STAGES.map((x, i) => `<span class="${i < s.stage ? 'done' : i === s.stage ? 'now' : ''}">${x.name}</span>`).join('<i></i>')}<i></i><span class="gate">GATE ×${GATE_MULT}</span></div>
      <div class="esc-grid n${st.spots.length}">${st.spots.map((k, i) => `
        <button type="button" class="esc-spot" data-i="${i}"><span class="esc-art"><img src="${ART[k]}" alt="Hiding spot" draggable="false"></span><span class="esc-res"></span></button>`).join('')}</div>
      ${hud()}`;
    const btns = [...bonusLayer.querySelectorAll('.esc-spot')];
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
    s = escapeStep(s, tile);
    const res = btn.querySelector('.esc-res');
    if (tile.kind === 'safe') {
      res.textContent = `+${fmt(tile.v * base)} · ${RESCUED[prev.freed % RESCUED.length]} freed!`;
      btn.classList.add('safe'); sparkle(btn, '#5cf07a', 18); sfx('chime');
    } else if (tile.kind === 'boom') {
      res.textContent = 'GIFT BOOM! +1×';
      btn.classList.add('boom'); sparkle(btn, '#ffd34a', 26); sfx('beam'); banner("JINX'S GIFT BLOWS UP ON GRIMWOLD! +1×", 'mega', 1300);
    } else {
      res.textContent = s.saved ? 'POUNCE! Tumble trips the wizard!' : 'MARMALADE POUNCES!';
      btn.classList.add('cat'); sfx(s.saved ? 'chime' : 'lose');
      banner(s.saved ? 'LUCKY TRIP! TUMBLE SAVES THE DAY' : 'CAUGHT BY MARMALADE!', s.saved ? 'big' : 'mega', 1300);
    }
    await sleep(650);
    btns.forEach((b, i) => {
      if (i === choice) return;
      const t = tiles[i];
      b.classList.add('reveal', t.kind);
      b.querySelector('.esc-res').textContent = t.kind === 'safe' ? `+${fmt(t.v * base)}` : t.kind === 'boom' ? 'BOOM' : 'CAT';
    });
    const h = bonusLayer.querySelector('.esc-hud'); if (h) h.outerHTML = hud();
    await sleep(state.bonusTest ? 900 : 1500);
  }
  const winBets = escapeTotal(s);
  const win = Math.round(winBets * base);
  bonusLayer.classList.remove('show');
  await sleep(260);
  bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer';
  bank.add(win);
  burst(winBets);
  const rp = rollup(win);
  await resultCard({ kicker: s.escaped ? 'Through the Village Gate!' : 'Cage Escape Complete', title: s.escaped ? `ESCAPED · ×${GATE_MULT} GATE BONUS` : `${s.freed} villagers freed`, value: fmt(win), sub: `${fmt(s.credits * base)} credits × ${s.mult} boom multiplier${s.escaped ? ` × ${GATE_MULT}` : ''}`, theme: 'escape' });
  await rp;
  winN.textContent = fmt(win);
  msg.textContent = `CAGE ESCAPE PAID ${fmt(win)} CREDITS!`;
  exitBonus('escape-mode');
}

// ======================================================================================
// BONUS 2: Blue Moon Potion Lab Free Spins (3+ Blue Moons)
// ======================================================================================
function updateFs() {
  const n = state.freeTotal - state.free + (state.spinning ? 0 : 1);
  const m = state.fs ? CAULDRON_LADDER[state.fs.level] : 1;
  setStripStats(`SPIN ${Math.min(state.freeTotal, Math.max(1, n))} / ${state.freeTotal} · CAULDRON ×${m} · WON ${fmt(state.freeWon)}`);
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
  enterBonus('free-mode', { kicker: 'BONUS 2 · 3 BLUE MOONS', title: `POTION LAB FREE SPINS · ${add} SPINS`, stats: '' });
  paintMeters();
  updateFs();
  banner(`${add} POTION LAB FREE SPINS!`, 'epic', 1700);
  msg.textContent = 'ELDER BRAMBLE TOSSES POTIONS · PRIMROSE STICKS AS A WILD AND FILLS THE CAULDRON!';
  await sleep(1800);
}
function paintSticky() {
  const layer = $('.lock-layer');
  if (!state.fs) { layer.innerHTML = ''; return; }
  layer.innerHTML = [...state.fs.sticky.entries()].map(([k, left]) => {
    const [c, r] = k.split(',').map(Number);
    return `<i class="sticky-girl" style="--i:${c};--j:${r};--lc:#ffe08a"><img src="${ART.girl}" alt="Sticky Primrose wild"><em>WILD · ${left}</em></i>`;
  }).join('');
}
async function endFree() {
  const won = state.freeWon;
  const lv = state.fs ? CAULDRON_LADDER[state.fs.level] : 1;
  state.freeTotal = 0; state.free = 0; state.fs = null;
  paintSticky(); paintMeters();
  await resultCard({ kicker: 'Potion Lab Free Spins Complete', title: `Cauldron reached ×${lv}`, value: fmt(won), sub: 'Potion wilds, sticky Primrose wilds and duo beams' });
  winN.textContent = fmt(won);
  msg.textContent = `FREE SPINS PAID ${fmt(won)} CREDITS!`;
  exitBonus('free-mode');
}
// Runs the potion-lab effects on the reels after the strips stop. Returns the evaluated result.
async function playFreeEffects(step) {
  const reelsEls = [...root.querySelectorAll('.reel')];
  if (step.potion.length) {
    msg.textContent = 'ELDER BRAMBLE TOSSES A POTION!';
    for (const [c, r] of step.potion) {
      const probe = cellAt(c, r);
      await skyBeam(probe, '#4ad8ff', 560);
      setCell(c, r, 'wild', 'cell-land');
      bellyWave(c, r, '#4ad8ff');
      probe.remove();
    }
    sfx('chime');
    await sleep(200);
  }
  for (const [c, r] of step.fresh) {
    bellyWave(c, r, '#ffe08a');
    const probe = cellAt(c, r);
    floatText(probe, '+1 DROP', '#ffe08a');
    setTimeout(() => probe.remove(), 1200);
    sfx('lock');
  }
  if (step.levelUps) {
    paintMeters();
    banner(`CAULDRON ×${step.mult}! +${step.extraSpins} SPINS`, 'epic', 1500);
    state.free += step.extraSpins; state.freeTotal += step.extraSpins;
    await sleep(900);
  }
  if (step.beam.length) {
    banner('DUO BEAM! THE ROW TURNS WILD', 'mega', 1300);
    const first = step.beam[0], last = step.beam[step.beam.length - 1];
    const a = cellAt(first[0], first[1]), b = cellAt(last[0], last[1]);
    await elementBeam(a, b, '#ffe08a', { fromY: 0.5, ms: 760, width: 14 });
    a.remove(); b.remove();
    for (const [c, r] of step.beam) { setCell(c, r, 'wild', 'cell-land'); bellyWave(c, r, '#b97aff'); }
    sfx('stare');
    await sleep(400);
  }
  for (const k of state.fs.sticky.keys()) { const [c, r] = k.split(',').map(Number); setCell(c, r, 'wild'); }
  paintSticky();
  void reelsEls;
}

// ======================================================================================
// BONUS 3: Berry Harvest Hold & Spin (6+ Berry Baskets) on the real reels
// ======================================================================================
const HELPER_ART = { collector: 'baker', booster: 'farmer', mystery: 'stork' };
const HELPER_NAME = { collector: 'CRUMB COLLECTS', booster: 'SPROUT BOOSTS', mystery: 'STORK PARCEL' };
function berryLabel(p, tb) {
  if (p.kind === 'jp') return { top: p.name, val: fmt(p.v * tb) };
  return { top: p.helper ? HELPER_NAME[p.helper] : `${p.v}×`, val: fmt(p.v * tb) };
}
async function berryHarvest(startCells) {
  const tb = totalBet();
  const cells = Array(15).fill(null); // index = col * 3 + row
  enterBonus('hs-mode', { kicker: `BONUS 3 · ${startCells.length} BERRY BASKETS`, title: 'BERRY HARVEST HOLD & SPIN', stats: '' });
  sfx('bonus');
  banner('BERRY HARVEST!', 'epic', 1500);
  await sleep(1400);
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
    const t = `RESPINS ${respins} · BERRIES ${locked} / 15 · HARVEST POT ${fmt(pot())}`;
    msg.textContent = t;
    setStripStats(t);
  };
  const paintSlot = (i) => {
    const prize = cells[i];
    const slot = slots[i];
    const lab = berryLabel(prize, tb);
    const img = prize.helper ? ART[HELPER_ART[prize.helper]] : ART.berry;
    slot.className = `hs-slot locked ${prize.kind === 'jp' ? `jp jp-${prize.name.toLowerCase()}` : ''} ${prize.helper ? `helper h-${prize.helper}` : ''}`;
    slot.innerHTML = `<img class="${prize.helper ? 'hs-helper-img' : 'hs-berry-img'}" src="${img}" alt="${prize.helper ? 'Helper' : 'Moonberry'}" draggable="false"><b class="hs-top">${lab.top}</b><b class="hs-val">${lab.val}</b>`;
  };
  const lockAt = async (i, beam = true) => {
    const { prize, fx } = landCell(cells, i);
    const color = prize.kind === 'jp' ? '#fff6d6' : prize.helper === 'mystery' ? '#cfe6ff' : prize.helper ? '#5cf07a' : '#ff4a5a';
    if (beam) await skyBeam(slots[i], color, 560);
    paintSlot(i);
    slots[i].style.setProperty('--hc', color);
    sparkle(slots[i], color, 12);
    sfx('lock');
    if (prize.helper === 'booster') {
      banner('SPROUT BOOSTS EVERY BERRY +1×', 'big', 1100);
      fx.boosted.forEach((j) => { if (j !== i) { paintSlot(j); sparkle(slots[j], '#5cf07a', 6); } });
    } else if (prize.helper === 'collector') banner(`CRUMB COLLECTS ${fmt(prize.v * tb)}!`, 'big', 1100);
    else if (prize.helper === 'mystery') banner(`STORK PARCEL: ${prize.kind === 'jp' ? prize.name : `${prize.v}×`}!`, 'mega', 1100);
    status();
  };
  // Starting baskets lock where they landed on the reels
  for (const i of startCells) {
    cells[i] = berryPrize();
    paintSlot(i);
    slots[i].style.setProperty('--hc', '#ff4a5a');
    sparkle(slots[i], '#ff4a5a', 10);
    sfx('lock');
    await sleep(160);
  }
  status();
  const free = () => cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  while (respins > 0 && free().length) {
    await waitForSpin({ label: 'Respin', autoMs: 1300 });
    const empties = free();
    empties.forEach((i) => slots[i].classList.add('rolling'));
    sfx('spin');
    await sleep(720);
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
  slots.forEach((s, i) => setTimeout(() => s.classList.add('cashout'), i * 60));
  await sleep(1100);
  bank.add(total);
  burst(totBets);
  const rp = rollup(total);
  await resultCard({ kicker: full ? 'All 15 Berries!' : 'Berry Harvest Complete', title: full ? `GRAND HARVEST ${JACKPOTS.GRAND}×` : 'Harvest Festival', value: fmt(total), sub: `${cells.filter(Boolean).length} berries locked${full ? ` + GRAND ${fmt(JACKPOTS.GRAND * tb)}` : ''}`, theme: 'hearts', ms: 3000 });
  await rp;
  winN.textContent = fmt(total);
  hsLayer.hidden = true; hsLayer.innerHTML = '';
  $('.reels').classList.remove('hs-on');
  paint();
  msg.textContent = `BERRY HARVEST PAID ${fmt(total)} CREDITS!`;
  exitBonus('hs-mode');
}

// ======================================================================================
// BONUS 4: Jinx's Exploding Present Pick (3 gifts on reels 1, 3, 5 or a full elixir tube)
// ======================================================================================
async function presentPick(source) {
  const base = totalBet();
  const tiles = presentTiles();
  enterBonus('present-mode', { kicker: source === 'meter' ? 'BONUS 4 · ELIXIR TUBE FULL' : 'BONUS 4 · 3 GIFTS', title: "JINX'S EXPLODING PRESENT PICK", stats: 'BOOMS 0 / 2' });
  sfx('bonus');
  banner("JINX'S PRESENT PICK!", 'epic', 1300);
  await sleep(1300);
  msg.textContent = 'OPEN PRESENTS FOR COINS AND MULTIPLIERS · THE SECOND BOOM ENDS IT!';
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer bl-presents';
  bonusLayer.innerHTML = `
    <div class="bl-head"><span class="bl-kicker"><img class="jinx-face" src="${ART.jokester}" alt="Jinx"> Jinx's Exploding Presents</span><span class="bl-picks">BOOMS <b class="pp-booms">0</b> / 2</span></div>
    <div class="pp-grid">${tiles.map((_, i) => `<button type="button" class="pp-box" data-i="${i}"><img src="${ART.present}" alt="Present" draggable="false"><span class="pp-res"></span></button>`).join('')}</div>
    <div class="bl-foot"><span>COINS <b class="pp-credits">0</b></span><span>×<b class="pp-mult">1</b></span><span>= <b class="pp-total">0</b></span></div>`;
  requestAnimationFrame(() => bonusLayer.classList.add('show'));
  const btns = [...bonusLayer.querySelectorAll('.pp-box')];
  const picked = [];
  let order = 0;
  const update = () => {
    const sc = scorePresents(picked);
    const raw = picked.filter((t) => t.kind !== 'mult' && t.kind !== 'boom').reduce((a, t) => a + t.v, 0);
    bonusLayer.querySelector('.pp-credits').textContent = fmt(raw * base);
    bonusLayer.querySelector('.pp-mult').textContent = sc.mult;
    bonusLayer.querySelector('.pp-total').textContent = fmt(raw * sc.mult * base);
    bonusLayer.querySelector('.pp-booms').textContent = sc.booms;
    setStripStats(`BOOMS ${sc.booms} / 2 · COINS ${fmt(raw * base)} · ×${sc.mult}`);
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
      const res = btn.querySelector('.pp-res');
      if (t.kind === 'boom') { res.textContent = 'BOOM!'; sparkle(btn, '#ff8c42', 26); sfx('lose'); cabinetEl.classList.remove('shake'); void cabinetEl.offsetWidth; cabinetEl.classList.add('shake'); }
      else if (t.kind === 'mult') { res.textContent = '+1×'; sparkle(btn, '#b97aff', 16); sfx('beam'); }
      else if (t.kind === 'grumble') { res.textContent = `GRUMBLE +${fmt(t.v * base)}`; sparkle(btn, '#9aa6ff', 14); sfx('chime'); banner('GRUMBLES: "I HATE PRESENTS!"', 'big', 1100); }
      else { res.textContent = `+${fmt(t.v * base)}`; sparkle(btn, t.kind === 'gold' ? '#ffd34a' : '#2fd6c8', 14); sfx('chime'); }
      const sc = update();
      await sleep(320);
      busy = false;
      if (sc.booms >= 2) { finished = true; clearInterval(autoT); setTimeout(resolve, 700); }
    };
    btns.forEach((b) => b.addEventListener('click', () => tap(b)));
    autoT = setInterval(() => {
      if (!state.bonusTest || finished || busy) return;
      const left = btns.filter((x) => !x.classList.contains('open'));
      if (left.length) tap(left[Math.floor(Math.random() * left.length)]);
    }, 450);
  });
  // Mega Present finale
  const mega = megaMult();
  banner('MEGA PRESENT!', 'epic', 1200);
  const grid = bonusLayer.querySelector('.pp-grid');
  grid.insertAdjacentHTML('beforeend', `<div class="pp-mega"><img src="${ART.present}" alt="Mega Present"><b>×${mega}</b></div>`);
  sfx('stare');
  await sleep(1500);
  const sc = scorePresents(picked, mega);
  const win = Math.round(sc.totalBets * base);
  bonusLayer.classList.remove('show');
  await sleep(260);
  bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer';
  bank.add(win);
  burst(sc.totalBets);
  const rp = rollup(win);
  await resultCard({ kicker: "Jinx's Presents Complete", title: `Mega Present ×${mega}`, value: fmt(win), sub: `${fmt(sc.credits * base)} coins × ${sc.mult} × ${mega}`, theme: 'presents' });
  await rp;
  winN.textContent = fmt(win);
  msg.textContent = `PRESENT PICK PAID ${fmt(win)} CREDITS!`;
  exitBonus('present-mode');
}

// ======================================================================================
// Main spin choreography
// ======================================================================================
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
  msg.textContent = isFree ? 'BREWING IN THE POTION LAB…' : 'SPINNING THE HOLLOW REELS…';

  // Decide the whole outcome synchronously (inside the tap) so column videos can be primed.
  const raw = forced || takeForcedGrid() || (state.bonusTest && !isFree ? nextBonusTestGrid() : makeGrid(state.mode));
  const plan = isFree ? { cols: [], chars: [], surge: false } : baseExpandPlan(raw);
  colPool.primeForSpin(plan.chars);
  clearExpanded();
  sfx('spin');

  const teaseAt = ['wizard', 'moon', 'gift'].map((k) => scatterTeaseFrom(raw, k)).find((x) => x != null);
  const stops = raw.map((_, i) => 1020 + 280 * i);
  if (teaseAt != null && !state.bonusTest) {
    for (let i = teaseAt + 1; i < 5; i++) {
      strips[i].parentElement.classList.add('will-tease');
      stops[i] = stops[teaseAt] + 1250 * (i - teaseAt);
    }
    setTimeout(() => { sfx('tease'); for (let i = teaseAt + 1; i < 5; i++) strips[i].parentElement.classList.add('tease'); }, stops[teaseAt]);
  }
  await Promise.all(raw.map((col, i) => spinReel(i, col, stops[i], {})));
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
      if (plan.surge) { banner('VILLAGE SURGE!', 'mega', 1100); await sleep(500); }
      const reelsEls = [...root.querySelectorAll('.reel')];
      for (let k = 0; k < plan.cols.length; k++) {
        const c = plan.cols[k];
        const ch = plan.chars[k];
        await skyBeam(reelsEls[c], COL_META[ch].color, 760);
        state.expanded[c] = { bear: ch, mult: COL_MULT[ch] };
        paintExpanded();
        sfx('chime');
        sparkle(reelsEls[c], COL_META[ch].color, 22);
        await sleep(260);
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
    msg.textContent = isFree ? 'THE CAULDRON KEEPS BUBBLING · NEXT SPIN!' : 'NO LINE THIS SPIN · BERRY BASKETS FILL THE ELIXIR!';
  }

  // Berry baskets fill the elixir tube (base game only)
  let fills = 0;
  if (!isFree && sc.basket > 0) {
    root.querySelectorAll('.cell[data-s="basket"]').forEach((cell) => flyToTube(cell));
    sfx('chip');
    await sleep(650);
    fills = applyMeter(meterState, sc.basket);
    saveMeter(meterState); paintMeters();
  }

  if (isFree) { state.free--; updateFs(); }
  state.spinning = false;
  if (!isFree && sc.wizard >= 3) await cageEscapeBonus();
  if (sc.moon >= 3) await triggerFree(sc.moon, isFree);
  if (!isFree && sc.basket >= HS_TRIGGER) await berryHarvest(basketCells(raw));
  if (!isFree && sc.gift >= 3) await presentPick('gifts');
  for (let f = 0; f < fills; f++) await presentPick('meter');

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
  win: [['house', 'elder', 'leaf'], ['pie', 'elder', 'clever'], ['leaf', 'elder', 'house'], ['clever', 'elder', 'pie'], ['house', 'elder', 'leaf']],
  expand: [['house', 'girl', 'leaf'], ['pie', 'wild', 'clever'], ['leaf', 'girl', 'house'], ['clever', 'pie', 'pie'], ['house', 'leaf', 'girl']],
  escape: [['wizard', 'house', 'leaf'], ['pie', 'clever', 'capflute'], ['leaf', 'wizard', 'house'], ['clever', 'capflute', 'pie'], ['house', 'leaf', 'wizard']],
  free: [['moon', 'house', 'leaf'], ['pie', 'clever', 'capflute'], ['leaf', 'moon', 'house'], ['clever', 'capflute', 'pie'], ['house', 'leaf', 'moon']],
  hold: [['basket', 'house', 'basket'], ['pie', 'basket', 'capflute'], ['leaf', 'clever', 'basket'], ['basket', 'capflute', 'pie'], ['house', 'basket', 'leaf']],
  presents: [['gift', 'house', 'leaf'], ['pie', 'clever', 'capflute'], ['leaf', 'gift', 'house'], ['clever', 'capflute', 'pie'], ['house', 'leaf', 'gift']],
};
const BONUS_LIST = [
  { id: 'escape', name: "Grimwold's Cage Escape" },
  { id: 'free', name: 'Potion Lab Free Spins' },
  { id: 'hold', name: 'Berry Harvest Hold & Spin' },
  { id: 'presents', name: "Jinx's Present Pick" },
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
    toast('Auto Test ON: Cage Escape, Potion Lab Free Spins, Berry Harvest, Present Pick, hands-free!', 'good');
    if (!state.spinning && !state.inBonus) setTimeout(() => { if (state.bonusTest && !state.spinning && !state.inBonus) spin(); }, 300);
  } else {
    autoTest.stop();
    if (!state.forceBonus) state.assist = false;
    toast('Auto Test OFF: back to normal manual play.');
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

window.__mushroomHollow = { spin, pressSpin, state, meterState, toggleDrawer, previewLine, toggleBonusTestMode, startChosenBonus, autoSpin, decks, stageVideo, colPool, mediaPreloader, preloadedMedia, paintExpanded };
if (decks[demo]) setTimeout(() => spin(decks[demo].map((c) => c.slice())), 500);
