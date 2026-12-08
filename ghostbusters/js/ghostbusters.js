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
creditsNum.textContent = fmt(bank.get());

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
// Set each flag to true once the corresponding MP4 loop is placed in assets/ghostbusters/ (see CLIPS.md).
const STAGE_CLIPS = {
  loop1: true,
  loop2: true,
  loop3: true,
  loop4: true,
  boss: true,
  trap: true,
  rooftop: true,
  containment: true,
};
const COL_CLIPS = ['peter', 'ray', 'egon', 'winston'];
const hasStageClip = (k) => Boolean(STAGE_CLIPS[k]);
const hasColClip = (k) => COL_CLIPS.includes(k);
const MEDIA = {
  loopPoster: asset('stage-loop-1.webp'),
  loops: [1, 2, 3, 4].filter((n) => hasStageClip(`loop${n}`)).map((n) => asset(`stage-loop-${n}.mp4`)),
  bonus: {
    boss: hasStageClip('boss') ? asset('stage-bonus-boss.mp4') : '',
    trap: hasStageClip('trap') ? asset('stage-bonus-trap.mp4') : '',
    rooftop: hasStageClip('rooftop') ? asset('stage-bonus-rooftop.mp4') : '',
    containment: hasStageClip('containment') ? asset('stage-bonus-containment.mp4') : '',
  },
  posters: {
    patrol: asset('stage-loop-1.webp'),
    fire: asset('stage-loop-2.webp'),
    mallow: asset('stage-bonus-boss.webp'),
    boss: asset('stage-bonus-boss.webp'),
    trap: asset('stage-bonus-trap.webp'),
    portal: asset('stage-bonus-rooftop.webp'),
    rooftop: asset('stage-bonus-rooftop.webp'),
    containment: asset('stage-bonus-containment.webp'),
  },
  col: Object.fromEntries(COL_CLIPS.map((k) => [k, asset(`col-${k}.mp4`)])),
  colPoster: Object.fromEntries(COL_CLIPS.map((k) => [k, asset(`col-${k}.webp`)])),
};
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
    staypuft:    asset('stage-staypuft.webp'),
    slimer:      asset('stage-slimer.webp'),
    trap:        asset('stage-trap.webp'),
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
          <!-- UPPER MONITOR: NYC FIREHOUSE & STAY PUFT VIDEO DECK -->
          <section class="upper-screen" aria-label="NYC Firehouse and Stay Puft Upper Video Monitor">
            <div class="upper-video">
              <div class="uv-idle">
                <img class="uv-still" src="${MEDIA.loopPoster}" alt="Hook and Ladder 8 Firehouse" draggable="false">
                <canvas class="uv-hold" aria-hidden="true"></canvas>
              </div>
              <div class="uv-flare" aria-hidden="true"></div>
              <div class="uv-vignette" aria-hidden="true"></div>
              <button class="uv-play-pill" type="button" hidden aria-label="Play stage video">▶ PLAY STAGE</button>
              <div class="uv-host" hidden aria-hidden="true"><img alt="" draggable="false"><span></span></div>
              <div class="bonus-strip" hidden><span class="bs-kicker"></span><b class="bs-title"></b><span class="bs-stats"></span></div>
              <div class="upper-video-hud">
                <div class="video-top">
                  <span class="video-pill" id="video-pill">NYC PATROL · P.K.E. ACTIVE</span>
                  <div class="jp-strip">
                    <span class="jp-chip">MINI <b id="jp-mini">500</b></span>
                    <span class="jp-chip">MAJOR <b id="jp-major">2,500</b></span>
                    <span class="jp-chip grand">GRAND <b id="jp-grand">10,000</b></span>
                  </div>
                </div>
                <div class="video-caption" id="video-caption">VENKMAN, STANTZ, SPENGLER AND ZEDDEMORE EXPAND FULL-COLUMN &amp; STICK!</div>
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
                  <div class="hs-layer" hidden></div>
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
              <div class="sf-pill"><span>CREDITS:</span> <b id="sf-credits">${fmt(bank.get())}</b></div>
              <div class="sf-pill jackpot-pill" id="sf-mid-pill"><span id="sf-mid-lbl">JACKPOT:</span> <b id="sf-mid-val">10,000</b></div>
              <div class="sf-pill"><span>BET</span> <b id="sf-bet">100</b></div>
            </div>

            <div class="bonus-layer" hidden></div>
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

const upperEl = $('.upper-video');
const lowerEl = $('.lower-screen');
const bonusLayer = $('.bonus-layer');
const hsLayer = $('.hs-layer');

