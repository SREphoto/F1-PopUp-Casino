// Christmas Extravaganza · 6x6 Cluster Cabinet with 10 In-Cabinet Interactive Bonuses
import {
  COLS, ROWS, CELLS, BETS, PAY, SCATTERS, BONUS_ORDER, GLOBE_GRAND, GLOBE_RESPINS,
  WHEEL, makeGrid, resolveBoard, bonusesFrom, forceGrid, quietGrid, scriptList,
} from './christmas-math.mjs';
import {
  pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin,
} from '../../js/play-controls.mjs';
import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';

const ASSET_V = '12';
const asset = (rel) => new URL(`../../assets/christmas/${rel}?v=${ASSET_V}`, import.meta.url).href;

// ---------- Assets ----------
const SYM_ART = {
  cane:     asset('symbols/candy-cane.webp'),
  holly:    asset('symbols/holly.webp'),
  bauble:   asset('symbols/bauble-red.webp'),
  flake:    asset('symbols/snowflake.webp'),
  tree:     asset('symbols/pine-tree.webp'),
  bell:     asset('symbols/bell.webp'),
  stocking: asset('symbols/stocking.webp'),
  candle:   asset('symbols/candle.webp'),
  wreath:   asset('symbols/wreath.webp'),
  cookie:   asset('symbols/cookie.webp'),
  elf:      asset('symbols/elf.webp'),
  mrs:      asset('symbols/mrs-claus.webp'),
  rudolph:  asset('symbols/rudolph.webp'),
  santa:    asset('symbols/santa.webp'),
  star:     asset('symbols/star-wild.webp'),
  advent:   asset('symbols/advent-door.webp'),
  gift:     asset('symbols/present-closed.webp'),
  nose:     asset('symbols/antler.webp'),
  toy:      asset('symbols/gingerbread-house.webp'),
  list:     asset('symbols/bauble-gold.webp'),
  oven:     asset('symbols/cookie.webp'),
  globe:    asset('symbols/snow-globe.webp'),
  lantern:  asset('symbols/lantern.webp'),
  sleigh:   asset('symbols/rudolph.webp'),
  chime:    asset('symbols/bell.webp'),
};

const NAMES = {
  cane: 'Candy Cane', holly: 'Holly Berry', bauble: 'Red Bauble', flake: 'Snowflake',
  tree: 'Pine Tree', bell: 'Jingle Bell', stocking: 'Stocking', candle: 'Wax Candle',
  wreath: 'Holly Wreath', cookie: 'Sugar Cookie', elf: 'Workshop Elf', mrs: 'Mrs. Claus',
  rudolph: 'Rudolph', santa: 'Santa Claus', star: 'Starlight Wild',
  advent: 'Advent Door', gift: 'Present Box', nose: 'Antler Glow', toy: 'Toy House',
  list: 'Gold List', oven: 'Cookie Oven', globe: 'Snow Globe', lantern: 'Workshop Lantern',
  sleigh: 'Sleigh Team', chime: 'Carol Chime',
};

const CAB = {
  lacquer: asset('cabinet/cab-lacquer.webp'),
  topper:  asset('cabinet/sign-topper-text.webp'),
  hearth:  asset('cabinet/cab-hearth.webp'),
  plate:   asset('cabinet/plate-meter.webp'),
  spin:    asset('cabinet/btn-spin.webp'),
  minus:   asset('cabinet/btn-minus.webp'),
  plus:    asset('cabinet/btn-plus.webp'),
};

const PICKS = {
  adventDoor: asset('picks/advent-door.webp'),
  coal:       asset('picks/coal.webp'),
  cookie:     asset('picks/cookie.webp'),
  closed:     asset('picks/present-closed.webp'),
  open:       asset('picks/present-open.webp'),
};

const CHARS = {
  santa:   asset('characters/santa.png'),
  mrs:     asset('characters/mrs-claus.png'),
  rudolph: asset('characters/rudolph.png'),
  elves:   asset('characters/elves.png'),
};

const STILL = {
  idle: [
    { url: asset('scenes/stage-idle-1-grand-hall.webp'), cap: 'GRAND CHRISTMAS HALL · CLUSTER PAYS 5+ MATCHING SYMBOLS' },
    { url: asset('scenes/stage-idle-2-fireplace.webp'), cap: 'WARM FIRESIDE CABINET · CASCADING CLUSTERS' },
    { url: asset('scenes/stage-idle-3-candlelit-table.webp'), cap: 'HOLIDAY FEAST · LAND 3+ SCATTERS FOR 10 FESTIVE BONUSES' },
    { url: asset('scenes/stage-idle-4-workshop-corner.webp'), cap: 'NORTH POLE WORKSHOP · STARLIGHT WILD JOINS CLUSTERS' },
    { url: asset('scenes/stage-idle-5-village-window.webp'), cap: 'STARRY WINTER VILLAGE · PLAY CREDITS ONLY' },
  ],
  bonus: {
    advent:   asset('scenes/stage-bonus-advent.webp'),
    presents: asset('scenes/stage-bonus-presents.webp'),
    nose:     asset('scenes/stage-bonus-nose-glow.webp'),
    factory:  asset('scenes/stage-bonus-toy-factory.webp'),
    list:     asset('scenes/stage-bonus-naughty-nice.webp'),
    cookies:  asset('scenes/stage-bonus-cookies.webp'),
    globe:    asset('scenes/stage-bonus-snow-globe.webp'),
    workshop: asset('scenes/stage-bonus-workshop.webp'),
    sleigh:   asset('scenes/stage-bonus-sleigh.webp'),
    wheel:    asset('scenes/stage-bonus-carol-stage.webp'),
  },
};

const BONUS_LIST = [
  { id: 'advent',   name: 'Advent Calendar' },
  { id: 'presents', name: 'Present Opening' },
  { id: 'nose',     name: "Rudolph's Nose Glow" },
  { id: 'factory',  name: "Elves' Toy Factory" },
  { id: 'list',     name: 'Naughty or Nice' },
  { id: 'cookies',  name: "Mrs. Claus' Cookies" },
  { id: 'globe',    name: 'Snow Globe Hold' },
  { id: 'workshop', name: 'Workshop Free Falls' },
  { id: 'sleigh',   name: 'Sleigh Ride' },
  { id: 'wheel',    name: 'Carol Wheel' },
];

