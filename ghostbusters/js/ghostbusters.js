// Ghostbusters: Who Ya Gonna Call? (3x5 Dual-Screen Firehouse Video Slot)
import {
  COLS, ROWS, LINES, LINE_COLORS, BUSTER_SYMS, BUSTER_MULT, SCATTERS, PAY,
  spinGrid, detectNewExpansions, evaluate, pickOrbMult, rollBossMult,
} from './ghostbusters-math.mjs?v=1';

import {
  LINE_BETS, pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin, autoClick,
} from '../../js/play-controls.mjs';
import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';

const creditsNum = document.getElementById('credits-num');
let shownCred = bank.get(), credRaf = 0;
mountVault({ button: '#vault-btn' });
bank.onChange((v) => {
  const el = document.getElementById('credits');
  const sfCred = document.getElementById('sf-credits');
  cancelAnimationFrame(credRaf);
  const from = shownCred, t0 = performance.now(), dur = Math.min(820, 220 + Math.abs(v - from) / 4);
  el.classList.toggle('up', v > from);
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    shownCred = from + (v - from) * (1 - Math.pow(1 - k, 3));
    const txt = fmt(shownCred);
    creditsNum.textContent = txt;
    if (sfCred) sfCred.textContent = txt;
    if (k < 1) credRaf = requestAnimationFrame(step);
    else {
      shownCred = v; creditsNum.textContent = fmt(v);
      if (sfCred) sfCred.textContent = fmt(v);
      setTimeout(() => el.classList.remove('up'), 320);
    }
  };
  credRaf = requestAnimationFrame(step);
});
creditsNum.textContent = fmt(credits);

// ---------- Proton & Ecto-1 Synth Audio ----------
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
function tone(freq, dur, { type = 'sine', vol = 0.09, at = 0, slide = 0 } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function sfx(name) {
  if (muted) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  switch (name) {
    case 'click': tone(620, 0.05, { type: 'triangle', vol: 0.06 }); break;
    case 'chip': tone(880, 0.05, { type: 'sine', vol: 0.05 }); tone(1320, 0.05, { type: 'sine', vol: 0.04, at: 0.03 }); break;
    case 'spin': [220, 277, 330, 440].forEach((f, i) => tone(f, 0.1, { type: 'sawtooth', vol: 0.03, at: i * 0.045, slide: 110 })); break;
    case 'stop': tone(120, 0.09, { type: 'square', vol: 0.05 }); break;
    case 'proton':
      tone(180, 0.45, { type: 'sawtooth', vol: 0.06, slide: 420 });
      tone(920, 0.38, { type: 'sine', vol: 0.04, at: 0.04, slide: -300 });
      break;
    case 'boom':
      tone(110, 0.55, { type: 'sawtooth', vol: 0.11, slide: -70 });
      tone(65, 0.65, { type: 'triangle', vol: 0.12, at: 0.05 });
      break;
    case 'win': [330, 440, 554, 659].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.09, at: i * 0.075 })); break;
    case 'big': [330, 440, 554, 659, 880, 1108].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.09, at: i * 0.075 })); break;
    case 'bonus': [261, 329, 392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, { type: 'sine', vol: 0.09, at: i * 0.065 })); break;
    case 'tease': [440, 587, 440, 587].forEach((f, i) => tone(f, 0.18, { type: 'sawtooth', vol: 0.035, at: i * 0.18, slide: 90 })); break;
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
  toastT = setTimeout(() => (toastEl.className = 'toast'), 2800);
}
function modal(html, cls = '') {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  return { el: wrap.firstElementChild, close() { wrap.classList.remove('in'); setTimeout(() => wrap.remove(), 280); } };
}

// Ambient Ectoplasm Dust
(function ectoBg() {
  const cv = document.getElementById('ectodust');
  const g = cv.getContext('2d');
  let w = 0, h = 0, pts = [];
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = innerWidth * dpr; h = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    pts = Array.from({ length: 52 }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 2 + 0.6) * dpr,
      vy: -(0.16 + Math.random() * 0.36) * dpr, p: Math.random() * Math.PI * 2,
      c: Math.random() < 0.6 ? '45,255,122' : '56,232,255',
    }));
  };
  resize(); addEventListener('resize', resize);
  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    for (const d of pts) {
      d.y += d.vy; if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
      const a = 0.18 + 0.52 * Math.abs(Math.sin(d.p + t * 0.0014));
      g.fillStyle = `rgba(${d.c},${a.toFixed(3)})`;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, Math.PI * 2); g.fill();
    }
    if (!document.hidden) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// ---------- Bespoke Ghostbusters 3D Assets ----------
const asset = (file) => new URL(`../../assets/ghostbusters/${file}`, import.meta.url).href;
const ART = {
  emblem: asset('stage-wild.webp'),
  tubeFrame: asset('gb-tube-frame.webp'),
  sym: {
    wild:      asset('gb-wild.webp'),
    ecto1:     asset('gb-ecto1.webp'),
    staypuft:  asset('gb-staypuft.webp'),
    slimer:    asset('gb-slimer.webp'),
    firehouse: asset('gb-firehouse.webp'),
    proton:    asset('gb-proton.webp'),
    pke:       asset('gb-pke.webp'),
    trap:      asset('gb-trap.webp'),
    gozer:     asset('gb-gozer.webp'),
    orb:       asset('gb-orb.webp'),
    peter:     asset('badge-peter.webp'),
    ray:       asset('badge-ray.webp'),
    egon:      asset('badge-egon.webp'),
    winston:   asset('badge-winston.webp'),
  },
  tall: {
    peter:   asset('tall-peter.webp'),
    ray:     asset('tall-ray.webp'),
    egon:    asset('tall-egon.webp'),
    winston: asset('tall-winston.webp'),
  },
  busters: {
    peter:   { idle: asset('gb-peter-idle.webp'),   fire: asset('gb-peter-fire.webp'),   mallow: asset('gb-peter-mallow.webp') },
    ray:     { idle: asset('gb-ray-idle.webp'),     fire: asset('gb-ray-fire.webp'),     mallow: asset('gb-ray-mallow.webp') },
    egon:    { idle: asset('gb-egon-idle.webp'),    fire: asset('gb-egon-fire.webp'),    mallow: asset('gb-egon-mallow.webp') },
    winston: { idle: asset('gb-winston-idle.webp'), fire: asset('gb-winston-fire.webp'), mallow: asset('gb-winston-mallow.webp') },
  },
  staypuftSeq: [
    asset('sp-walk1.webp'),
    asset('sp-walk2.webp'),
    asset('sp-hit.webp'),
    asset('sp-toast.webp'),
    asset('sp-boom.webp'),
    asset('sp-shower.webp'),
    asset('sp-hat.webp'),
  ],
  stage: {
    firehouse:   asset('stage-firehouse.webp'),
    ecto1:       asset('stage-ecto1.webp'),
    slimer:      asset('stage-slimer.webp'),
    ghostTaxi:   asset('stage-ghost-taxi.webp'),
    ghostElectro:asset('stage-ghost-electro.webp'),
    ghostLib:    asset('stage-ghost-library.webp'),
    trapBeam:    asset('stage-trap-beam.webp'),
    spWalk1:     asset('cut-sp-walk1.webp'),
    spWalk2:     asset('cut-sp-walk2.webp'),
    spHit:       asset('cut-sp-hit.webp'),
    spToast:     asset('cut-sp-toast.webp'),
    spBoom:      asset('cut-sp-boom.webp'),
    spShower:    asset('cut-sp-shower.webp'),
    spHat:       asset('cut-sp-hat.webp'),
    peterIdle:   asset('gb-peter-idle.webp'),
    peterFire:   asset('gb-peter-fire.webp'),
    peterMallow: asset('gb-peter-mallow.webp'),
    rayIdle:     asset('gb-ray-idle.webp'),
    rayFire:     asset('gb-ray-fire.webp'),
    rayMallow:   asset('gb-ray-mallow.webp'),
    egonIdle:    asset('gb-egon-idle.webp'),
    egonFire:    asset('gb-egon-fire.webp'),
    egonMallow:  asset('gb-egon-mallow.webp'),
    winstonIdle: asset('gb-winston-idle.webp'),
    winstonFire: asset('gb-winston-fire.webp'),
    winstonMallow: asset('gb-winston-mallow.webp'),
  },
};

