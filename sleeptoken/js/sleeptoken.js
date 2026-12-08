// Sleep Token: Take Me Back to Eden (3x5 Dual-Screen Gothic Video Slot)
import {
  COLS, ROWS, LINES, LINE_COLORS, CHAR_SYMS, CHAR_MULT, SCATTERS, PAY, REGULAR_SYMS,
  spinGrid, detectNewExpansions, evaluate, pickOrbMult, HS_LAND_P, HS_GRAND_MULT,
  CURTAIN_BANDS, CURTAIN_SPECIALS, CURTAIN_START_SPINS, CURTAIN_SPIN_CAP, CURTAIN_LINE_SCALE,
  setupCurtainBonus, spinCurtainGrid, evaluateCurtain,
} from './sleeptoken-math.mjs?v=4';

import {
  LINE_BETS, pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin,
} from '../../js/play-controls.mjs';
import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';

const creditsNum = document.getElementById('credits-num');
let shownCred = bank.get();
let credRaf = 0;
function syncCreditsUI(v) {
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
      shownCred = v;
      creditsNum.textContent = fmt(v);
      if (sfCred) sfCred.textContent = fmt(v);
      setTimeout(() => el.classList.remove('up'), 320);
    }
  };
  credRaf = requestAnimationFrame(step);
}
bank.onChange(syncCreditsUI);
creditsNum.textContent = fmt(bank.get());
mountVault({ button: '#vault-btn' });

// ---------- Gothic Web Audio Synth ----------
let ctx = null;
let muted = localStorage.getItem('f1casino.muted') === '1';
const muteBtn = document.getElementById('mute-btn');
const syncMute = () => {
  muteBtn.textContent = muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sounds');
  muteBtn.classList.toggle('off', muted);
};
syncMute();
const muteListeners = new Set();
muteBtn.addEventListener('click', () => {
  muted = !muted;
  localStorage.setItem('f1casino.muted', muted ? '1' : '0');
  syncMute();
  muteListeners.forEach((fn) => fn(muted));
  if (!muted) sfx('click');
});
// While a parody band video plays with audio, the cabinet's own synth is ducked underneath it.
let duckLevel = 1;
function setDuck(on) { duckLevel = on ? 0.28 : 1; }
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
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
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * duckLevel), t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
function sfx(name) {
  if (muted) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  switch (name) {
    case 'click': tone(520, 0.05, { type: 'triangle', vol: 0.06 }); break;
    case 'chip': tone(740, 0.05, { type: 'sine', vol: 0.05 }); tone(1110, 0.06, { type: 'sine', vol: 0.04, at: 0.03 }); break;
    case 'spin': [146, 174, 220, 261].forEach((f, i) => tone(f, 0.11, { type: 'sawtooth', vol: 0.03, at: i * 0.045, slide: 80 })); break;
    case 'stop': tone(110, 0.1, { type: 'triangle', vol: 0.08 }); tone(220, 0.06, { type: 'sine', vol: 0.04 }); break;
    case 'tick': tone(980, 0.025, { type: 'triangle', vol: 0.03 }); break;
    case 'expand':
      [146, 220, 293, 440, 587].forEach((f, i) => tone(f, 0.34, { type: 'sawtooth', vol: 0.055, at: i * 0.05 }));
      break;
    case 'win': [293, 349, 440, 587].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.09, at: i * 0.075 })); break;
    case 'big': [293, 349, 440, 587, 659, 880].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.09, at: i * 0.08 })); break;
    case 'bonus': [220, 293, 349, 440, 523, 659, 880].forEach((f, i) => tone(f, 0.28, { type: 'sine', vol: 0.09, at: i * 0.07 })); break;
    case 'tease': [196, 220, 246, 293, 329].forEach((f, i) => tone(f, 0.14, { type: 'sawtooth', vol: 0.032, at: i * 0.14, slide: 40 })); break;
    default: break;
  }
}

// ---------- Helpers ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toastEl = document.getElementById('toast');
let toastT = 0;
function toast(msg, kind = '') {
  toastEl.textContent = msg;
  toastEl.className = 'toast show ' + kind;
  clearTimeout(toastT);
  toastT = setTimeout(() => (toastEl.className = 'toast'), 2800);
}
// ---------- Ambient Embers Background ----------
(function embersBg() {
  const cv = document.getElementById('embers');
  const g = cv.getContext('2d');
  let w = 0, h = 0, pts = [];
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = innerWidth * dpr; h = cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
    pts = Array.from({ length: 56 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: (Math.random() * 1.8 + 0.5) * dpr,
      vy: -(0.14 + Math.random() * 0.35) * dpr,
      vx: (Math.random() - 0.5) * 0.2 * dpr,
      p: Math.random() * Math.PI * 2,
      c: Math.random() < 0.55 ? '230,28,58' : '255,212,132',
    }));
  };
  resize(); addEventListener('resize', resize);
  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    for (const d of pts) {
      d.y += d.vy; d.x += d.vx + Math.sin(t * 0.0007 + d.p) * 0.14;
      if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
      const a = 0.2 + 0.55 * Math.abs(Math.sin(d.p + t * 0.0012));
      g.fillStyle = `rgba(${d.c},${a.toFixed(3)})`;
      g.beginPath(); g.arc(d.x, d.y, d.r, 0, Math.PI * 2); g.fill();
    }
    if (!document.hidden) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
})();

// ---------- Bespoke Sleep Token 3D Assets ----------
const asset = (file) => new URL(`../../assets/sleeptoken/${file}`, import.meta.url).href;
// Parody band marquee toppers (same 1024×512 frame + baseline as cabinet-topper.webp).
const TOPPERS = {
  sheep_smokin:        new URL('../assets/toppers/topper-sheep-smokin.webp', import.meta.url).href,
  street_polka:        new URL('../assets/toppers/topper-street-polka.webp', import.meta.url).href,
  sleep_and_broke_man: new URL('../assets/toppers/topper-sleep-and-broke-man.webp', import.meta.url).href,
  sleepy_tolkien:      new URL('../assets/toppers/topper-sleepy-tolkien.webp', import.meta.url).href,
};
const ART = {
  topper: asset('cabinet-topper.webp'),
  cathedral: asset('topbox-cathedral.webp'),
  sym: {
    wild:    asset('seal-wild.webp'),
    bike:    asset('st-vessel-bike.webp'),
    mic:     asset('st-vessel-mic.webp'),
    angel:   asset('st-eden-angel.webp'),
    reaper:  asset('st-reaper.webp'),
    vmoth:   asset('st-vessel-moth.webp'),
    jerry:   asset('st-jerry.webp'),
    portal:  asset('portal.webp'),
    eclipse: asset('eclipse.webp'),
    chest:   asset('chest.webp'),
    vessel:  asset('vessel-heart.webp'),
    ii:      asset('ii-skull.webp'),
    iii:     asset('iii-bass.webp'),
    iv:      asset('iv-guitar.webp'),
  },
  tall: {
    vessel: asset('tall-vessel-heart.webp'),
    ii:     asset('tall-ii-skull.webp'),
    iii:    asset('tall-iii-bass.webp'),
    iv:     asset('tall-iv-guitar.webp'),
  },
  stage: {
    drummer:    asset('stage-drummer.webp'),
    vesselMic:  asset('stage-vessel-mic.webp'),
    vesselBike: asset('stage-vessel-bike.webp'),
    iiiBass:    asset('stage-iii-bass.webp'),
    ivGuitar:   asset('stage-iv-guitar.webp'),
    edenAngel:  asset('stage-eden-angel.webp'),
    reaper:     asset('stage-reaper.webp'),
    portal:     asset('portal.webp'),
    eclipse:    asset('eclipse.webp'),
  },
};

// Cabinet video media + Curtain Bonus symbols live beside this game (casino/sleeptoken/).
const MEDIA_V = '8'; // bump with re-encoded clips so phones drop stale cached media
const media = (file) => new URL(`../media/${file}?v=${MEDIA_V}`, import.meta.url).href;
const MEDIA = {
  idle: ['idle_1.mp4', 'idle_2.mp4', 'idle_3.mp4', 'idle_4.mp4'].map(media),
  idlePoster: media('idle_poster.jpg'),
  bonus: {
    sheep_smokin:        media('bonus_sheep_smokin.mp4'),
    street_polka:        media('bonus_street_polka.mp4'),
    sleep_and_broke_man: media('bonus_sleep_and_broke_man.mp4'),
    sleepy_tolkien:      media('bonus_sleepy_tolkien.mp4'),
  },
  band: Object.fromEntries(CHAR_SYMS.map((k) => [k, media(`band_${k}.mp4`)])),
  bandPoster: Object.fromEntries(CHAR_SYMS.map((k) => [k, media(`band_${k}_poster.jpg`)])),
};
// ---------- Polite sequential media preloader ----------
// Warms the browser's native HTTP cache only (firebase serves mp4 with max-age=30d). Videos always play the
// real https URL: iOS Safari's AVPlayer needs byte-range requests and stalls on blob: URLs.
const preloadedMedia = new Set();
const getMediaUrl = (url) => url;
const mediaPreloader = (() => {
  const queue = [...MEDIA.idle.slice(1), ...CHAR_SYMS.map((k) => MEDIA.band[k]), ...Object.values(MEDIA.bonus)];
  let started = false, done = 0;
  async function run() {
    for (const url of queue) {
      try {
        const res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) throw new Error(String(res.status));
        await res.arrayBuffer(); // discard: we only want it in the HTTP cache
        preloadedMedia.add(url);
      } catch { /* the element will just stream it from the network */ }
      done++;
    }
  }
  return {
    start(delay = 500) { if (started) return; started = true; setTimeout(run, delay); },
    get queue() { return queue.slice(); },
    get done() { return done; },
  };
})();

const curtainSymUrl = (band, sym) =>
  new URL(`../assets/curtain-symbols/${band}/${CURTAIN_BANDS[band][sym]}.png`, import.meta.url).href;
const CURTAIN_SYM_LABEL = { sticky: 'Persistent Wild', bwild: 'Band Wild', plus1: '+1 Free Spin', coin: 'Cash Coin' };

const NAMES = {
  wild:    'Crimson Seal Wild',
  bike:    'Vessel & Jerry Bike',
  mic:     'Vessel Singing',
  angel:   'Eden Angel',
  reaper:  'The Reaper',
  vmoth:   'Vessel Moth',
  jerry:   'Jerry the Flamingo',
  portal:  'Eden Portal (Free Spins)',
  eclipse: 'Blood Eclipse (Hold & Spin)',
  chest:   'Ritual Chest (Curtain Bonus)',
  vessel:  'Vessel (Full-Column ×3)',
  ii:      'II · Drums (Full-Column ×2)',
  iii:     'III · Bass (Full-Column ×2)',
  iv:      'IV · Guitar (Full-Column ×2)',
};

const CHAR_META = {
  vessel: { label: 'VESSEL',      short: 'VESSEL', mult: 3, color: '#e61c3a' },
  ii:     { label: 'II · DRUMS',  short: 'II',     mult: 2, color: '#20e38c' },
  iii:    { label: 'III · BASS',  short: 'III',    mult: 2, color: '#38e8ff' },
  iv:     { label: 'IV · GUITAR', short: 'IV',     mult: 2, color: '#b45cff' },
};

const ALL_REEL_SYMS = [...Object.keys(PAY), ...SCATTERS, ...CHAR_SYMS];
const CURTAIN_POOL = [...REGULAR_SYMS, ...REGULAR_SYMS, 'bwild', 'plus1', 'coin', 'sticky'];
const HS_POOL = ['blank', 'blank', 'blank', 'eclipse'];
const BETS = LINE_BETS;
const RUNE_KEY = 'sleeptoken.runes.v2';
const RUNE_CAP = 9; // 3 glowing runes (3 charges each)

const state = {
  betIdx: 4, // 10 per line x 10 lines = 100 total bet
  free: 0,
  freeTotal: 0,
  spinning: false,
  lockedCols: {}, // col -> { char, mult, spinsLeft }
  grid: [
    ['bike', 'angel', 'jerry'],
    ['vmoth', 'wild', 'reaper'],
    ['mic', 'jerry', 'bike'],
    ['reaper', 'vmoth', 'angel'],
    ['jerry', 'bike', 'mic'],
  ],
  bonusTest: false,
  bonusIdx: 0,
  forceBonus: null,
  assist: false,
  curtain: null, // active Curtain Bonus: { band, mult, left, total, played, locked:Set, win }
  rig: null,     // QA hook: { curtain: { band, boxes, grids } } forces a deterministic Curtain Bonus
};