// ---------- Shared Bank & Audio ----------
const creditsNum = document.getElementById('credits-num');
let shownCred = bank.get(), credRaf = 0;
mountVault({ button: '#vault-btn' });
bank.onChange((v) => {
  const box = document.getElementById('credits');
  cancelAnimationFrame(credRaf);
  const from = shownCred, t0 = performance.now(), dur = Math.min(820, 220 + Math.abs(v - from) / 4);
  box?.classList.toggle('up', v > from);
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    shownCred = from + (v - from) * (1 - Math.pow(1 - k, 3));
    creditsNum.textContent = fmt(shownCred);
    if (k < 1) credRaf = requestAnimationFrame(step);
    else {
      shownCred = v;
      creditsNum.textContent = fmt(v);
      setTimeout(() => box?.classList.remove('up'), 320);
    }
  };
  credRaf = requestAnimationFrame(step);
});
creditsNum.textContent = fmt(bank.get());

let ctx = null;
let muted = localStorage.getItem('f1casino.muted') === '1';
const muteBtn = document.getElementById('mute-btn');
const syncMute = () => {
  muteBtn.textContent = muted ? '🔇' : '🔊';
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
    if (C) ctx = new C();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
function tone(freq, dur, { type = 'triangle', vol = 0.07, at = 0, slide = 0 } = {}) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.04);
}
function sfx(name) {
  if (muted) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  switch (name) {
    case 'click': tone(740, 0.05, { vol: 0.05 }); break;
    case 'tick':  tone(980, 0.03, { type: 'sine', vol: 0.035 }); break;
    case 'chip':  tone(660, 0.05, { vol: 0.05 }); tone(990, 0.05, { at: 0.03, vol: 0.04 }); break;
    case 'spin':  [330, 392, 494, 587].forEach((f, i) => tone(f, 0.08, { at: i * 0.04, vol: 0.04 })); break;
    case 'stop':  tone(160, 0.08, { type: 'sine', vol: 0.05 }); break;
    case 'win':   [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, { at: i * 0.06, vol: 0.07 })); break;
    case 'big':   [523, 659, 784, 987, 1174, 1318].forEach((f, i) => tone(f, 0.2, { at: i * 0.065, vol: 0.08 })); break;
    case 'bonus': [392, 494, 587, 784, 987, 1174].forEach((f, i) => tone(f, 0.22, { at: i * 0.06, vol: 0.08 })); break;
    case 'chime': tone(1046, 0.14, { type: 'sine', vol: 0.06 }); tone(1568, 0.18, { type: 'sine', at: 0.04, vol: 0.05 }); break;
    default: break;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toastEl = document.getElementById('toast');
let toastT = 0;
function toast(msg, kind = '') {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  toastEl.className = `toast ${kind}`.trim();
  clearTimeout(toastT);
  toastT = setTimeout(() => { toastEl.hidden = true; toastEl.textContent = ''; }, 2800);
}

// ---------- State & Cabinet Markup ----------
const state = {
  betIdx: 3, // 5 credits default
  spinning: false,
  inBonus: false,
  grid: makeGrid('base'),
  bonusTest: false,
  bonusIdx: 0,
  forceBonus: null,
  assist: false,
};
const stake = () => BETS[state.betIdx];

const root = document.getElementById('app');
const ptSymbols = Object.keys(PAY);

root.innerHTML = `
  <div class="chimney" id="top" style="background-image:url('${CAB.lacquer}');background-size:cover;background-position:center">
    <div class="cab-topper">
      <img class="topper-sign" src="${CAB.topper}" alt="Christmas Extravaganza" draggable="false">
    </div>

    <div class="cab-video" aria-label="Christmas Extravaganza upper theater">
      <img class="uv-still" src="${STILL.idle[0].url}" alt="Christmas Extravaganza Grand Hall" draggable="false">
      <div class="uv-vignette" aria-hidden="true"></div>
      <div class="bonus-strip" hidden><span class="bs-kicker"></span><b class="bs-title"></b><span class="bs-stats"></span></div>
      <div class="stage-caption" id="stage-caption">${STILL.idle[0].cap}</div>
    </div>

    <div class="firebox">
      <div class="reels">
        ${Array.from({ length: COLS }, (_, c) => `<div class="reel" data-r="${c}"><div class="strip"></div></div>`).join('')}
        <canvas class="coin-canvas" aria-hidden="true"></canvas>
        <div class="cascade-pill" hidden>2×</div>
        <div class="win-flash" hidden><span></span></div>
      </div>
      <div class="bonus-layer" hidden></div>
      <div class="firepit" aria-hidden="true">
        <div class="logs"></div>
        <div class="embers"></div>
        <div class="flames"></div>
      </div>
    </div>

    <div class="hearth">
      <div class="hearth-deck" style="background-image:url('${CAB.hearth}')">
        <div class="deck-row">
          <button class="seal minus" data-act="minus" type="button" style="background-image:url('${CAB.minus}')" aria-label="Decrease stake"></button>
          <div class="meter stake" style="background-image:url('${CAB.plate}')"><span>STAKE</span><b id="stake-val">${stake()}</b></div>
          <button class="seal plus" data-act="plus" type="button" style="background-image:url('${CAB.plus}')" aria-label="Increase stake"></button>
          <div class="meter win" style="background-image:url('${CAB.plate}')"><span>WIN</span><b id="win-val">0</b></div>
          <button class="spin-seal" data-act="spin" type="button" style="background-image:url('${CAB.spin}')"><span>SPIN</span></button>
          ${autoSpinHTML({ btnClass: 'collect plaque-btn' })}
          <button class="collect drawer-handle" data-act="drawer" type="button" aria-expanded="false">PAYTABLE</button>
        </div>
        <div class="stone" style="margin-top:6px"><div class="msg">6×6 CLUSTER PAYS · 5+ TOUCHING SYMBOLS WIN · LAND 3+ SCATTERS FOR 10 BONUSES</div></div>
      </div>
    </div>

    <div class="pt-drawer" hidden>
      <div class="pt-drawer-inner">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
          <h3>CHRISTMAS EXTRAVAGANZA PAYTABLE (6×6 CLUSTERS)</h3>
          <button class="pill-btn" data-act="drawer" type="button">Close ▴</button>
        </div>
        <p>5 or more matching symbols touching horizontally or vertically form a cluster win, cascade away, and drop fresh symbols from above. Starlight Wilds substitute for any regular symbol.</p>
        <div class="pt-head"><span></span><span>Symbol</span><b>5+</b><b>8+</b><b>12+</b><b>16+</b><b>20+</b></div>
        ${ptSymbols.map((k) => {
          const t = PAY[k];
          return `<div class="pt-row"><img src="${SYM_ART[k]}" alt=""><span>${NAMES[k]}</span><b>${t[5]}</b><b>${t[8]}</b><b>${t[12]}</b><b>${t[16]}</b><b>${t[20]}</b></div>`;
        }).join('')}
        <p style="margin-top:10px"><b>10 Festive Bonuses:</b> Advent Calendar, Present Opening, Rudolph's Nose Glow, Elves' Toy Factory, Naughty or Nice, Mrs. Claus' Cookies, Snow Globe Hold, Workshop Free Falls, Sleigh Ride, and Carol Wheel.</p>
      </div>
    </div>
  </div>
`;

const $ = (s) => root.querySelector(s);
const strips = [...root.querySelectorAll('.strip')];
const reelsEls = [...root.querySelectorAll('.reel')];
const msgEl = $('.msg');
const stakeValEl = $('#stake-val');
const winValEl = $('#win-val');
const spinBtn = $('.spin-seal');
const drawerEl = $('.pt-drawer');
const drawerHandle = $('.drawer-handle');
const bonusLayer = $('.bonus-layer');
const stageEl = $('.cab-video');
const stageStillEl = stageEl.querySelector('.uv-still');
const stageCapEl = $('#stage-caption');
const cascadePill = $('.cascade-pill');
const winFlashEl = $('.win-flash');

// ---------- Upper Theater Stage Controller ----------
const stage = (() => {
  let idleIdx = 0;
  let timer = 0;
  const setIdle = (idx) => {
    idleIdx = idx % STILL.idle.length;
    const item = STILL.idle[idleIdx];
    stageStillEl.src = item.url;
    stageCapEl.textContent = item.cap;
  };
  timer = setInterval(() => {
    if (!state.inBonus && !document.hidden) setIdle(idleIdx + 1);
  }, 8500);
  return {
    setBonus(id, title, stats = '') {
      stageStillEl.src = STILL.bonus[id] || STILL.idle[0].url;
      stageCapEl.textContent = title;
      const strip = stageEl.querySelector('.bonus-strip');
      strip.hidden = false;
      strip.querySelector('.bs-kicker').textContent = 'FESTIVE BONUS';
      strip.querySelector('.bs-title').textContent = title;
      strip.querySelector('.bs-stats').textContent = stats;
    },
    setStats(stats) {
      stageEl.querySelector('.bs-stats').textContent = stats;
    },
    clearBonus() {
      stageEl.querySelector('.bonus-strip').hidden = true;
      setIdle(idleIdx);
    },
  };
})();

// ---------- Visual Effects (Coin + Snow Burst, Banner, Rollup) ----------
function coinSnowBurst(intensity = 1) {
  const cv = $('.coin-canvas');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = cv.clientWidth || 360, H = cv.clientHeight || 360;
  cv.width = W * dpr; cv.height = H * dpr;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const colors = ['#ffd966', '#ff4d4d', '#5cff9a', '#ffffff', '#9fe7ff'];
  const bits = Array.from({ length: Math.min(95, Math.round(32 * intensity)) }, (_, i) => ({
    x: W * (0.15 + Math.random() * 0.7),
    y: H * (0.28 + Math.random() * 0.3),
    vx: (Math.random() - 0.5) * 8.5,
    vy: -(3.5 + Math.random() * 7),
    r: 3.5 + Math.random() * 4,
    rot: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.28,
    coin: i % 2 === 0,
    c: colors[i % colors.length],
  }));
  const t0 = performance.now();
  const frame = (now) => {
    const dt = (now - t0) / 1000;
    g.clearRect(0, 0, W, H);
    for (const p of bits) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.24; p.rot += p.vr;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      if (p.coin) {
        g.scale(Math.max(0.25, Math.abs(Math.cos(p.rot))), 1);
        g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI * 2);
        g.fillStyle = '#ffd93d'; g.fill();
        g.lineWidth = 1.2; g.strokeStyle = '#fff9de'; g.stroke();
      } else {
        g.fillStyle = p.c;
        g.fillRect(-p.r * 0.7, -p.r * 0.7, p.r * 1.4, p.r * 1.4);
      }
      g.restore();
    }
    if (dt < 1.6) requestAnimationFrame(frame);
    else g.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(frame);
}