const NAMES = {
  wild:      'No-Ghost Emblem Wild',
  ecto1:     'Ecto-1 Cadillac',
  staypuft:  'Stay Puft Marshmallow Man',
  slimer:    'Slimer',
  firehouse: 'Firehouse HQ',
  proton:    'Proton Pack',
  pke:       'P.K.E. Meter',
  trap:      'Ghost Trap (Hold & Spin)',
  orb:       'Plasma Orb (Stay Puft Boss)',
  gozer:     'Gozer Temple (Free Spins)',
  peter:     'Peter Venkman (Full-Column ×3)',
  ray:       'Ray Stantz (Full-Column ×2)',
  egon:      'Egon Spengler (Full-Column ×2)',
  winston:   'Winston Zeddemore (Full-Column ×2)',
};

const BUSTER_META = {
  peter:   { label: 'VENKMAN',  mult: 3, color: '#ff8c1a' },
  ray:     { label: 'STANTZ',   mult: 2, color: '#38e8ff' },
  egon:    { label: 'SPENGLER', mult: 2, color: '#c96bff' },
  winston: { label: 'ZEDDEMORE',mult: 2, color: '#2dff7a' },
};

const ALL_REEL_SYMS = [...Object.keys(PAY), ...SCATTERS, ...BUSTER_SYMS];
const BETS = LINE_BETS;
const TUBE_KEY = 'ghostbusters.tubes.v1';
const TUBE_CAP = 10;
const TUBES_META = [
  { cls: 'tube-green', label: 'Ecto Slime' },
  { cls: 'tube-gold',  label: 'PKE Charge' },
  { cls: 'tube-red',   label: 'Gozer Core' },
];

function visualTubePct(step) {
  const curve = [24, 46, 66, 80, 88, 92, 95, 97, 99, 99];
  return curve[Math.max(0, Math.min(curve.length - 1, Math.floor(step)))];
}

const state = {
  betIdx: 4, // 10/line = 100 total bet
  free: 0,
  freeTotal: 0,
  spinning: false,
  lockedCols: {},
  grid: [
    ['ecto1', 'slimer', 'pke'],
    ['firehouse', 'wild', 'staypuft'],
    ['slimer', 'proton', 'ecto1'],
    ['staypuft', 'firehouse', 'pke'],
    ['proton', 'ecto1', 'slimer'],
  ],
  bonusTest: false,
  bonusIdx: 0,
  forceBonus: null,
  assist: false,
};

const tubeState = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(TUBE_KEY) || '{}');
    return {
      charge: Math.max(0, Math.min(TUBE_CAP - 1, Number(s.charge) || 3)),
      pot: Math.max(0, Number(s.pot) || 0),
      tanks: Array.isArray(s.tanks) && s.tanks.length === 3 ? s.tanks : [3, 4, 2],
    };
  } catch { return { charge: 3, pot: 0, tanks: [3, 4, 2] }; }
})();
function saveTubes() { try { localStorage.setItem(TUBE_KEY, JSON.stringify(tubeState)); } catch {} }

const lineBet = () => BETS[state.betIdx];
const totalBet = () => lineBet() * LINES.length;

// ---------- Render Industrial Firehouse Dual-Screen Cabinet ----------
const root = document.getElementById('app');
const cellHtml = (sym, extra = '') =>
  `<div class="cell ${extra}" data-sym="${sym}"><img src="${ART.sym[sym]}" alt="${NAMES[sym] || sym}" draggable="false"></div>`;

root.innerHTML = `
  <div class="gb-shell">
    <!-- 1. Twin Ecto-1 Rotating Siren Beacons + Hazard Marquee Crown -->
    <div class="gb-topper">
      <div class="siren-dome siren-blue" aria-hidden="true"></div>
      <div class="gb-marquee">
        <img class="gb-marquee-emblem" src="${ART.emblem}" alt="" draggable="false">
        <div class="gb-marquee-text">
          <h1>GHOSTBUSTERS</h1>
          <div class="gb-marquee-sub">WHO YA GONNA CALL? · STAY PUFT BOSS · GHOST TRAP HOLD &amp; SPIN</div>
        </div>
        <img class="gb-marquee-emblem" src="${ART.emblem}" alt="" draggable="false">
      </div>
      <div class="siren-dome siren-red" aria-hidden="true"></div>
    </div>

    <!-- 2. Riveted Steel & Ectoplasm Tube Dual-Screen Housing -->
    <div class="gb-cabinet">
      <div class="cab-frame">
        <div class="ecto-rail" aria-hidden="true"><div class="ecto-tube"></div><div class="ecto-tube"></div></div>

        <div class="screens-col">
          <!-- UPPER MONITOR: LIVE ANIMATED NYC FIREHOUSE & STAY PUFT SHOWDOWN -->
          <section class="upper-screen" aria-label="Animated NYC Firehouse and Stay Puft Top Screen">
            <div class="upper-video">
              <canvas id="topbox-canvas"></canvas>
              <div class="upper-video-hud">
                <div class="video-top">
                  <span class="video-pill" id="video-pill">NYC PATROL · P.K.E. ACTIVE</span>
                  <div class="jp-strip">
                    <span class="jp-chip">MINI <b id="jp-mini">500</b></span>
                    <span class="jp-chip">MAJOR <b id="jp-major">2,500</b></span>
                    <span class="jp-chip grand">GRAND <b id="jp-grand">10,000</b></span>
                  </div>
                </div>
                <div class="video-caption" id="video-caption">VENKMAN · STANTZ · SPENGLER · ZEDDEMORE EXPAND FULL-COLUMN &amp; STICK!</div>
              </div>
            </div>

            <div class="tubes-strip" id="tubes-strip"></div>
          </section>

          <!-- LOWER MONITOR: 3x5 CONTAINMENT GRID REELS -->
          <section class="lower-screen" aria-label="Containment Grid 3x5 Reels">
            <div class="fs-banner" hidden>
              <img src="${ART.sym.gozer}" alt="">
              <span>GOZER ROOFTOP FREE SPINS · <b class="fs-left">0</b> LEFT · GHOSTBUSTERS STAY LOCKED!</span>
            </div>

            <div class="reel-stage">
              <div class="line-stack" aria-label="Paylines 1 to 5">
                ${[0, 1, 2, 3, 4].map((i) => `<span class="line-tag" data-line="${i}" style="--c:${LINE_COLORS[i]}" title="Hover to preview Payline ${i + 1}">${i + 1}</span>`).join('')}
              </div>

              <div class="reels-outer">
                <div class="grid-ribbon">CONTAINMENT GRID</div>
                <div class="reels">
                  ${Array.from({ length: COLS }, (_, i) => `<div class="reel" data-r="${i}"><div class="strip"></div></div>`).join('')}
                  <div class="expand-layer" aria-hidden="true"></div>
                  <svg class="lines-overlay" aria-hidden="true"></svg>
                  <canvas class="coin-canvas" aria-hidden="true"></canvas>
                  <div class="win-flash"><span></span></div>
                  <div class="screen-glass" aria-hidden="true"></div>
                </div>
              </div>

              <div class="line-stack" aria-label="Paylines 6 to 10">
                ${[5, 6, 7, 8, 9].map((i) => `<span class="line-tag" data-line="${i}" style="--c:${LINE_COLORS[i]}" title="Hover to preview Payline ${i + 1}">${i + 1}</span>`).join('')}
              </div>
            </div>

            <div class="screen-footer">
              <div class="sf-pill"><span>CREDITS:</span> <b id="sf-credits">${fmt(credits)}</b></div>
              <div class="sf-pill jackpot-pill" id="sf-mid-pill"><span id="sf-mid-lbl">JACKPOT:</span> <b id="sf-mid-val">10,000</b></div>
              <div class="sf-pill"><span>BET</span> <b id="sf-bet">100</b></div>
            </div>
          </section>
        </div>

        <div class="ecto-rail" aria-hidden="true"><div class="ecto-tube"></div><div class="ecto-tube"></div></div>
      </div>

      <!-- 3. INDUSTRIAL PROTON CONSOLE DECK -->
      <div class="gb-deck">
        <div class="deck-left">
          <button class="sq-btn" data-act="drawer" type="button">INFO<small>PAYS</small></button>
          <button class="sq-btn" data-act="minus" type="button" aria-label="Decrease bet">−<small>BET</small></button>
          <button class="sq-btn" data-act="plus" type="button" aria-label="Increase bet">+<small>BET</small></button>
          <button class="sq-btn accent" data-act="max" type="button">MAX<small>BET</small></button>
          ${autoSpinHTML({ btnClass: 'sq-btn', compact: true })}
        </div>

        <div class="deck-pad">
          <span class="msg">3×5 · 10 PAYLINES · CROSS THE STREAMS FOR FULL-COLUMN STICKY WILDS!</span>
          <div class="win-read"><span>WIN</span><b class="win-val">0</b></div>
        </div>

        <div class="spin-ring">
          <button class="spin-btn" data-act="spin" type="button">BUST!</button>
        </div>
      </div>

      <!-- 4. CONTAINMENT PAYTABLE HANDLE -->
      <div class="gb-base">
        <div class="hazard-strip" aria-hidden="true"></div>
        <button class="drawer-handle" data-act="drawer" type="button" aria-expanded="false">
          CONTAINMENT PAYTABLE &amp; BONUS TEST <i class="drawer-chevron">▾</i>
        </button>
        <div class="hazard-strip" aria-hidden="true"></div>
      </div>
    </div>

    <div class="pt-drawer" hidden>
      <div class="pt-drawer-inner">
        <div class="pt-drawer-head">
          <div>
            <span class="kicker">Pull-Down Containment Manual</span>
            <h3>GHOSTBUSTERS · WHO YA GONNA CALL? (3×5)</h3>
          </div>
          <button class="pill-btn" data-act="drawer" type="button">Close ▴</button>
        </div>
        <p class="pt-drawer-note">10 Paylines across 3×5 reels. Hover any numbered square (1–10) beside the reels to preview that payline.</p>
        <div class="pt-head"><span></span><span>Symbol</span><b>×2</b><b>×3</b><b>×4</b><b>×5</b></div>
        ${Object.entries(PAY).map(([k, v]) => `
          <div class="pt-row">
            <img src="${ART.sym[k]}" alt="">
            <span>${NAMES[k]}</span>
            <b>${v[2] || '—'}</b><b>${v[3] || '—'}</b><b>${v[4] || '—'}</b><b>${v[5] || '—'}</b>
          </div>`).join('')}
        <div class="pt-scatters-grid">
          <div class="pt-scatter"><img src="${ART.sym.peter}" alt=""><div><b>Full-Column Sticky Ghostbusters</b><br>Venkman (×3), Stantz (×2), Spengler (×2) &amp; Zeddemore (×2) expand across all 3 rows and STICK for 2 spins!</div></div>
          <div class="pt-scatter"><img src="${ART.sym.orb}" alt=""><div><b>3+ Plasma Orbs · Stay Puft Boss Battle</b><br>Interactive 7-frame Stay Puft explosion showdown! Roast Stay Puft and drench the team in marshmallow goo up to ×40!</div></div>
          <div class="pt-scatter"><img src="${ART.sym.trap}" alt=""><div><b>3+ Ghost Traps · 3×5 Hold &amp; Spin</b><br>15-slot Containment Lock-and-Link! 3 Respins resetting on every Plasma Orb — fill all 15 for ×100 GRAND!</div></div>
          <div class="pt-scatter"><img src="${ART.sym.gozer}" alt=""><div><b>3+ Gozer Portals · Rooftop Free Spins</b><br>8, 12 or 15 Free Spins where every expanded Ghostbuster column stays LOCKED until the end!</div></div>
        </div>
        <div class="pt-test-bar">
          <div class="pt-test-copy">
            <b>Bonus Testing Mode</b>
            <span>Cycles straight through every feature on each spin (Sticky Ghostbusters → Stay Puft 7-Frame Boss Battle → Ghost Trap 3×5 Hold &amp; Spin → Gozer Rooftop Free Spins → Containment Overdrive).</span>
          </div>
          <button class="pill-btn test-mode-btn" data-act="test-mode" type="button" aria-pressed="false">Start Bonus Test</button>
        </div>
      </div>
    </div>
  </div>
`;