// ---------- Persistent Upper-Monitor Video Deck (real MP4 loops + poster holds) ----------
const stageVideo = (() => {
  const still = upperEl.querySelector('.uv-still');
  const hold = upperEl.querySelector('.uv-hold');
  const pill = upperEl.querySelector('.uv-play-pill');
  const flareEl = upperEl.querySelector('.uv-flare');
  const hasLoops = MEDIA.loops.length > 0;
  let v = null;
  let idx = 0, passes = 0, needPasses = 1, lastT = 0, swaps = 0;
  let bonusUrl = '', mode = 'patrol', bonusActive = false, playPending = false, swapping = false, live = false, lastError = '';

  const posterFor = (key) => MEDIA.posters[key] || MEDIA.loopPoster;
  const setStill = (url) => { if (still && url && still.src !== url) still.src = url; };

  function flare(color = '#2dff7a') {
    if (!flareEl) return;
    flareEl.style.setProperty('--fc', color);
    flareEl.classList.remove('go'); void flareEl.offsetWidth; flareEl.classList.add('go');
  }

  if (hasLoops) {
    v = document.createElement('video');
    v.className = 'uv-vid';
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto';
    for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'autoplay', 'disablepictureinpicture']) v.setAttribute(a, '');
    v.poster = MEDIA.loopPoster;
    v.src = MEDIA.loops[0];
    hold.after(v);

    const markLive = () => {
      pill.hidden = true;
      if (!live) {
        live = true;
        upperEl.classList.add('video-live');
        v.removeAttribute('poster');
      }
    };
    const play = () => {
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
    };
    const paintHold = () => {
      if (!v.videoWidth || v.readyState < 2) return false;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const cw = Math.max(2, Math.round(upperEl.clientWidth * dpr));
      const ch = Math.max(2, Math.round(upperEl.clientHeight * dpr));
      if (hold.width !== cw || hold.height !== ch) { hold.width = cw; hold.height = ch; }
      const s = Math.max(cw / v.videoWidth, ch / v.videoHeight);
      const dw = v.videoWidth * s, dh = v.videoHeight * s;
      try { hold.getContext('2d').drawImage(v, (cw - dw) / 2, (ch - dh) / 2, dw, dh); } catch { return false; }
      return true;
    };
    const swapTo = (url) => {
      if (!url) return;
      swapping = true;
      if (paintHold()) hold.classList.add('on');
      swaps++;
      v.src = url;
      play();
    };
    const releaseHold = () => {
      if (!swapping) return;
      const done = () => { swapping = false; hold.classList.remove('on'); };
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => setTimeout(done, 60));
      setTimeout(done, 220);
    };
    const next = () => {
      if (swapping) return;
      if (bonusActive && bonusUrl) { swapTo(bonusUrl); return; }
      idx = (idx + 1) % MEDIA.loops.length;
      swapTo(MEDIA.loops[idx]);
    };

    v.addEventListener('loadedmetadata', () => {
      passes = 0; lastT = 0;
      if (bonusActive) { v.loop = true; return; }
      needPasses = Math.max(1, Math.ceil(11 / (v.duration || 5)));
      v.loop = needPasses > 1;
    });
    v.addEventListener('playing', () => { markLive(); releaseHold(); });
    v.addEventListener('timeupdate', () => {
      if (v.currentTime > 0.05) { markLive(); releaseHold(); }
      if (!bonusActive && v.currentTime + 0.25 < lastT) {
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
      setMode(nextMode, hudPill, caption, ms = 4800) {
        mode = nextMode || 'patrol';
        if (hudPill) videoPillEl.textContent = hudPill;
        if (caption) videoCapEl.textContent = caption;
        setStill(posterFor(mode));
        if (mode !== 'patrol') flare(mode === 'portal' ? '#d946ef' : mode === 'fire' ? '#ff8c1a' : '#2dff7a');
        if (!bonusActive && ms > 0 && mode !== 'patrol') {
          const snap = mode;
          setTimeout(() => { if (!bonusActive && mode === snap) { mode = 'patrol'; setStill(posterFor('patrol')); videoPillEl.textContent = 'NYC PATROL · P.K.E. ACTIVE'; } }, ms);
        }
      },
      setBonus(on, key = 'boss') {
        bonusActive = Boolean(on);
        bonusUrl = MEDIA.bonus[key] || '';
        setStill(posterFor(on ? key : 'patrol'));
        if (on && bonusUrl) swapTo(bonusUrl);
        else if (!on) { idx = (idx + 1) % MEDIA.loops.length; swapTo(MEDIA.loops[idx]); }
      },
      unlock() { if (v.ended && !swapping) next(); else if (v.paused && !playPending) play(); },
      flare,
      get video() { return v; },
      get index() { return idx; },
      get mode() { return mode; },
      get swaps() { return swaps; },
      get lastError() { return lastError; },
    };
  }

  // Fallback high-resolution still stage until MP4 loops are copied into assets/ghostbusters/
  return {
    setMode(nextMode, hudPill, caption, ms = 4800) {
      mode = nextMode || 'patrol';
      if (hudPill) videoPillEl.textContent = hudPill;
      if (caption) videoCapEl.textContent = caption;
      setStill(posterFor(mode));
      if (mode !== 'patrol') flare(mode === 'portal' ? '#d946ef' : mode === 'fire' ? '#ff8c1a' : '#2dff7a');
      if (!bonusActive && ms > 0 && mode !== 'patrol') {
        const snap = mode;
        setTimeout(() => { if (!bonusActive && mode === snap) { mode = 'patrol'; setStill(posterFor('patrol')); videoPillEl.textContent = 'NYC PATROL · P.K.E. ACTIVE'; } }, ms);
      }
    },
    setBonus(on, key = 'boss') {
      bonusActive = Boolean(on);
      setStill(posterFor(on ? key : 'patrol'));
      if (on) flare(key === 'rooftop' ? '#d946ef' : key === 'trap' ? '#38e8ff' : '#ff8c1a');
    },
    unlock() {},
    flare,
    get video() { return null; },
    get mode() { return mode; },
  };
})();
const theater = stageVideo;