function flash(text) {
  winFlashEl.firstElementChild.textContent = text;
  winFlashEl.hidden = false;
  clearTimeout(flash.t);
  flash.t = setTimeout(() => { winFlashEl.hidden = true; }, 1650);
}

async function rollup(target) {
  const ms = Math.min(1800, 380 + target * 3);
  const t0 = performance.now();
  let lastTick = 0;
  await new Promise((resolve) => {
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      winValEl.textContent = fmt(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (now - lastTick > 75 && k < 1) { sfx('tick'); lastTick = now; }
      if (k < 1) requestAnimationFrame(step);
      else { winValEl.textContent = fmt(target); resolve(); }
    };
    requestAnimationFrame(step);
  });
}

// ---------- In-Cabinet Spin Waiter & Result Card ----------
let spinWaiter = null;
function waitForSpin({ label = 'SPIN', autoMs = 0 } = {}) {
  return new Promise((resolve) => {
    let t = 0;
    const done = () => {
      clearTimeout(t);
      spinWaiter = null;
      spinBtn.querySelector('span').textContent = 'SPIN';
      spinBtn.disabled = true;
      resolve();
    };
    spinWaiter = done;
    spinBtn.querySelector('span').textContent = label;
    spinBtn.disabled = false;
    const ms = state.bonusTest ? Math.min(autoMs || 650, 650) : autoMs;
    if (ms) t = setTimeout(done, ms);
  });
}
function pressSpin() {
  if (spinWaiter) { sfx('click'); spinWaiter(); return; }
  spin();
}