const $ = (s) => root.querySelector(s);
const strips = [...root.querySelectorAll('.strip')];
const reelsEls = [...root.querySelectorAll('.reel')];
const msgEl = $('.msg');
const winVal = $('.win-val');
const spinBtn = $('.spin-btn');
const fsBanner = $('.fs-banner');
const fsLeftEl = $('.fs-left');
const drawerEl = $('.pt-drawer');
const drawerHandle = $('.drawer-handle');
const videoPillEl = $('#video-pill');
const videoCapEl = $('#video-caption');
const sfMidPill = $('#sf-mid-pill');
const sfMidLbl = $('#sf-mid-lbl');
const sfMidVal = $('#sf-mid-val');
const sfBetEl = $('#sf-bet');

let lineTimer = 0;
let lastEval = null;

// ---------- 60fps LIVE ANIMATED NYC FIREHOUSE & STAY PUFT TOP SCREEN ----------
const theater = (() => {
  const cv = document.getElementById('topbox-canvas');
  const g = cv.getContext('2d');
  const imgs = {};
  for (const [k, url] of Object.entries(ART.stage)) {
    const im = new Image(); im.src = url; imgs[k] = im;
  }
  let w = 860, h = 280;
  const resize = () => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = Math.max(460, Math.round((r.width || 620) * dpr));
    h = cv.height = Math.max(150, Math.round((r.height || 200) * dpr));
  };
  resize(); addEventListener('resize', resize);

  const sparks = Array.from({ length: 38 }, () => ({
    x: Math.random(), y: Math.random(), vy: -(0.0008 + Math.random() * 0.002),
    r: 1.3 + Math.random() * 2.2, p: Math.random() * Math.PI * 2,
  }));

  // Live animation states: 'patrol' | 'fire' | 'mallow' | 'portal'
  let mode = 'patrol';
  let modeStart = 0;
  let modeUntil = 0;

  function setMode(nextMode, pill, caption, ms = 4800) {
    mode = nextMode;
    modeStart = performance.now();
    modeUntil = modeStart + ms;
    if (pill) videoPillEl.textContent = pill;
    if (caption) videoCapEl.textContent = caption;
  }

  function drawSprite(im, cx, bottomY, targetH, { tilt = 0, sx = 1, sy = 1, glow = '', alpha = 1 } = {}) {
    if (!im?.complete || !im.naturalWidth) return;
    const aspect = im.naturalWidth / im.naturalHeight;
    const dh = targetH, dw = dh * aspect;
    g.save();
    g.globalAlpha = alpha;
    g.translate(cx, bottomY);
    g.rotate(tilt);
    g.scale(sx, sy);
    if (glow) { g.shadowColor = glow; g.shadowBlur = 16; }
    g.drawImage(im, -dw / 2, -dh, dw, dh);
    g.restore();
  }

  function drawProtonBeam(x0, y0, x1, y1, color, t) {
    g.save();
    g.globalCompositeOperation = 'screen';
    const segs = 12;
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      g.moveTo(x0, y0);
      for (let i = 1; i < segs; i++) {
        const k = i / segs;
        const jx = x0 + (x1 - x0) * k;
        const jy = y0 + (y1 - y0) * k + Math.sin(t * 0.032 + i * 1.9 + pass * 2) * (pass === 0 ? 11 : 6);
        g.lineTo(jx, jy);
      }
      g.lineTo(x1, y1);
      g.strokeStyle = pass === 0 ? color : '#ffffff';
      g.lineWidth = pass === 0 ? 6 : 2.2;
      g.shadowColor = color;
      g.shadowBlur = 14;
      g.stroke();
    }
    g.restore();
  }

  function drawNYCSkyline(t) {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, mode === 'portal' ? '#1c0830' : '#081024');
    bg.addColorStop(0.65, mode === 'mallow' ? '#241428' : '#111b36');
    bg.addColorStop(1, '#060a14');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);

    // Gozer magenta storm cloud glow in sky
    const storm = g.createRadialGradient(w * 0.52, h * 0.14, 10, w * 0.52, h * 0.14, w * 0.44);
    storm.addColorStop(0, mode === 'portal' ? 'rgba(217,70,239,.48)' : 'rgba(130,45,210,.22)');
    storm.addColorStop(1, 'transparent');
    g.fillStyle = storm; g.fillRect(0, 0, w, h);

    // Flashing blue/red Ecto-1 police strobe sweeps across sky
    const flashB = 0.14 + 0.12 * Math.max(0, Math.sin(t * 0.008));
    const flashR = 0.14 + 0.12 * Math.max(0, Math.sin(t * 0.008 + Math.PI));
    const sb = g.createRadialGradient(w * 0.15, h * 0.2, 4, w * 0.15, h * 0.2, w * 0.32);
    sb.addColorStop(0, `rgba(56,232,255,${flashB.toFixed(2)})`); sb.addColorStop(1, 'transparent');
    g.fillStyle = sb; g.fillRect(0, 0, w, h);
    const sr = g.createRadialGradient(w * 0.85, h * 0.2, 4, w * 0.85, h * 0.2, w * 0.32);
    sr.addColorStop(0, `rgba(255,40,70,${flashR.toFixed(2)})`); sr.addColorStop(1, 'transparent');
    g.fillStyle = sr; g.fillRect(0, 0, w, h);

    // NYC Manhattan distant silhouette buildings
    g.fillStyle = '#090f20';
    const bldgs = [
      [0.02, 0.32, 0.06], [0.09, 0.46, 0.05], [0.16, 0.28, 0.07], [0.25, 0.52, 0.05],
      [0.33, 0.38, 0.06], [0.43, 0.58, 0.05], [0.56, 0.48, 0.06], [0.66, 0.36, 0.06],
      [0.74, 0.54, 0.05], [0.83, 0.42, 0.06], [0.91, 0.34, 0.07],
    ];
    for (const [bx, bh, bw] of bldgs) {
      g.fillRect(bx * w, h * (0.86 - bh), bw * w, bh * h);
    }

    // Wet NYC midnight street floor
    const floorY = h * 0.84;
    g.fillStyle = '#0b101d';
    g.fillRect(0, floorY, w, h - floorY);
    g.strokeStyle = 'rgba(45, 255, 122, .45)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, floorY); g.lineTo(w, floorY); g.stroke();
  }

  function frame(t) {
    if (mode !== 'patrol' && t > modeUntil) {
      mode = 'patrol';
      videoPillEl.textContent = 'NYC PATROL · P.K.E. ACTIVE';
      videoCapEl.textContent = 'VENKMAN · STANTZ · SPENGLER · ZEDDEMORE EXPAND FULL-COLUMN & STICK!';
    }
    g.clearRect(0, 0, w, h);
    drawNYCSkyline(t);

    const floorY = h * 0.94;
    const isAction = state.spinning || mode === 'fire';
    const isMallow = mode === 'mallow';

    // 1. Hook & Ladder 8 Firehouse HQ on Left
    drawSprite(imgs.firehouse, w * 0.11, floorY - h * 0.04, h * 0.72, { glow: '#38e8ff' });

    // 2. Giant Stay Puft Stomping / Blasted / Exploding in Center-Right Background!
    const spX = w * 0.73;
    if (isMallow) {
      // Play the dramatic 5-stage Stay Puft explosion sequence (Hit -> Toast -> Boom -> Shower -> Falling Hat)!
      const elapsed = t - modeStart;
      let spImg = imgs.spHat;
      if (elapsed < 600) spImg = imgs.spHit;
      else if (elapsed < 1250) spImg = imgs.spToast;
      else if (elapsed < 1900) spImg = imgs.spBoom;
      else if (elapsed < 2750) spImg = imgs.spShower;
      else spImg = imgs.spHat;
      drawSprite(spImg, spX, floorY, h * 0.9, { glow: '#ffae00' });
    } else if (isAction) {
      const shake = Math.sin(t * 0.045) * 4;
      drawSprite(imgs.spHit, spX + shake, floorY, h * 0.86, { glow: '#ff8c1a' });
    } else {
      const stepFrame = Math.floor(t / 700) % 2 === 0 ? imgs.spWalk1 : imgs.spWalk2;
      const stompBob = Math.abs(Math.sin(t * 0.0045)) * h * 0.03;
      drawSprite(stepFrame, spX, floorY - stompBob, h * 0.84, { glow: '#9ecbff' });
    }

    // 3. Swooping Iconic Ghosts across the NYC skyline (Slimer, Taxi Ghost, Library Ghost, Electro-Ghost!)
    const ghostIdx = Math.floor(t / 5500) % 4;
    const ghostSprite = [imgs.slimer, imgs.ghostLib, imgs.ghostTaxi, imgs.ghostElectro][ghostIdx];
    const ghostGlow = ['#2dff7a', '#818cf8', '#ff4fa8', '#ffe033'][ghostIdx];
    const gx = w * (0.48 + Math.sin(t * 0.0018) * 0.14);
    const gy = h * (0.56 + Math.cos(t * 0.0029) * 0.09);
    drawSprite(ghostSprite, gx, gy, h * 0.44, { tilt: Math.sin(t * 0.003) * 0.1, glow: ghostGlow });

    // 4. Open Ghost Trap Containment Beam active during spins/wins!
    if (isAction) {
      drawSprite(imgs.trapBeam, w * 0.56, floorY, h * 0.72, { glow: '#ffe866' });
    }

    // 5. ALL 4 GHOSTBUSTERS — Live State Swap (IDLE -> FIRING -> MARSHMALLOW-COVERED!!)
    const bState = isMallow ? 'Mallow' : isAction ? 'Fire' : 'Idle';
    const squad = [
      { key: 'peter',   x: w * 0.24, beam: '#ff8c1a' },
      { key: 'ray',     x: w * 0.34, beam: '#38e8ff' },
      { key: 'egon',    x: w * 0.44, beam: '#c96bff' },
      { key: 'winston', x: w * 0.89, beam: '#2dff7a', flip: true },
    ];
    for (const b of squad) {
      const im = imgs[b.key + bState] || imgs[b.key + 'Idle'];
      const bob = Math.sin(t * 0.005 + b.x) * h * 0.015;
      drawSprite(im, b.x, floorY + bob, h * 0.66, {
        sx: b.flip ? -1 : 1,
        glow: isAction ? b.beam : '',
      });
      if (isAction) {
        // Fire crackling animated proton streams right at Stay Puft / Ghost!
        const startX = b.x + (b.flip ? -w * 0.04 : w * 0.05);
        const startY = floorY - h * 0.34;
        drawProtonBeam(startX, startY, spX - w * 0.02, h * 0.44, b.beam, t);
      }
    }

    // 6. Ecto-1 Racing Past in the Foreground every 10s!
    const ectoCycle = (t / 10000) % 1;
    if (ectoCycle < 0.52 && !isMallow) {
      const k = ectoCycle / 0.52;
      const ex = w * 1.15 - k * (w * 1.32);
      const bounce = Math.abs(Math.sin(t * 0.025)) * 2.5;
      drawSprite(imgs.ecto1, ex, floorY + h * 0.02 - bounce, h * 0.42, { glow: '#38e8ff' });
    }

    // Rising glowing ectoplasm/proton sparks
    for (const s of sparks) {
      s.y += s.vy * (isAction ? 2.1 : 1);
      if (s.y < -0.05) { s.y = 1.05; s.x = Math.random(); }
      const x = (s.x + Math.sin(t * 0.0014 + s.p) * 0.015) * w;
      const y = s.y * h;
      g.fillStyle = isMallow ? 'rgba(255,250,240,.85)' : isAction ? 'rgba(255,212,90,.82)' : 'rgba(45,255,122,.72)';
      g.beginPath(); g.arc(x, y, s.r, 0, Math.PI * 2); g.fill();
    }

    if (!document.hidden) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { setMode };
})();