const runeState = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(RUNE_KEY) || '{}');
    return { charge: Math.max(0, Math.min(RUNE_CAP - 1, Number(s.charge) || 3)), pot: Math.max(0, Number(s.pot) || 0) };
  } catch { return { charge: 3, pot: 0 }; }
})();
function saveRunes() { try { localStorage.setItem(RUNE_KEY, JSON.stringify(runeState)); } catch {} }

const lineBet = () => BETS[state.betIdx];
const totalBet = () => lineBet() * LINES.length;

// ---------- Render Dual-Screen Gothic Cabinet ----------
const root = document.getElementById('app');
function cellHtml(sym, extra = '') {
  if (sym === 'blank') return `<div class="cell blank ${extra}" data-sym="blank"><span class="blank-rune" aria-hidden="true">ᛉ</span></div>`;
  if (CURTAIN_SPECIALS.includes(sym)) {
    const band = state.curtain?.band;
    if (!band) return `<div class="cell blank ${extra}" data-sym="blank"></div>`;
    return `<div class="cell cs-${sym} ${extra}" data-sym="${sym}"><img src="${curtainSymUrl(band, sym)}" alt="${CURTAIN_SYM_LABEL[sym]}" draggable="false"></div>`;
  }
  return `<div class="cell ${extra}" data-sym="${sym}"><img src="${ART.sym[sym]}" alt="${NAMES[sym] || sym}" draggable="false"></div>`;
}