function resultCard({ kicker, title, value, sub = '', ms = 2400 }) {
  return new Promise((resolve) => {
    bonusLayer.hidden = false;
    bonusLayer.className = 'bonus-layer';
    bonusLayer.innerHTML = `<div class="bl-card">
      <span class="bl-kicker">${kicker}</span>
      <h3 class="bl-title">${title}</h3>
      <div class="bl-value">+${fmt(value)}</div>
      ${sub ? `<p class="bl-sub">${sub}</p>` : ''}
      <span class="bl-tap">Tap to continue</span>
    </div>`;
    let t = 0;
    const close = () => {
      clearTimeout(t);
      bonusLayer.removeEventListener('click', close);
      bonusLayer.hidden = true;
      bonusLayer.innerHTML = '';
      resolve();
    };
    t = setTimeout(close, state.bonusTest ? Math.min(ms, 1300) : ms);
    setTimeout(() => bonusLayer.addEventListener('click', close), 220);
  });
}

// ---------- Grid Rendering & Cluster Cascade Animations ----------
const cellHTML = (sym, cls = '') =>
  `<div class="cell ${cls}" data-sym="${sym}"><img src="${SYM_ART[sym] || SYM_ART.cane}" alt="${NAMES[sym] || sym}" draggable="false"></div>`;

function paintGrid(grid = state.grid) {
  for (let c = 0; c < COLS; c++) {
    strips[c].innerHTML = grid[c].map((s) => cellHTML(s)).join('');
  }
}
paintGrid();

function markWinningCells(indices) {
  root.querySelectorAll('.cell.win').forEach((el) => el.classList.remove('win'));
  for (const idx of indices) {
    const c = Math.floor(idx / ROWS), r = idx % ROWS;
    strips[c]?.children[r]?.classList.add('win');
  }
}

async function animateGridDrop(nextGrid) {
  sfx('spin');
  for (let c = 0; c < COLS; c++) reelsEls[c].classList.add('drop');
  paintGrid(nextGrid);
  for (let c = 0; c < COLS; c++) {
    [...strips[c].children].forEach((el) => el.classList.add('drop-in'));
    await sleep(55);
    sfx('stop');
    reelsEls[c].classList.remove('drop');
  }
  await sleep(180);
}

async function playBoardSteps(steps, multLabel = false) {
  for (const st of steps) {
    markWinningCells(st.remove);
    if (multLabel && st.mult > 1) {
      cascadePill.textContent = `${st.mult}×`;
      cascadePill.hidden = false;
    }
    sfx('win');
    coinSnowBurst(Math.min(2.0, 0.7 + st.mult * 0.25));
    msgEl.textContent = `CLUSTER HIT · ${fmt(Math.round(st.pay * stake()))} CREDITS${st.mult > 1 ? ` (${st.mult}×)` : ''}`;
    await sleep(520);
    for (const idx of st.remove) {
      const c = Math.floor(idx / ROWS), r = idx % ROWS;
      strips[c]?.children[r]?.classList.add('removing');
    }
    await sleep(240);
    paintGrid(st.next);
    [...root.querySelectorAll('.cell')].forEach((el) => el.classList.add('drop-in'));
    sfx('stop');
    await sleep(240);
  }
  cascadePill.hidden = true;
  root.querySelectorAll('.cell.win, .cell.drop-in').forEach((el) => el.classList.remove('win', 'drop-in'));
}

// ---------- All 10 Interactive / Animated In-Cabinet Bonuses ----------
async function playAdvent(b) {
  const prize = Math.round(b.total * stake());
  const today = b.day || 12;
  let picked = false;
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-doors';
  bonusLayer.innerHTML = `
    <div class="bn-head">
      <h3>Advent Calendar</h3>
      <span class="bn-pill">DAY ${today} · PICK GLOWING DOOR</span>
    </div>
    <div class="bn-grid-advent">
      ${Array.from({ length: 25 }, (_, i) => {
        const d = i + 1;
        const cls = d === today ? 'today' : d < today ? 'opened' : 'locked';
        return `<button class="door ${cls}" type="button" data-door="${d}" ${d === today ? '' : 'disabled'}>
          <img src="${PICKS.adventDoor}" alt="">
          <b>${d}</b>
        </button>`;
      }).join('')}
    </div>`;
  await new Promise((resolve) => {
    const pick = () => {
      if (picked) return;
      picked = true;
      sfx('bonus');
      coinSnowBurst(1.6);
      const dEl = bonusLayer.querySelector('.door.today');
      if (dEl) {
        dEl.innerHTML = `<img src="${PICKS.open}" alt=""><b>+${fmt(prize)}</b>`;
      }
      stage.setStats(`DAY ${today} UNLOCKED · +${fmt(prize)}`);
      setTimeout(resolve, 680);
    };
    bonusLayer.querySelector('.door.today')?.addEventListener('click', pick);
    if (state.bonusTest || state.assist) setTimeout(pick, 520);
  });
  return { total: prize, sub: `December ${today} advent surprise` };
}

async function playPresents(b) {
  const win = Math.round(b.total * stake());
  let stepIdx = 0;
  let shownMult = 1;
  let shownCred = 0;
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-gifts';
  const render = () => {
    bonusLayer.innerHTML = `
      <div class="bn-head">
        <h3>Present Opening</h3>
        <span class="bn-pill" id="pr-stats">CREDITS ${fmt(shownCred)} · MULT ${shownMult}×</span>
      </div>
      <div class="bn-grid-presents">
        ${b.tiles.map((_, i) => `<button class="gift" type="button" data-gi="${i}"><img src="${PICKS.closed}" alt=""><small>OPEN</small></button>`).join('')}
      </div>`;
  };
  render();

  const btns = [...bonusLayer.querySelectorAll('.gift')];
  await new Promise((resolve) => {
    let coals = 0;
    const openNext = (btn) => {
      if (!btn || btn.disabled || stepIdx >= b.picked.length) return;
      const t = b.picked[stepIdx++];
      btn.disabled = true;
      btn.classList.add('open');
      if (t.kind === 'coal') {
        coals++;
        btn.innerHTML = `<img src="${PICKS.coal}" alt=""><small>COAL!</small>`;
        sfx('stop');
      } else if (t.kind === 'ribbon') {
        shownMult++;
        btn.classList.add('matched');
        btn.innerHTML = `<img src="${PICKS.open}" alt=""><small>+1× MULT</small>`;
        sfx('chime');
      } else {
        shownCred += Math.round(t.v * stake());
        btn.classList.add('matched');
        btn.innerHTML = `<img src="${PICKS.open}" alt=""><small>+${fmt(Math.round(t.v * stake()))}</small>`;
        sfx('win');
      }
      const statsEl = bonusLayer.querySelector('#pr-stats');
      if (statsEl) statsEl.textContent = `CREDITS ${fmt(shownCred)} · MULT ${shownMult}×`;
      stage.setStats(`GIFT ${stepIdx}/${b.picked.length} · ${shownMult}×`);
      if (coals >= 2 || stepIdx >= b.picked.length) {
        setTimeout(() => {
          btns.forEach((x) => { x.disabled = true; });
          coinSnowBurst(1.8);
          resolve();
        }, 550);
      } else if (state.bonusTest || state.assist) {
        const nextBtn = btns.find((x) => !x.disabled);
        setTimeout(() => openNext(nextBtn), 240);
      }
    };
    btns.forEach((btn) => btn.addEventListener('click', () => openNext(btn)));
    if (state.bonusTest || state.assist) setTimeout(() => openNext(btns[0]), 320);
  });
  return { total: win, sub: `Collected gifts at ×${b.mult}` };
}