// ---------- Drawer, Tubes, Reels & Payline Previews ----------
function toggleDrawer(force) {
  const isOpen = drawerEl.classList.contains('open');
  const next = typeof force === 'boolean' ? force : !isOpen;
  drawerHandle.setAttribute('aria-expanded', String(next));
  if (next) { drawerEl.hidden = false; requestAnimationFrame(() => drawerEl.classList.add('open')); }
  else { drawerEl.classList.remove('open'); setTimeout(() => { if (!drawerEl.classList.contains('open')) drawerEl.hidden = true; }, 340); }
}
document.getElementById('top-help-btn').addEventListener('click', () => { sfx('click'); toggleDrawer(); });

root.querySelectorAll('.line-tag').forEach((tag) => {
  const idx = Number(tag.dataset.line);
  tag.addEventListener('mouseenter', () => previewLine(idx));
  tag.addEventListener('mouseleave', () => endPreviewLine());
  tag.addEventListener('click', () => { sfx('click'); previewLine(idx); });
});

function paint() {
  for (let i = 0; i < COLS; i++) {
    strips[i].innerHTML = state.grid[i].map((s) => cellHtml(s)).join('');
    strips[i].style.transform = ''; strips[i].classList.remove('blur');
  }
}

function paintExpandedCols() {
  const layer = $('.expand-layer');
  const items = [];
  for (let c = 0; c < COLS; c++) {
    const info = state.lockedCols[c];
    if (!info) continue;
    const meta = BUSTER_META[info.buster] || BUSTER_META.peter;
    const lockText = state.free > 0 ? 'LOCKED FREE SPINS' : `STICKS ${info.spinsLeft} SPIN${info.spinsLeft > 1 ? 'S' : ''}`;
    items.push(`<div class="exp-col" style="--c:${c};--ec:${meta.color}">
      <img src="${ART.tall[info.buster]}" alt="${meta.label}" draggable="false">
      <div class="exp-badge-top">${meta.label}</div>
      <div class="exp-badge-bot"><b>WILD ×${info.mult}</b><span>${lockText}</span></div>
    </div>`);
  }
  layer.innerHTML = items.join('');
}

