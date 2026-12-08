// Ghostbusters: Who Ya Gonna Call? (Bay 07) · Dual-Screen Firehouse Video Cabinet
// Upper deck: one persistent <video> that crossfades between looping clips (a canvas holds the last frame
// during each source swap, then fades out), plus a transparent FX canvas on top (Ecto-1 drive-bys, ghost
// fly-bys, proton beams, Stay Puft blast) drawn from the art already in the repo.
// VIDEO NOTE: stage-loop-1..4.mp4 and stage-bonus-*.mp4 are original generated scenes (firehouse at night,
// haunted library, rainy street, haunted hotel hall, energy monster, ghost trap beam, rooftop portal,
// containment vault). No actors, logos or film characters were generated. 768x432 H.264, about 6s each.
// Lower deck: 3x5 reels, sticky full-column Ghostbuster wilds, and 4 in-cabinet bonus rounds (no pop-ups):
//   1. Stay Puft Showdown (3+ Plasma Orbs)    2. Ghost Trap Hold & Spin (3+ Ghost Traps, on the reels)
//   3. Gozer Rooftop Free Spins (3+ Gozer)    4. Containment Breach (fill the 3 tubes, match-3 pick)
import {
  COLS, ROWS, LINES, LINE_COLORS, BUSTER_SYMS, SCATTERS, PAY, REGULAR_SYMS,
  spinGrid, detectNewExpansions, evaluate,
  BOSS_START_SPINS, BOSS_SPIN_CAP, BOSS_LINE_SCALE, BOSS_BLAST_SCALE, BOSS_SPECIALS, BOSS_PERSIST_MULT,
  bossCellKey, spinBossGrid, evaluateBoss,
  TRAP_RESPINS, ORB_VALUES, GRAND_MULT, trapStartCells, trapRespin, trapTotal,
  TUBE_SEG, METER_CAP, BREACH_GHOSTS, meterCharges, applyMeter, breachPlan,
} from './ghostbusters-math.mjs?v=4';

import {
  LINE_BETS, pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin,
} from '../../js/play-controls.mjs';
import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';

const ASSET_V = '4'; // bump when re-encoding clips so phones drop stale cached media
const media = (file) => new URL(`../../assets/ghostbusters/${file}?v=${ASSET_V}`, import.meta.url).href;
// Characters that have an animated 320x576 column clip (assets/ghostbusters/col-<name>.mp4).
const COL_CLIPS = ['peter', 'ray', 'egon', 'winston'];
const hasClip = (k) => COL_CLIPS.includes(k);
const MEDIA = {
  loops: [1, 2, 3, 4].map((n) => media(`stage-loop-${n}.mp4`)),
  loopPoster: media('stage-loop-1.webp'),
  bonus: {
    boss: media('stage-bonus-boss.mp4'),
    trap: media('stage-bonus-trap.mp4'),
    gozer: media('stage-bonus-rooftop.mp4'),
    breach: media('stage-bonus-containment.mp4'),
  },
  col: Object.fromEntries(BUSTER_SYMS.filter(hasClip).map((k) => [k, media(`col-${k}.mp4`)])),
  colPoster: Object.fromEntries(BUSTER_SYMS.map((k) => [k, media(`tall-${k}.webp`)])),
};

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
    case 'tick': tone(1500, 0.025, { type: 'square', vol: 0.02 }); break;
    case 'lock': tone(660, 0.09, { type: 'triangle', vol: 0.07 }); tone(990, 0.12, { type: 'sine', vol: 0.06, at: 0.06 }); break;
    case 'chime': [784, 1046, 1318].forEach((f, i) => tone(f, 0.16, { type: 'sine', vol: 0.06, at: i * 0.06 })); break;
    case 'lose': tone(300, 0.3, { type: 'sawtooth', vol: 0.05, slide: -180 }); break;
    case 'slime': tone(140, 0.35, { type: 'sine', vol: 0.09, slide: 260 }); tone(90, 0.3, { type: 'triangle', vol: 0.07, at: 0.08, slide: 120 }); break;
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(draw); });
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
  ghosts: {
    electro: asset('ghost-electro.webp'),
    library: asset('ghost-library.webp'),
    taxi:    asset('ghost-taxi.webp'),
    slimer:  asset('gb-slimer.webp'),
  },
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
  orb:       'Plasma Orb (Stay Puft Showdown)',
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
const BETS = LINE_BETS;
const ALL_REEL_SYMS = [...Object.keys(PAY), ...SCATTERS, ...BUSTER_SYMS];
const BOSS_POOL = [...REGULAR_SYMS, ...REGULAR_SYMS, ...BOSS_SPECIALS];
const BOSS_SYM_META = {
  px2:   { label: 'WILD ×2', sub: 'PERSISTENT', color: '#2dff7a', img: 'proton' },
  px3:   { label: 'WILD ×3', sub: 'PERSISTENT', color: '#ff8c1a', img: 'wild' },
  px4:   { label: 'WILD ×4', sub: 'PERSISTENT', color: '#ff3366', img: 'orb' },
  plus1: { label: '+1 SPIN', sub: 'EXTRA SPIN', color: '#38e8ff', img: 'pke' },
};
const METER_KEY = 'ghostbusters.meter.v2';
const TUBES_META = [
  { cls: 'tube-green', label: 'Ecto Slime' },
  { cls: 'tube-gold', label: 'PKE Charge' },
  { cls: 'tube-red', label: 'Gozer Core' },
];
const BREACH_COLOR = { electro: '#ffe033', library: '#8f9bff', taxi: '#ff4fa8', slimer: '#2dff7a' };
const BREACH_NAME = { electro: 'Electro Ghost', library: 'Library Ghost', taxi: 'Taxi Ghost', slimer: 'Slimer' };

const state = {
  betIdx: 4, // 10 per line = 100 total bet
  free: 0, freeTotal: 0, freeWon: 0, freeBet: 0, baseLocks: null,
  spinning: false, inBonus: false,
  lockedCols: {},
  grid: [
    ['ecto1', 'slimer', 'pke'],
    ['firehouse', 'wild', 'staypuft'],
    ['slimer', 'proton', 'ecto1'],
    ['staypuft', 'firehouse', 'pke'],
    ['proton', 'ecto1', 'slimer'],
  ],
  bonusTest: false, bonusIdx: 0, forceBonus: null, assist: false,
};

const meter = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(METER_KEY) || '{}');
    return { charge: Math.max(0, Math.min(METER_CAP - 1, Number(s.charge) || 0)) };
  } catch { return { charge: 0 }; }
})();
function saveMeter() { try { localStorage.setItem(METER_KEY, JSON.stringify({ charge: meter.charge })); } catch { /* private mode */ } }

const lineBet = () => BETS[state.betIdx];
const totalBet = () => lineBet() * LINES.length;
const activeLineBet = () => (state.free > 0 || state.freeTotal > 0 ? state.freeBet : lineBet());

// ---------- Render the Firehouse dual-screen cabinet ----------
const root = document.getElementById('app');
function cellHtml(sym, extra = '') {
  const bMeta = BOSS_SYM_META[sym];
  if (bMeta) {
    return `<div class="cell cs-boss cs-${sym} ${extra}" data-sym="${sym}" style="--bc:${bMeta.color}">
      <img src="${ART.sym[bMeta.img]}" alt="${bMeta.label}" draggable="false">
      <div class="cs-badge"><b>${bMeta.label}</b><span>${bMeta.sub}</span></div>
    </div>`;
  }
  return `<div class="cell ${extra}" data-sym="${sym}"><img src="${ART.sym[sym]}" alt="${NAMES[sym] || sym}" draggable="false"></div>`;
}