async function playNose(b) {
  const win = Math.round(b.total * stake());
  const byCell = new Map(b.cells.map((c) => [c.i, c]));
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-nose';
  bonusLayer.innerHTML = `
    <div class="bn-head">
      <h3>Rudolph's Nose Glow</h3>
      <span class="bn-pill" id="nose-stat">BEACON IGNITING...</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 90px;gap:10px;flex:1;align-items:center;min-height:0">
      <div class="nose-map" style="display:grid;grid-template-columns:repeat(6,1fr);gap:5px;height:100%;max-height:240px">
        ${Array.from({ length: CELLS }, (_, i) => `<i data-nc="${i}" style="display:grid;place-items:center;font-style:normal;font-size:11px;font-weight:700"></i>`).join('')}
      </div>
      <img src="${CHARS.rudolph}" alt="Rudolph" style="width:100%;height:auto;object-fit:contain">
    </div>`;

  let acc = 0;
  for (let w = 0; w < b.waves.length; w++) {
    for (const i of b.waves[w]) {
      const cell = byCell.get(i);
      const el = bonusLayer.querySelector(`[data-nc="${i}"]`);
      if (el && cell) {
        el.className = cell.bright ? 'bright' : 'on';
        el.textContent = `+${fmt(Math.round(cell.pay * stake()))}`;
        acc += Math.round(cell.pay * stake());
      }
    }
    sfx('chime');
    const st = bonusLayer.querySelector('#nose-stat');
    if (st) st.textContent = `WAVE ${w + 1}/${b.waves.length} · GLOW +${fmt(acc)}`;
    stage.setStats(`WAVE ${w + 1}/${b.waves.length} · +${fmt(acc)}`);
    await sleep(340);
  }
  coinSnowBurst(1.6);
  await sleep(450);
  return { total: win, sub: `${b.cells.length} beacon tiles illuminated` };
}

async function playFactory(b) {
  const win = Math.round(b.total * stake());
  const toySyms = ['tree', 'bell', 'stocking', 'cookie'];
  const toyNames = ['Wooden Train', 'Brass Bell', 'Gift Stocking', 'Ginger House'];
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-factory';
  bonusLayer.innerHTML = `
    <div class="bn-head">
      <h3>Elves' Toy Factory</h3>
      <span class="bn-pill" id="fac-stat">CONVEYOR READY</span>
    </div>
    <div style="display:grid;grid-template-columns:86px 1fr;gap:8px;flex:1;align-items:center;min-height:0">
      <img src="${CHARS.elves}" alt="Elves" style="width:100%;height:auto;object-fit:contain">
      <div class="bench">
        ${b.toys.map((t, ti) => `
          <div class="toy" data-toy="${ti}">
            <img src="${SYM_ART[toySyms[ti]]}" alt="" style="width:34px;height:34px;object-fit:contain">
            <div><b style="font-size:12px">${toyNames[ti]}</b><small id="tp-${ti}" style="display:block;font-size:10px;color:#ffd978">Waiting...</small></div>
            <div class="pips">${[0, 1, 2].map((pi) => `<i data-pip="${ti}-${pi}"></i>`).join('')}</div>
          </div>`).join('')}
      </div>
    </div>`;

  let assembled = 0;
  for (let ti = 0; ti < b.toys.length; ti++) {
    const toy = b.toys[ti];
    for (let pi = 0; pi < 3; pi++) {
      await sleep(160);
      if (toy.stations[pi]) {
        bonusLayer.querySelector(`[data-pip="${ti}-${pi}"]`)?.classList.add('on');
        sfx('tick');
      }
    }
    const val = Math.round(toy.pay * stake());
    assembled += val;
    const lbl = bonusLayer.querySelector(`#tp-${ti}`);
    if (lbl) lbl.textContent = toy.perfect ? `PERFECT! +${fmt(val)}` : `${toy.done}/3 Built +${fmt(val)}`;
    if (toy.perfect) sfx('chime');
    stage.setStats(`TOYS BUILT · POT ${fmt(assembled)}`);
  }
  coinSnowBurst(1.6);
  const st = bonusLayer.querySelector('#fac-stat');
  if (st) st.textContent = `SHIFT COMPLETE · +${fmt(win)}`;
  await sleep(450);
  return { total: win, sub: 'Conveyor stations completed' };
}