function paintTubes() {
  const items = TUBES_META.map((m, idx) => {
    const pct = visualTubePct(tubeState.tanks[idx]);
    const hot = pct >= 85 ? 'hot' : '';
    return `<div class="tube-unit ${m.cls} ${hot}" data-m="${idx}">
      <img class="tube-img" src="${ART.tubeFrame}" alt="" draggable="false">
      <div class="tube-glass"><div class="tube-fill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');
  $('#tubes-strip').innerHTML = `<div class="tubes-trio">${items}</div>
    <div class="tubes-tagline">CHARGE CONTAINMENT UNITS TO BUST BONUS</div>`;
}

function syncBet() {
  const tb = totalBet();
  sfBetEl.textContent = fmt(tb);
  $('#jp-mini').textContent = fmt(tb * 5);
  $('#jp-major').textContent = fmt(tb * 25);
  $('#jp-grand').textContent = fmt(tb * 100);
  if (!sfMidPill.classList.contains('win-lit')) {
    sfMidLbl.textContent = 'JACKPOT:';
    sfMidVal.textContent = fmt(tb * 100);
  }
}

paint(); paintExpandedCols(); paintTubes(); syncBet();

function clearWins() {
  clearInterval(lineTimer); lastEval = null;
  $('.lines-overlay').innerHTML = '';
  root.querySelectorAll('.cell.win, .cell.cell-land, .line-tag.on').forEach((c) => c.classList.remove('win', 'cell-land', 'on'));
  $('.reels').classList.remove('has-win');
  $('.gb-cabinet')?.classList.remove('win-pulse');
  sfMidPill.classList.remove('win-lit');
  syncBet();
}

function previewLine(lineIdx) {
  if (state.spinning) return;
  clearInterval(lineTimer);
  const reelsEl = $('.reels');
  const W = reelsEl.clientWidth, H = reelsEl.clientHeight;
  const overlay = $('.lines-overlay');
  overlay.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cw = W / COLS, ch = H / ROWS;
  const pts = LINES[lineIdx].map((r, i) => `${(i + 0.5) * cw},${(r + 0.5) * ch}`).join(' ');
  const c = LINE_COLORS[lineIdx];
  root.querySelectorAll('.cell.win, .line-tag.on').forEach((el) => el.classList.remove('win', 'on'));
  LINES[lineIdx].forEach((r, i) => strips[i].children[r]?.classList.add('win'));
  root.querySelectorAll(`.line-tag[data-line="${lineIdx}"]`).forEach((t) => t.classList.add('on'));
  reelsEl.classList.add('has-win');
  const px = 2.5 * cw, py = (LINES[lineIdx][2] + 0.5) * ch;
  overlay.innerHTML = `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="10" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
    <g class="line-pill" transform="translate(${px},${py})">
      <rect x="-38" y="-12" width="76" height="24" rx="6" fill="#050a14" stroke="${c}" stroke-width="2"/>
      <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="13">LINE ${lineIdx + 1}</text>
    </g>`;
}

function endPreviewLine() {
  if (state.spinning) return;
  root.querySelectorAll('.cell.win, .line-tag.on').forEach((el) => el.classList.remove('win', 'on'));
  if (lastEval && lastEval.wins?.length) showWins(lastEval);
  else { $('.lines-overlay').innerHTML = ''; $('.reels').classList.remove('has-win'); }
}

function showWins(res) {
  lastEval = res;
  const reelsEl = $('.reels');
  const W = reelsEl.clientWidth, H = reelsEl.clientHeight;
  const overlay = $('.lines-overlay');
  overlay.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const cw = W / COLS, ch = H / ROWS;
  const draw = (list) => list.map((w) => {
    const pts = LINES[w.line].map((r, i) => `${(i + 0.5) * cw},${(r + 0.5) * ch}`).join(' ');
    const c = LINE_COLORS[w.line];
    LINES[w.line].slice(0, w.n).forEach((r, i) => strips[i].children[r]?.classList.add('win'));
    root.querySelectorAll(`.line-tag[data-line="${w.line}"]`).forEach((t) => t.classList.add('on'));
    const midIdx = Math.min(w.n - 1, 1);
    const px = (midIdx + 0.5) * cw, py = (LINES[w.line][midIdx] + 0.5) * ch;
    const payout = fmt(Math.round(w.pay * lineBet()));
    return `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="9" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline class="ln" points="${pts}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
      <g class="line-pill" transform="translate(${px},${py})">
        <rect x="-36" y="-12" width="72" height="24" rx="6" fill="#050a14" stroke="${c}" stroke-width="2"/>
        <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="13">+${payout}</text>
      </g>`;
  }).join('');
  overlay.innerHTML = draw(res.wins.slice(0, 5));
  if (res.wins.length) reelsEl.classList.add('has-win');
  if (res.wins.length > 1) {
    let i = 0;
    lineTimer = setInterval(() => {
      root.querySelectorAll('.cell.win, .line-tag.on').forEach((c) => c.classList.remove('win', 'on'));
      overlay.innerHTML = draw([res.wins[i++ % res.wins.length]]);
    }, 1500);
  }
}

function sparkBurst(intensity = 1) {
  const cv = $('.coin-canvas');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const colors = ['#2dff7a', '#f5c400', '#38e8ff', '#ff8c1a', '#ffffff'];
  const pts = Array.from({ length: Math.min(90, Math.round(32 * intensity)) }, () => ({
    x: W * (0.2 + Math.random() * 0.6), y: H * (0.35 + Math.random() * 0.25),
    vx: (Math.random() - 0.5) * 9, vy: -(4 + Math.random() * 7),
    r: 4 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  const step = (t) => {
    const dt = (t - t0) / 1000;
    g.clearRect(0, 0, W, H);
    for (const p of pts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.rot += p.vr;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, p.r, p.r * 0.68, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    if (dt < 1.7) requestAnimationFrame(step);
    else g.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(step);
}

function animateWin(target) {
  const t0 = performance.now(), dur = Math.min(1150, 320 + target / 5);
  sfMidPill.classList.add('win-lit');
  sfMidLbl.textContent = 'WIN:';
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const shown = Math.round(target * (1 - Math.pow(1 - k, 3)));
    winVal.textContent = fmt(shown);
    sfMidVal.textContent = '+' + fmt(shown);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function flash(text) {
  const el = $('.win-flash');
  el.firstElementChild.textContent = text;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1850);
}

// ---------- 60fps Physical Reel Physics ----------
function animateReel(col, targetCol, durationMs, delayMs) {
  return new Promise((resolve) => {
    const strip = strips[col], reel = reelsEls[col];
    const cellH = reel.clientHeight / ROWS;
    const fillerCount = Math.max(11, Math.round(durationMs / 44));
    const filler = Array.from({ length: fillerCount }, () => ALL_REEL_SYMS[Math.floor(Math.random() * ALL_REEL_SYMS.length)]);
    const seq = [...targetCol, ...filler, ...state.grid[col]];
    strip.innerHTML = seq.map((s) => cellHtml(s)).join('');
    const totalDist = (fillerCount + ROWS) * cellH;
    let y = -totalDist;
    strip.style.transform = `translate3d(0,${y}px,0)`;

    setTimeout(() => {
      reel.classList.add('spinning');
      strip.classList.add('blur');
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / durationMs);
        const ease = p < 0.86
          ? (1 - Math.pow(1 - p / 0.86, 2.3)) * 1.035
          : 1.035 - 0.035 * Math.sin(((p - 0.86) / 0.14) * (Math.PI / 2));
        y = -totalDist * (1 - ease);
        strip.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
        if (p > 0.72) strip.classList.remove('blur');
        if (p < 1) requestAnimationFrame(step);
        else {
          strip.innerHTML = targetCol.map((s) => cellHtml(s)).join('');
          strip.style.transform = '';
          reel.classList.remove('spinning', 'tease');
          reel.classList.add('reel-thud');
          setTimeout(() => reel.classList.remove('reel-thud'), 240);
          sfx('stop');
          targetCol.forEach((sym, r) => {
            if (SCATTERS.includes(sym) || BUSTER_SYMS.includes(sym)) strips[col].children[r]?.classList.add('cell-land');
          });
          resolve();
        }
      };
      requestAnimationFrame(step);
    }, delayMs);
  });
}

// ---------- Bonus 1: STAY PUFT 7-FRAME BOSS BATTLE (Cross the Streams + Marshmallow Goo Finale!) ----------
function runStayPuftBossBattle() {
  return new Promise((resolve) => {
    const tb = totalBet();
    const finalMult = rollBossMult();
    const stages = [
      { frame: ART.staypuftSeq[0], title: 'STAY PUFT APPROACHES MANHATTAN!', btn: 'FIRE PROTON STREAMS! (1/4)', pose: 'idle',   pct: '100%' },
      { frame: ART.staypuftSeq[2], title: 'DIRECT PROTON HIT!',              btn: 'CROSS THE STREAMS! (2/4)',   pose: 'fire',   pct: '65%'  },
      { frame: ART.staypuftSeq[3], title: 'STAY PUFT IS TOASTED & CRACKING!',btn: 'FULL POWER BLAST! (3/4)',    pose: 'fire',   pct: '25%'  },
      { frame: ART.staypuftSeq[4], title: 'CRITICAL MARSHMALLOW DETONATION!',btn: 'FINISH HIM! (4/4)',          pose: 'fire',   pct: '0%'   },
      { frame: ART.staypuftSeq[5], title: 'BOOM!! MARSHMALLOW SHOWER OVER NYC!', btn: 'COLLECT MARSHMALLOW PAYOUT', pose: 'mallow', pct: 'ROASTED!' },
    ];
    let stepIdx = 0;

    const m = modal(`
      <p class="kicker">3+ Plasma Orbs · Interactive Rooftop Showdown</p>
      <h2>STAY PUFT BOSS BATTLE</h2>
      <div class="boss-hud">
        <div class="boss-stat"><span>STAY PUFT HP</span><b id="boss-hp">100%</b></div>
        <div class="boss-stat"><span>STAGE</span><b id="boss-stage">1 / 4</b></div>
        <div class="boss-stat"><span>PRIZE METER</span><b id="boss-prize">${fmt(tb * 2)}</b></div>
      </div>
      <div class="boss-arena">
        <div class="boss-frame-wrap" id="boss-wrap">
          <img class="boss-frame-img" id="boss-img" src="${stages[0].frame}" alt="Stay Puft">
        </div>
        <div class="boss-squad" id="boss-squad"></div>
      </div>
      <p id="boss-msg">${stages[0].title}</p>
      <button class="btn crimson" id="boss-btn" type="button">${stages[0].btn}</button>
    `);

    const imgEl = m.el.querySelector('#boss-img');
    const wrapEl = m.el.querySelector('#boss-wrap');
    const squadEl = m.el.querySelector('#boss-squad');
    const hpEl = m.el.querySelector('#boss-hp');
    const stEl = m.el.querySelector('#boss-stage');
    const prEl = m.el.querySelector('#boss-prize');
    const msgB = m.el.querySelector('#boss-msg');
    const btn = m.el.querySelector('#boss-btn');

    const renderSquad = (pose) => {
      squadEl.innerHTML = ['peter', 'ray', 'egon', 'winston'].map((k) => `
        <div class="boss-buster">
          <img src="${ART.busters[k][pose]}" alt="${k}">
          <span>${BUSTER_META[k].label}</span>
        </div>`).join('');
    };
    renderSquad('idle');

    // Subtle Stay Puft walk toggle on stage 0
    const walkTimer = setInterval(() => {
      if (stepIdx === 0) {
        imgEl.src = imgEl.src.includes('sp-walk1') ? ART.staypuftSeq[1] : ART.staypuftSeq[0];
      }
    }, 550);

    btn.addEventListener('click', async () => {
      if (stepIdx < 4) {
        stepIdx++;
        const st = stages[stepIdx];
        wrapEl.classList.remove('shake'); void wrapEl.offsetWidth; wrapEl.classList.add('shake');
        imgEl.src = st.frame;
        hpEl.textContent = st.pct;
        stEl.textContent = stepIdx < 4 ? `${stepIdx + 1} / 4` : 'BUSTED!';
        const partial = stepIdx < 4 ? Math.round(tb * (finalMult * (stepIdx / 4))) : tb * finalMult;
        prEl.textContent = fmt(partial);
        msgB.textContent = st.title;
        renderSquad(st.pose);
        if (stepIdx < 4) { sfx('proton'); btn.textContent = st.btn; }
        else {
          clearInterval(walkTimer);
          sfx('boom');
          theater.setMode('mallow', 'STAY PUFT ROASTED!', 'ALL 4 GHOSTBUSTERS DRENCHED IN TOASTED MARSHMALLOW GOO!', 7500);
          btn.disabled = true;
          await sleep(1100);
          // Transition to the final falling sailor hat over NYC frame!
          imgEl.src = ART.staypuftSeq[6];
          msgB.textContent = `STAY PUFT DEFEATED! ×${finalMult} TOTAL BET (+${fmt(tb * finalMult)} CREDITS)!`;
          btn.className = 'btn ecto';
          btn.textContent = `COLLECT +${fmt(tb * finalMult)} CREDITS`;
          btn.disabled = false;
        }
      } else {
        clearInterval(walkTimer);
        m.close();
        resolve(tb * finalMult);
      }
    });
  });
}

// ---------- Bonus 2: Ghost Trap 3×5 Hold & Spin (15-Slot Lock-and-Link) ----------
function runTrapHoldAndSpin(initialGrid) {
  return new Promise((resolve) => {
    const tb = totalBet();
    const cells = Array.from({ length: COLS * ROWS }, () => null);
    let locked = 0;
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (initialGrid[c][r] === 'trap') {
          const mult = pickOrbMult();
          cells[r * COLS + c] = { mult, val: mult * tb };
          locked++;
        }
      }
    }
    while (locked < 3) {
      const idx = Math.floor(Math.random() * cells.length);
      if (!cells[idx]) { const mult = pickOrbMult(); cells[idx] = { mult, val: mult * tb }; locked++; }
    }
    let respins = 3, spinning = false;
    const sumVal = () => cells.reduce((a, c) => a + (c ? c.val : 0), 0);

    const m = modal(`
      <p class="kicker">3+ Ghost Traps · Containment Lock &amp; Link</p>
      <h2>GHOST TRAP HOLD &amp; SPIN</h2>
      <p>Every new Plasma Orb locks in the trap and resets Respins to 3. Fill all 15 slots for the ×100 STAY PUFT GRAND!</p>
      <div class="hs-hud">
        <div class="hs-stat"><span>RESPINS LEFT</span><b id="hs-res">3</b></div>
        <div class="hs-stat"><span>TRAPPED</span><b id="hs-cnt">${locked} / 15</b></div>
        <div class="hs-stat"><span>TOTAL POT</span><b id="hs-pot">${fmt(sumVal())}</b></div>
      </div>
      <div class="hs-grid" id="hs-grid"></div>
      <button class="btn ecto" id="hs-spin" type="button">Fire Trap Reels</button>
    `);

    const gridEl = m.el.querySelector('#hs-grid');
    const resEl = m.el.querySelector('#hs-res');
    const cntEl = m.el.querySelector('#hs-cnt');
    const potEl = m.el.querySelector('#hs-pot');
    const btn = m.el.querySelector('#hs-spin');

    const renderBoard = () => {
      gridEl.innerHTML = cells.map((cell) => cell
        ? `<div class="hs-cell locked"><img src="${ART.sym.orb}" alt=""><b>${fmt(cell.val)}</b></div>`
        : `<div class="hs-cell"></div>`).join('');
      resEl.textContent = String(respins);
      cntEl.textContent = `${locked} / 15`;
      potEl.textContent = fmt(sumVal());
    };
    renderBoard();

    btn.addEventListener('click', async () => {
      if (spinning) return;
      spinning = true; btn.disabled = true; sfx('proton');
      await sleep(520);
      let landed = 0;
      for (let i = 0; i < cells.length; i++) {
        if (!cells[i] && Math.random() < 0.14) {
          const mult = pickOrbMult();
          cells[i] = { mult, val: mult * tb };
          locked++; landed++;
        }
      }
      if (landed > 0) { respins = 3; sfx('win'); }
      else { respins--; sfx('stop'); }
      renderBoard();

      if (respins <= 0 || locked >= 15) {
        const grand = locked >= 15 ? tb * 100 : 0;
        const total = sumVal() + grand;
        sfx('bonus');
        await sleep(500);
        m.el.innerHTML = `
          <p class="kicker">${grand ? 'ALL 15 SLOTS TRAPPED · GRAND JACKPOT!' : 'WE CAME, WE SAW, WE KICKED ITS...'}</p>
          <h2>GHOST TRAP PAYOUT</h2>
          <div class="big-win">+${fmt(total)}</div>
          <p>${locked} Plasma Orbs captured${grand ? ` + ${fmt(grand)} GRAND jackpot` : ''}!</p>
          <button class="btn ecto" type="button" data-done>Collect Credits</button>`;
        m.el.querySelector('[data-done]').addEventListener('click', () => { m.close(); resolve(total); });
      } else { spinning = false; btn.disabled = false; }
    });
  });
}

// ---------- Main Spin Pipeline ----------
async function spin(forcedGrid = null) {
  if (state.spinning) return;
  if (!forcedGrid && state.free === 0) forcedGrid = takeForcedGrid() || (state.bonusTest ? nextBonusTestGrid() : null);

  const isFree = state.free > 0;
  if (!isFree) {
    if (!bank.take(totalBet())) {
      toast('Not enough credits! Refill in the Casino Lobby.');
      if (autoSpin.running) autoSpin.stop('Auto Spin stopped. Not enough credits.');
      return;
    }
  } else {
    state.free--;
    fsLeftEl.textContent = String(state.free);
  }

  state.spinning = true;
  spinBtn.disabled = true;
  clearWins();
  winVal.textContent = '0';
  msgEl.textContent = isFree ? 'GOZER ROOFTOP FREE SPIN — GHOSTBUSTERS STAY LOCKED!' : 'CHARGING PROTON PACKS...';
  theater.setMode('fire', 'PROTON STREAMS ACTIVE!', 'FIRE! WRANGLING GHOSTS INTO THE CONTAINMENT TRAP!', 4500);
  sfx('spin');

  const nextGrid = forcedGrid || spinGrid(isFree ? 'free' : 'base');
  const teaseCols = new Set();
  let scCount = 0;
  for (let c = 0; c < COLS; c++) {
    if (scCount >= 2 && !state.lockedCols[c]) teaseCols.add(c);
    if (nextGrid[c].some((s) => SCATTERS.includes(s))) scCount++;
  }

  const jobs = [];
  for (let c = 0; c < COLS; c++) {
    if (state.lockedCols[c]) continue;
    const isTease = teaseCols.has(c);
    const dur = isTease ? 1260 : 620 + c * 155;
    const delay = c * 95;
    if (isTease) setTimeout(() => { reelsEls[c].classList.add('tease'); sfx('tease'); }, delay + 200);
    jobs.push(animateReel(c, nextGrid[c], dur, delay));
  }
  await Promise.all(jobs);
  state.grid = nextGrid;

  // Detect NEW full-column sticky Ghostbusters!
  const newly = detectNewExpansions(nextGrid, state.lockedCols);
  const newCols = Object.keys(newly);
  if (newCols.length) {
    for (const c of newCols) state.lockedCols[c] = { ...newly[c], spinsLeft: isFree ? 99 : 2 };
    paintExpandedCols();
    sfx('proton');
    const names = newCols.map((c) => BUSTER_META[newly[c].buster].label).join(' + ');
    theater.setMode('fire', 'CROSS THE STREAMS!', `${names} EXPANDED FULL-COLUMN & LOCKED!`, 5200);
    await sleep(450);
  }

  const res = evaluate(nextGrid, state.lockedCols);
  const lineWin = Math.round(res.linePay * lineBet());
  let spinTotal = lineWin;

  if (lineWin > 0) {
    showWins(res);
    animateWin(lineWin);
    bank.add(lineWin);
    if (isFree) state.freeTotal += lineWin;
    $('.gb-cabinet').classList.add('win-pulse');
    const mult = lineWin / totalBet();
    if (mult >= 12) {
      sfx('boom'); sparkBurst(2.4); flash(`STAY PUFT MEGA +${fmt(lineWin)}`);
      theater.setMode('mallow', 'STAY PUFT EXPLOSION!', `MEGA WIN +${fmt(lineWin)} — TEAM DRENCHED IN MARSHMALLOW!`, 6500);
    } else if (mult >= 4) {
      sfx('big'); sparkBurst(1.5); flash(`ECTO BIG WIN +${fmt(lineWin)}`);
    } else {
      sfx('win'); sparkBurst(0.9);
    }
    msgEl.textContent = `${res.wins.length} WINNING LINE${res.wins.length > 1 ? 'S' : ''} PAID ${fmt(lineWin)} CREDITS!`;
  } else {
    msgEl.textContent = newCols.length
      ? 'GHOSTBUSTER COLUMN LOCKED FOR NEXT SPIN!'
      : 'WHO YA GONNA CALL? HIT BUST! TO SPIN';
  }

  // Charge the 3 Hazard-Striped Containment Tubes!
  const ectoHits = nextGrid.flat().filter((s) => s === 'wild' || s === 'slimer' || BUSTER_SYMS.includes(s)).length;
  if (!isFree && ectoHits > 0) {
    const idx = Math.floor(Math.random() * 3);
    tubeState.tanks[idx] = Math.min(9, tubeState.tanks[idx] + 1);
    tubeState.charge += Math.min(2, ectoHits);
    tubeState.pot += Math.round(totalBet() * (0.45 + Math.random() * 0.45));
    paintTubes();
    const u = $(`.tube-unit[data-m="${idx}"]`);
    if (u) { u.classList.add('surge'); setTimeout(() => u.classList.remove('surge'), 500); }
    if (tubeState.charge >= TUBE_CAP) {
      const bonusVal = Math.max(totalBet() * 8, tubeState.pot);
      tubeState.charge = 0; tubeState.pot = 0; tubeState.tanks[idx] = 2;
      paintTubes();
      await sleep(400);
      await new Promise((resM) => {
        const m = modal(`
          <p class="kicker">Containment Unit Overdrive!</p>
          <h2>ECTOPLASM SURGE BONUS</h2>
          <div class="bonus-art"><img src="${ART.sym.slimer}" alt=""></div>
          <div class="big-win">+${fmt(bonusVal)}</div>
          <p>The Containment Unit burst with pure ectoplasmic energy!</p>
          <button class="btn ecto" type="button" data-done>Collect Bonus</button>
        `);
        sfx('bonus');
        m.el.querySelector('[data-done]').addEventListener('click', () => { m.close(); resM(); });
        if (state.bonusTest || state.assist) autoClick(m.el.querySelector('[data-done]'), 900, () => state.bonusTest || state.assist);
      });
      bank.add(bonusVal); spinTotal += bonusVal; animateWin(spinTotal); sparkBurst(2.0);
    }
    saveTubes();
  }

  // Trigger Stay Puft 7-Frame Boss Battle (3+ Plasma Orbs)
  if (res.bossBonus && !isFree) {
    await sleep(450);
    const bossWin = await runStayPuftBossBattle();
    bank.add(bossWin); spinTotal += bossWin; animateWin(spinTotal); sparkBurst(2.5);
    msgEl.textContent = `STAY PUFT BOSS BATTLE PAID ${fmt(bossWin)} CREDITS!`;
  }

  // Trigger Ghost Trap 3×5 Hold & Spin (3+ Ghost Traps)
  if (res.trapBonus && !isFree) {
    await sleep(450);
    const trapWin = await runTrapHoldAndSpin(nextGrid);
    bank.add(trapWin); spinTotal += trapWin; animateWin(spinTotal); sparkBurst(2.2);
    msgEl.textContent = `GHOST TRAP HOLD & SPIN PAID ${fmt(trapWin)} CREDITS!`;
  }

  // Trigger Gozer Rooftop Free Spins (3+ Gozer Portals)
  if (res.freeSpins > 0) {
    await sleep(450);
    const wasFree = isFree;
    state.free += res.freeSpins;
    if (!wasFree) state.freeTotal = 0;
    document.body.classList.add('free-mode');
    fsBanner.hidden = false;
    fsLeftEl.textContent = String(state.free);
    theater.setMode('portal', 'GOZER TEMPLE OPENED!', `${res.freeSpins} FREE SPINS · ALL GHOSTBUSTER COLUMNS STAY LOCKED!`, 12000);
    await new Promise((resM) => {
      const m = modal(`
        <p class="kicker">Gozer's Rooftop Temple</p>
        <h2>${res.freeSpins} FREE SPINS</h2>
        <div class="bonus-art"><img src="${ART.sym.gozer}" alt=""></div>
        <p>Every Ghostbuster who expands stays LOCKED across all 3 rows for the entire rooftop battle!</p>
        <button class="btn gozer" type="button" data-go>Defend Manhattan</button>
      `);
      sfx('bonus');
      m.el.querySelector('[data-go]').addEventListener('click', () => { m.close(); resM(); });
      if (state.bonusTest || state.assist) autoClick(m.el.querySelector('[data-go]'), 900, () => state.bonusTest || state.assist);
    });
  }

  // Decrement base sticky spins
  if (!isFree && state.free === 0) {
    let changed = false;
    for (const c of Object.keys(state.lockedCols)) {
      state.lockedCols[c].spinsLeft--;
      if (state.lockedCols[c].spinsLeft <= 0) { delete state.lockedCols[c]; changed = true; }
    }
    if (changed) paintExpandedCols();
  }

  // End Free Spins
  if (isFree && state.free === 0) {
    document.body.classList.remove('free-mode');
    fsBanner.hidden = true;
    state.lockedCols = {};
    paintExpandedCols();
    await sleep(420);
    await new Promise((resM) => {
      const m = modal(`
        <p class="kicker">Gozer Banished!</p>
        <h2>ROOFTOP FREE SPINS TOTAL</h2>
        <div class="big-win">+${fmt(state.freeTotal)}</div>
        <p>Manhattan is safe and your Ghostbusters locked in huge wins!</p>
        <button class="btn gozer" type="button" data-done>Back to Firehouse</button>
      `);
      sfx('bonus');
      m.el.querySelector('[data-done]').addEventListener('click', () => { m.close(); resM(); });
        if (state.bonusTest || state.assist) autoClick(m.el.querySelector('[data-done]'), 900, () => state.bonusTest || state.assist);
    });
  }

  state.spinning = false;
  spinBtn.disabled = false;
  if (state.free > 0) setTimeout(() => spin(), 900);
  else {
    autoTest.afterSpin(spinTotal > 0);
    autoSpin.afterBaseSpin(spinTotal > 0);
    if (!state.bonusTest) state.assist = false;
  }
}

// ---------- Bonus Testing Mode & Demo Decks ----------
const demo = new URLSearchParams(location.search).get('demo');
const decks = {
  expand: [
    ['ecto1', 'staypuft', 'pke'],
    ['proton', 'peter', 'slimer'],
    ['pke', 'ray', 'ecto1'],
    ['slimer', 'egon', 'staypuft'],
    ['ecto1', 'staypuft', 'firehouse'],
  ],
  boss: [
    ['orb', 'proton', 'pke'],
    ['proton', 'orb', 'staypuft'],
    ['pke', 'slimer', 'orb'],
    ['firehouse', 'pke', 'proton'],
    ['proton', 'firehouse', 'slimer'],
  ],
  trap: [
    ['trap', 'proton', 'pke'],
    ['proton', 'trap', 'staypuft'],
    ['pke', 'slimer', 'trap'],
    ['firehouse', 'pke', 'proton'],
    ['proton', 'firehouse', 'slimer'],
  ],
  gozer: [
    ['gozer', 'proton', 'pke'],
    ['proton', 'gozer', 'staypuft'],
    ['pke', 'slimer', 'gozer'],
    ['firehouse', 'pke', 'proton'],
    ['proton', 'firehouse', 'slimer'],
  ],
};

const BONUS_LIST = [
  { id: 'expand', name: 'Sticky Ghostbusters' },
  { id: 'boss', name: 'Stay Puft Boss Battle' },
  { id: 'trap', name: 'Ghost Trap Hold & Spin' },
  { id: 'gozer', name: 'Gozer Rooftop Free Spins' },
  { id: 'tubes', name: 'Containment Overdrive' },
];
function bonusGrid(key) {
  if (key === 'tubes') {
    tubeState.charge = TUBE_CAP - 1;
    tubeState.pot = Math.max(tubeState.pot, totalBet() * 10);
    tubeState.tanks = [7, 8, 7];
    paintTubes();
    return [
      ['wild', 'ecto1', 'pke'],
      ['proton', 'wild', 'staypuft'],
      ['slimer', 'ecto1', 'firehouse'],
      ['pke', 'proton', 'slimer'],
      ['firehouse', 'staypuft', 'ecto1'],
    ];
  }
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
  if (state.spinning || state.free > 0) { toast('Wait for this spin to finish, then pick a bonus.'); return; }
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
  canSpin: () => !state.spinning && state.free === 0 && !document.querySelector('.modal-wrap'),
  spin: () => { if (!state.spinning && state.free === 0) spin(); },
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
      timer = setTimeout(() => { if (state.bonusTest && !state.spinning && state.free === 0) spin(); }, hadWin ? 2400 : 1600);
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
    toast('Auto Test ON — Sticky Ghostbusters, Stay Puft, Ghost Trap, Gozer Free Spins, Containment, hands-free!', 'good');
    if (!state.spinning && state.free === 0) setTimeout(() => { if (state.bonusTest && !state.spinning) spin(); }, 300);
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
  if (act === 'spin') spin();
  if (act === 'drawer') { sfx('click'); toggleDrawer(); }
  if (act === 'test-mode') { sfx('click'); toggleBonusTestMode(); }
  if (handlePlayAct(act, e.target.closest('[data-act]'), { startBonus: startChosenBonus, autoSpin, sfx })) return;
  if ((act === 'minus' || act === 'plus' || act === 'max') && !state.spinning && state.free === 0 && !autoSpin.running) {
    if (act === 'max') state.betIdx = BETS.length - 1;
    else state.betIdx = Math.max(0, Math.min(BETS.length - 1, state.betIdx + (act === 'plus' ? 1 : -1)));
    sfx('chip'); syncBet();
  }
});

addEventListener('keydown', (e) => {
  if (document.querySelector('.modal-wrap')) return;
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); spin(); }
});

window.__ghostbustersSlots = { spin, state, tubeState, toggleDrawer, toggleBonusTestMode, startChosenBonus, autoSpin, decks, theater };
if (decks[demo]) setTimeout(() => spin(decks[demo]), 400);