root.innerHTML = `
  <div class="gb-shell">
    <div class="gb-topper">
      <div class="siren-dome siren-blue" aria-hidden="true"></div>
      <div class="gb-marquee">
        <img class="gb-marquee-emblem" src="${ART.emblem}" alt="" draggable="false">
        <div class="gb-marquee-text">
          <h1>GHOSTBUSTERS</h1>
          <div class="gb-marquee-sub">WHO YA GONNA CALL? · 4 BONUS ROUNDS · STICKY GHOSTBUSTER WILDS</div>
        </div>
        <img class="gb-marquee-emblem" src="${ART.emblem}" alt="" draggable="false">
      </div>
      <div class="siren-dome siren-red" aria-hidden="true"></div>
    </div>

    <div class="gb-cabinet">
      <div class="cab-frame">
        <div class="ecto-rail" aria-hidden="true"><div class="ecto-tube"></div><div class="ecto-tube"></div></div>

        <div class="screens-col">
          <section class="upper-screen" aria-label="Animated video screen">
            <div class="upper-video">
              <div class="uv-idle"><canvas class="uv-hold" aria-hidden="true"></canvas></div>
              <canvas id="topbox-canvas" aria-hidden="true"></canvas>
              <div class="uv-flare" aria-hidden="true"></div>
              <div class="uv-vignette" aria-hidden="true"></div>
              <div class="upper-video-hud">
                <div class="video-top">
                  <span class="video-pill" id="video-pill">NYC PATROL · P.K.E. ACTIVE</span>
                  <div class="jp-strip" aria-label="Ghost Trap jackpots">
                    <span class="jp-chip">MINI <b id="jp-mini">1,000</b></span>
                    <span class="jp-chip">MAJOR <b id="jp-major">2,500</b></span>
                    <span class="jp-chip grand">GRAND <b id="jp-grand">10,000</b></span>
                  </div>
                </div>
                <div class="video-caption" id="video-caption">GHOSTBUSTERS EXPAND INTO FULL-COLUMN WILDS AND STICK!</div>
              </div>
              <div class="uv-host" hidden aria-hidden="true"><img alt="" draggable="false"><span></span></div>
              <div class="bonus-strip" hidden><span class="bs-kicker"></span><b class="bs-title"></b><span class="bs-stats"></span></div>
              <button class="uv-play-pill" type="button" hidden aria-label="Play the video screen">▶ PLAY SCREEN</button>
            </div>
            <div class="tubes-strip" id="tubes-strip"></div>
          </section>

          <section class="lower-screen" aria-label="Containment Grid 3x5 Reels">
            <div class="fs-banner" hidden>
              <img src="${ART.sym.gozer}" alt="">
              <span>GOZER ROOFTOP FREE SPINS · <b class="fs-left">0</b> LEFT · GHOSTBUSTERS STAY LOCKED</span>
            </div>

            <div class="reel-stage">
              <div class="line-stack" aria-label="Paylines 1 to 5">
                ${[0, 1, 2, 3, 4].map((i) => `<span class="line-tag" data-line="${i}" style="--c:${LINE_COLORS[i]}" title="Preview payline ${i + 1}">${i + 1}</span>`).join('')}
              </div>
              <div class="reels-outer">
                <div class="grid-ribbon">CONTAINMENT GRID</div>
                <div class="reels">
                  ${Array.from({ length: COLS }, (_, i) => `<div class="reel" data-r="${i}"><div class="strip"></div></div>`).join('')}
                  <div class="lock-layer" aria-hidden="true"></div>
                  <div class="expand-layer" aria-hidden="true"></div>
                  <div class="hs-layer" hidden></div>
                  <svg class="lines-overlay" aria-hidden="true"></svg>
                  <div class="fx-layer" aria-hidden="true"></div>
                  <canvas class="coin-canvas" aria-hidden="true"></canvas>
                  <div class="win-flash"><span></span></div>
                  <div class="screen-glass" aria-hidden="true"></div>
                </div>
              </div>
              <div class="line-stack" aria-label="Paylines 6 to 10">
                ${[5, 6, 7, 8, 9].map((i) => `<span class="line-tag" data-line="${i}" style="--c:${LINE_COLORS[i]}" title="Preview payline ${i + 1}">${i + 1}</span>`).join('')}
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

      <div class="gb-deck">
        <div class="deck-left">
          <button class="sq-btn" data-act="drawer" type="button">INFO<small>PAYS</small></button>
          <button class="sq-btn" data-act="minus" type="button" aria-label="Decrease bet">−<small>BET</small></button>
          <button class="sq-btn" data-act="plus" type="button" aria-label="Increase bet">+<small>BET</small></button>
          <button class="sq-btn accent" data-act="max" type="button">MAX<small>BET</small></button>
          ${autoSpinHTML({ btnClass: 'sq-btn', compact: true })}
        </div>
        <div class="deck-pad">
          <span class="msg">3×5 · 10 PAYLINES · GHOSTBUSTERS BECOME STICKY FULL-COLUMN WILDS</span>
          <div class="win-read"><span>WIN</span><b class="win-val">0</b></div>
        </div>
        <div class="spin-ring">
          <button class="spin-btn" data-act="spin" type="button">BUST!</button>
        </div>
      </div>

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
        <p class="pt-drawer-note">10 paylines, wins pay left to right (line bet × the number shown). Tap or hover the numbered squares beside the reels to preview a payline.</p>
        <div class="pt-head"><span></span><span>Symbol</span><b>×2</b><b>×3</b><b>×4</b><b>×5</b></div>
        ${Object.entries(PAY).map(([k, v]) => `
          <div class="pt-row">
            <img src="${ART.sym[k]}" alt="">
            <span>${NAMES[k]}</span>
            <b>${v[2] || '-'}</b><b>${v[3] || '-'}</b><b>${v[4] || '-'}</b><b>${v[5] || '-'}</b>
          </div>`).join('')}
        <div class="pt-scatters-grid">
          <div class="pt-scatter"><img src="${ART.sym.peter}" alt=""><div><b>Sticky Ghostbuster Wilds</b><br>Venkman (×3), Stantz, Spengler and Zeddemore (×2) fill their whole reel as a wild and stay for the next spin. Multipliers combine up to ×8.</div></div>
          <div class="pt-scatter"><img src="${ART.sym.orb}" alt=""><div><b>1 · 3+ Plasma Orbs: Stay Puft Showdown</b><br>Fight off Stay Puft across ${BOSS_START_SPINS} bonus spins (up to ${BOSS_SPIN_CAP})! Special Persistent ×2, ×3, and ×4 Proton Wilds lock on the reels for the rest of the bonus, plus +1 Extra Spin symbols!</div></div>
          <div class="pt-scatter"><img src="${ART.sym.trap}" alt=""><div><b>2 · 3+ Ghost Traps: Hold &amp; Spin</b><br>The reels become a 15-slot trap. 3 respins, reset every time a plasma orb lands. MINI ×10, MAJOR ×25, and fill all 15 for the GRAND ×100.</div></div>
          <div class="pt-scatter"><img src="${ART.sym.gozer}" alt=""><div><b>3 · 3+ Gozer Portals: Rooftop Free Spins</b><br>8, 12 or 15 free spins. Every Ghostbuster that expands stays locked as a wild until the round ends.</div></div>
          <div class="pt-scatter"><img src="${ART.ghosts.slimer}" alt=""><div><b>4 · Fill the 3 tubes: Containment Breach</b><br>Wilds and Ghostbusters charge the tubes. When all 3 are full, open canisters until you find 3 of the same ghost. Slimer pays 15×.</div></div>
        </div>
        <div class="pt-test-bar">
          <div class="pt-test-copy">
            <b>Auto Test</b>
            <span>Hands-free tour of all 4 bonuses: Stay Puft Showdown, Ghost Trap Hold &amp; Spin, Gozer Rooftop Free Spins, Containment Breach.</span>
          </div>
          <button class="pill-btn test-mode-btn" data-act="test-mode" type="button" aria-pressed="false">Auto Test</button>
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
const upperEl = $('.upper-video');
const bonusLayer = $('.bonus-layer');
const hsLayer = $('.hs-layer');
const fxLayer = $('.fx-layer');
const cabinetEl = $('.gb-cabinet');

let lineTimer = 0;
let lastEval = null;

// ---------- Upper deck FX canvas (subtle ambient sparks only; video owns the stage) ----------
const DEFAULT_PILL = 'NYC PATROL · P.K.E. ACTIVE';
const DEFAULT_CAP = 'GHOSTBUSTERS EXPAND INTO FULL-COLUMN WILDS AND STICK!';
const theater = (() => {
  const cv = document.getElementById('topbox-canvas');
  const g = cv.getContext('2d');
  let w = 860, h = 430;
  const resize = () => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = Math.max(320, Math.round((r.width || 620) * dpr));
    h = cv.height = Math.max(160, Math.round((r.height || 310) * dpr));
  };
  resize(); addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);

  const sparks = Array.from({ length: 24 }, () => ({
    x: Math.random(), y: Math.random(), vy: -(0.0007 + Math.random() * 0.0016),
    r: 0.8 + Math.random() * 1.6, p: Math.random() * Math.PI * 2,
  }));

  let mode = 'patrol', modeStart = 0, modeUntil = 0, running = false;
  function setMode(next, pill, caption, ms = 4800) {
    mode = next; modeStart = performance.now(); modeUntil = modeStart + ms;
    if (pill) videoPillEl.textContent = pill;
    if (caption) videoCapEl.textContent = caption;
  }
  function frame(t) {
    if (document.hidden) { running = false; return; }
    if (mode !== 'patrol' && t > modeUntil && !state.inBonus) {
      mode = 'patrol'; videoPillEl.textContent = DEFAULT_PILL; videoCapEl.textContent = DEFAULT_CAP;
    }
    g.clearRect(0, 0, w, h);
    const firing = mode === 'fire' || (state.spinning && !state.inBonus);
    const col = mode === 'portal' ? '217,70,239' : mode === 'mallow' ? '255,250,240' : firing ? '255,212,90' : '45,255,122';
    for (const s of sparks) {
      s.y += s.vy * (firing ? 2.0 : 1);
      if (s.y < -0.05) { s.y = 1.05; s.x = Math.random(); }
      const a = 0.2 + 0.45 * Math.abs(Math.sin(s.p + t * 0.002));
      g.fillStyle = `rgba(${col},${a.toFixed(2)})`;
      g.beginPath(); g.arc((s.x + Math.sin(t * 0.0014 + s.p) * 0.015) * w, s.y * h, s.r * (h / 300), 0, Math.PI * 2); g.fill();
    }
    requestAnimationFrame(frame);
  }
  const start = () => { if (!running && !document.hidden) { running = true; requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', start);
  start();
  return { setMode, get mode() { return mode; } };
})();

// ---------- Polite sequential media preloader (warms the HTTP cache; elements stream the real URL) ----------
const preloadedMedia = new Set();
const mediaPreloader = (() => {
  const queue = [...MEDIA.loops.slice(1), ...Object.values(MEDIA.bonus), ...BUSTER_SYMS.filter(hasClip).map((k) => MEDIA.col[k])];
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

// ---------- Upper video deck: ONE persistent <video>, canvas frame-hold crossfade over src swaps ----------
const stageVideo = (() => {
  const wrap = upperEl.querySelector('.uv-idle');
  const hold = wrap.querySelector('.uv-hold');
  const pill = upperEl.querySelector('.uv-play-pill');
  const MIN_SEGMENT_S = 11; // each ~6s seamless loop plays twice, then rotates to the next scene
  const v = document.createElement('video');
  v.className = 'uv-vid';
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto';
  for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'autoplay', 'disablepictureinpicture']) v.setAttribute(a, '');
  v.poster = MEDIA.loopPoster;
  v.src = MEDIA.loops[0];
  hold.after(v);

  let idx = 0, passes = 0, needPasses = 1, lastT = 0, swaps = 0;
  let bonusUrl = MEDIA.bonus.boss;
  let mode = 'idle', playPending = false, swapping = false, live = false, lastError = '';

  const markLive = () => {
    pill.hidden = true;
    if (!live) { live = true; upperEl.classList.add('video-live'); v.removeAttribute('poster'); mediaPreloader.start(600); }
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
  // Fade the held frame out once the new clip is actually drawing: that is the crossfade.
  const releaseHold = () => {
    if (!swapping) return;
    const done = () => { if (!swapping) return; swapping = false; hold.classList.remove('on'); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => setTimeout(done, 40));
    setTimeout(done, 260);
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
  v.addEventListener('error', () => { lastError = 'MediaError'; swapping = false; hold.classList.remove('on'); });

  pill.addEventListener('click', (e) => { e.stopPropagation(); v.muted = true; play(); });
  upperEl.addEventListener('click', () => { if (v.paused) { v.muted = true; play(); } });
  setTimeout(() => { if (v.paused || v.currentTime < 0.05) pill.hidden = false; }, 1600);
  play();

  return {
    setBonus(on, url = MEDIA.bonus.boss) {
      const want = on ? 'bonus' : 'idle';
      if (want === mode && (!on || url === bonusUrl)) return;
      bonusUrl = url; mode = want;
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
// ---------- Full-column character wild videos (pool of persistent, tap-unlocked 320x576 elements) ----------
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
    if (!v.dataset.url) {
      v.dataset.url = MEDIA.col[v.dataset.buster];
      v.preload = 'auto';
      v.src = v.dataset.url;
    }
  };
  for (const k of BUSTER_SYMS.filter(hasClip)) { vids[k] = makeVid(k); pool.appendChild(vids[k]); }
  const inUse = (v) => v.parentElement !== pool;
  let blessed = false;
  return {
    primeForSpin(busters) {
      const list = (blessed ? [...new Set(busters)] : BUSTER_SYMS).filter(hasClip);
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
      if (!hasClip(k)) return null;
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
      el.className = `exp-col exp-${info.buster}${hasClip(info.buster) ? '' : ' exp-still'}`;
      el.dataset.col = c;
      el.dataset.buster = info.buster;
      el.style.setProperty('--c', c);
      el.style.setProperty('--ec', meta.color);
      el.innerHTML = `<img class="exp-fallback" src="${MEDIA.colPoster[info.buster] || ART.tall[info.buster]}" alt="${meta.label}" draggable="false">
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
        try { v.currentTime = 0; } catch { /* not loaded yet */ }
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      }
      layer.appendChild(el);
    } else {
      const span = el.querySelector('.exp-badge-bot span');
      if (span) span.textContent = lockText;
    }
  }
}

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
  if (lastEval && lastEval.wins?.length) showWins(lastEval, lastEval.payScale || 1);
  else { $('.lines-overlay').innerHTML = ''; $('.reels').classList.remove('has-win'); }
}