async function playList(b) {
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-list';
  bonusLayer.innerHTML = `
    <div class="bn-head">
      <h3>Naughty or Nice</h3>
      <span class="bn-pill">PICK A LIST FOR SANTA</span>
    </div>
    <div style="display:grid;grid-template-columns:96px 1fr;gap:10px;flex:1;align-items:center;min-height:0">
      <img src="${CHARS.santa}" alt="Santa Claus" style="width:100%;height:auto;object-fit:contain">
      <div class="choices">
        <button class="choice nice" type="button" data-choice="nice">NICE LIST<small>Steady 9× to 15×</small></button>
        <button class="choice naughty" type="button" data-choice="naughty">NAUGHTY LIST<small>4× Coal or 20× Sack</small></button>
      </div>
    </div>`;

  const res = await new Promise((resolve) => {
    let chosen = false;
    const pick = (c) => {
      if (chosen) return;
      chosen = true;
      sfx('bonus');
      const r = scriptList(c);
      const btn = bonusLayer.querySelector(`[data-choice="${c}"]`);
      if (btn) btn.innerHTML = `${c.toUpperCase()}<small>${r.coal ? 'COAL!' : 'JACKPOT SACK!'} +${fmt(Math.round(r.total * stake()))}</small>`;
      coinSnowBurst(r.coal ? 0.7 : 2.0);
      setTimeout(() => resolve(r), 650);
    };
    bonusLayer.querySelectorAll('[data-choice]').forEach((btn) => btn.addEventListener('click', () => pick(btn.dataset.choice)));
    if (state.bonusTest || state.assist) setTimeout(() => pick('nice'), 480);
  });
  return { total: Math.round(res.total * stake()), sub: res.choice === 'nice' ? 'Nice list steady reward' : res.coal ? 'Lump of coal consolation' : 'Bonus gift sack' };
}

async function playCookies(b) {
  const win = Math.round(b.total * stake());
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-cookies';
  bonusLayer.innerHTML = `
    <div class="bn-head">
      <h3>Mrs. Claus' Cookies</h3>
      <span class="bn-pill" id="ck-stat">PREHEATING OVEN...</span>
    </div>
    <div style="display:grid;grid-template-columns:90px 1fr;gap:10px;flex:1;align-items:center;min-height:0">
      <img src="${CHARS.mrs}" alt="Mrs. Claus" style="width:100%;height:auto;object-fit:contain">
      <div class="bn-grid-cookies">
        ${Array.from({ length: 9 }, (_, i) => `<div class="cookie" data-ck="${i}"><img src="${PICKS.cookie}" alt="" style="opacity:.2"><small>TRAY</small></div>`).join('')}
      </div>
    </div>`;

  const counts = {};
  for (let i = 0; i < b.tray.length; i++) {
    const type = b.tray[i];
    const slot = bonusLayer.querySelector(`[data-ck="${i}"]`);
    counts[type] = (counts[type] || 0) + 1;
    if (slot) {
      slot.classList.add('baking');
      slot.innerHTML = `<img src="${PICKS.cookie}" alt=""><small>BATCH #${type}</small>`;
    }
    sfx('tick');
    const st = bonusLayer.querySelector('#ck-stat');
    if (st) st.textContent = `BAKED ${i + 1} / 9 · MATCHES ${b.matches.length}`;
    stage.setStats(`BATCH ${i + 1}/9 · TRIO MATCHES ${b.matches.length}`);
    await sleep(i % 3 === 2 ? 320 : 180);
    if (counts[type] === 3) {
      b.tray.forEach((tp, idx) => {
        if (tp === type) bonusLayer.querySelector(`[data-ck="${idx}"]`)?.classList.add('matched');
      });
      sfx('chime');
    }
  }
  coinSnowBurst(1.6);
  await sleep(450);
  return { total: win, sub: b.matches.length ? `${b.matches.length} trio cookie match${b.matches.length > 1 ? 'es' : ''}` : 'Warm oven batch payout' };
}

async function playGlobe(b) {
  const win = Math.round(b.total * stake());
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-globe';
  const drawSnap = (snap, resLeft) => {
    const filled = snap.filter((v) => v != null).length;
    const pot = Math.round(snap.reduce((s, v) => s + (v || 0), 0) * stake());
    bonusLayer.innerHTML = `
      <div class="bn-head">
        <h3>Snow Globe Hold</h3>
        <span class="bn-pill">RESPINS ${resLeft} · ORBS ${filled} / 15 · POT ${fmt(pot)}</span>
      </div>
      <div class="bn-grid-globe">
        ${snap.map((v) => v != null
          ? `<div class="bauble lit"><img src="${SYM_ART.bauble}" alt=""><b style="font-size:11px">${fmt(Math.round(v * stake()))}</b></div>`
          : `<div class="bauble"></div>`).join('')}
      </div>`;
    stage.setStats(`RESPINS ${resLeft} · ${filled}/15 LOCKED · POT ${fmt(pot)}`);
  };

  let resLeft = GLOBE_RESPINS;
  let prevFilled = 0;
  for (let s = 0; s < b.snaps.length; s++) {
    const snap = b.snaps[s];
    const filled = snap.filter((v) => v != null).length;
    if (s > 0) resLeft = filled > prevFilled ? GLOBE_RESPINS : Math.max(0, resLeft - 1);
    prevFilled = filled;
    drawSnap(snap, resLeft);
    sfx(filled > prevFilled || s === 0 ? 'win' : 'stop');
    if (s < b.snaps.length - 1) {
      await waitForSpin({ label: 'SHAKE!', autoMs: (state.bonusTest || state.assist) ? 450 : 0 });
    }
  }
  coinSnowBurst(b.full ? 2.4 : 1.7);
  await sleep(480);
  return { total: win, sub: b.full ? `All 15 baubles +${GLOBE_GRAND}× GRAND!` : `${b.filled} of 15 baubles locked` };
}

async function playWorkshop(b) {
  const win = Math.round(b.total * stake());
  let running = 0;
  for (let i = 0; i < b.rounds.length; i++) {
    const rnd = b.rounds[i];
    stage.setStats(`FALL ${i + 1}/${b.rounds.length} · MULT ${rnd.multStart}× · WON ${fmt(running)}`);
    msgEl.textContent = `WORKSHOP FREE FALL ${i + 1} / ${b.rounds.length} · GROWING CASCADE MULTIPLIER`;
    await animateGridDrop(rnd.grid);
    if (rnd.steps.length) await playBoardSteps(rnd.steps, true);
    running += Math.round(rnd.pay * stake());
    winValEl.textContent = fmt(running);
  }
  return { total: win, sub: `${b.rounds.length} Workshop falls completed` };
}