function buildMiniPaymapSvg(activeLine = -1) {
  // 5 columns x 3 rows miniature node matrix matching Image 2's exact "TAKE ME BACK TO EDEN" diagram!
  const xs = [12, 37, 63, 89, 114];
  const ys = [9, 21, 33];
  const basePaths = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0],
    [2, 1, 0, 1, 2],
  ];
  const linesSvg = basePaths.map((p, idx) => {
    const pts = p.map((r, c) => `${xs[c]},${ys[r]}`).join(' ');
    const isAct = idx === activeLine;
    const stroke = isAct ? LINE_COLORS[idx] : 'rgba(226, 220, 240, .35)';
    return `<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="${isAct ? 2.4 : 1.1}" stroke-linejoin="round"/>`;
  }).join('');
  let activeExtra = '';
  if (activeLine >= 5 && activeLine < LINES.length) {
    const pts = LINES[activeLine].map((r, c) => `${xs[c]},${ys[r]}`).join(' ');
    activeExtra = `<polyline points="${pts}" fill="none" stroke="${LINE_COLORS[activeLine]}" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  const nodes = [];
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 3; r++) {
      const lit = activeLine >= 0 && LINES[activeLine][c] === r;
      const fill = lit ? LINE_COLORS[activeLine] : '#1c1528';
      const stroke = lit ? '#ffffff' : 'rgba(226, 220, 240, .7)';
      nodes.push(`<rect x="${xs[c] - 4.5}" y="${ys[r] - 3.5}" width="9" height="7" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`);
    }
  }
  return `<svg class="mini-paymap" viewBox="0 0 126 42" aria-hidden="true">${linesSvg}${activeExtra}${nodes.join('')}</svg>`;
}

root.innerHTML = `
  <div class="st-shell">
    <!-- 1. Wrought-Iron Crown Topper (User's Real Sleep Token Sign) -->
    <div class="st-topper">
      <img class="tp-base" src="${ART.topper}" alt="SLEEP TOKEN" draggable="false">
      <img class="tp-band" src="${ART.topper}" alt="" aria-hidden="true" draggable="false">
      <i class="tp-flash" aria-hidden="true"></i>
    </div>

    <!-- 2. Matte-Black & Brushed-Chrome Dual-Screen Cabinet -->
    <div class="st-cabinet">
      <div class="cab-frame">
        <div class="chrome-rail" aria-hidden="true">
          <div class="rail-bar"></div>
          <div class="rail-bar"></div>
        </div>

        <div class="screens-col">
          <!-- UPPER MONITOR: TAKE ME BACK TO EDEN -->
          <section class="upper-screen" aria-label="Take Me Back to Eden Top-Box Video Display">
            <div class="upper-video">
              <canvas id="topbox-canvas"></canvas>
              <div class="uv-idle" aria-hidden="true">
                <img class="uv-poster" src="${MEDIA.idlePoster}" alt="" draggable="false">
                <canvas class="uv-hold"></canvas>
              </div>
              <div class="uv-bonus" aria-hidden="true">
                <video class="uv-bonus-vid" playsinline webkit-playsinline loop preload="auto" disablepictureinpicture></video>
              </div>
              <div class="uv-curtain" aria-hidden="true">
                <div class="cur-spot"></div>
                <div class="cur-panel left"></div>
                <div class="cur-panel right"></div>
                <div class="cur-valance"></div>
              </div>
              <div class="uv-marquee" role="status" aria-live="polite">
                <div class="mq-frame"><b class="mq-text">BACKSTAGE BONUS — PICK A BOX</b><span class="mq-sub"></span></div>
              </div>
              <button class="uv-play-pill" type="button" hidden aria-label="Play the band stage video">▶ PLAY STAGE</button>
              <div class="upper-video-hud">
                <span class="video-pill" id="video-pill"></span>
                <div class="video-caption" id="video-caption"></div>
              </div>
            </div>

            <div class="upper-strip">
              <div class="u-panel">
                <div class="u-panel-title">BAND WILDS</div>
                <div class="band-badges">
                  ${CHAR_SYMS.map((k) => `<div class="band-badge" data-char="${k}" title="${NAMES[k]}">
                    <img src="${ART.sym[k]}" alt="${CHAR_META[k].label}" draggable="false">
                    <b>×${CHAR_META[k].mult}</b>
                  </div>`).join('')}
                </div>
              </div>

              <div class="u-panel u-panel-mid">
                <div class="u-panel-title">TAKE ME BACK TO EDEN</div>
                <div class="eden-info">
                  <div class="eden-meta">
                    <b>3×5 · 10 LINES</b>
                    <span>STICKY WILDS</span>
                    <span>HOLD &amp; SPIN</span>
                  </div>
                  <div id="mini-paymap-wrap">${buildMiniPaymapSvg(-1)}</div>
                </div>
              </div>

              <div class="u-panel">
                <div class="u-panel-title">THE SUMMONING</div>
                <div class="summon-box">
                  <div class="rune-charges" id="rune-charges">
                    <span class="rune-orb" data-r="0">ᛉ</span>
                    <span class="rune-orb" data-r="1">ᚹ</span>
                    <span class="rune-orb" data-r="2">ᛟ</span>
                  </div>
                  <div class="summon-sub">GRAND <b id="jp-grand">10,000</b></div>
                </div>
              </div>
            </div>
          </section>

          <!-- LOWER MONITOR: THE SUMMONING 3x5 REELS -->
          <section class="lower-screen" aria-label="The Summoning 3x5 Reel Screen">
            <div class="bonus-strip" hidden role="status" aria-live="polite"></div>
            <div class="fs-banner" hidden>
              <img src="${ART.sym.portal}" alt="">
              <span>EDEN PORTAL FREE SPINS · <b class="fs-left">0</b> LEFT · STICKY COLUMNS STAY LOCKED</span>
            </div>

            <div class="reel-stage">
              <div class="rune-rail" aria-label="Paylines 1 to 5">
                <span class="rune-glyph" aria-hidden="true">◇</span>
                <div class="line-pill-stack">
                  ${[0, 1, 2, 3, 4].map((i) => `<span class="line-tag" data-line="${i}" style="--c:${LINE_COLORS[i]}" title="Hover to preview Payline ${i + 1}">${i + 1}</span>`).join('')}
                </div>
                <span class="rune-glyph" aria-hidden="true">ᛉ</span>
              </div>

              <div class="reels-outer">
                <div class="summoning-ribbon">THE SUMMONING</div>
                <div class="reels">
                  ${Array.from({ length: COLS }, (_, i) => `<div class="reel" data-r="${i}"><div class="strip"></div></div>`).join('')}
                  <div class="lock-layer" aria-hidden="true"></div>
                  <div class="expand-layer" aria-hidden="true"></div>
                  <div class="fx-layer" aria-hidden="true"></div>
                  <div class="pick-layer" hidden></div>
                  <div class="reel-banner" hidden role="status" aria-live="polite"></div>
                  <svg class="lines-overlay" aria-hidden="true"></svg>
                  <canvas class="coin-canvas" aria-hidden="true"></canvas>
                  <div class="win-flash"><span></span></div>
                  <div class="screen-glass" aria-hidden="true"></div>
                </div>
              </div>

              <div class="rune-rail" aria-label="Paylines 6 to 10">
                <span class="rune-glyph" aria-hidden="true">ᚹ</span>
                <div class="line-pill-stack">
                  ${[5, 6, 7, 8, 9].map((i) => `<span class="line-tag" data-line="${i}" style="--c:${LINE_COLORS[i]}" title="Hover to preview Payline ${i + 1}">${i + 1}</span>`).join('')}
                </div>
                <span class="rune-glyph" aria-hidden="true">◇</span>
              </div>
            </div>

            <div class="screen-footer">
              <div class="sf-pill"><span>CREDITS:</span> <b id="sf-credits">${fmt(credits)}</b></div>
              <div class="sf-pill jackpot-pill" id="sf-mid-pill"><span id="sf-mid-lbl">JACKPOT:</span> <b id="sf-mid-val">10,000</b></div>
              <div class="sf-pill"><span>BET</span> <b id="sf-bet">100</b></div>
            </div>
          </section>
        </div>

        <div class="chrome-rail" aria-hidden="true">
          <div class="rail-bar"></div>
          <div class="rail-bar"></div>
        </div>
      </div>

      <!-- 3. PHYSICAL MATTE-BLACK BUTTON DECK (Round Backlit White SPIN Button!) -->
      <div class="st-deck">
        <div class="deck-left">
          <button class="sq-btn" data-act="drawer" type="button" title="Open Paytable & Bonus Testing Mode">
            INFO<small>PAYS</small>
          </button>
          <button class="sq-btn" data-act="minus" type="button" aria-label="Decrease bet">
            −<small>BET</small>
          </button>
          <button class="sq-btn" data-act="plus" type="button" aria-label="Increase bet">
            +<small>BET</small>
          </button>
          <button class="sq-btn accent" data-act="max" type="button" title="Set Max Bet">
            MAX<small>BET</small>
          </button>
          ${autoSpinHTML({ btnClass: 'sq-btn', compact: true })}
        </div>

        <div class="deck-pad">
          <span class="msg">3×5 · 10 PAYLINES · BAND CHARACTERS EXPAND FULL COLUMN &amp; STICK!</span>
          <div class="win-read"><span>WIN</span><b class="win-val">0</b></div>
        </div>

        <div class="spin-ring">
          <button class="spin-btn" data-act="spin" type="button">SPIN</button>
        </div>
      </div>

      <!-- 4. RUNE-ENGRAVED COIN TRAY & PULL-DOWN DRAWER -->
      <div class="st-base">
        <div class="filigree-plate" aria-hidden="true"></div>
        <button class="rune-tray" data-act="drawer" type="button" aria-expanded="false">
          <span class="tray-runes">◇ ◇ M ↑ ↑ R X ◇</span>
          <span class="tray-label">PAYTABLE &amp; BONUS TEST <i class="drawer-chevron">▾</i></span>
        </button>
        <div class="filigree-plate" aria-hidden="true"></div>
      </div>
    </div>

    <div class="pt-drawer" hidden>
      <div class="pt-drawer-inner">
        <div class="pt-drawer-head">
          <div>
            <span class="kicker">Pull-Down Paytable Drawer</span>
            <h3>SLEEP TOKEN · THE SUMMONING (3×5)</h3>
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
          <div class="pt-scatter"><img src="${ART.sym.vessel}" alt=""><div><b>Full-Column Sticky Band Wilds</b><br>Vessel (×3), II, III &amp; IV stretch across all 3 rows and STICK for 2 spins (or all Free Spins)!</div></div>
          <div class="pt-scatter"><img src="${ART.sym.eclipse}" alt=""><div><b>3+ Blood Eclipses</b><br>3×5 Hold &amp; Spin Lock-and-Link! 3 Respins resetting on every Eclipse Orb — fill all 15 for ×100 GRAND!</div></div>
          <div class="pt-scatter"><img src="${ART.sym.portal}" alt=""><div><b>3+ Eden Portals</b><br>8, 12 or 15 Free Spins where every Expanded Character column stays LOCKED until the end!</div></div>
          <div class="pt-scatter"><img src="${ART.sym.chest}" alt=""><div><b>3+ Ritual Chests</b><br>Backstage Pick-a-Box Curtain Bonus! Pick 1 of 5 boxes (×2, ×2, ×3, ×4, ×5) to open the velvet curtains on a parody band.</div></div>
        </div>
        <div class="pt-curtain">
          <div class="pt-curtain-head">
            <b>BACKSTAGE CURTAIN BONUS</b>
            <span>3+ Ritual Chests close the velvet curtains. Pick a box to reveal your curtain multiplier (×2, ×2, ×3, ×4 or ×5) — the curtains open on 1 of 4 parody bands (random) and you play <b>${CURTAIN_START_SPINS} free spins</b> (max ${CURTAIN_SPIN_CAP}) on special bonus reels. Bonus line pays are ⅓ of the paytable above, then <b>every</b> bonus win (lines + Cash Coins) is multiplied by your curtain multiplier.</span>
          </div>
          <div class="pt-curtain-rules">
            <div><i class="pc-ico sticky"></i><b>Persistent Wild</b><span>Reels 2–4. Locks on its cell as a Wild for every remaining spin.</span></div>
            <div><i class="pc-ico bwild"></i><b>Band Wild</b><span>Reels 2–5. Wild on that spin only.</span></div>
            <div><i class="pc-ico plus1"></i><b>+1 Free Spin</b><span>Adds 1 spin instantly (up to ${CURTAIN_SPIN_CAP} total).</span></div>
            <div><i class="pc-ico coin"></i><b>Cash Coin</b><span>Pays ×0.1–×2 total bet × curtain multiplier.</span></div>
          </div>
          <div class="pt-curtain-bands">
            ${Object.entries(CURTAIN_BANDS).map(([k, b]) => `<div class="pt-band">
              <b>${b.name}</b>
              <div class="pt-band-syms">${CURTAIN_SPECIALS.map((sym) => `<figure><img src="${curtainSymUrl(k, sym)}" alt="${CURTAIN_SYM_LABEL[sym]}" loading="lazy"><figcaption>${CURTAIN_SYM_LABEL[sym]}</figcaption></figure>`).join('')}</div>
            </div>`).join('')}
          </div>
          <p class="pt-curtain-foot">Bonus reels carry the regular paying symbols plus only the chosen band's 4 symbols (no Crimson Seal, scatters or band columns). Game RTP ≈ 96.0% · Curtain Bonus ≈ 1 in 73 spins.</p>
        </div>
        <div class="pt-test-bar">
          <div class="pt-test-copy">
            <b>Bonus Testing Mode</b>
            <span>Cycles straight through every feature on each spin (Sticky Full-Column Band Wilds → Eclipse 3×5 Hold &amp; Spin → Backstage Curtain Bonus → Eden Portal Free Spins → 3-Rune Offering).</span>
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
const drawerHandle = $('.rune-tray');
const videoPillEl = $('#video-pill');
const videoCapEl = $('#video-caption');
const sfMidPill = $('#sf-mid-pill');
const sfMidLbl = $('#sf-mid-lbl');
const sfMidVal = $('#sf-mid-val');
const sfBetEl = $('#sf-bet');
const jpGrandEl = $('#jp-grand');
const miniPaymapWrap = $('#mini-paymap-wrap');
const upperVideoEl = $('.upper-video');
const bonusStrip = $('.bonus-strip');
const lockLayer = $('.lock-layer');
const fxLayer = $('.fx-layer');
const pickLayer = $('.pick-layer');
const reelBanner = $('.reel-banner');
const reelsWrap = $('.reels');

let lineTimer = 0;
let lastEval = null;

// ---------- 60fps LIVE Animated Top-Box Gothic Concert Theater ----------
const theater = (() => {
  const cv = document.getElementById('topbox-canvas');
  const g = cv.getContext('2d');
  const imgs = {};
  for (const [k, url] of Object.entries(ART.stage)) {
    const im = new Image();
    im.src = url;
    imgs[k] = im;
  }
  let w = 852, h = 316;
  const resize = () => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = cv.width = Math.max(460, Math.round((r.width || 620) * dpr));
    h = cv.height = Math.max(170, Math.round((r.height || 230) * dpr));
  };
  resize();
  addEventListener('resize', resize);

  const sparks = Array.from({ length: 42 }, () => ({
    x: Math.random(), y: Math.random(), vy: -(0.0007 + Math.random() * 0.0022),
    r: 1.2 + Math.random() * 2.4, p: Math.random() * Math.PI * 2,
    hue: Math.random() < 0.55 ? 'crimson' : 'gold',
  }));

  let mode = 'concert'; // 'concert' | 'expand' | 'eclipse' | 'portal' | 'bigwin'
  let modeUntil = 0;

  function setOverride(nextMode, pillText, captionText, ms = 4800) {
    mode = nextMode;
    // Portal / Eclipse cutaways are drawn on the canvas, so fade the live band video aside for them.
    upperVideoEl.classList.toggle('cutaway', nextMode === 'portal' || nextMode === 'eclipse');
    modeUntil = performance.now() + ms;
    videoPillEl.textContent = pillText;
    videoPillEl.classList.toggle('show', Boolean(pillText));
    videoCapEl.textContent = captionText;
    videoCapEl.classList.toggle('show', Boolean(captionText));
  }

  function clearOverride() {
    mode = 'concert';
    upperVideoEl.classList.remove('cutaway');
    videoPillEl.classList.remove('show');
    videoCapEl.classList.remove('show');
  }

  function drawSprite(im, cx, bottomY, targetH, { tilt = 0, sx = 1, sy = 1, glow = '', alpha = 1 } = {}) {
    if (!im?.complete || !im.naturalWidth) return;
    const aspect = im.naturalWidth / im.naturalHeight;
    const dh = targetH;
    const dw = dh * aspect;
    g.save();
    g.globalAlpha = alpha;
    g.translate(cx, bottomY);
    g.rotate(tilt);
    g.scale(sx, sy);
    if (glow) {
      g.shadowColor = glow;
      g.shadowBlur = 18;
    }
    g.drawImage(im, -dw / 2, -dh, dw, dh);
    g.restore();
  }

  function drawSpotlight(originX, targetX, color, alpha, spread = 0.14) {
    g.save();
    g.globalCompositeOperation = 'screen';
    const grad = g.createLinearGradient(originX, 0, targetX, h);
    grad.addColorStop(0, `rgba(${color},${(alpha * 1.15).toFixed(3)})`);
    grad.addColorStop(0.75, `rgba(${color},${(alpha * 0.35).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(originX - w * 0.015, 0);
    g.lineTo(originX + w * 0.015, 0);
    g.lineTo(targetX + w * spread, h);
    g.lineTo(targetX - w * spread, h);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawGothicCathedralStage(t, energy) {
    // Deep gothic stone hall gradient
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c0616');
    bg.addColorStop(0.55, '#1d0d24');
    bg.addColorStop(0.84, '#110918');
    bg.addColorStop(1, '#07050c');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // 5 Gothic pointed stone cathedral arches across the back wall
    const archCount = 5;
    const archW = w / archCount;
    for (let i = 0; i < archCount; i++) {
      const x0 = i * archW;
      const cx = x0 + archW / 2;
      const archGlow = (i === 2 ? 0.34 : 0.15) + energy * 0.12;
      const ag = g.createRadialGradient(cx, h * 0.45, 4, cx, h * 0.45, archW * 0.62);
      ag.addColorStop(0, mode === 'portal'
        ? `rgba(168,85,247,${archGlow.toFixed(2)})`
        : `rgba(230,28,58,${archGlow.toFixed(2)})`);
      ag.addColorStop(1, 'transparent');
      g.fillStyle = ag;
      g.beginPath();
      g.moveTo(x0 + 8, h * 0.84);
      g.lineTo(x0 + 8, h * 0.34);
      g.quadraticCurveTo(x0 + 8, h * 0.06, cx, h * 0.04);
      g.quadraticCurveTo(x0 + archW - 8, h * 0.06, x0 + archW - 8, h * 0.34);
      g.lineTo(x0 + archW - 8, h * 0.84);
      g.closePath();
      g.fill();

      g.strokeStyle = 'rgba(212, 198, 224, .18)';
      g.lineWidth = Math.max(1.5, w * 0.0022);
      g.stroke();
    }

    // Polished obsidian gothic stage floor + subtle horizon gleam
    const floorY = h * 0.82;
    const fg = g.createLinearGradient(0, floorY, 0, h);
    fg.addColorStop(0, '#201329');
    fg.addColorStop(0.25, '#110a18');
    fg.addColorStop(1, '#06040a');
    g.fillStyle = fg;
    g.fillRect(0, floorY, w, h - floorY);
    g.strokeStyle = 'rgba(230, 28, 58, .48)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, floorY); g.lineTo(w, floorY); g.stroke();

    // Sweeping live concert spotlights!
    const spd = energy > 0.6 ? 0.0032 : 0.0014;
    const s1 = w * (0.28 + Math.sin(t * spd) * 0.22);
    const s2 = w * (0.72 + Math.cos(t * spd * 1.13) * 0.22);
    const s3 = w * (0.50 + Math.sin(t * spd * 0.77 + 1.2) * 0.26);
    drawSpotlight(w * 0.14, s1, '230,28,58', 0.34 + energy * 0.2);
    drawSpotlight(w * 0.86, s2, '168,85,247', 0.32 + energy * 0.2);
    drawSpotlight(w * 0.50, s3, '255,190,110', 0.22 + energy * 0.16, 0.18);

    // Ornate corner filigree border matching reference aesthetic
    g.strokeStyle = 'rgba(218, 214, 228, .35)';
    g.lineWidth = 1.5;
    g.strokeRect(5, 5, w - 10, h - 10);
  }

  function frame(t) {
    if (mode !== 'concert' && t > modeUntil) clearOverride();
    // The canvas only renders the Portal / Eclipse cutaways; the real band poster/video owns every other moment.
    if (mode !== 'portal' && mode !== 'eclipse') {
      if (!document.hidden) requestAnimationFrame(frame);
      return;
    }
    g.clearRect(0, 0, w, h);

    // Dynamic tempo: 120 BPM normal concert groove, DOUBLE-TIME 210 BPM during spins/wins!
    const isHype = state.spinning || mode === 'expand' || mode === 'bigwin';
    const bpm = isHype ? 210 : 120;
    const beatPhase = ((t / 1000) * (bpm / 60)) % 1;
    const beatKick = Math.pow(1 - beatPhase, 3.2); // crisp bass-drum thump on beat 0!
    const halfBeat = Math.sin((t / 1000) * (bpm / 60) * Math.PI);
    const energy = isHype ? 0.95 : 0.35 + beatKick * 0.35;

    drawGothicCathedralStage(t, energy);

    // Special Mode Cutaways: Eden Portal or Blood Eclipse
    if (mode === 'portal') {
      const sz = h * 0.78;
      g.save();
      g.translate(w * 0.5, h * 0.48);
      g.rotate(t * 0.0018);
      g.strokeStyle = 'rgba(192,132,252,.78)';
      g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, sz * 0.56, 0, Math.PI * 1.45); g.stroke();
      g.restore();
      drawSprite(imgs.portal, w * 0.5, h * 0.86, sz, { glow: '#c084fc' });
      const floatY = h * 0.92 + Math.sin(t * 0.004) * h * 0.05;
      drawSprite(imgs.edenAngel, w * 0.5, floatY, h * 0.74, {
        tilt: Math.sin(t * 0.0028) * 0.06, glow: '#38e8ff',
      });
    } else if (mode === 'eclipse') {
      drawSprite(imgs.eclipse, w * 0.5, h * 0.84, h * 0.78, { glow: '#ff4f6b' });
      drawSprite(imgs.reaper, w * 0.5, h * 0.94 + Math.sin(t * 0.0035) * h * 0.03, h * 0.72, {
        glow: '#e61c3a',
      });
    } else {
      // === LIVE SLEEP TOKEN BAND CONCERT STAGE ===
      const stageFloor = h * 0.94;

      // 1. Kick-Drum Bass Shockwave Ring + Pyro behind the Drummer!
      const drumX = w * 0.50;
      const drumY = h * 0.88;
      if (beatKick > 0.25) {
        g.save();
        g.globalCompositeOperation = 'screen';
        const rad = h * (0.18 + (1 - beatKick) * 0.38);
        g.strokeStyle = `rgba(255, 55, 85, ${(beatKick * 0.75).toFixed(3)})`;
        g.lineWidth = 2.5 + beatKick * 4;
        g.beginPath(); g.arc(drumX, drumY - h * 0.22, rad, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
      if (isHype) {
        // Stage pyro flame plumes behind the drum kit during spins/wins!
        for (const px of [w * 0.37, w * 0.63]) {
          const ph = h * (0.45 + 0.28 * Math.abs(Math.sin(t * 0.015 + px)));
          const pg = g.createRadialGradient(px, stageFloor, 4, px, stageFloor - ph * 0.5, ph * 0.55);
          pg.addColorStop(0, 'rgba(255,235,160,.65)');
          pg.addColorStop(0.45, 'rgba(230,28,58,.42)');
          pg.addColorStop(1, 'transparent');
          g.save(); g.globalCompositeOperation = 'screen';
          g.fillStyle = pg; g.fillRect(px - ph * 0.5, stageFloor - ph, ph, ph);
          g.restore();
        }
      }

      // 2. III ON BASS (Left Wing — rhythmic cyan bass rock!)
      drawSprite(imgs.iiiBass, w * 0.14, stageFloor - h * 0.02, h * 0.74, {
        tilt: Math.sin(t * 0.0042) * 0.075,
        sy: 1 + beatKick * 0.035,
        sx: 1 - beatKick * 0.02,
        glow: '#38e8ff',
      });

      // 3. IV ON GUITAR (Right Wing — shredding purple guitar!)
      drawSprite(imgs.ivGuitar, w * 0.86, stageFloor - h * 0.02, h * 0.74, {
        tilt: Math.sin(t * 0.0048 + 1.4) * 0.085,
        sy: 1 + beatKick * 0.035,
        sx: 1 - beatKick * 0.02,
        glow: '#b45cff',
      });

      // 4. THE DRUMMER ON FULL KIT (Center Back Riser — banging hard on the beat!)
      const drumBounce = beatKick * h * 0.045;
      const drumTilt = halfBeat * (isHype ? 0.075 : 0.042);
      drawSprite(imgs.drummer, drumX, drumY - drumBounce, h * 0.84, {
        tilt: drumTilt,
        sx: 1 + beatKick * 0.055,
        sy: 1 - beatKick * 0.04,
        glow: isHype ? '#ff2a4b' : '#e61c3a',
      });
      // Cymbal flash glints on off-beats!
      if (Math.abs(halfBeat) > 0.82) {
        g.save(); g.globalCompositeOperation = 'screen';
        const cymbX = halfBeat > 0 ? drumX + h * 0.27 : drumX - h * 0.27;
        const cymbY = drumY - h * 0.44;
        const cg = g.createRadialGradient(cymbX, cymbY, 1, cymbX, cymbY, h * 0.16);
        cg.addColorStop(0, 'rgba(255,244,190,.85)');
        cg.addColorStop(0.5, 'rgba(255,180,60,.3)');
        cg.addColorStop(1, 'transparent');
        g.fillStyle = cg;
        g.beginPath(); g.arc(cymbX, cymbY, h * 0.16, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // 5. VESSEL SINGING ON MIC (Front Center-Left — swaying passionately!)
      const vocalSway = Math.sin(t * 0.0031) * 0.07;
      const vocalLift = Math.abs(Math.sin(t * 0.0031)) * h * 0.028;
      drawSprite(imgs.vesselMic, w * 0.31, stageFloor + h * 0.02 - vocalLift, h * 0.72, {
        tilt: vocalSway,
        sx: 1 + beatKick * 0.025,
        glow: '#e61c3a',
      });

      // 6. EDEN ANGEL (Front Center-Right — levitating with cyan rune glow!)
      const angelFloat = Math.sin(t * 0.0028 + 0.7) * h * 0.04;
      drawSprite(imgs.edenAngel, w * 0.69, stageFloor - h * 0.05 + angelFloat, h * 0.68, {
        tilt: Math.cos(t * 0.0025) * 0.05,
        glow: '#5ce1ff',
      });

      // 7. VESSEL RIDING BICYCLE WITH JERRY IN BASKET — cruises across the foreground every 11s!
      const bikeCycle = (t / 11000) % 1;
      if (bikeCycle < 0.62) {
        const k = bikeCycle / 0.62;
        const bx = -w * 0.12 + k * (w * 1.24);
        const pedalBob = Math.abs(Math.sin(t * 0.014)) * h * 0.025;
        drawSprite(imgs.vesselBike, bx, stageFloor + h * 0.03 - pedalBob, h * 0.56, {
          tilt: Math.sin(t * 0.014) * 0.035,
          glow: '#ff7a45',
        });
      }
    }

    // Drifting golden/crimson embers & stage sparks
    for (const s of sparks) {
      s.y += s.vy * (isHype ? 2.1 : 1);
      if (s.y < -0.05) { s.y = 1.05; s.x = Math.random(); }
      const x = (s.x + Math.sin(t * 0.0014 + s.p) * 0.015) * w;
      const y = s.y * h;
      const a = 0.25 + 0.7 * Math.abs(Math.sin(t * 0.004 + s.p));
      g.fillStyle = mode === 'portal'
        ? `rgba(216,180,254,${a.toFixed(2)})`
        : s.hue === 'crimson' ? `rgba(255,75,105,${a.toFixed(2)})` : `rgba(255,212,130,${a.toFixed(2)})`;
      g.beginPath(); g.arc(x, y, s.r, 0, Math.PI * 2); g.fill();
    }

    if (!document.hidden) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(frame); });
  return { setOverride, clearOverride, get mode() { return mode; } };
})();

// ---------- Upper Cabinet: Silent Band Idle Loops (ONE persistent <video>, iOS-safe) ----------
// A single element created in JS (muted set before src) is blessed once by the player's tap and then rotates
// idle_1 -> idle_4 forever by swapping src. A canvas holds the last frame over the swap so there is no flash.
const stageVideo = (() => {
  const wrap = upperVideoEl.querySelector('.uv-idle');
  const hold = wrap.querySelector('.uv-hold');
  const pill = upperVideoEl.querySelector('.uv-play-pill');
  const MIN_SEGMENT_S = 7.5; // each clip loops until ~8s on screen, then rotates to the next
  const v = document.createElement('video');
  v.className = 'uv-vid front';
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto';
  for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'autoplay', 'disablepictureinpicture']) v.setAttribute(a, '');
  v.setAttribute('preload', 'auto');
  v.poster = MEDIA.idlePoster;
  v.src = getMediaUrl(MEDIA.idle[0]);
  hold.after(v);

  let idx = 0, passes = 0, needPasses = 1, lastT = 0;
  let suspended = false, playPending = false, swapping = false, pendingNext = false, live = false;
  let lastError = '';

  const hidePill = () => { pill.hidden = true; };
  const markLive = () => {
    hidePill();
    if (!live) {
      live = true;
      upperVideoEl.classList.add('video-live');
      v.removeAttribute('poster'); // later src swaps are covered by the hold canvas, never the poster
      mediaPreloader.start(500); // idle_1 had the whole pipe; now warm the cache one clip at a time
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
        if (!suspended && v.paused) pill.hidden = false; // offer the explicit tap target
      });
    } else playPending = false;
  }
  function setupPasses() {
    passes = 0; lastT = 0;
    needPasses = Math.max(1, Math.ceil(MIN_SEGMENT_S / (v.duration || 8)));
    v.loop = needPasses > 1;
  }
  function paintHold() {
    if (!v.videoWidth || v.readyState < 2) return false;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = Math.max(2, Math.round(wrap.clientWidth * dpr)), ch = Math.max(2, Math.round(wrap.clientHeight * dpr));
    if (hold.width !== cw || hold.height !== ch) { hold.width = cw; hold.height = ch; }
    const s = Math.max(cw / v.videoWidth, ch / v.videoHeight); // replicate object-fit: cover; object-position: 50% 54%
    const dw = v.videoWidth * s, dh = v.videoHeight * s;
    try { hold.getContext('2d').drawImage(v, (cw - dw) / 2, (ch - dh) * 0.54, dw, dh); } catch { return false; }
    return true;
  }
  function next() {
    if (suspended) { pendingNext = true; return; }
    if (swapping) return;
    swapping = true;
    if (paintHold()) hold.classList.add('on');
    idx = (idx + 1) % MEDIA.idle.length;
    v.src = getMediaUrl(MEDIA.idle[idx]);
    play();
  }
  const releaseHold = () => {
    if (!swapping) return;
    const done = () => { swapping = false; hold.classList.remove('on'); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => done());
    setTimeout(done, 160); // rVFC is suppressed while the layer is invisible
  };

  v.addEventListener('loadedmetadata', setupPasses);
  v.addEventListener('playing', () => { markLive(); releaseHold(); });
  v.addEventListener('timeupdate', () => {
    if (v.currentTime > 0.05) { markLive(); releaseHold(); }
    if (v.currentTime + 0.25 < lastT) { // wrapped around a seamless loop
      passes++;
      if (passes >= needPasses - 1) v.loop = false; // let the final pass end -> rotate
    }
    lastT = v.currentTime;
  });
  v.addEventListener('ended', next);

  // Tap-to-play fallback (Low Power Mode refuses autoplay until the first direct tap).
  pill.addEventListener('click', (e) => { e.stopPropagation(); v.muted = true; v.playsInline = true; play(); });
  upperVideoEl.addEventListener('click', () => { if (!suspended && v.paused) { v.muted = true; play(); } });
  setTimeout(() => { if (!suspended && (v.paused || v.currentTime < 0.05)) pill.hidden = false; }, 1500);
  play();

  return {
    suspend() {
      suspended = true;
      wrap.classList.add('suspended');
      hidePill();
      setTimeout(() => { if (suspended) v.pause(); }, 900);
    },
    resume() {
      if (!suspended) return;
      suspended = false;
      wrap.classList.remove('suspended');
      if (pendingNext || v.ended) { pendingNext = false; next(); } else play();
    },
    // Called synchronously inside a click: only ever one play() on the one stage video.
    unlock() {
      if (suspended) return;
      if (v.ended && !swapping) next();
      else if (v.paused && !playPending) play();
    },
    get front() { return v; },
    get index() { return idx; },
    get videos() { return [v]; },
    get lastError() { return lastError; },
  };
})();

// ---------- Upper Cabinet: Velvet Curtains, Marquee & Parody Band Video (with audio) ----------
const stageCurtain = (() => {
  const vid = upperVideoEl.querySelector('.uv-bonus-vid');
  const mqText = upperVideoEl.querySelector('.mq-text');
  const mqSub = upperVideoEl.querySelector('.mq-sub');
  let fadeT = 0;
  vid.playsInline = true;
  vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', '');
  let wantUnmute = false;
  muteListeners.add((m) => { vid.muted = m; if (m) wantUnmute = false; });

  return {
    async close() {
      upperVideoEl.classList.add('curtain-on');
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      upperVideoEl.classList.add('cur-closed');
      await sleep(1150);
    },
    async open() {
      upperVideoEl.classList.remove('cur-closed');
      await sleep(1150);
    },
    async retire() {
      upperVideoEl.classList.remove('cur-closed', 'curtain-on', 'bonus-live');
      await sleep(600);
    },
    marquee(text, sub = '') {
      mqText.textContent = text;
      mqSub.textContent = sub;
      mqSub.hidden = !sub;
      upperVideoEl.classList.toggle('mq-on', Boolean(text));
    },
    load(band) {
      const url = getMediaUrl(MEDIA.bonus[band]);
      if (vid.dataset.band !== band || (vid.dataset.url !== url && vid.paused)) {
        vid.dataset.band = band; vid.dataset.url = url; vid.src = url; vid.load();
      }
    },
    // Called synchronously inside the box-pick tap: start the clip muted behind the closed curtains
    // so iOS Safari treats it as user-activated before any await expires the gesture.
    prime() {
      vid.muted = true;
      const p = vid.play();
      if (p && p.catch) p.catch(() => {});
    },
    async play() {
      clearInterval(fadeT);
      vid.volume = 0.92;
      try { vid.currentTime = 0; } catch { /* not seekable yet */ }
      upperVideoEl.classList.add('bonus-live');
      setDuck(true);
      vid.muted = true;
      try { await vid.play(); } catch { /* retried on the next tap */ }
      if (!muted) {
        vid.muted = false;
        // iOS may pause a clip unmuted without a fresh gesture: keep it playing muted and unmute on the next tap.
        await sleep(60);
        if (vid.paused) { vid.muted = true; wantUnmute = true; vid.play().catch(() => {}); }
      }
    },
    unlock() {
      if (!upperVideoEl.classList.contains('bonus-live')) return;
      if (wantUnmute && !muted) { vid.muted = false; wantUnmute = false; }
      if (vid.paused) vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); });
    },
    stop() {
      wantUnmute = false;
      setDuck(false);
      clearInterval(fadeT);
      const v0 = vid.volume;
      let k = 0;
      fadeT = setInterval(() => {
        k += 1;
        vid.volume = Math.max(0, v0 * (1 - k / 10));
        if (k >= 10) { clearInterval(fadeT); vid.pause(); }
      }, 60);
    },
    get video() { return vid; },
  };
})();

// ---------- Persistent band-column wild videos ----------
// One long-lived <video> per band member. spin() knows synchronously (inside the SPIN tap) which members will
// expand, so only those 1-3 elements get play() while the gesture is live; they idle in an almost-invisible pool
// (opacity .01, never display:none, which iOS pauses) until paintExpandedCols() moves them into the column.
const bandPool = (() => {
  const pool = document.createElement('div');
  pool.className = 'band-vid-pool';
  pool.setAttribute('aria-hidden', 'true');
  root.querySelector('.reels').appendChild(pool);
  const vids = {};
  const makeVid = (k) => {
    const v = document.createElement('video');
    v.className = 'exp-vid';
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.preload = 'none';
    for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture', 'loop']) v.setAttribute(a, '');
    v.dataset.char = k;
    return v;
  };
  const ensureSrc = (v) => {
    if (!v.dataset.url) { const url = getMediaUrl(MEDIA.band[v.dataset.char]); v.dataset.url = url; v.preload = 'auto'; v.src = url; }
  };
  for (const k of CHAR_SYMS) { vids[k] = makeVid(k); pool.appendChild(vids[k]); }
  const inUse = (v) => v.parentElement !== pool;
  return {
    // Synchronously inside the SPIN tap: start ONLY the members about to expand on this spin.
    primeForSpin(chars) {
      for (const k of new Set(chars)) {
        const v = vids[k];
        if (!v || inUse(v)) continue;
        ensureSrc(v);
        v.muted = true;
        try { v.currentTime = 0; } catch { /* metadata not loaded yet */ }
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      }
    },
    take(k) {
      const v = vids[k];
      if (!v) return null;
      if (inUse(v)) { const extra = makeVid(k); extra.dataset.extra = '1'; ensureSrc(extra); return extra; } // same member in 2 columns
      ensureSrc(v);
      return v;
    },
    release(v) {
      if (!v) return;
      v.pause();
      if (v.dataset.extra) { v.removeAttribute('src'); v.load(); return; }
      pool.appendChild(v);
    },
    // On a tap: resume any VISIBLE expanded column that is paused (never touches parked videos).
    unlock() {
      root.querySelectorAll('.exp-col video').forEach((v) => { if (v.paused) v.play().catch(() => {}); });
    },
    get videos() { return vids; },
  };
})();

// One clean 'click' listener (the gesture iOS Safari trusts for media); no touchend/click double-fire races.
function unlockMedia() {
  stageVideo.unlock();
  bandPool.unlock();
  stageCurtain.unlock();
}
addEventListener('click', unlockMedia, { capture: true, passive: true });

// ---------- Drawer & Hover Payline Preview ----------
function toggleDrawer(force) {
  const isOpen = drawerEl.classList.contains('open');
  const next = typeof force === 'boolean' ? force : !isOpen;
  drawerHandle.setAttribute('aria-expanded', String(next));
  if (next) {
    drawerEl.hidden = false;
    requestAnimationFrame(() => drawerEl.classList.add('open'));
  } else {
    drawerEl.classList.remove('open');
    setTimeout(() => { if (!drawerEl.classList.contains('open')) drawerEl.hidden = true; }, 340);
  }
}
document.getElementById('top-help-btn').addEventListener('click', () => { sfx('click'); toggleDrawer(); });

let previewing = null; // payline currently previewed by tap (phones) or hover (mouse)
root.querySelectorAll('.line-tag').forEach((tag) => {
  const idx = Number(tag.dataset.line);
  tag.setAttribute('role', 'button');
  tag.setAttribute('aria-label', `Preview payline ${idx + 1}`);
  tag.title = `Tap or hover to preview Payline ${idx + 1}`;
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
});
// Tapping anywhere else clears a tapped payline preview.
document.addEventListener('click', (e) => {
  if (previewing === null || e.target.closest('.line-tag')) return;
  previewing = null;
  endPreviewLine();
});

// ---------- Painting Reels, Expanded Columns & Runes ----------
function paint() {
  for (let i = 0; i < COLS; i++) {
    strips[i].innerHTML = state.grid[i].map((s) => cellHtml(s)).join('');
    strips[i].style.transform = '';
    strips[i].classList.remove('blur');
  }
}

function paintExpandedCols() {
  const layer = $('.expand-layer');
  const activeChars = new Set();
  const want = {};
  for (let c = 0; c < COLS; c++) {
    if (state.lockedCols[c]) want[c] = state.lockedCols[c];
  }
  // Keep already-expanded columns alive (no video restart / flash), drop stale ones.
  layer.querySelectorAll('.exp-col').forEach((el) => {
    const info = want[el.dataset.col];
    if (!info || info.char !== el.dataset.char) { bandPool.release(el.querySelector('video')); el.remove(); }
  });
  for (const c of Object.keys(want)) {
    const info = want[c];
    activeChars.add(info.char);
    const meta = CHAR_META[info.char] || CHAR_META.vessel;
    let el = layer.querySelector(`.exp-col[data-col="${c}"]`);
    if (!el) {
      el = document.createElement('div');
      el.className = `exp-col exp-${info.char}`;
      el.dataset.col = c;
      el.dataset.char = info.char;
      el.style.setProperty('--c', c);
      el.style.setProperty('--ec', meta.color);
      el.innerHTML = `<img class="exp-fallback" src="${MEDIA.bandPoster[info.char]}" alt="" draggable="false" onerror="this.src='${ART.tall[info.char]}'">
        <div class="exp-frame"></div>
        <div class="exp-badge-bot"><b>WILD ×${info.mult}</b><span></span></div>`;
      const v = bandPool.take(info.char);
      v.setAttribute('aria-label', `${meta.label} full-column wild`);
      layer.appendChild(el);
      el.insertBefore(v, el.querySelector('.exp-frame')); // move the already-unlocked persistent element in
      const markOn = () => { if (v.parentElement === el) el.classList.add('vid-on'); };
      if (!v.paused && v.readyState >= 2) markOn();
      v.addEventListener('playing', markOn, { once: true });
      v.muted = true; v.loop = true;
      try { v.currentTime = 0; } catch { /* metadata not loaded yet */ }
      const p = v.play();
      if (p && p.catch) p.catch(() => { /* poster stays; the next tap's unlockMedia() starts it */ });
    }
    const lockText = state.free > 0 ? `${meta.short} · LOCKED` : `${meta.short} · ${info.spinsLeft} SPIN${info.spinsLeft > 1 ? 'S' : ''}`;
    el.querySelector('.exp-badge-bot span').textContent = lockText;
  }
  root.querySelectorAll('.band-badge').forEach((el) => {
    el.classList.toggle('lit', activeChars.has(el.dataset.char));
  });
}

function paintRunes() {
  const litCount = Math.floor((runeState.charge / RUNE_CAP) * 3);
  root.querySelectorAll('.rune-orb').forEach((el, idx) => {
    el.classList.toggle('charged', idx < litCount || (runeState.charge > 0 && idx === 0 && runeState.charge >= 2));
  });
}

function syncBet() {
  const tb = totalBet();
  const grand = tb * 100;
  sfBetEl.textContent = fmt(tb);
  jpGrandEl.textContent = fmt(grand);
  if (!sfMidPill.classList.contains('win-lit')) {
    // Leaving win mode always restores the real jackpot value (never a stale +win string).
    sfMidLbl.textContent = 'JACKPOT:';
    sfMidVal.textContent = fmt(grand);
  }
}

paint(); paintExpandedCols(); paintRunes(); syncBet();

function clearWins() {
  previewing = null;
  clearInterval(lineTimer);
  lastEval = null;
  $('.lines-overlay').innerHTML = '';
  root.querySelectorAll('.cell.win, .cell.cell-land, .line-tag.on').forEach((c) => c.classList.remove('win', 'cell-land', 'on'));
  $('.reels').classList.remove('has-win');
  $('.st-cabinet')?.classList.remove('win-pulse');
  cancelAnimationFrame(winRaf);
  sfMidPill.classList.remove('win-lit');
  miniPaymapWrap.innerHTML = buildMiniPaymapSvg(-1);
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
  miniPaymapWrap.innerHTML = buildMiniPaymapSvg(lineIdx);
  const px = 2.5 * cw, py = (LINES[lineIdx][2] + 0.5) * ch;
  overlay.innerHTML = `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="10" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
    <g class="line-pill" transform="translate(${px},${py})">
      <rect x="-38" y="-12" width="76" height="24" rx="6" fill="#08060f" stroke="${c}" stroke-width="2"/>
      <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="13">LINE ${lineIdx + 1}</text>
    </g>`;
}

function endPreviewLine() {
  if (state.spinning) return;
  root.querySelectorAll('.cell.win, .line-tag.on').forEach((el) => el.classList.remove('win', 'on'));
  if (lastEval && lastEval.wins?.length) showWins(lastEval, lastEval.payScale || 1);
  else {
    $('.lines-overlay').innerHTML = '';
    $('.reels').classList.remove('has-win');
    miniPaymapWrap.innerHTML = buildMiniPaymapSvg(-1);
  }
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
    const payout = fmt(Math.round(w.pay * lineBet() * payScale));
    return `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="9" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline class="ln" points="${pts}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
      <g class="line-pill" transform="translate(${px},${py})">
        <rect x="-36" y="-12" width="72" height="24" rx="6" fill="#08060f" stroke="${c}" stroke-width="2"/>
        <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="13">+${payout}</text>
      </g>`;
  }).join('');
  overlay.innerHTML = draw(res.wins.slice(0, 5));
  if (res.wins.length) {
    reelsEl.classList.add('has-win');
    miniPaymapWrap.innerHTML = buildMiniPaymapSvg(res.wins[0].line);
  }
  if (res.wins.length > 1) {
    let i = 0;
    lineTimer = setInterval(() => {
      root.querySelectorAll('.cell.win, .line-tag.on').forEach((c) => c.classList.remove('win', 'on'));
      const w = res.wins[i++ % res.wins.length];
      overlay.innerHTML = draw([w]);
      miniPaymapWrap.innerHTML = buildMiniPaymapSvg(w.line);
    }, 1500);
  }
}

function coinBurst(intensity = 1) {
  const cv = $('.coin-canvas');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const colors = ['#ffe8a8', '#e61c3a', '#ffffff', '#ff7a45', '#c084fc'];
  const pts = Array.from({ length: Math.min(90, Math.round(30 * intensity)) }, () => ({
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
      p.x += p.vx; p.y += p.vy; p.vy += 0.26; p.rot += p.vr;
      g.save();
      g.translate(p.x, p.y); g.rotate(p.rot);
      g.fillStyle = p.c;
      g.beginPath(); g.ellipse(0, 0, p.r, p.r * 0.68, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    if (dt < 1.7) requestAnimationFrame(step);
    else g.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(step);
}

let winRaf = 0;
function animateWin(target) {
  let shown = 0;
  cancelAnimationFrame(winRaf);
  const t0 = performance.now(), dur = Math.min(1150, 320 + target / 5);
  sfMidPill.classList.add('win-lit');
  sfMidLbl.textContent = 'WIN:';
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    shown = Math.round(target * (1 - Math.pow(1 - k, 3)));
    winVal.textContent = fmt(shown);
    // Only the WIN: readout shows a +value; once the pill leaves win mode syncBet() owns it.
    if (sfMidPill.classList.contains('win-lit')) sfMidVal.textContent = '+' + fmt(shown);
    if (k < 1) winRaf = requestAnimationFrame(step);
  };
  winRaf = requestAnimationFrame(step);
}

function flash(text) {
  const el = $('.win-flash');
  el.firstElementChild.textContent = text;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1800);
}

// ---------- 60fps Physical Reel Physics ----------
function animateReel(col, targetCol, durationMs, delayMs, pool = ALL_REEL_SYMS) {
  return new Promise((resolve) => {
    const strip = strips[col];
    const reel = reelsEls[col];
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
            if (SCATTERS.includes(sym) || CHAR_SYMS.includes(sym) || CURTAIN_SPECIALS.includes(sym)) {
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

// ---------- In-Cabinet Controls: physical SPIN routing, glass banners, status strip ----------
let spinWaiter = null;
function setSpinMode(label = 'SPIN', tone = '') {
  spinBtn.textContent = label;
  spinBtn.classList.toggle('spin-crimson', tone === 'crimson');
  spinBtn.classList.toggle('spin-gold', tone === 'gold');
  spinBtn.classList.toggle('spin-await', Boolean(tone));
}
/** Resolve when the player presses the physical SPIN button / Space, taps `tapEl`, or after `autoMs`. */
function waitForSpin({ tapEl = null, autoMs = 0, label = 'SPIN', tone = 'gold' } = {}) {
  return new Promise((resolve) => {
    let timer = 0;
    const done = () => {
      if (spinWaiter !== done) return;
      spinWaiter = null;
      clearTimeout(timer);
      tapEl?.removeEventListener('click', done);
      setSpinMode('SPIN');
      spinBtn.disabled = true;
      resolve();
    };
    spinWaiter = done;
    setSpinMode(label, tone);
    spinBtn.disabled = false;
    tapEl?.addEventListener('click', done);
    if (autoMs) timer = setTimeout(done, autoMs);
  });
}
function pressSpin() {
  unlockMedia(); // synchronous, inside the tap gesture
  if (spinWaiter) { sfx('click'); spinWaiter(); return; }
  spin();
}

function setStrip(html, theme = '') {
  if (!html) { bonusStrip.hidden = true; bonusStrip.className = 'bonus-strip'; bonusStrip.innerHTML = ''; return; }
  bonusStrip.className = `bonus-strip ${theme}`;
  bonusStrip.innerHTML = html;
  bonusStrip.hidden = false;
}
const stat = (label, val, cls = '') => `<div class="bs-stat ${cls}"><span>${label}</span><b>${val}</b></div>`;

/** Illuminated glass banner mounted inside the lower reel window (cabinet stays sharp around it). */
async function cabinetBanner({ theme = 'crimson', kicker = '', title = '', value = '', sub = '', img = '', cta = 'TAP OR PRESS SPIN', autoMs = 0, label = 'GO', sound = true }) {
  reelBanner.className = `reel-banner theme-${theme}`;
  reelBanner.innerHTML = `<div class="rb-card">
      <span class="rb-bulbs" aria-hidden="true"></span>
      ${kicker ? `<p class="rb-kicker">${kicker}</p>` : ''}
      <div class="rb-main">
        ${img ? `<img class="rb-img" src="${img}" alt="" draggable="false">` : ''}
        <div class="rb-copy">
          ${title ? `<h2 class="rb-title">${title}</h2>` : ''}
          ${value ? `<div class="rb-value">${value}</div>` : ''}
        </div>
      </div>
      ${sub ? `<p class="rb-sub">${sub}</p>` : ''}
      ${cta ? `<p class="rb-cta">${cta} ▸</p>` : ''}
    </div>`;
  reelBanner.hidden = false;
  requestAnimationFrame(() => reelBanner.classList.add('show'));
  if (sound) sfx('bonus');
  await waitForSpin({ tapEl: reelBanner, autoMs, label, tone: theme === 'crimson' ? 'crimson' : 'gold' });
  reelBanner.classList.remove('show');
  await sleep(260);
  if (!reelBanner.classList.contains('show')) reelBanner.hidden = true;
}

function countUp(el, target, prefix = '+') {
  const t0 = performance.now(), dur = Math.min(1600, 500 + target / 6);
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = prefix + fmt(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const cellKeyOf = (c, r) => c * ROWS + r;
function lockTile(c, r, cls, html) {
  const el = document.createElement('div');
  el.className = `lock-tile ${cls}`;
  el.style.gridColumn = String(c + 1);
  el.style.gridRow = String(r + 1);
  el.dataset.key = String(cellKeyOf(c, r));
  el.innerHTML = html;
  lockLayer.appendChild(el);
  return el;
}
function cellFx(c, r, cls, html, ms = 1700) {
  const el = document.createElement('div');
  el.className = `cell-fx ${cls}`;
  el.style.gridColumn = String(c + 1);
  el.style.gridRow = String(r + 1);
  el.innerHTML = html;
  fxLayer.appendChild(el);
  if (ms) setTimeout(() => el.remove(), ms);
  return el;
}
function clearCabinetLayers() {
  lockLayer.innerHTML = '';
  fxLayer.innerHTML = '';
}

// ---------- Bonus 1: Blood Eclipse Hold & Spin — played directly on the real 3×5 reels ----------
async function runEclipseHoldAndSpin(initialGrid) {
  const tb = totalBet();
  const cells = Array.from({ length: COLS * ROWS }, () => null); // key = c * ROWS + r
  let locked = 0;
  const lockOrb = (c, r, fresh) => {
    const m = pickOrbMult();
    cells[cellKeyOf(c, r)] = { mult: m, val: m * tb };
    locked++;
    const t = lockTile(c, r, `orb${fresh ? ' fresh' : ''}${m >= 10 ? ' hot' : ''}`,
      `<img src="${ART.sym.eclipse}" alt="Eclipse Orb" draggable="false"><b class="orb-val">${fmt(m * tb)}</b>${m >= 10 ? `<i class="orb-tag">×${m}</i>` : ''}`);
    return t;
  };
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (initialGrid[c][r] === 'eclipse') lockOrb(c, r, false);
  while (locked < 3) {
    const k = Math.floor(Math.random() * cells.length);
    if (!cells[k]) lockOrb(Math.floor(k / ROWS), k % ROWS, true);
  }

  let respins = 3;
  const pot = () => cells.reduce((a, x) => a + (x ? x.val : 0), 0);
  const paintStrip = (flashRes = false) => setStrip(`
    <div class="bs-title"><img src="${ART.sym.eclipse}" alt="">BLOOD ECLIPSE HOLD &amp; SPIN</div>
    ${stat('RESPINS', respins, flashRes ? 'pulse' : '')}
    ${stat('ORBS', `${locked} / 15`)}
    ${stat('POT', fmt(pot()))}
    ${stat('GRAND', fmt(tb * HS_GRAND_MULT), 'grand')}`, 'theme-crimson');

  document.body.classList.add('hs-mode');
  reelsWrap.classList.add('hs-active');
  theater.setOverride('eclipse', 'BLOOD ECLIPSE HOLD & SPIN', 'FILL ALL 15 ORBS FOR THE GRAND!', 600000);
  state.grid = Array.from({ length: COLS }, () => Array(ROWS).fill('blank'));
  paint();
  paintStrip();
  msgEl.textContent = 'BLOOD ECLIPSE HOLD & SPIN — PRESS SPIN TO RESPIN THE OPEN CELLS!';
  sfx('bonus');

  while (respins > 0 && locked < 15) {
    await waitForSpin({ label: 'RESPIN', tone: 'crimson' });
    sfx('spin');
    const jobs = [];
    const landed = [];
    for (let c = 0; c < COLS; c++) {
      const target = [];
      let open = false;
      for (let r = 0; r < ROWS; r++) {
        if (cells[cellKeyOf(c, r)]) { target.push('blank'); continue; }
        open = true;
        if (Math.random() < HS_LAND_P) { target.push('eclipse'); landed.push([c, r]); } else target.push('blank');
      }
      if (open) jobs.push(animateReel(c, target, 560 + c * 120, c * 70, HS_POOL));
      state.grid[c] = target;
    }
    await Promise.all(jobs);
    for (const [c, r] of landed) {
      if (locked >= 15) break;
      lockOrb(c, r, true);
      strips[c].children[r].outerHTML = cellHtml('blank');
    }
    if (landed.length) { respins = 3; sfx('win'); msgEl.textContent = `${landed.length} NEW ECLIPSE ORB${landed.length > 1 ? 'S' : ''} LOCKED — RESPINS RESET TO 3!`; }
    else { respins--; sfx('stop'); msgEl.textContent = respins ? `NO ORB — ${respins} RESPIN${respins > 1 ? 'S' : ''} LEFT` : 'FINAL RESPIN SPENT'; }
    paintStrip(true);
    await sleep(380);
  }

  const grand = locked >= 15 ? tb * HS_GRAND_MULT : 0;
  const total = pot() + grand;
  msgEl.textContent = grand ? `ALL 15 ORBS LOCKED · GRAND JACKPOT! +${fmt(total)}` : `BLOOD ECLIPSE PAYOUT +${fmt(total)}`;
  animateWin(total);
  lockLayer.querySelectorAll('.lock-tile.orb').forEach((t) => t.classList.add('collect'));
  await sleep(650);
  coinBurst(2.2);
  const bannerP = cabinetBanner({
    theme: 'crimson',
    kicker: grand ? 'ALL 15 ORBS LOCKED · GRAND JACKPOT!' : 'ECLIPSE RITUAL COMPLETE',
    title: 'BLOOD ECLIPSE PAYOUT',
    value: `+${fmt(total)}`,
    sub: `${locked} Eclipse Orbs locked${grand ? ` + ${fmt(grand)} GRAND` : ''}`,
    cta: 'TAP OR PRESS SPIN TO COLLECT',
    label: 'COLLECT',
    autoMs: 12000,
  });
  countUp(reelBanner.querySelector('.rb-value'), total);
  await bannerP;

  clearCabinetLayers();
  setStrip('');
  document.body.classList.remove('hs-mode');
  reelsWrap.classList.remove('hs-active');
  theater.clearOverride();
  state.grid = initialGrid;
  paint();
  return total;
}

// ---------- Bonus 2: Backstage Pick-a-Box Velvet Curtain Bonus (3+ Ritual Chests) ----------
function curtainStrip(cur, pulse = '') {
  const b = CURTAIN_BANDS[cur.band];
  setStrip(`
    <div class="bs-title"><img src="${curtainSymUrl(cur.band, 'bwild')}" alt="">${b.name} <em>${cur.mult}×</em></div>
    ${stat('SPINS LEFT', cur.left, pulse === 'spins' ? 'pulse' : '')}
    ${stat('PLAYED', `${cur.played} / ${Math.min(CURTAIN_SPIN_CAP, cur.total)}`)}
    ${stat('LOCKED WILDS', cur.locked.size, pulse === 'lock' ? 'pulse' : '')}
    ${stat('BONUS WIN', fmt(cur.win), pulse === 'win' ? 'pulse win' : 'win')}`, 'theme-gold');
}

// ---------- Cabinet topper sign: swaps to the parody band's marquee while it plays ----------
const stageTopper = (() => {
  const wrap = root.querySelector('.st-topper');
  const base = wrap.querySelector('.tp-base');
  const band = wrap.querySelector('.tp-band');
  const brand = document.querySelector('.brand-mini');
  const brandDefault = brand ? brand.textContent : '';
  // Preload + decode every band sign up front so the swap never flickers.
  const cache = {};
  for (const [k, url] of Object.entries(TOPPERS)) {
    const im = new Image();
    im.decoding = 'async';
    im.src = url;
    im.decode?.().catch(() => {});
    cache[k] = im;
  }
  let current = null, flashT = 0;
  const flash = () => {
    wrap.classList.remove('powerup');
    void wrap.offsetWidth;
    wrap.classList.add('powerup');
    clearTimeout(flashT);
    flashT = setTimeout(() => wrap.classList.remove('powerup'), 900);
  };
  return {
    get current() { return current; },
    async show(key) {
      if (!TOPPERS[key] || current === key) return;
      current = key;
      const name = CURTAIN_BANDS[key].name;
      try { await cache[key].decode(); } catch { /* already decoded or decode unsupported */ }
      if (current !== key) return;
      band.src = TOPPERS[key];
      band.alt = name.toUpperCase();
      band.removeAttribute('aria-hidden');
      base.setAttribute('aria-hidden', 'true');
      wrap.dataset.band = key;
      wrap.classList.add('band-on');
      flash();
      if (brand) brand.textContent = `${name.toUpperCase()} · BACKSTAGE BONUS`;
    },
    reset() {
      if (!current) return;
      current = null;
      wrap.classList.remove('band-on');
      delete wrap.dataset.band;
      band.alt = '';
      band.setAttribute('aria-hidden', 'true');
      base.removeAttribute('aria-hidden');
      flash();
      if (brand) brand.textContent = brandDefault;
    },
  };
})();

async function runCurtainBonus() {
  const tb = totalBet();
  const rig = state.rig?.curtain || null;
  const setup = setupCurtainBonus();
  const boxes = rig?.boxes || setup.boxes;
  const band = rig?.band || setup.band;
  const bandInfo = CURTAIN_BANDS[band];
  stageCurtain.load(band); // start buffering the band video while the player picks

  // 1. Curtains sweep closed over the idle loops; marquee lights up inside the glass.
  clearWins();
  reelsWrap.classList.add('curtain-active');
  document.body.classList.add('curtain-mode');
  sfx('bonus');
  const closing = stageCurtain.close();
  stageCurtain.marquee('BACKSTAGE BONUS — PICK A BOX', 'EACH BOX HIDES A CURTAIN MULTIPLIER');
  setTimeout(() => stageVideo.suspend(), 900);
  setStrip(`<div class="bs-title"><img src="${ART.sym.chest}" alt="">BACKSTAGE BONUS — PICK A BOX</div>
    ${stat('BOXES', '×2 ×2 ×3 ×4 ×5')}${stat('FREE SPINS', CURTAIN_START_SPINS)}`, 'theme-gold');
  msgEl.textContent = 'RITUAL CHESTS SUMMONED THE BACKSTAGE BONUS — TAP A BOX!';

  // 2. Five illuminated pick boxes inside the lower reel glass.
  pickLayer.innerHTML = `<p class="pick-head">PICK A BOX</p><div class="pick-row">${boxes.map((m, i) => `
    <button class="pick-box" type="button" data-box="${i}" aria-label="Pick box ${i + 1}" style="--i:${i}">
      <span class="pb-lid"></span><span class="pb-ribbon"></span>
      <span class="pb-q">?</span>
      <span class="pb-mult">${m}×</span>
      <span class="pb-num">${i + 1}</span>
    </button>`).join('')}</div>`;
  pickLayer.hidden = false;
  requestAnimationFrame(() => pickLayer.classList.add('show'));
  await closing;

  const pickedIdx = await new Promise((resolve) => {
    const onClick = (e) => {
      const btn = e.target.closest('.pick-box');
      if (!btn) return;
      finish(Number(btn.dataset.box));
    };
    const finish = (i) => {
      stageCurtain.load(band);
      stageCurtain.prime(); // still inside the tap: start the band clip muted behind the closed curtains
      pickLayer.removeEventListener('click', onClick);
      if (spinWaiter === waiterFn) { spinWaiter = null; setSpinMode('SPIN'); spinBtn.disabled = true; }
      resolve(i);
    };
    const waiterFn = () => finish(Number.isInteger(rig?.pick) ? rig.pick : Math.floor(Math.random() * boxes.length));
    pickLayer.addEventListener('click', onClick);
    spinWaiter = waiterFn;
    setSpinMode('PICK', 'gold');
    spinBtn.disabled = false;
  });
  const mult = boxes[pickedIdx];

  // 3. Vegas pick-em reveal: picked box lights gold, the other 4 flip to show what they held.
  const boxEls = [...pickLayer.querySelectorAll('.pick-box')];
  boxEls.forEach((el) => { el.disabled = true; });
  boxEls[pickedIdx].classList.add('picked', 'revealed');
  sfx('big');
  stageCurtain.marquee(`${mult}× CURTAIN MULTIPLIER!`, `${bandInfo.name.toUpperCase()} TAKES THE STAGE`);
  stageTopper.show(band); // the top marquee sign lights up with this parody band's name
  await sleep(750);
  boxEls.forEach((el, i) => { if (i !== pickedIdx) setTimeout(() => { el.classList.add('revealed', 'other'); sfx('tick'); }, (i + 1) * 110); });
  await sleep(1700);
  pickLayer.classList.remove('show');

  // 4. Curtains pull open on the chosen parody band (video WITH audio, cabinet synth ducked).
  const cur = { band, mult, left: CURTAIN_START_SPINS, total: CURTAIN_START_SPINS, played: 0, locked: new Set(), win: 0 };
  state.curtain = cur;
  const rigGrids = rig?.grids ? rig.grids.slice() : null;
  state.grid = Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => REGULAR_SYMS[Math.floor(Math.random() * REGULAR_SYMS.length)]));
  paint();
  await sleep(300);
  pickLayer.hidden = true;
  pickLayer.innerHTML = '';
  stageCurtain.marquee('');
  await stageCurtain.play();
  await stageCurtain.open();
  curtainStrip(cur);
  msgEl.textContent = `${bandInfo.name.toUpperCase()} · ${mult}× EVERY BONUS WIN · ${cur.left} FREE SPINS!`;
  await sleep(500);

  // 5. Bonus free spins with only this band's 4 symbols + regular symbols.
  while (cur.left > 0) {
    cur.left--; cur.played++;
    curtainStrip(cur);
    clearWins();
    fxLayer.innerHTML = '';
    sfx('spin');
    const sp = rigGrids?.length ? rigSpin(rigGrids.shift(), cur.locked) : spinCurtainGrid(cur.locked);
    const jobs = [];
    for (let c = 0; c < COLS; c++) {
      let open = false;
      for (let r = 0; r < ROWS; r++) if (!cur.locked.has(cellKeyOf(c, r))) open = true;
      if (open) jobs.push(animateReel(c, sp.grid[c], 600 + c * 150, c * 90, CURTAIN_POOL));
    }
    await Promise.all(jobs);
    state.grid = sp.grid;

    let spinWin = 0;
    // Persistent Wilds lock on their (reel,row) for every remaining spin.
    for (const k of sp.newSticky) {
      cur.locked.add(k);
      const c = Math.floor(k / ROWS), r = k % ROWS;
      lockTile(c, r, 'sticky fresh', `<img src="${curtainSymUrl(band, 'sticky')}" alt="Persistent Wild" draggable="false"><i class="lk-tag">LOCKED WILD</i>`);
    }
    if (sp.newSticky.length) { sfx('expand'); curtainStrip(cur, 'lock'); }
    // Band Wilds flash WILD for this spin only.
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      if (sp.grid[c][r] === 'bwild') cellFx(c, r, 'fx-wild', '<b>WILD</b>', 2200);
    }
    // +1 Free Spin pulses straight into the in-cabinet counter (cap 20 total).
    let added = 0;
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
      if (sp.grid[c][r] !== 'plus1') continue;
      const ok = cur.total < CURTAIN_SPIN_CAP;
      if (ok) { cur.left++; cur.total++; added++; }
      cellFx(c, r, `fx-plus${ok ? '' : ' capped'}`, `<b>${ok ? '+1 SPIN' : 'MAX 20'}</b>`, 2000);
    }
    if (added) { sfx('chip'); curtainStrip(cur, 'spins'); }
    // Cash Coins: coin value × total bet × curtain multiplier, tallied into the bonus meter.
    for (const [k, v] of Object.entries(sp.coins)) {
      const c = Math.floor(k / ROWS), r = k % ROWS;
      const amt = v * tb * mult;
      spinWin += amt;
      cellFx(c, r, 'fx-coin', `<b title="${v}× bet × ${mult}× curtain">+${fmt(amt)}</b>`, 0);
    }
    if (Object.keys(sp.coins).length) sfx('win');
    // Paylines at ⅓ scale × curtain multiplier.
    const ev = evaluateCurtain(sp.grid);
    const scale = CURTAIN_LINE_SCALE * mult;
    const lineWin = ev.linePay * lineBet() * scale;
    if (lineWin > 0) { showWins(ev, scale); sfx(lineWin >= tb * 4 ? 'big' : 'win'); coinBurst(lineWin >= tb * 4 ? 1.6 : 0.8); }
    spinWin += lineWin;
    cur.win += spinWin;
    if (spinWin > 0) { animateWin(Math.round(cur.win)); curtainStrip(cur, 'win'); }
    msgEl.textContent = spinWin > 0
      ? `BACKSTAGE SPIN ${cur.played} PAID ${fmt(spinWin)} · BONUS ${fmt(cur.win)}`
      : `BACKSTAGE SPIN ${cur.played} · ${cur.left} LEFT`;
    await sleep(spinWin > 0 || added || sp.newSticky.length ? 1700 : 950);
  }

  // 6. Total-win celebration inside the cabinet; curtains sweep closed and back to the idle loops.
  const total = Math.round(cur.win);
  stageCurtain.stop();
  clearWins();
  msgEl.textContent = `BACKSTAGE BONUS WIN +${fmt(total)}`;
  animateWin(total);
  fxLayer.innerHTML = '';
  coinBurst(2.4);
  const closing2 = stageCurtain.close();
  stageCurtain.marquee(`BACKSTAGE TOTAL +${fmt(total)}`, `${bandInfo.name.toUpperCase()} · ${mult}× · ${cur.played} SPINS`);
  const bannerP = cabinetBanner({
    theme: 'gold',
    kicker: `${bandInfo.name} · ${mult}× curtain · ${cur.played} spins`,
    title: 'BACKSTAGE BONUS WIN',
    value: `+${fmt(total)}`,
    sub: `${cur.locked.size} Persistent Wild${cur.locked.size === 1 ? '' : 's'} locked · ${(total / tb).toFixed(2)}× total bet`,
    cta: 'TAP OR PRESS SPIN TO RETURN TO THE STAGE',
    label: 'COLLECT',
    autoMs: 12000,
  });
  countUp(reelBanner.querySelector('.rb-value'), total);
  await closing2;
  await bannerP;

  clearCabinetLayers();
  setStrip('');
  state.curtain = null;
  state.grid = spinGrid('base').map((col) => col.map((sym) => (SCATTERS.includes(sym) || CHAR_SYMS.includes(sym) ? 'jerry' : sym)));
  paint();
  stageCurtain.marquee('');
  stageVideo.resume();
  stageTopper.reset(); // back to the SLEEP TOKEN crown sign for the main stage
  await sleep(250);
  await stageCurtain.retire();
  reelsWrap.classList.remove('curtain-active');
  document.body.classList.remove('curtain-mode');
  return total;
}

// QA hook: replay a fixed curtain grid (cells set to 'sticky' only matter if not already locked).
function rigSpin(grid, locked) {
  const g = grid.map((col) => col.slice());
  const coins = {}, newSticky = [];
  let plus1 = 0, bwilds = 0;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const k = cellKeyOf(c, r);
    if (locked.has(k)) { g[c][r] = 'sticky'; continue; }
    const s = g[c][r];
    if (s === 'sticky') newSticky.push(k);
    else if (s === 'bwild') bwilds++;
    else if (s === 'plus1') plus1++;
    else if (s === 'coin') coins[k] = 0.5;
  }
  return { grid: g, coins, newSticky, plus1, bwilds };
}

// ---------- Bonus 3: 3-Rune Offering Bonus (in-cabinet banner) ----------
async function runRuneOfferingBonus(potVal) {
  const p = cabinetBanner({
    theme: 'crimson',
    kicker: 'ALL 3 SUMMONING RUNES IGNITED!',
    title: 'THE OFFERING AWAKENS',
    value: `+${fmt(potVal)}`,
    img: ART.sym.wild,
    sub: 'The Gothic Runes poured their stored energy into your credits!',
    cta: 'TAP OR PRESS SPIN TO CLAIM',
    label: 'CLAIM',
    autoMs: 9000,
  });
  countUp(reelBanner.querySelector('.rb-value'), potVal);
  await p;
  return potVal;
}

// ---------- Main Spin Pipeline ----------
async function spin(forcedGrid = null) {
  if (state.spinning) return;
  if (!forcedGrid && state.free === 0) forcedGrid = takeForcedGrid() || (state.bonusTest ? nextBonusTestGrid() : null);

  const isFree = state.free > 0;
  if (!isFree) {
    if (!bank.take(totalBet())) {
      toast('Not enough credits! Returning to lobby or refill.');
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
  msgEl.textContent = isFree ? 'EDEN PORTAL FREE SPIN — EXPANDED COLUMNS STAY LOCKED!' : 'REELS IN MOTION...';
  sfx('spin');

  const nextGrid = forcedGrid || spinGrid(isFree ? 'free' : 'base');
  // Still inside the SPIN tap: start only the band-column clips that will expand on this spin (iOS gesture).
  bandPool.primeForSpin(Object.values(detectNewExpansions(nextGrid, state.lockedCols)).map((x) => x.char));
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
    const dur = isTease ? 1280 : 620 + c * 155;
    const delay = c * 95;
    if (isTease) {
      setTimeout(() => { reelsEls[c].classList.add('tease'); sfx('tease'); }, delay + 200);
    }
    jobs.push(animateReel(c, nextGrid[c], dur, delay));
  }
  await Promise.all(jobs);
  state.grid = nextGrid;

  // Detect NEW full-column expanding sticky characters!
  const newly = detectNewExpansions(nextGrid, state.lockedCols);
  const newCols = Object.keys(newly);
  if (newCols.length) {
    for (const c of newCols) {
      state.lockedCols[c] = { ...newly[c], spinsLeft: isFree ? 99 : 2 };
    }
    paintExpandedCols();
    sfx('expand');
    const names = newCols.map((c) => CHAR_META[newly[c].char].label).join(' + ');
    theater.setOverride('expand', 'FULL-COLUMN WILD EXPANSION!', `${names} EXPANDED ACROSS ALL 3 ROWS & LOCKED!`, 5200);
    await sleep(460);
  }

  const res = evaluate(nextGrid, state.lockedCols);
  const lineWin = Math.round(res.linePay * lineBet());
  let spinTotal = lineWin;

  if (lineWin > 0) {
    showWins(res);
    animateWin(lineWin);
    bank.add(lineWin);
    if (isFree) state.freeTotal += lineWin;
    $('.st-cabinet').classList.add('win-pulse');
    const mult = lineWin / totalBet();
    if (mult >= 12) {
      sfx('big'); coinBurst(2.4); flash(`MEGA OFFERING +${fmt(lineWin)}`);
      theater.setOverride('bigwin', 'MEGA OFFERING!', `${fmt(lineWin)} CREDITS WON!`, 4600);
    } else if (mult >= 4) {
      sfx('big'); coinBurst(1.5); flash(`BIG WIN +${fmt(lineWin)}`);
    } else {
      sfx('win'); coinBurst(0.9);
    }
    msgEl.textContent = `${res.wins.length} WINNING LINE${res.wins.length > 1 ? 'S' : ''} PAID ${fmt(lineWin)} CREDITS!`;
  } else {
    msgEl.textContent = newCols.length
      ? 'EXPANDED BAND COLUMN LOCKED FOR NEXT SPIN!'
      : 'SPIN TO SUMMON FULL-COLUMN WILDS & BONUSES';
  }

  // Charge 3 Summoning Runes when Wilds or Band Characters land
  const wildEnergy = nextGrid.flat().filter((s) => s === 'wild' || CHAR_SYMS.includes(s)).length;
  if (!isFree && wildEnergy > 0) {
    runeState.charge += Math.min(2, wildEnergy);
    runeState.pot += Math.round(totalBet() * (0.45 + Math.random() * 0.45));
    paintRunes();
    if (runeState.charge >= RUNE_CAP) {
      const bonusVal = Math.max(totalBet() * 8, runeState.pot);
      runeState.charge = 0; runeState.pot = 0;
      paintRunes();
      await sleep(400);
      await runRuneOfferingBonus(bonusVal);
      bank.add(bonusVal);
      spinTotal += bonusVal;
      animateWin(spinTotal);
      coinBurst(2.0);
    }
    saveRunes();
  }

  // Trigger Blood Eclipse Hold & Spin
  if (res.eclipseBonus && !isFree) {
    await sleep(450);
    const hsWin = await runEclipseHoldAndSpin(nextGrid);
    bank.add(hsWin);
    spinTotal += hsWin;
    animateWin(spinTotal);
    coinBurst(2.2);
    msgEl.textContent = `BLOOD ECLIPSE HOLD & SPIN PAID ${fmt(hsWin)} CREDITS!`;
  }

  // Trigger the Backstage Pick-a-Box Curtain Bonus
  if (res.chestBonus && !isFree) {
    await sleep(450);
    const cbWin = await runCurtainBonus();
    bank.add(cbWin);
    spinTotal += cbWin;
    animateWin(spinTotal);
    coinBurst(1.9);
    msgEl.textContent = `BACKSTAGE CURTAIN BONUS PAID ${fmt(cbWin)} CREDITS!`;
  }

  // Trigger Eden Portal Free Spins
  if (res.freeSpins > 0) {
    await sleep(450);
    const wasFree = isFree;
    const awarded = wasFree ? Math.min(8, res.freeSpins) : res.freeSpins; // retriggers capped at +8 (matches the math model)
    state.free += awarded;
    if (!wasFree) state.freeTotal = 0;
    document.body.classList.add('free-mode');
    fsBanner.hidden = false;
    fsLeftEl.textContent = String(state.free);
    theater.setOverride('portal', 'EDEN PORTAL OPENED!', `${awarded} FREE SPINS · BAND COLUMNS STAY LOCKED!`, 12000);
    await cabinetBanner({
      theme: 'violet',
      kicker: wasFree ? 'EDEN PORTAL RETRIGGER' : 'EDEN PORTAL OPENED',
      title: wasFree ? `+${awarded} FREE SPINS` : `${awarded} FREE SPINS`,
      img: ART.sym.portal,
      sub: 'Every Band Character that expands stays LOCKED across all 3 rows for the entire ritual!',
      cta: wasFree ? '' : 'TAP OR PRESS SPIN TO ENTER EDEN',
      label: 'ENTER',
      autoMs: wasFree ? 2200 : 0,
    });
  }

  // Decrement sticky base spins AFTER evaluating this spin
  if (!isFree && state.free === 0) {
    let changed = false;
    for (const c of Object.keys(state.lockedCols)) {
      state.lockedCols[c].spinsLeft--;
      if (state.lockedCols[c].spinsLeft <= 0) {
        delete state.lockedCols[c];
        changed = true;
      }
    }
    if (changed) paintExpandedCols();
  }

  // Finish Free Spins summary
  if (isFree && state.free === 0) {
    document.body.classList.remove('free-mode');
    fsBanner.hidden = true;
    state.lockedCols = {};
    paintExpandedCols();
    await sleep(420);
    const bp = cabinetBanner({
      theme: 'violet',
      kicker: 'EDEN RITUAL COMPLETE',
      title: 'FREE SPINS TOTAL',
      value: `+${fmt(state.freeTotal)}`,
      sub: 'Your sticky band columns delivered across the realm of Eden!',
      cta: 'TAP OR PRESS SPIN TO RETURN TO THE STAGE',
      label: 'OK',
      autoMs: 12000,
    });
    countUp(reelBanner.querySelector('.rb-value'), state.freeTotal);
    await bp;
  }

  state.spinning = false;
  setSpinMode('SPIN');
  spinBtn.disabled = false;
  if (state.free > 0) setTimeout(() => spin(), 900);
  else {
    autoSpin.afterBaseSpin(spinTotal > 0);
    if (!state.bonusTest) state.assist = false;
  }
}

// ---------- Bonus Testing Mode & Demo Decks ----------
const demo = new URLSearchParams(location.search).get('demo');
const decks = {
  expand: [
    ['bike', 'mic', 'jerry'],
    ['vmoth', 'vessel', 'reaper'],
    ['jerry', 'ii', 'bike'],
    ['reaper', 'iv', 'mic'],
    ['bike', 'mic', 'angel'],
  ],
  eclipse: [
    ['eclipse', 'vmoth', 'jerry'],
    ['vmoth', 'eclipse', 'mic'],
    ['jerry', 'reaper', 'eclipse'],
    ['angel', 'jerry', 'vmoth'],
    ['vmoth', 'angel', 'reaper'],
  ],
  chest: [
    ['chest', 'vmoth', 'jerry'],
    ['vmoth', 'chest', 'mic'],
    ['jerry', 'reaper', 'chest'],
    ['angel', 'jerry', 'vmoth'],
    ['vmoth', 'angel', 'reaper'],
  ],
  portal: [
    ['portal', 'vmoth', 'jerry'],
    ['vmoth', 'portal', 'mic'],
    ['jerry', 'reaper', 'portal'],
    ['angel', 'jerry', 'vmoth'],
    ['vmoth', 'angel', 'reaper'],
  ],
};

const BONUS_LIST = [
  { id: 'expand', name: 'Band Wilds' },
  { id: 'eclipse', name: 'Blood Eclipse Hold & Spin' },
  { id: 'chest', name: 'Curtain Bonus' },
  { id: 'portal', name: 'Eden Portal Free Spins' },
  { id: 'runes', name: 'Rune Offering' },
];
function bonusGrid(key) {
  if (key !== 'expand' && Object.keys(state.lockedCols).length) { state.lockedCols = {}; paintExpandedCols(); }
  if (key === 'runes') {
    runeState.charge = RUNE_CAP - 1;
    runeState.pot = Math.max(runeState.pot, totalBet() * 10);
    paintRunes();
    return [
      ['wild', 'bike', 'jerry'],
      ['vmoth', 'wild', 'mic'],
      ['reaper', 'bike', 'angel'],
      ['jerry', 'vmoth', 'reaper'],
      ['angel', 'mic', 'bike'],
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
  if (state.spinning || state.free > 0 || spinWaiter) { toast('Wait for this spin to finish, then pick a bonus.'); return; }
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
  canSpin: () => !state.spinning && state.free === 0 && !spinWaiter,
  spin: () => { if (!state.spinning && state.free === 0 && !spinWaiter) pressSpin(); },
  getCredits: () => bank.get(),
  totalBet,
  toast,
});

const autoTestBtn = document.getElementById('auto-test-btn');
function syncTestButtons() {
  const on = state.bonusTest;
  const drawerBtn = $('.test-mode-btn');
  if (drawerBtn) {
    drawerBtn.classList.toggle('active', on);
    drawerBtn.setAttribute('aria-pressed', String(on));
    drawerBtn.textContent = on ? 'Stop Test' : 'Auto Test';
  }
  if (autoTestBtn) {
    autoTestBtn.classList.toggle('active', on);
    autoTestBtn.setAttribute('aria-pressed', String(on));
    autoTestBtn.textContent = on ? 'Stop Test' : 'Auto Test';
  }
}

// ---------- Auto Test driver: hands-free tour of every bonus while state.bonusTest is ON ----------
// Watches what the cabinet is waiting for and presses SPIN after a short viewing beat:
// banners 2.2s, Hold & Spin respins 1.0s, pick boxes 3.0s (player may tap first), next spin 1.6s (3s after a win).
const autoTest = (() => {
  let timer = 0, key = null, since = 0;
  function tick() {
    if (!state.bonusTest) { stop(); return; }
    let k = null, wait = 0;
    if (spinWaiter) {
      if (!pickLayer.hidden && pickLayer.classList.contains('show')) { k = 'pick'; wait = 3000; }
      else if (!reelBanner.hidden && reelBanner.classList.contains('show')) { k = `banner:${reelBanner.textContent.slice(0, 60)}`; wait = 2200; }
      else { k = `respin:${spinBtn.textContent}`; wait = 1000; }
    } else if (!state.spinning && !spinBtn.disabled) { k = 'idle'; wait = lastEval?.wins?.length ? 3000 : 1600; } // longer beat to watch win lines
    if (!k) { key = null; return; }
    if (k !== key) { key = k; since = performance.now(); return; }
    if (performance.now() - since >= wait) { key = null; pressSpin(); }
  }
  function start() { if (!timer) { key = null; timer = setInterval(tick, 200); } }
  function stop() { clearInterval(timer); timer = 0; key = null; }
  return { start, stop, get running() { return Boolean(timer); } };
})();

function toggleBonusTestMode(force) {
  state.bonusTest = typeof force === 'boolean' ? force : !state.bonusTest;
  syncTestButtons();
  if (state.bonusTest) {
    if (autoSpin.running) autoSpin.stop();
    state.bonusIdx = 0;
    state.assist = true;
    toggleDrawer(false);
    toast('Auto Test ON — cycling Band Wilds, Eclipse Hold & Spin, Curtain Bonus, Eden Portal & Runes hands-free!', 'good');
    autoTest.start();
    if (!state.spinning && state.free === 0 && !spinWaiter) setTimeout(() => { if (state.bonusTest && !state.spinning) spin(); }, 260);
  } else {
    autoTest.stop();
    if (!state.forceBonus) state.assist = false;
    toast('Auto Test OFF — back to normal manual play.');
  }
}
autoTestBtn?.addEventListener('click', () => { sfx('click'); toggleBonusTestMode(); });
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
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') {
    const tag = document.activeElement?.tagName;
    if ((tag === 'BUTTON' || tag === 'A') && e.code === 'Enter') return; // let focused controls activate natively
    e.preventDefault();
    pressSpin();
  }
});

window.__sleepTokenSlots = { spin, pressSpin, state, runeState, toggleDrawer, toggleBonusTestMode, startChosenBonus, autoSpin, decks, autoTest, stageVideo, stageCurtain, stageTopper, bandPool, mediaPreloader, preloadedMedia, getMediaUrl, paintExpandedCols };
if (decks[demo]) setTimeout(() => spin(decks[demo]), 400);