function showWins(res, payScale = 1) {
  lastEval = res;
  lastEval.payScale = payScale;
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
    const payout = fmt(Math.round(w.pay * activeLineBet() * payScale));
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

// ---------- 60fps Physical Reel Physics ----------
function animateReel(col, targetCol, durationMs, delayMs, pool = ALL_REEL_SYMS) {
  return new Promise((resolve) => {
    const strip = strips[col], reel = reelsEls[col];
    const cellH = reel.clientHeight / ROWS;
    const fillerCount = Math.max(11, Math.round(durationMs / 44));
    const filler = Array.from({ length: fillerCount }, () => pool[Math.floor(Math.random() * pool.length)]);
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
            if (SCATTERS.includes(sym) || BUSTER_SYMS.includes(sym) || BOSS_SPECIALS.includes(sym)) {
              strips[col].children[r]?.classList.add('cell-land');
            }
          });
          resolve();
        }
      };
      requestAnimationFrame(step);
    }, delayMs);
  });
}

function paintTubes(surgeIdx = -1) {
  const items = TUBES_META.map((m, idx) => {
    const fill = Math.max(0, Math.min(TUBE_SEG, meter.charge - idx * TUBE_SEG));
    const pct = Math.round((fill / TUBE_SEG) * 100);
    const hot = fill >= TUBE_SEG ? 'full' : fill >= TUBE_SEG - 2 ? 'hot' : '';
    return `<div class="tube-unit ${m.cls} ${hot} ${idx === surgeIdx ? 'surge' : ''}" data-m="${idx}" title="${m.label}: ${fill} of ${TUBE_SEG}">
      <img class="tube-img" src="${ART.tubeFrame}" alt="" draggable="false">
      <div class="tube-glass"><div class="tube-fill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');
  $('#tubes-strip').innerHTML = `<div class="tubes-trio">${items}</div>
    <div class="tubes-tagline">WILDS &amp; GHOSTBUSTERS CHARGE THE TUBES · <b>${meter.charge} / ${METER_CAP}</b> · FILL ALL 3 FOR CONTAINMENT BREACH</div>`;
}

function syncBet() {
  const tb = totalBet();
  sfBetEl.textContent = fmt(tb);
  $('#jp-mini').textContent = fmt(tb * 10);
  $('#jp-major').textContent = fmt(tb * 25);
  $('#jp-grand').textContent = fmt(tb * GRAND_MULT);
  if (!sfMidPill.classList.contains('win-lit')) {
    sfMidLbl.textContent = 'GRAND:';
    sfMidVal.textContent = fmt(tb * GRAND_MULT);
  }
}

paint(); paintExpandedCols(); paintTubes(); syncBet();

// ---------- Win presentation (all inside the cabinet) ----------
function banner(text, cls = '', hold = 1600) {
  const f = $('.win-flash');
  f.firstElementChild.textContent = text;
  f.className = `win-flash show ${cls}`;
  clearTimeout(banner.t);
  banner.t = setTimeout(() => { f.className = 'win-flash'; }, hold);
}
async function rollup(amount) {
  sfMidPill.classList.add('win-lit');
  sfMidLbl.textContent = 'WIN:';
  const ms = Math.min(2600, 420 + 32 * (amount / Math.max(1, totalBet())));
  const t0 = performance.now();
  let nextTick = 0;
  await new Promise((res) => {
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const shown = Math.round(amount * (1 - Math.pow(1 - k, 3)));
      winVal.textContent = fmt(shown);
      sfMidVal.textContent = '+' + fmt(shown);
      if (now > nextTick && k < 1) { sfx('tick'); nextTick = now + 80; }
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
async function presentWin(res, amount) {
  if (amount <= 0) return;
  showWins(res);
  const m = amount / totalBet();
  cabinetEl.classList.add('win-pulse');
  if (m >= 25) {
    sfx('boom'); sparkBurst(2.6); banner(`STAY PUFT MEGA WIN · ${fmt(amount)}`, 'mega', 2600);
    theater.setMode('mallow', 'STAY PUFT EXPLOSION!', `MEGA WIN +${fmt(amount)} · MARSHMALLOW EVERYWHERE!`, 4200);
  } else if (m >= 10) {
    sfx('big'); sparkBurst(2); banner(`ECTO BIG WIN · ${fmt(amount)}`, 'big', 1900);
    theater.setMode('fire', 'CROSS THE STREAMS!', `BIG WIN +${fmt(amount)}`, 3000);
  } else if (m >= 3) {
    sfx('big'); sparkBurst(1.4); banner(`NICE CATCH · +${fmt(amount)}`, '', 1300);
  } else { sfx('win'); sparkBurst(0.8); }
  await rollup(amount);
}

// ---------- Beams, sparks and pop-up numbers (cabinet coordinates) ----------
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
function elementBeam(fromEl, toEl, color, { fromY = 0.5, ms = 620, width = 10 } = {}) {
  const s = relRect(fromEl), t = relRect(toEl);
  const x0 = s.x + s.w / 2, y0 = s.y + s.h * fromY;
  const x1 = t.x + t.w / 2, y1 = t.y + t.h / 2;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI - 90;
  const b = document.createElement('div');
  b.className = 'sky-beam';
  b.style.cssText = `left:${x0}px;top:${y0}px;height:${len}px;--bc:${color};--bw:${width}px;transform:rotate(${ang}deg)`;
  cabinetEl.appendChild(b);
  b.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 1 }, { clipPath: 'inset(0 0 0% 0)', opacity: 1, offset: 0.45 }, { clipPath: 'inset(0 0 0% 0)', opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' })
    .finished.then(() => b.remove());
  return sleep(ms * 0.45);
}
// Beam from the upper video screen down onto something on the reels.
function skyBeam(targetEl, color, ms = 700) {
  upperFlare(color);
  sfx('proton');
  return elementBeam(upperEl, targetEl, color, { fromY: 0.8, ms, width: 13 });
}
function sparkle(el, color, n = 16) {
  const r = relRect(el);
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'spark';
    const a = Math.random() * Math.PI * 2, d = 22 + Math.random() * 46;
    p.style.cssText = `left:${r.x + r.w / 2}px;top:${r.y + r.h / 2}px;--sc:${i % 3 === 0 ? '#fff6d6' : color}`;
    cabinetEl.appendChild(p);
    p.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(.2)`, opacity: 0 }], { duration: 600 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' })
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
function cellProbe(c, r) {
  const reels = $('.reels');
  const W = reels.clientWidth, H = reels.clientHeight;
  const d = document.createElement('i');
  d.className = 'cell-probe';
  d.style.cssText = `left:${(c * W) / COLS}px;top:${(r * H) / ROWS}px;width:${W / COLS}px;height:${H / ROWS}px`;
  fxLayer.appendChild(d);
  return d;
}
function flyToTube(cell, tubeIdx) {
  const img = cell.querySelector('img');
  const tube = root.querySelector(`.tube-unit[data-m="${tubeIdx}"]`) || root.querySelector('.tube-unit');
  if (!img || !tube) return;
  const a = img.getBoundingClientRect();
  const d = tube.getBoundingClientRect();
  const ghost = img.cloneNode();
  ghost.className = 'fly-ghost';
  ghost.style.left = a.left + 'px'; ghost.style.top = a.top + 'px';
  document.body.appendChild(ghost);
  ghost.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${d.left + d.width / 2 - a.left - 24}px, ${d.top + d.height / 2 - a.top - 24}px) scale(.35)`, opacity: 0.9 },
  ], { duration: 640, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).finished.then(() => ghost.remove());
}

// ---------- Upper-deck bonus ribbon + host card ----------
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
  boss: { img: ART.stage.spWalk1, name: 'STAY PUFT', pill: 'STAY PUFT SHOWDOWN', mode: 'fire' },
  trap: { img: ART.sym.trap, name: 'GHOST TRAP', pill: 'GHOST TRAP OPEN', mode: 'patrol' },
  gozer: { img: ART.sym.gozer, name: 'GOZER PORTAL', pill: 'GOZER ROOFTOP', mode: 'portal' },
  breach: { img: ART.ghosts.slimer, name: 'GHOSTS LOOSE', pill: 'CONTAINMENT BREACH', mode: 'patrol' },
};
function showHost() {
  // Upper video clip owns the full screen during bonuses (no floating host portrait box over the video).
  const hEl = upperEl.querySelector('.uv-host');
  if (hEl) { hEl.hidden = true; hEl.classList.remove('in'); }
}
function enterBonus(key, strip) {
  state.inBonus = true;
  document.body.classList.add('bonus-mode', `${key}-mode`);
  stageVideo.setBonus(true, MEDIA.bonus[key]);
  bonusStrip(true, strip);
  showHost(key);
  const h = BONUS_HOST[key];
  theater.setMode(h.mode, h.pill, strip.title, 600000);
}
function exitBonus(key) {
  state.inBonus = false;
  document.body.classList.remove('bonus-mode', `${key}-mode`);
  bonusStrip(false);
  showHost(null);
  stageVideo.setBonus(false);
  theater.setMode('patrol', DEFAULT_PILL, DEFAULT_CAP, 0);
}

// ---------- In-cabinet prompts: the BUST! button becomes RESPIN / FIRE / CONTINUE ----------
let spinWaiter = null;
const autoAdvance = () => state.bonusTest || autoSpin.running;
function waitForSpin({ label = 'RESPIN', autoMs = 0 } = {}) {
  return new Promise((resolve) => {
    let t = 0;
    const done = () => { clearTimeout(t); spinWaiter = null; spinBtn.textContent = 'BUST!'; spinBtn.classList.remove('prompt'); spinBtn.disabled = true; resolve(); };
    spinWaiter = done;
    spinBtn.textContent = label;
    spinBtn.classList.add('prompt');
    spinBtn.disabled = false;
    const ms = state.bonusTest ? Math.min(autoMs || 900, 900) : autoSpin.running ? (autoMs || 1400) : autoMs;
    if (ms) t = setTimeout(done, ms);
  });
}
function pressSpin() {
  unlockMedia();
  if (spinWaiter) { sfx('click'); spinWaiter(); return; }
  spin();
}

// In-cabinet result card on the lower screen (auto-dismiss, tap to skip).
function resultCard({ kicker, title, value, sub = '', theme = 'ecto', ms = 2800 }) {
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
    t = setTimeout(close, state.bonusTest ? Math.min(ms, 1900) : ms);
    setTimeout(() => bonusLayer.addEventListener('click', close), 350);
  });
}
function openLayer(cls, html) {
  bonusLayer.hidden = false;
  bonusLayer.className = `bonus-layer ${cls}`;
  bonusLayer.innerHTML = html;
  requestAnimationFrame(() => bonusLayer.classList.add('show'));
}
async function closeLayer() {
  bonusLayer.classList.remove('show');
  await sleep(260);
  bonusLayer.hidden = true; bonusLayer.innerHTML = ''; bonusLayer.className = 'bonus-layer';
}

// ======================================================================================
// BONUS 1 · STAY PUFT SHOWDOWN (3+ Plasma Orbs):
// Fight off the Stay Puft Marshmallow Man by spinning the 3x5 reels while the upper
// screen plays the battle video. Introduces special persistent x2, x3 and x4 wilds
// that lock onto the reels for the remaining spins, plus +1 Extra Spin symbols!
// ======================================================================================
function mountBossLockTile(c, r, sym) {
  const lockLayer = $('.lock-layer');
  const m = BOSS_SYM_META[sym] || BOSS_SYM_META.px2;
  const el = document.createElement('div');
  el.className = `lock-tile lt-${sym} fresh`;
  el.style.gridColumn = String(c + 1);
  el.style.gridRow = String(r + 1);
  el.style.setProperty('--bc', m.color);
  el.dataset.key = String(bossCellKey(c, r));
  el.innerHTML = `<img src="${ART.sym[m.img]}" alt="${m.label}" draggable="false">
    <div class="lt-badge"><b>${m.label}</b><span>LOCKED</span></div>`;
  lockLayer.appendChild(el);
  return el;
}

function mountCellFx(c, r, cls, html, ms = 1800) {
  const el = document.createElement('div');
  el.className = `cell-fx ${cls}`;
  el.style.gridColumn = String(c + 1);
  el.style.gridRow = String(r + 1);
  el.innerHTML = html;
  fxLayer.appendChild(el);
  if (ms) setTimeout(() => el.remove(), ms);
  return el;
}

async function stayPuftShowdown() {
  const tb = totalBet();
  const lb = lineBet();
  const savedLocks = state.lockedCols;
  state.lockedCols = {};
  paintExpandedCols();
  const lockLayer = $('.lock-layer');
  lockLayer.innerHTML = '';
  fxLayer.innerHTML = '';

  const locked = new Map();
  let left = BOSS_START_SPINS;
  let total = BOSS_START_SPINS;
  let played = 0;
  let totalWin = 0;

  const updateHud = () => {
    const multList = [...locked.values()].map((x) => `×${x.mult}`);
    const lockSummary = multList.length ? multList.join(' ') : 'NONE YET';
    const hp = Math.max(0, Math.round(100 - (played / total) * 65 - locked.size * 9));
    setStripStats(`SPINS ${left} LEFT (${played}/${total}) · LOCKED WILDS: ${lockSummary} · STAY PUFT ${hp}% · WIN ${fmt(totalWin)}`);
  };

  enterBonus('boss', {
    kicker: 'BONUS 1 · 3 PLASMA ORBS',
    title: 'STAY PUFT SHOWDOWN · PERSISTENT ×2 ×3 ×4 WILDS',
    stats: `SPINS ${left} LEFT · LOCKED WILDS: NONE YET · STAY PUFT 100%`,
  });
  sfx('bonus');
  banner('STAY PUFT SHOWDOWN · PERSISTENT ×2 ×3 ×4 WILDS!', 'mega', 1600);
  msgEl.textContent = 'FIGHT STAY PUFT! PERSISTENT ×2, ×3 & ×4 WILDS LOCK ON THE REELS + EXTRA SPINS!';
  await sleep(1400);

  while (left > 0) {
    left--;
    played++;
    updateHud();
    clearWins();
    fxLayer.innerHTML = '';
    sfx('spin');

    const sp = spinBossGrid(locked);
    // In Pick Bonus / Auto Test assist mode, guarantee early persistent x2/x3/x4 wilds and a +1 Spin
    if (state.assist) {
      if (played === 1 && sp.newPersistent.length === 0) {
        const k2 = bossCellKey(1, 1), k3 = bossCellKey(3, 1);
        if (!locked.has(k2)) { sp.grid[1][1] = 'px2'; sp.newPersistent.push({ key: k2, c: 1, r: 1, sym: 'px2', mult: 2 }); }
        if (!locked.has(k3)) { sp.grid[3][1] = 'px3'; sp.newPersistent.push({ key: k3, c: 3, r: 1, sym: 'px3', mult: 3 }); }
      } else if (played === 2) {
        const k4 = bossCellKey(2, 0);
        if (!locked.has(k4) && !sp.newPersistent.some((p) => p.key === k4)) {
          sp.grid[2][0] = 'px4';
          sp.newPersistent.push({ key: k4, c: 2, r: 0, sym: 'px4', mult: 4 });
        }
        const kp = bossCellKey(4, 2);
        if (!locked.has(kp) && sp.plus1 === 0) {
          sp.grid[4][2] = 'plus1';
          sp.plus1 = 1;
        }
      }
    }

    const jobs = [];
    for (let c = 0; c < COLS; c++) {
      let hasOpen = false;
      for (let r = 0; r < ROWS; r++) {
        if (!locked.has(bossCellKey(c, r))) hasOpen = true;
      }
      if (hasOpen) jobs.push(animateReel(c, sp.grid[c], 580 + c * 135, c * 80, BOSS_POOL));
    }
    await Promise.all(jobs);
    state.grid = sp.grid;

    let spinWin = 0;

    // 1. Lock new Persistent x2, x3, x4 Proton Wilds & blast Stay Puft on the upper screen!
    for (const p of sp.newPersistent) {
      locked.set(p.key, { sym: p.sym, mult: p.mult });
      const tileEl = mountBossLockTile(p.c, p.r, p.sym);
      const bMeta = BOSS_SYM_META[p.sym];
      const blastPay = Math.round(BOSS_BLAST_SCALE * p.mult * tb);
      spinWin += blastPay;
      await elementBeam(tileEl, upperEl, bMeta.color, { fromY: 0.3, ms: 460, width: 12 });
      upperFlare(bMeta.color);
      sfx('proton');
      sparkle(tileEl, bMeta.color, 18);
      floatText(tileEl, `${bMeta.label} +${fmt(blastPay)}`, bMeta.color);
    }

    // 2. Process +1 Extra Spin symbols
    let addedSpins = 0;
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        if (sp.grid[c][r] !== 'plus1') continue;
        const canAdd = total < BOSS_SPIN_CAP;
        if (canAdd) { left++; total++; addedSpins++; }
        const fxEl = mountCellFx(c, r, 'fx-plus', `<b>${canAdd ? '+1 SPIN!' : 'MAX SPINS'}</b>`, 1900);
        sparkle(fxEl, '#38e8ff', 14);
      }
    }
    if (addedSpins > 0) {
      sfx('chime');
      banner(`+${addedSpins} EXTRA SPIN${addedSpins > 1 ? 'S' : ''}!`, 'big', 1100);
    }

    // 3. Evaluate paylines with all locked persistent x2, x3, x4 wilds
    const ev = evaluateBoss(sp.grid, locked);
    const lineWin = Math.round(ev.linePay * lb * BOSS_LINE_SCALE);
    if (lineWin > 0) {
      showWins(ev, BOSS_LINE_SCALE);
      sfx(lineWin >= tb * 3 ? 'big' : 'win');
      sparkBurst(lineWin >= tb * 3 ? 1.8 : 0.9);
    }
    spinWin += lineWin;
    totalWin += spinWin;
    winVal.textContent = fmt(totalWin);
    sfMidPill.classList.add('win-lit');
    sfMidLbl.textContent = 'BOSS WIN:';
    sfMidVal.textContent = '+' + fmt(totalWin);
    updateHud();

    msgEl.textContent = spinWin > 0
      ? `SHOWDOWN SPIN ${played} PAID +${fmt(spinWin)} · ${locked.size} PERSISTENT WILD${locked.size === 1 ? '' : 'S'} LOCKED!`
      : `SHOWDOWN SPIN ${played} · ${left} SPIN${left === 1 ? '' : 'S'} LEFT`;

    await sleep(state.bonusTest ? 820 : (spinWin > 0 || addedSpins > 0 ? 1550 : 950));
  }

  // Finale: Stay Puft is roasted!
  sfx('boom');
  cabinetEl.classList.remove('shake'); void cabinetEl.offsetWidth; cabinetEl.classList.add('shake');
  theater.setMode('mallow', 'STAY PUFT ROASTED!', `SHOWDOWN TOTAL +${fmt(totalWin)} · MARSHMALLOW EVERYWHERE!`, 4800);
  banner(`STAY PUFT ROASTED! +${fmt(totalWin)}`, 'mega', 1800);
  sparkBurst(2.6);
  await sleep(state.bonusTest ? 750 : 1300);

  lockLayer.innerHTML = '';
  fxLayer.innerHTML = '';
  clearWins();
  state.grid = spinGrid('base');
  state.lockedCols = savedLocks || {};
  paint();
  paintExpandedCols();

  bank.add(totalWin);
  const rp = rollup(totalWin);
  await resultCard({
    kicker: 'Stay Puft Showdown complete',
    title: `Stay Puft Roasted in ${played} Spins!`,
    value: fmt(totalWin),
    sub: `${locked.size} Persistent ×2/×3/×4 Wild${locked.size === 1 ? '' : 's'} locked · ${(totalWin / tb).toFixed(1)}× total bet`,
    theme: 'boss',
  });
  await rp;
  msgEl.textContent = `STAY PUFT SHOWDOWN PAID ${fmt(totalWin)} CREDITS!`;
  exitBonus('boss');
  return totalWin;
}

// ======================================================================================
// BONUS 2 · GHOST TRAP HOLD & SPIN (3+ Ghost Traps): the reels become a 15-slot trap
// ======================================================================================
function orbClass(cell) { return cell.tag === 'MAJOR' ? 'major' : cell.tag === 'MINI' ? 'mini' : cell.mult >= 5 ? 'hi' : ''; }
async function trapHoldAndSpin(grid) {
  const tb = totalBet();
  const cells = trapStartCells(grid);
  let respins = TRAP_RESPINS;
  enterBonus('trap', { kicker: 'BONUS 2 · 3 GHOST TRAPS', title: 'GHOST TRAP HOLD & SPIN', stats: '' });
  sfx('bonus');
  banner('GHOST TRAP HOLD & SPIN!', 'mega', 1300);
  await sleep(1200);
  clearWins();
  const reelsBox = $('.reels');
  reelsBox.classList.add('hs-on');
  hsLayer.hidden = false;
  hsLayer.innerHTML = cells.map((_, i) => `<div class="hs-slot" data-i="${i}" style="--i:${i % COLS};--j:${Math.floor(i / COLS)}"><i class="hs-empty"></i></div>`).join('');
  const slots = [...hsLayer.children];
  const paintSlot = (i, fresh = false) => {
    const c = cells[i], el = slots[i];
    if (!c) { el.className = 'hs-slot'; el.innerHTML = '<i class="hs-empty"></i>'; return; }
    el.className = `hs-slot locked ${orbClass(c)} ${fresh ? 'fresh' : ''}`;
    el.innerHTML = `<img src="${ART.sym.orb}" alt="" draggable="false">${c.tag ? `<span class="hs-tag">${c.tag}</span>` : ''}<b class="hs-val">${fmt(c.mult * tb)}</b>`;
  };
  const stats = () => {
    const t = trapTotal(cells);
    const s = `RESPINS ${respins} · TRAPPED ${t.locked} / 15 · POT ${fmt((t.sumMult - (t.grand ? GRAND_MULT : 0)) * tb)}`;
    setStripStats(s); msgEl.textContent = s;
  };
  slots.forEach((_, i) => paintSlot(i, Boolean(cells[i])));
  sfx('lock');
  stats();
  await sleep(700);
  while (respins > 0 && cells.some((c) => !c)) {
    await waitForSpin({ label: 'RESPIN', autoMs: 0 });
    slots.forEach((el, i) => { if (!cells[i]) el.classList.add('rolling'); });
    sfx('spin');
    await sleep(state.bonusTest ? 420 : 720);
    slots.forEach((el) => el.classList.remove('rolling'));
    const landed = trapRespin(cells);
    if (landed.length) {
      for (const i of landed) {
        await skyBeam(slots[i], '#ffe866', 560);
        paintSlot(i, true); sfx('lock'); sparkle(slots[i], '#ffe866', 14);
        if (cells[i].tag) banner(`${cells[i].tag} JACKPOT ORB!`, 'big', 1100);
      }
      respins = TRAP_RESPINS;
      banner('RESPINS RESET TO 3!', '', 900);
    } else { respins--; sfx('stop'); }
    stats();
    await sleep(state.bonusTest ? 250 : 420);
  }
  const t = trapTotal(cells);
  if (t.grand) { sfx('boom'); banner(`ALL 15 TRAPPED · GRAND ×${GRAND_MULT}!`, 'mega', 2200); sparkBurst(3); await sleep(1600); }
  // Cash out slot by slot.
  let pot = 0;
  for (const el of slots) {
    const c = cells[Number(el.dataset.i)];
    if (!c) continue;
    pot += c.mult * tb;
    el.classList.add('cashout'); sfx('tick');
    winVal.textContent = fmt(pot);
    await sleep(state.bonusTest ? 60 : 110);
  }
  await sleep(500);
  const win = Math.round(t.sumMult * tb);
  hsLayer.hidden = true; hsLayer.innerHTML = '';
  reelsBox.classList.remove('hs-on');
  bank.add(win);
  sparkBurst(2.2);
  const rp = rollup(win);
  await resultCard({ kicker: 'Ghost Trap Hold & Spin complete', title: t.grand ? 'GRAND JACKPOT!' : `${t.locked} plasma orbs trapped`, value: fmt(win), sub: t.grand ? `Full trap adds the ×${GRAND_MULT} GRAND` : 'Every orb pays a multiple of your total bet', theme: 'trap' });
  await rp;
  msgEl.textContent = `GHOST TRAP PAID ${fmt(win)} CREDITS!`;
  exitBonus('trap');
  return win;
}

// ======================================================================================
// BONUS 3 · GOZER ROOFTOP FREE SPINS (3+ Gozer Portals): expanded Ghostbusters stay locked
// ======================================================================================
function updateFs() {
  const n = state.freeTotal - state.free + (state.spinning ? 0 : 1);
  const locked = Object.keys(state.lockedCols).length;
  setStripStats(`SPIN ${Math.min(state.freeTotal, Math.max(1, n))} / ${state.freeTotal} · ${locked} LOCKED WILD${locked === 1 ? '' : 'S'} · WON ${fmt(state.freeWon)}`);
  fsLeftEl.textContent = String(state.free);
}
async function triggerFree(n, during) {
  sfx('bonus');
  if (during) {
    const add = Math.min(8, n);
    state.free += add; state.freeTotal += add;
    banner(`+${add} FREE SPINS!`, 'mega', 1300);
    updateFs();
    await sleep(1100);
    return;
  }
  const add = state.bonusTest ? 4 : n;
  state.freeBet = lineBet();
  state.free = add; state.freeTotal = add; state.freeWon = 0;
  // Base-game sticky wilds wait on the side; the rooftop round starts with a clean board.
  state.baseLocks = state.lockedCols; state.lockedCols = {};
  paintExpandedCols();
  enterBonus('gozer', { kicker: 'BONUS 3 · 3 GOZER PORTALS', title: `GOZER ROOFTOP · ${add} FREE SPINS`, stats: '' });
  document.body.classList.add('free-mode');
  fsBanner.hidden = false;
  updateFs();
  banner(`${add} ROOFTOP FREE SPINS!`, 'mega', 1700);
  msgEl.textContent = 'EVERY GHOSTBUSTER WHO EXPANDS STAYS LOCKED UNTIL THE END!';
  await sleep(1800);
}
async function endFree() {
  const won = state.freeWon;
  const total = state.freeTotal;
  document.body.classList.remove('free-mode');
  fsBanner.hidden = true;
  state.lockedCols = state.baseLocks || {}; state.baseLocks = null;
  paintExpandedCols();
  state.freeTotal = 0; state.free = 0;
  await resultCard({ kicker: 'Gozer banished · Rooftop Free Spins complete', title: `${total} free spins`, value: fmt(won), sub: 'Locked Ghostbuster wilds all the way through', theme: 'gozer' });
  winVal.textContent = fmt(won);
  msgEl.textContent = `ROOFTOP FREE SPINS PAID ${fmt(won)} CREDITS!`;
  exitBonus('gozer');
}

// ======================================================================================
// BONUS 4 · CONTAINMENT BREACH (all 3 tubes full): open canisters, first ghost to 3 pays
// ======================================================================================
async function containmentBreach() {
  const tb = totalBet();
  const plan = breachPlan();
  enterBonus('breach', { kicker: 'BONUS 4 · TUBES FULL', title: 'CONTAINMENT BREACH', stats: 'FIND 3 OF THE SAME GHOST' });
  sfx('boom');
  cabinetEl.classList.remove('shake'); void cabinetEl.offsetWidth; cabinetEl.classList.add('shake');
  banner('CONTAINMENT BREACH!', 'mega', 1300);
  await sleep(1200);
  const ladder = [...BREACH_GHOSTS].sort((a, b) => b.mult - a.mult);
  openLayer('bl-breach', `
    <div class="bl-head"><span class="bl-kicker">Containment Breach · Open canisters, match 3 ghosts</span><span class="bl-picks">PICKS <b class="br-n">0</b></span></div>
    <div class="br-ladder">${ladder.map((gh) => `
      <div class="br-rung" data-g="${gh.id}" style="--gc:${BREACH_COLOR[gh.id]}">
        <img src="${ART.ghosts[gh.id]}" alt="" draggable="false">
        <span class="br-name">${BREACH_NAME[gh.id]}</span>
        <span class="br-pips"><i></i><i></i><i></i></span>
        <b>${fmt(gh.mult * tb)}</b>
      </div>`).join('')}</div>
    <div class="br-grid">${Array.from({ length: 12 }, (_, i) => `
      <button type="button" class="br-can" data-i="${i}" aria-label="Canister ${i + 1}"><span class="br-cap"></span><span class="br-glass"></span><span class="br-num">${i + 1}</span></button>`).join('')}</div>`);
  const cans = [...bonusLayer.querySelectorAll('.br-can')];
  const counts = {};
  const reveal = (btn, id, dim = false) => {
    btn.classList.add('open', dim ? 'dim' : 'hit');
    btn.style.setProperty('--gc', BREACH_COLOR[id]);
    btn.querySelector('.br-glass').innerHTML = `<img src="${ART.ghosts[id]}" alt="${BREACH_NAME[id]}" draggable="false">`;
  };
  let order = 0;
  await new Promise((resolve) => {
    let busy = false, finished = false, autoT = 0;
    const tap = async (btn) => {
      if (busy || finished || btn.classList.contains('open')) return;
      busy = true;
      const id = plan.picks[order++];
      reveal(btn, id);
      counts[id] = (counts[id] || 0) + 1;
      sfx(id === 'slimer' ? 'slime' : 'chime');
      sparkle(btn, BREACH_COLOR[id], 14);
      const rung = bonusLayer.querySelector(`.br-rung[data-g="${id}"]`);
      rung.querySelectorAll('.br-pips i').forEach((p, k) => p.classList.toggle('on', k < counts[id]));
      rung.classList.remove('bump'); void rung.offsetWidth; rung.classList.add('bump');
      bonusLayer.querySelector('.br-n').textContent = String(order);
      setStripStats(ladder.map((gh) => `${BREACH_NAME[gh.id].split(' ')[0].toUpperCase()} ${counts[gh.id] || 0}/3`).join(' · '));
      if (counts[id] === 2) floatText(btn, 'ONE MORE!', BREACH_COLOR[id]);
      await sleep(260);
      busy = false;
      if (order >= plan.picks.length) { finished = true; clearInterval(autoT); resolve(); }
    };
    cans.forEach((b) => b.addEventListener('click', () => tap(b)));
    autoT = setInterval(() => {
      if (!autoAdvance() || busy || finished) return;
      const left = cans.filter((x) => !x.classList.contains('open'));
      if (left.length) tap(left[Math.floor(Math.random() * left.length)]);
    }, state.bonusTest ? 420 : 900);
  });
  const winRung = bonusLayer.querySelector(`.br-rung[data-g="${plan.winner.id}"]`);
  winRung.classList.add('won');
  sfx('big');
  banner(`3 × ${BREACH_NAME[plan.winner.id].toUpperCase()}! +${fmt(plan.mult * tb)}`, 'mega', 1700);
  await sleep(700);
  const closed = cans.filter((x) => !x.classList.contains('open'));
  closed.forEach((b, k) => setTimeout(() => reveal(b, plan.leftovers[k], true), k * 70));
  await sleep(state.bonusTest ? 900 : 1600);
  await closeLayer();
  const win = Math.round(plan.mult * tb);
  bank.add(win);
  sparkBurst(1.8);
  const rp = rollup(win);
  await resultCard({ kicker: 'Containment Breach sealed', title: `3 × ${BREACH_NAME[plan.winner.id]}`, value: fmt(win), sub: `${plan.mult}× your total bet · the tubes start charging again`, theme: 'breach' });
  await rp;
  msgEl.textContent = `CONTAINMENT BREACH PAID ${fmt(win)} CREDITS!`;
  exitBonus('breach');
  return win;
}

// ======================================================================================
// Main spin choreography
// ======================================================================================
async function spin(forcedGrid = null) {
  if (state.spinning || (state.inBonus && state.free === 0)) return;
  const isFree = state.free > 0;
  if (!isFree && !bank.take(totalBet())) {
    toast('Not enough credits. Open your vault to withdraw or collect a refill.');
    if (autoSpin.running) autoSpin.stop('Auto Spin stopped. Not enough credits.');
    return;
  }
  let nextGrid = forcedGrid || (!isFree && (takeForcedGrid() || (state.bonusTest ? nextBonusTestGrid() : null))) || spinGrid(isFree ? 'free' : 'base');
  if (isFree && state.assist && Object.keys(state.lockedCols).length === 0) {
    nextGrid = nextGrid.map((col) => col.slice());
    nextGrid[1][1] = 'peter';
    nextGrid[3][1] = 'egon';
  }
  colPool.primeForSpin(Object.values(detectNewExpansions(nextGrid, state.lockedCols)).map((x) => x.buster));

  state.spinning = true;
  spinBtn.disabled = true;
  clearWins();
  winVal.textContent = '0';
  if (isFree) updateFs();
  msgEl.textContent = isFree ? 'GOZER ROOFTOP FREE SPIN · GHOSTBUSTERS STAY LOCKED' : 'CHARGING PROTON PACKS...';
  if (!state.inBonus) theater.setMode('fire', 'PROTON STREAMS ACTIVE!', 'WRANGLING GHOSTS INTO THE CONTAINMENT GRID!', 2400);
  sfx('spin');

  const teaseCols = new Set();
  let scCount = 0;
  for (let c = 0; c < COLS; c++) {
    if (scCount >= 2 && !state.lockedCols[c] && !state.bonusTest) teaseCols.add(c);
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

  // New full-column sticky Ghostbusters: a proton beam from the video screen fills the column.
  const newly = detectNewExpansions(nextGrid, state.lockedCols);
  const newCols = Object.keys(newly);
  for (const c of newCols) {
    await skyBeam(reelsEls[c], BUSTER_META[newly[c].buster].color, 640);
    state.lockedCols[c] = { ...newly[c], spinsLeft: isFree ? 99 : 2 };
    paintExpandedCols();
    sparkle(reelsEls[c], BUSTER_META[newly[c].buster].color, 20);
    await sleep(180);
  }
  if (newCols.length) {
    const names = newCols.map((c) => BUSTER_META[newly[c].buster].label).join(' + ');
    if (!state.inBonus) theater.setMode('fire', 'CROSS THE STREAMS!', `${names} EXPANDED AND LOCKED!`, 3200);
    if (isFree) updateFs();
  }

  const res = evaluate(nextGrid, state.lockedCols);
  const lb = isFree ? state.freeBet : lineBet();
  const lineWin = Math.round(res.linePay * lb);
  if (lineWin > 0) {
    bank.add(lineWin);
    if (isFree) state.freeWon += lineWin;
    msgEl.textContent = `${res.wins.length} WINNING LINE${res.wins.length > 1 ? 'S' : ''} PAID ${fmt(lineWin)} CREDITS!`;
    await presentWin(res, lineWin);
  } else {
    msgEl.textContent = newCols.length ? 'GHOSTBUSTER WILD LOCKED FOR THE NEXT SPIN!' : isFree ? 'THE PORTAL CRACKLES · NEXT FREE SPIN!' : 'WHO YA GONNA CALL? HIT BUST! TO SPIN';
  }

  // Wilds and Ghostbusters charge the containment tubes (base game only).
  let breach = 0;
  if (!isFree) {
    const charges = meterCharges(nextGrid);
    if (charges > 0) {
      const tubeIdx = Math.min(2, Math.floor(meter.charge / TUBE_SEG));
      root.querySelectorAll('.cell').forEach((cell) => { if (cell.dataset.sym === 'wild' || BUSTER_SYMS.includes(cell.dataset.sym)) flyToTube(cell, tubeIdx); });
      sfx('chip');
      await sleep(560);
      breach = applyMeter(meter, charges);
      paintTubes(breach ? -1 : Math.min(2, Math.floor(meter.charge / TUBE_SEG)));
      saveMeter();
      if (breach) { root.querySelectorAll('.tube-unit').forEach((u) => u.classList.add('full', 'surge')); await sleep(450); }
    }
  }

  if (isFree) { state.free--; state.freeWon = Math.max(0, state.freeWon); updateFs(); }
  state.spinning = false;
  let bonusWin = 0;
  if (!isFree && res.bossBonus) bonusWin += await stayPuftShowdown();
  if (!isFree && res.trapBonus) bonusWin += await trapHoldAndSpin(nextGrid);
  if (breach) { bonusWin += await containmentBreach(); paintTubes(); }
  if (res.freeSpins > 0) await triggerFree(res.freeSpins, isFree);

  // Base-game sticky columns count down (free spins keep theirs until the round ends).
  if (!isFree && !state.baseLocks) {
    let changed = false;
    for (const c of Object.keys(state.lockedCols)) {
      state.lockedCols[c].spinsLeft--;
      if (state.lockedCols[c].spinsLeft <= 0) { delete state.lockedCols[c]; changed = true; }
    }
    if (changed || Object.keys(state.lockedCols).length) paintExpandedCols();
  } else if (!isFree && state.baseLocks) {
    for (const c of Object.keys(state.baseLocks)) {
      state.baseLocks[c].spinsLeft--;
      if (state.baseLocks[c].spinsLeft <= 0) delete state.baseLocks[c];
    }
  }

  spinBtn.disabled = false;
  if (state.free > 0) { await sleep(state.bonusTest ? 650 : 900); spin(); return; }
  if (state.freeTotal > 0) await endFree();
  spinBtn.disabled = false;
  const hadWin = lineWin + bonusWin > 0;
  autoTest.afterSpin(hadWin);
  autoSpin.afterBaseSpin(hadWin);
  if (!state.bonusTest) state.assist = false;
}

// ---------- Bonus test decks, Pick Bonus and Auto Test ----------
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
  breach: [
    ['pke', 'ecto1', 'proton'],
    ['proton', 'wild', 'staypuft'],
    ['slimer', 'pke', 'firehouse'],
    ['pke', 'proton', 'ecto1'],
    ['firehouse', 'staypuft', 'pke'],
  ],
};
const BONUS_LIST = [
  { id: 'expand', name: 'Sticky Ghostbuster Wilds' },
  { id: 'boss', name: 'Stay Puft Showdown' },
  { id: 'trap', name: 'Ghost Trap Hold & Spin' },
  { id: 'gozer', name: 'Gozer Rooftop Free Spins' },
  { id: 'breach', name: 'Containment Breach' },
];
function bonusGrid(key) {
  if (key !== 'expand' && Object.keys(state.lockedCols).length) { state.lockedCols = {}; paintExpandedCols(); }
  if (key === 'breach') { meter.charge = Math.max(meter.charge, METER_CAP - 1); paintTubes(); }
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
      timer = setTimeout(() => { if (state.bonusTest && !state.spinning && !state.inBonus && state.free === 0) spin(); }, hadWin ? 2000 : 1400);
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
    toast('Auto Test ON: Stay Puft Showdown, Ghost Trap, Gozer Free Spins and Containment Breach, hands-free!', 'good');
    if (!state.spinning && !state.inBonus && state.free === 0) setTimeout(() => { if (state.bonusTest && !state.spinning && !state.inBonus) spin(); }, 300);
  } else {
    autoTest.stop();
    if (!state.forceBonus) state.assist = false;
    toast('Auto Test OFF: back to normal play.');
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
  const el = e.target.closest('[data-act]');
  const act = el?.dataset.act;
  if (!act) return;
  if (act === 'spin') pressSpin();
  if (act === 'drawer') { sfx('click'); toggleDrawer(); }
  if (act === 'test-mode') { sfx('click'); toggleBonusTestMode(); }
  if (handlePlayAct(act, el, { startBonus: startChosenBonus, autoSpin, sfx })) return;
  if ((act === 'minus' || act === 'plus' || act === 'max') && !state.spinning && !state.inBonus && state.free === 0 && !autoSpin.running) {
    if (act === 'max') state.betIdx = BETS.length - 1;
    else state.betIdx = Math.max(0, Math.min(BETS.length - 1, state.betIdx + (act === 'plus' ? 1 : -1)));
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

window.__ghostbustersSlots = { spin, pressSpin, state, meter, toggleDrawer, toggleBonusTestMode, startChosenBonus, autoSpin, decks, theater, stageVideo, colPool, mediaPreloader, preloadedMedia, paintExpandedCols };
if (decks[demo]) setTimeout(() => spin(decks[demo].map((c) => c.slice())), 500);