async function playSleigh(b) {
  const win = Math.round(b.total * stake());
  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-sleigh';
  bonusLayer.innerHTML = `
    <div class="bn-head">
      <h3>Sleigh Ride</h3>
      <span class="bn-pill" id="sl-stat">MULT 1× · FLYING OUT</span>
    </div>
    <div class="sleigh-track">
      <img class="sleigh-runner" id="sl-runner" src="${CHARS.rudolph}" alt="Sleigh">
    </div>
    <div class="sleigh-houses">
      ${b.houses.map((_, i) => `<div class="sleigh-house" data-house="${i}"><img src="${SYM_ART.toy}" alt=""><small>HOUSE ${i + 1}</small></div>`).join('')}
    </div>`;

  const runner = bonusLayer.querySelector('#sl-runner');
  let mult = 1;
  let pot = 0;
  for (let i = 0; i < b.houses.length; i++) {
    const h = b.houses[i];
    const el = bonusLayer.querySelector(`[data-house="${i}"]`);
    if (runner) runner.style.left = `${4 + i * 16}%`;
    el?.classList.add('active');
    await sleep(340);
    if (h.kind === 'chimney') {
      mult = h.mult;
      el?.classList.add('chimney');
      if (el) el.querySelector('small').textContent = `×${mult} BOOST`;
      sfx('chime');
    } else if (h.kind === 'gift') {
      const v = Math.round(h.pay * stake());
      pot += v;
      el?.classList.add('gift');
      if (el) el.querySelector('small').textContent = `+${fmt(v)}`;
      sfx('win');
    } else {
      el?.classList.add('dark');
      if (el) el.querySelector('small').textContent = 'ASLEEP';
      sfx('stop');
    }
    el?.classList.remove('active');
    const st = bonusLayer.querySelector('#sl-stat');
    if (st) st.textContent = `MULT ${mult}× · DROPPED ${fmt(pot)}`;
    stage.setStats(`ROOF ${i + 1}/6 · MULT ${mult}× · +${fmt(pot)}`);
  }
  coinSnowBurst(1.7);
  await sleep(450);
  return { total: win, sub: 'Deliveries across the snowy town' };
}

async function playWheel(b) {
  const win = Math.round(b.total * stake());
  const n = b.slices.length;
  const sliceDeg = 360 / n;
  const colors = ['#9b1b24', '#c88d1e', '#1c6b42', '#70203a'];
  const paths = b.slices.map((pay, i) => {
    const a0 = (i * sliceDeg - 90 - sliceDeg / 2) * (Math.PI / 180);
    const a1 = (i * sliceDeg - 90 + sliceDeg / 2) * (Math.PI / 180);
    const mid = (i * sliceDeg - 90) * (Math.PI / 180);
    const x1 = 100 + 92 * Math.cos(a0), y1 = 100 + 92 * Math.sin(a0);
    const x2 = 100 + 92 * Math.cos(a1), y2 = 100 + 92 * Math.sin(a1);
    const tx = 100 + 62 * Math.cos(mid), ty = 100 + 62 * Math.sin(mid);
    const rot = i * sliceDeg;
    return `<path d="M100,100 L${x1.toFixed(1)},${y1.toFixed(1)} A92,92 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="${colors[i % colors.length]}" stroke="#f5cd6a" stroke-width="2"/>
      <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="central" transform="rotate(${rot} ${tx.toFixed(1)} ${ty.toFixed(1)})" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="14">${pay}×</text>`;
  }).join('');

  bonusLayer.hidden = false;
  bonusLayer.className = 'bonus-layer theme-wheel';
  bonusLayer.innerHTML = `
    <div class="bn-head">
      <h3>Carol Wheel</h3>
      <span class="bn-pill" id="wh-stat">TAP SPIN TO TURN WHEEL</span>
    </div>
    <div class="carol-wheel-wrap">
      <div class="carol-wheel-frame">
        <div class="wheel-pointer"></div>
        <div class="carol-wheel-rotor" id="wh-rotor">
          <svg viewBox="0 0 200 200">
            ${paths}
            <circle cx="100" cy="100" r="24" fill="#2a0c08" stroke="#f5cd6a" stroke-width="4"/>
            <text x="100" y="101" text-anchor="middle" dominant-baseline="central" fill="#ffe79a" font-family="Oswald, sans-serif" font-weight="700" font-size="12">SPIN</text>
          </svg>
        </div>
      </div>
    </div>`;

  await waitForSpin({ label: 'TURN!', autoMs: (state.bonusTest || state.assist) ? 450 : 0 });
  const targetDeg = 360 * 4 - b.index * sliceDeg;
  const rotor = bonusLayer.querySelector('#wh-rotor');
  if (rotor) {
    requestAnimationFrame(() => { rotor.style.transform = `rotate(${targetDeg}deg)`; });
  }
  const tickInt = setInterval(() => sfx('tick'), 180);
  await sleep(3350);
  clearInterval(tickInt);
  sfx('big');
  coinSnowBurst(2.0);
  const st = bonusLayer.querySelector('#wh-stat');
  if (st) st.textContent = `LANDED ON ${b.total}× · +${fmt(win)}!`;
  await sleep(550);
  return { total: win, sub: `Carol Wheel landed on ${b.total}× stake` };
}

const BONUS_PLAYERS = {
  advent: playAdvent,
  presents: playPresents,
  nose: playNose,
  factory: playFactory,
  list: playList,
  cookies: playCookies,
  globe: playGlobe,
  workshop: playWorkshop,
  sleigh: playSleigh,
  wheel: playWheel,
};

async function runBonus(b) {
  const meta = BONUS_LIST.find((x) => x.id === b.id) || { name: b.id };
  state.inBonus = true;
  document.body.classList.add('bonus-mode');
  stage.setBonus(b.id, meta.name.toUpperCase(), 'BONUS ACTIVE');
  const handler = BONUS_PLAYERS[b.id];
  const out = handler ? await handler(b) : { total: Math.round(b.total * stake()), sub: '' };
  bonusLayer.hidden = true;
  bonusLayer.innerHTML = '';
  const won = out.total;
  bank.add(won);
  const rollP = rollup(won);
  coinSnowBurst(1.9);
  await resultCard({ kicker: 'Festive Bonus Complete', title: meta.name, value: won, sub: out.sub });
  await rollP;
  stage.clearBonus();
  document.body.classList.remove('bonus-mode');
  state.inBonus = false;
  return won;
}