// ---------- In-Cabinet Upper Host, Bonus Strip, Spin Waiter & Result Card ----------
const BONUS_HOST = {
  'boss-mode': { img: ART.sym.staypuft, name: 'STAY PUFT BOSS' },
  'trap-mode': { img: ART.sym.trap, name: 'GHOST TRAP LINK' },
  'free-mode': { img: ART.sym.gozer, name: 'GOZER ROOFTOP' },
  'surge-mode': { img: ART.sym.slimer, name: 'SLIMER OVERDRIVE' },
};
function bonusStrip(on, { kicker = '', title = '', stats = '' } = {}) {
  const s = upperEl.querySelector('.bonus-strip');
  if (!on) { s.hidden = true; return; }
  s.hidden = false;
  s.querySelector('.bs-kicker').textContent = kicker;
  s.querySelector('.bs-title').textContent = title;
  s.querySelector('.bs-stats').textContent = stats;
}
function setStripStats(stats) { upperEl.querySelector('.bs-stats').textContent = stats; }
function showHost(cls) {
  const h = upperEl.querySelector('.uv-host');
  const host = cls && BONUS_HOST[cls];
  if (!host) { h.hidden = true; h.classList.remove('in'); return; }
  h.querySelector('img').src = host.img;
  h.querySelector('span').textContent = host.name;
  h.hidden = false;
  h.classList.remove('in'); void h.offsetWidth; h.classList.add('in');
}
function enterBonus(cls, strip, mediaKey) {
  state.inBonus = true;
  document.body.classList.add('bonus-mode', cls);
  stageVideo.setBonus(true, mediaKey);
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

let spinWaiter = null;
function waitForSpin({ label = 'RESPIN', autoMs = 0 } = {}) {
  return new Promise((resolve) => {
    let t = 0;
    const done = () => {
      clearTimeout(t);
      spinWaiter = null;
      spinBtn.textContent = 'BUST!';
      spinBtn.disabled = true;
      resolve();
    };
    spinWaiter = done;
    spinBtn.textContent = label;
    spinBtn.disabled = false;
    const ms = state.bonusTest ? Math.min(autoMs || 700, 700) : autoMs;
    if (ms) t = setTimeout(done, ms);
  });
}
function pressSpin() {
  stageVideo.unlock();
  if (spinWaiter) { sfx('click'); spinWaiter(); return; }
  spin();
}

function resultCard({ kicker, title, value = '', sub = '', art = '', tap = 'Tap anywhere in cabinet to continue', theme = 'ecto', ms = 2600 }) {
  return new Promise((resolve) => {
    bonusLayer.hidden = false;
    bonusLayer.className = `bonus-layer theme-${theme}`;
    bonusLayer.innerHTML = `<div class="bl-card">
      <span class="bl-kicker">${kicker}</span>
      <h3 class="bl-title">${title}</h3>
      ${art ? `<img class="bl-art" src="${art}" alt="">` : ''}
      ${value ? `<div class="bl-value">${value}</div>` : ''}
      ${sub ? `<p class="bl-sub">${sub}</p>` : ''}
      <span class="bl-tap">${tap}</span>
    </div>`;
    requestAnimationFrame(() => bonusLayer.classList.add('show'));
    let t = 0;
    const close = () => {
      clearTimeout(t);
      bonusLayer.removeEventListener('click', close);
      bonusLayer.classList.remove('show');
      setTimeout(() => {
        bonusLayer.hidden = true;
        bonusLayer.innerHTML = '';
        bonusLayer.className = 'bonus-layer';
        resolve();
      }, 240);
    };
    t = setTimeout(close, state.bonusTest ? Math.min(ms, 1500) : ms);
    setTimeout(() => bonusLayer.addEventListener('click', close), 220);
  });
}

// ---------- Full-Column Character Video Pool ----------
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
    v.dataset.buster = k;
    return v;
  };
  const ensureSrc = (v) => {
    if (!v.dataset.url && MEDIA.col[v.dataset.buster]) {
      v.dataset.url = MEDIA.col[v.dataset.buster];
      v.preload = 'auto';
      v.src = v.dataset.url;
    }
  };
  for (const k of COL_CLIPS) { vids[k] = makeVid(k); pool.appendChild(vids[k]); }
  const inUse = (v) => v.parentElement !== pool;
  let blessed = false;
  return {
    primeForSpin(busters) {
      const list = (blessed ? [...new Set(busters)] : COL_CLIPS).filter(hasColClip);
      for (const k of list) {
        const v = vids[k];
        if (!v || inUse(v)) continue;
        ensureSrc(v);
        v.muted = true;
        const p = v.play();
        if (p && p.then) p.then(() => { if (!inUse(v) && !busters.includes(k)) v.pause(); }, () => {});
      }
      blessed = true;
    },
    take(k) {
      if (!hasColClip(k)) return null;
      const v = vids[k];
      if (!v) return null;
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
  const want = {};
  for (let c = 0; c < COLS; c++) {
    if (state.lockedCols[c]) want[c] = state.lockedCols[c];
  }
  layer.querySelectorAll('.exp-col').forEach((el) => {
    const info = want[el.dataset.col];
    if (!info || info.buster !== el.dataset.buster) { colPool.release(el.querySelector('video')); el.remove(); }
  });
  for (const c of Object.keys(want)) {
    const info = want[c];
    const meta = BUSTER_META[info.buster] || BUSTER_META.peter;
    const lockText = state.free > 0 ? 'LOCKED FREE SPINS' : `STICKS ${info.spinsLeft} SPIN${info.spinsLeft > 1 ? 'S' : ''}`;
    let el = layer.querySelector(`.exp-col[data-col="${c}"]`);
    if (!el) {
      el = document.createElement('div');
      el.className = `exp-col exp-${info.buster}`;
      el.dataset.col = c;
      el.dataset.buster = info.buster;
      el.style.setProperty('--c', c);
      el.style.setProperty('--ec', meta.color);
      el.innerHTML = `<img src="${MEDIA.colPoster[info.buster] || ART.tall[info.buster]}" alt="${meta.label}" draggable="false">
        <div class="exp-frame"></div>
        <div class="exp-badge-top">${meta.label}</div>
        <div class="exp-badge-bot"><b>WILD ×${info.mult}</b><span>${lockText}</span></div>`;
      const v = colPool.take(info.buster);
      if (v) {
        v.setAttribute('aria-label', `${meta.label} full-column wild`);
        el.insertBefore(v, el.querySelector('.exp-frame'));
        const markOn = () => { if (v.parentElement === el) el.classList.add('vid-on'); };
        if (!v.paused && v.readyState >= 2) markOn();
        v.addEventListener('playing', markOn, { once: true });
        v.addEventListener('timeupdate', markOn, { once: true });
        v.muted = true;
        v.play().catch(() => {});
      }
      layer.appendChild(el);
    } else {
      const bot = el.querySelector('.exp-badge-bot span');
      if (bot) bot.textContent = lockText;
    }
  }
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

// ---------- Bonus 1: STAY PUFT ROOFTOP BATTLE (Interactive Weak-Spot + 4-Beam Proton Combat) ----------
function runStayPuftBossBattle() {
  return new Promise((resolve) => {
    const tb = totalBet();
    const finalMult = rollBossMult();
    const totalPrize = tb * finalMult;
    const targets = [
      { id: 'hat', label: 'SAILOR HAT', x: 50, y: 18 },
      { id: 'core', label: 'CHEST CORE', x: 49, y: 49 },
      { id: 'arm', label: 'MARSH ARM', x: 65, y: 60 },
    ];
    const squads = [
      { k: 'peter', bx: 0.14, color: '#ff8c1a' },
      { k: 'ray', bx: 0.36, color: '#38e8ff' },
      { k: 'egon', bx: 0.64, color: '#c96bff' },
      { k: 'winston', bx: 0.86, color: '#2dff7a' },
    ];
    const hpCurve = [100, 72, 42, 16, 0];
    const frames = [ART.staypuftSeq[0], ART.staypuftSeq[2], ART.staypuftSeq[3], ART.staypuftSeq[4], ART.staypuftSeq[5]];
    const callouts = [
      'AIM AT THE GREEN WEAK SPOT OR HIT FIRE!',
      'DIRECT PROTON HIT! STAY PUFT IS SMOKING!',
      'OVERCHARGED! MARSHMALLOW CRUST IS CRACKING!',
      'CRITICAL HIT! CROSS THE STREAMS TO FINISH HIM!',
      'BOOM! MARSHMALLOW RAIN ACROSS MANHATTAN!',
    ];

    let wave = 0;
    let weakIdx = 1;
    let busy = false;
    let beamUntil = 0;
    let aimPos = { x: 0.5, y: 0.48 };
    let needlePos = 50;
    let combo = 1.0;
    let done = false;
    const pops = [];
    const globs = [];

    enterBonus('boss-mode', {
      kicker: 'BONUS 1 · 3+ PLASMA ORBS',
      title: 'STAY PUFT ROOFTOP BATTLE',
      stats: `WAVE 1 / 4 · HP 100% · POT ${fmt(Math.round(totalPrize * 0.15))}`,
    }, 'boss');
    stageVideo.setMode('fire', 'STAY PUFT BATTLE!', 'ALL 4 GHOSTBUSTERS ON THE ROOFTOP — FIRE ON WEAK SPOTS!', 25000);
    sfx('proton');

    bonusLayer.hidden = false;
    bonusLayer.className = 'bonus-layer bl-boss show';
    bonusLayer.innerHTML = `
      <div class="boss-stage-shell">
        <div class="boss-hud">
          <div class="boss-stat">
            <div class="boss-stat-top"><span>STAY PUFT HP</span><b id="boss-hp">100%</b></div>
            <div class="boss-hp-track"><div class="boss-hp-fill" id="boss-hp-fill" style="width:100%"></div></div>
          </div>
          <div class="boss-stat">
            <div class="boss-stat-top"><span>WAVE</span><b id="boss-wave">1 / 4</b></div>
            <span id="boss-combo">COMBO ×1.0</span>
          </div>
          <div class="boss-stat">
            <div class="boss-stat-top"><span>PRIZE</span><b id="boss-prize">${fmt(Math.round(totalPrize * 0.15))}</b></div>
            <span>TARGET SPOT BONUS</span>
          </div>
        </div>

        <div class="boss-viewport" id="boss-vp">
          <img class="boss-bg-img" id="boss-img" src="${frames[0]}" alt="Stay Puft Rooftop">
          <canvas class="boss-fx" id="boss-fx"></canvas>
          <div class="boss-targets" id="boss-targets">
            ${targets.map((tg, i) => `
              <button class="boss-reticle ${i === weakIdx ? 'weak' : ''}" type="button" data-target="${i}" style="left:${tg.x}%;top:${tg.y}%">
                <b>${tg.label}</b>
                <span>${i === weakIdx ? 'WEAK ×2' : 'AIM'}</span>
              </button>`).join('')}
          </div>
          <div class="boss-callout" id="boss-msg">${callouts[0]}</div>
        </div>

        <div class="boss-charge-row">
          <div class="boss-meter-box">
            <div class="boss-meter-zone"></div>
            <div class="boss-meter-needle" id="boss-needle"></div>
            <div class="boss-meter-lbl">PROTON OVERCHARGE SWEET SPOT</div>
          </div>
          <button class="boss-fire-btn" id="boss-fire" type="button">FIRE STREAMS!</button>
        </div>

        <div class="boss-squad" id="boss-squad"></div>
      </div>`;

    const hpEl = bonusLayer.querySelector('#boss-hp');
    const hpFill = bonusLayer.querySelector('#boss-hp-fill');
    const waveEl = bonusLayer.querySelector('#boss-wave');
    const comboEl = bonusLayer.querySelector('#boss-combo');
    const prizeEl = bonusLayer.querySelector('#boss-prize');
    const vpEl = bonusLayer.querySelector('#boss-vp');
    const imgEl = bonusLayer.querySelector('#boss-img');
    const fxCv = bonusLayer.querySelector('#boss-fx');
    const needleEl = bonusLayer.querySelector('#boss-needle');
    const fireBtn = bonusLayer.querySelector('#boss-fire');
    const msgB = bonusLayer.querySelector('#boss-msg');
    const squadEl = bonusLayer.querySelector('#boss-squad');
    const reticleEls = [...bonusLayer.querySelectorAll('.boss-reticle')];

    const renderSquad = (pose) => {
      squadEl.innerHTML = squads.map((s) => `
        <div class="boss-buster" style="--bc:${s.color}">
          <img src="${ART.busters[s.k][pose]}" alt="${s.k}" draggable="false">
          <span>${BUSTER_META[s.k].label}</span>
        </div>`).join('');
    };
    renderSquad('idle');

    const syncTargets = () => {
      reticleEls.forEach((btn, i) => {
        const isWeak = i === weakIdx;
        btn.classList.toggle('weak', isWeak);
        btn.querySelector('span').textContent = isWeak ? 'WEAK ×2' : 'AIM';
        btn.disabled = busy || wave >= 4;
      });
    };

    const spawnPops = (xNorm, yNorm, label, color) => {
      pops.push({ x: xNorm, y: yNorm, vy: -0.0014, label, color, t0: performance.now() });
    };
    const spawnMallowGlobs = (n = 44) => {
      for (let i = 0; i < n; i++) {
        globs.push({
          x: 0.25 + Math.random() * 0.5,
          y: 0.2 + Math.random() * 0.4,
          vx: (Math.random() - 0.5) * 0.012,
          vy: -(0.003 + Math.random() * 0.009),
          r: 4 + Math.random() * 9,
        });
      }
    };

    let rafId = 0;
    const fxTick = (now) => {
      if (done) return;
      if (wave === 0 && !busy) {
        imgEl.src = Math.floor(now / 520) % 2 === 0 ? ART.staypuftSeq[0] : ART.staypuftSeq[1];
      }
      needlePos = 50 + Math.sin(now * 0.0046) * 44;
      if (needleEl) needleEl.style.left = `${needlePos.toFixed(1)}%`;

      const w = fxCv.clientWidth || 440, h = fxCv.clientHeight || 200;
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (fxCv.width !== Math.round(w * dpr) || fxCv.height !== Math.round(h * dpr)) {
        fxCv.width = Math.round(w * dpr); fxCv.height = Math.round(h * dpr);
      }
      const g = fxCv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);

      if (now < beamUntil) {
        const tx = aimPos.x * w, ty = aimPos.y * h;
        g.save();
        g.globalCompositeOperation = 'screen';
        for (const s of squads) {
          const sx = s.bx * w, sy = h * 0.96;
          for (let pass = 0; pass < 2; pass++) {
            g.beginPath();
            g.moveTo(sx, sy);
            for (let k = 1; k < 10; k++) {
              const p = k / 10;
              const jx = sx + (tx - sx) * p + Math.sin(now * 0.045 + k * 2.1 + s.bx * 9) * (pass ? 5 : 11);
              const jy = sy + (ty - sy) * p + Math.cos(now * 0.038 + k * 1.7 + pass) * (pass ? 4 : 9);
              g.lineTo(jx, jy);
            }
            g.lineTo(tx, ty);
            g.strokeStyle = pass ? '#ffffff' : s.color;
            g.lineWidth = pass ? 2.2 : 6.5;
            g.shadowColor = s.color;
            g.shadowBlur = 14;
            g.stroke();
          }
        }
        const flashR = 18 + Math.sin(now * 0.06) * 8;
        const rg = g.createRadialGradient(tx, ty, 2, tx, ty, flashR * 2);
        rg.addColorStop(0, '#ffffff');
        rg.addColorStop(0.45, 'rgba(255, 196, 60, .85)');
        rg.addColorStop(1, 'rgba(255, 80, 20, 0)');
        g.fillStyle = rg;
        g.beginPath(); g.arc(tx, ty, flashR * 2, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      for (let i = globs.length - 1; i >= 0; i--) {
        const b = globs[i];
        b.x += b.vx; b.y += b.vy; b.vy += 0.00035;
        g.fillStyle = 'rgba(255, 250, 244, .92)';
        g.beginPath(); g.arc(b.x * w, b.y * h, b.r, 0, Math.PI * 2); g.fill();
        if (b.y > 1.15) globs.splice(i, 1);
      }

      for (let i = pops.length - 1; i >= 0; i--) {
        const p = pops[i];
        const age = (now - p.t0) / 1000;
        if (age > 1.15) { pops.splice(i, 1); continue; }
        p.y += p.vy;
        g.save();
        g.globalAlpha = Math.max(0, 1 - age / 1.15);
        g.font = '700 18px "Black Ops One", Oswald, sans-serif';
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.strokeStyle = '#050914';
        g.strokeText(p.label, p.x * w, p.y * h);
        g.fillStyle = p.color;
        g.fillText(p.label, p.x * w, p.y * h);
        g.restore();
      }

      rafId = requestAnimationFrame(fxTick);
    };
    rafId = requestAnimationFrame(fxTick);

    async function fireShot(targetIndex = weakIdx) {
      if (busy || wave >= 4 || done) return;
      busy = true;
      fireBtn.disabled = true;
      syncTargets();

      const tg = targets[targetIndex] || targets[weakIdx];
      const hitWeak = targetIndex === weakIdx;
      const inSweet = Math.abs(needlePos - 50) <= 14;
      aimPos = { x: tg.x / 100, y: tg.y / 100 };

      wave++;
      combo = Math.min(2.5, +(combo + (hitWeak ? 0.3 : 0.1) + (inSweet ? 0.2 : 0)).toFixed(1));
      renderSquad('fire');
      beamUntil = performance.now() + 720;
      vpEl.classList.add('hit');
      bonusLayer.classList.remove('shake'); void bonusLayer.offsetWidth; bonusLayer.classList.add('shake');
      sfx(wave === 4 ? 'boom' : 'proton');

      const hp = hpCurve[wave];
      const shownPrize = wave < 4 ? Math.round(totalPrize * (0.2 + 0.2 * wave)) : totalPrize;
      const dmgLabel = inSweet && hitWeak ? `OVERCHARGE! +${fmt(Math.round(totalPrize * 0.28))}` : hitWeak ? 'WEAK SPOT CRIT!' : 'DIRECT PROTON HIT!';
      spawnPops(aimPos.x, aimPos.y - 0.08, dmgLabel, inSweet ? '#2dff7a' : '#ffe88a');

      imgEl.src = frames[wave];
      hpEl.textContent = `${hp}%`;
      hpFill.style.width = `${hp}%`;
      waveEl.textContent = wave < 4 ? `${wave + 1} / 4` : 'BUSTED!';
      comboEl.textContent = `COMBO ×${combo.toFixed(1)}`;
      prizeEl.textContent = fmt(shownPrize);
      msgB.textContent = callouts[wave];
      setStripStats(`WAVE ${Math.min(4, wave)} / 4 · HP ${hp}% · POT ${fmt(shownPrize)}`);

      await sleep(wave === 4 ? 850 : 680);
      vpEl.classList.remove('hit');

      if (wave < 4) {
        weakIdx = (weakIdx + 1 + Math.floor(Math.random() * 2)) % targets.length;
        busy = false;
        fireBtn.disabled = false;
        fireBtn.textContent = wave === 3 ? 'CROSS THE STREAMS!' : 'FIRE STREAMS!';
        syncTargets();
        if (state.bonusTest) setTimeout(() => fireShot(weakIdx), 360);
      } else {
        bonusLayer.querySelector('#boss-targets').hidden = true;
        fireBtn.textContent = 'STAY PUFT ROASTED!';
        renderSquad('mallow');
        spawnMallowGlobs(56);
        stageVideo.setMode('mallow', 'STAY PUFT ROASTED!', 'ALL 4 GHOSTBUSTERS DRENCHED IN TOASTED MARSHMALLOW GOO!', 7500);
        imgEl.src = ART.staypuftSeq[5];
        await sleep(900);
        imgEl.src = ART.staypuftSeq[6];
        msgB.textContent = `ROASTED! ×${finalMult} TOTAL BET (+${fmt(totalPrize)} CREDITS)`;
        await sleep(900);
        done = true;
        cancelAnimationFrame(rafId);
        bonusLayer.classList.remove('show');
        await sleep(220);
        bonusLayer.hidden = true;
        bonusLayer.innerHTML = '';
        bonusLayer.className = 'bonus-layer';
        await resultCard({
          kicker: 'Stay Puft Boss Defeated',
          title: `×${finalMult} TOTAL BET`,
          value: `+${fmt(totalPrize)}`,
          sub: `Peak Combo ×${combo.toFixed(1)} over Manhattan`,
          art: ART.staypuftSeq[6],
          theme: 'boss',
          ms: 2600,
        });
        exitBonus('boss-mode');
        resolve(totalPrize);
      }
    }

    reticleEls.forEach((btn) => {
      btn.addEventListener('click', () => fireShot(Number(btn.dataset.target)));
    });
    fireBtn.addEventListener('click', () => fireShot(weakIdx));
    if (state.bonusTest) setTimeout(() => fireShot(weakIdx), 450);
  });
}

// ---------- Bonus 2: Ghost Trap 3×5 Hold & Spin (In-Reel Lock-and-Link) ----------
async function runTrapHoldAndSpin(initialGrid) {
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
  let respins = 3;
  const sumVal = () => cells.reduce((a, c) => a + (c ? c.val : 0), 0);

  enterBonus('trap-mode', {
    kicker: 'BONUS 2 · 3+ GHOST TRAPS',
    title: 'GHOST TRAP HOLD & SPIN',
    stats: `RESPINS ${respins} · TRAPPED ${locked} / 15 · POT ${fmt(sumVal())}`,
  }, 'trap');
  stageVideo.setMode('fire', 'GHOST TRAP ACTIVE!', 'LOCK PLASMA ORBS INTO ALL 15 CONTAINMENT SLOTS FOR ×100 GRAND!', 25000);
  sfx('bonus');

  hsLayer.hidden = false;
  const renderBoard = (scanning = false) => {
    hsLayer.innerHTML = cells.map((cell) => cell
      ? `<div class="hs-cell locked"><img src="${ART.sym.orb}" alt=""><b>${fmt(cell.val)}</b></div>`
      : `<div class="hs-cell ${scanning ? 'scanning' : ''}"></div>`).join('');
    setStripStats(`RESPINS ${respins} · TRAPPED ${locked} / 15 · POT ${fmt(sumVal())}`);
    msgEl.textContent = `GHOST TRAP HOLD & SPIN · ${respins} RESPIN${respins === 1 ? '' : 'S'} LEFT · ${locked}/15 ORBS`;
  };
  renderBoard(false);

  const onBoardTap = () => { if (spinWaiter) pressSpin(); };
  hsLayer.addEventListener('click', onBoardTap);

  while (respins > 0 && locked < 15) {
    await waitForSpin({ label: 'RESPIN', autoMs: (state.bonusTest || state.assist) ? 550 : 0 });
    renderBoard(true);
    sfx('proton');
    await sleep(460);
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
    renderBoard(false);
  }

  hsLayer.removeEventListener('click', onBoardTap);
  const grand = locked >= 15 ? tb * 100 : 0;
  const total = sumVal() + grand;
  sfx('bonus');
  await sleep(420);
  hsLayer.hidden = true;
  hsLayer.innerHTML = '';

  await resultCard({
    kicker: grand ? 'ALL 15 SLOTS TRAPPED · GRAND JACKPOT!' : 'Ghost Trap Hold & Spin Complete',
    title: 'GHOST TRAP PAYOUT',
    value: `+${fmt(total)}`,
    sub: `${locked} Plasma Orbs captured${grand ? ` + ${fmt(grand)} GRAND jackpot` : ''}`,
    art: ART.sym.trap,
    theme: 'trap',
    ms: 2600,
  });
  exitBonus('trap-mode');
  return total;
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
  colPool.primeForSpin(nextGrid.flat().filter((s) => BUSTER_SYMS.includes(s)));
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
      await sleep(360);
      enterBonus('surge-mode', {
        kicker: 'CONTAINMENT OVERDRIVE',
        title: 'ECTOPLASM SURGE BONUS',
        stats: `SURGE PAYOUT +${fmt(bonusVal)}`,
      }, 'containment');
      sfx('bonus');
      await resultCard({
        kicker: 'Containment Unit Overdrive',
        title: 'ECTOPLASM SURGE BONUS',
        value: `+${fmt(bonusVal)}`,
        sub: 'The Containment Unit burst with pure ectoplasmic energy!',
        art: ART.sym.slimer,
        theme: 'ecto',
        ms: 2400,
      });
      exitBonus('surge-mode');
      bank.add(bonusVal); spinTotal += bonusVal; animateWin(spinTotal); sparkBurst(2.0);
    }
    saveTubes();
  }

  // Trigger Stay Puft Boss Battle (3+ Plasma Orbs)
  if (res.bossBonus && !isFree) {
    await sleep(420);
    const bossWin = await runStayPuftBossBattle();
    bank.add(bossWin); spinTotal += bossWin; animateWin(spinTotal); sparkBurst(2.5);
    msgEl.textContent = `STAY PUFT BOSS BATTLE PAID ${fmt(bossWin)} CREDITS!`;
  }

  // Trigger Ghost Trap 3×5 Hold & Spin (3+ Ghost Traps)
  if (res.trapBonus && !isFree) {
    await sleep(420);
    const trapWin = await runTrapHoldAndSpin(nextGrid);
    bank.add(trapWin); spinTotal += trapWin; animateWin(spinTotal); sparkBurst(2.2);
    msgEl.textContent = `GHOST TRAP HOLD & SPIN PAID ${fmt(trapWin)} CREDITS!`;
  }

  // Trigger Gozer Rooftop Free Spins (3+ Gozer Portals)
  if (res.freeSpins > 0) {
    await sleep(420);
    const wasFree = isFree;
    state.free += res.freeSpins;
    if (!wasFree) state.freeTotal = 0;
    document.body.classList.add('free-mode');
    fsBanner.hidden = false;
    fsLeftEl.textContent = String(state.free);
    enterBonus('free-mode', {
      kicker: "GOZER'S ROOFTOP TEMPLE",
      title: `${res.freeSpins} FREE SPINS`,
      stats: `${state.free} SPINS LEFT · GHOSTBUSTERS STAY LOCKED`,
    }, 'rooftop');
    stageVideo.setMode('portal', 'GOZER TEMPLE OPENED!', `${res.freeSpins} FREE SPINS · ALL GHOSTBUSTER COLUMNS STAY LOCKED!`, 12000);
    sfx('bonus');
    await resultCard({
      kicker: "Gozer's Rooftop Temple",
      title: `${res.freeSpins} FREE SPINS`,
      sub: 'Every Ghostbuster who expands stays LOCKED across all 3 rows for the entire rooftop battle!',
      art: ART.sym.gozer,
      tap: 'Tap to defend Manhattan',
      theme: 'gozer',
      ms: 2100,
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

  // Keep upper strip stats updated during Gozer Free Spins
  if (state.free > 0) {
    setStripStats(`${state.free} SPINS LEFT · WON ${fmt(state.freeTotal)}`);
  }

  // End Free Spins
  if (isFree && state.free === 0) {
    document.body.classList.remove('free-mode');
    fsBanner.hidden = true;
    state.lockedCols = {};
    paintExpandedCols();
    await sleep(380);
    sfx('bonus');
    await resultCard({
      kicker: 'Gozer Banished',
      title: 'ROOFTOP FREE SPINS TOTAL',
      value: `+${fmt(state.freeTotal)}`,
      sub: 'Manhattan is safe and your Ghostbusters locked in huge wins!',
      art: ART.sym.gozer,
      theme: 'gozer',
      ms: 2500,
    });
    exitBonus('free-mode');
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
  canSpin: () => !state.spinning && state.free === 0 && !state.inBonus,
  spin: () => { if (!state.spinning && state.free === 0 && !state.inBonus) spin(); },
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
  if (act === 'spin') pressSpin();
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
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); pressSpin(); }
});

window.__ghostbustersSlots = { spin, pressSpin, state, tubeState, toggleDrawer, toggleBonusTestMode, startChosenBonus, autoSpin, decks, stageVideo, colPool, theater };
if (decks[demo]) setTimeout(() => spin(decks[demo]), 400);