// ---------- Main Spin Pipeline ----------
async function spin(forcedGrid = null) {
  if (state.spinning || state.inBonus) return;
  if (!forcedGrid) forcedGrid = takeForcedGrid() || (state.bonusTest ? nextBonusTestGrid() : null);

  const cost = stake();
  if (!bank.take(cost)) {
    toast('Not enough credits! Open Lobby to refill.');
    if (autoSpin.running) autoSpin.stop('Auto Spin stopped. Not enough credits.');
    return;
  }

  state.spinning = true;
  spinBtn.disabled = true;
  winValEl.textContent = '0';
  msgEl.textContent = 'FALLING CLUSTERS · WATCH FOR 5+ MATCHING SYMBOLS!';

  const grid = forcedGrid || makeGrid('base');
  const resolved = resolveBoard(grid, Math.random, 'base', 1, false);
  const bonuses = bonusesFrom(grid, Math.random, { date: { year: 2026, month: 12, day: new Date().getDate() } });

  await animateGridDrop(grid);
  state.grid = resolved.final;

  let spinTotal = 0;
  if (resolved.steps.length) {
    await playBoardSteps(resolved.steps, true);
    const baseWin = Math.round(resolved.total * cost);
    if (baseWin > 0) {
      bank.add(baseWin);
      spinTotal += baseWin;
      const mult = baseWin / cost;
      if (mult >= 12) { sfx('big'); flash(`FESTIVE MEGA WIN +${fmt(baseWin)}`); }
      else sfx('win');
      await rollup(spinTotal);
    }
  }

  for (const b of bonuses) {
    const bWin = await runBonus(b);
    spinTotal += bWin;
    winValEl.textContent = fmt(spinTotal);
    msgEl.textContent = `${BONUS_LIST.find((x) => x.id === b.id)?.name.toUpperCase()} PAID ${fmt(spinTotal)} CREDITS!`;
  }

  if (spinTotal === 0) {
    msgEl.textContent = 'TAP SPIN FOR ANOTHER WINTER CASCADE';
  }

  state.spinning = false;
  spinBtn.disabled = false;
  autoTest.afterSpin(spinTotal > 0);
  autoSpin.afterBaseSpin(spinTotal > 0);
  if (!state.bonusTest) state.assist = false;
}

// ---------- Pick Bonus, Auto Spin, Auto Test & Paytable Controls ----------
function toggleDrawer(force) {
  const next = typeof force === 'boolean' ? force : drawerEl.hidden;
  drawerEl.hidden = !next;
  drawerHandle.setAttribute('aria-expanded', String(next));
}
document.getElementById('top-pt-btn')?.addEventListener('click', () => { sfx('click'); toggleDrawer(); });

function bonusGrid(id) { return forceGrid(id); }
function nextBonusTestGrid() {
  const id = BONUS_ORDER[state.bonusIdx % BONUS_ORDER.length];
  state.bonusIdx = (state.bonusIdx + 1) % BONUS_ORDER.length;
  return bonusGrid(id);
}
function takeForcedGrid() {
  if (!state.forceBonus) return null;
  const id = state.forceBonus;
  state.forceBonus = null;
  return bonusGrid(id);
}
function startChosenBonus(id) {
  if (state.spinning || state.inBonus) { toast('Wait for the current round to finish first.'); return; }
  if (autoSpin.running) autoSpin.stop();
  if (state.bonusTest) toggleAutoTest(false);
  state.assist = true;
  state.forceBonus = id;
  spin();
}

const pickSlot = document.getElementById('pick-bonus-slot');
if (pickSlot) pickSlot.outerHTML = pickBonusHTML(BONUS_LIST);
initPlayMenus();

const autoSpin = createAutoSpin({
  canSpin: () => !state.spinning && !state.inBonus,
  spin: () => { if (!state.spinning && !state.inBonus) spin(); },
  getCredits: () => bank.get(),
  totalBet: stake,
  toast,
});

const autoTestBtn = document.getElementById('auto-test-btn');
const autoTest = (() => {
  let timer = 0;
  return {
    afterSpin(hadWin) {
      clearTimeout(timer);
      if (!state.bonusTest) return;
      timer = setTimeout(() => { if (state.bonusTest && !state.spinning && !state.inBonus) spin(); }, hadWin ? 1400 : 1000);
    },
    stop() { clearTimeout(timer); timer = 0; },
  };
})();
function toggleAutoTest(force) {
  state.bonusTest = typeof force === 'boolean' ? force : !state.bonusTest;
  if (autoTestBtn) {
    autoTestBtn.classList.toggle('active', state.bonusTest);
    autoTestBtn.setAttribute('aria-pressed', String(state.bonusTest));
    autoTestBtn.textContent = state.bonusTest ? 'Stop Test' : 'Auto Test';
  }
  if (state.bonusTest) {
    if (autoSpin.running) autoSpin.stop();
    state.bonusIdx = 0;
    state.assist = true;
    toggleDrawer(false);
    toast('Auto Test ON, cycling through all 10 Christmas bonuses.');
    if (!state.spinning && !state.inBonus) setTimeout(() => { if (state.bonusTest && !state.spinning) spin(); }, 250);
  } else {
    autoTest.stop();
    if (!state.forceBonus) state.assist = false;
    toast('Auto Test OFF.');
  }
}
autoTestBtn?.addEventListener('click', (e) => { e.stopPropagation(); sfx('click'); toggleAutoTest(); });
document.querySelector('.top-tools')?.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  handlePlayAct(el.dataset.act, el, { startBonus: startChosenBonus, autoSpin, sfx });
});

root.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  if (act === 'spin') pressSpin();
  if (act === 'drawer') { sfx('click'); toggleDrawer(); }
  if (handlePlayAct(act, e.target.closest('[data-act]'), { startBonus: startChosenBonus, autoSpin, sfx })) return;
  if ((act === 'minus' || act === 'plus') && !state.spinning && !state.inBonus && !autoSpin.running) {
    state.betIdx = Math.max(0, Math.min(BETS.length - 1, state.betIdx + (act === 'plus' ? 1 : -1)));
    stakeValEl.textContent = fmt(stake());
    sfx('chip');
  }
});

addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); pressSpin(); }
});

window.__christmasSlots = { spin, pressSpin, state, toggleDrawer, toggleAutoTest, startChosenBonus, autoSpin, quietGrid, BONUS_LIST };
