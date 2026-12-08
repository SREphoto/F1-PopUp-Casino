// Christmas Extravaganza. Lacquer cabinet, 6 by 6 cluster pays, 10 bonuses.
// Upper clips Samuel will replace (each has a matching .webp poster):
// stage-loop-1.mp4 hall lights, stage-loop-2.mp4 fireplace, stage-loop-3.mp4 long table,
// stage-loop-4.mp4 workshop corner, stage-loop-5.mp4 snowy window,
// stage-bonus-advent.mp4, stage-bonus-presents.mp4, stage-bonus-nose.mp4,
// stage-bonus-factory.mp4, stage-bonus-list.mp4, stage-bonus-cookies.mp4,
// stage-bonus-globe.mp4, stage-bonus-workshop.mp4, stage-bonus-sleigh.mp4,
// stage-bonus-wheel.mp4
import { bank, fmt } from '../../js/bank.mjs?v=1';
import { mountVault } from '../../js/vault-ui.mjs?v=1';
import {
  pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin,
} from '../../js/play-controls.mjs?v=1';
import {
  BETS, payFor, makeGrid, quietGrid, forceGrid, playFromGrid,
  adventPrize, scriptList, scriptNose, scriptPresents, BONUS_ORDER, SCATTERS, COLS, ROWS,
} from './christmas-math.mjs?v=2';

const ASSET_V = '7';
const art = (file) => new URL(`../../assets/christmas/${file}?v=${ASSET_V}`, import.meta.url).href;
const media = (file) => art(file);

// Mp4 names stay ready for Samuel's real clips. The screen shows his stills until those arrive.
const LOOPS = [1, 2, 3, 4, 5].map((n) => media(`stage-loop-${n}.mp4`));
const BONUS_CLIP = Object.fromEntries(BONUS_ORDER.map((id) => [id, media(`stage-bonus-${id}.mp4`)]));
const TILE = {
  cane: 'symbols/candy-cane.webp', holly: 'symbols/holly.webp', bauble: 'symbols/bauble-red.webp',
  flake: 'symbols/snowflake.webp', tree: 'symbols/pine-tree.webp', bell: 'symbols/bell.webp',
  stocking: 'symbols/stocking.webp', candle: 'symbols/candle.webp', wreath: 'symbols/wreath.webp',
  cookie: 'symbols/cookie.webp',
  elf: 'symbols/elf.webp', mrs: 'symbols/mrs-claus.webp',
  rudolph: 'symbols/rudolph.webp', santa: 'symbols/santa.webp',
  star: 'symbols/star-wild.webp',
  advent: 'symbols/advent-door.webp', gift: 'symbols/gift.webp', nose: 'symbols/antler.webp',
  toy: 'symbols/gingerbread-house.webp', list: 'symbols/bauble-gold.webp', oven: 'symbols/cookie.webp',
  globe: 'symbols/snow-globe.webp', lantern: 'symbols/lantern.webp',
  sleigh: 'symbols/present-closed.webp', chime: 'symbols/bell.webp',
};
const ART = Object.fromEntries(Object.entries(TILE).map(([id, file]) => [id, art(file)]));
ART.topper = art('cabinet/sign-topper-text.webp');
ART.body = art('cabinet/cab-lacquer.webp');
ART.hearth = art('cabinet/cab-hearth.webp');
ART.spin = art('cabinet/btn-spin.webp');
ART.minus = art('cabinet/btn-minus.webp');
ART.plus = art('cabinet/btn-plus.webp');
ART.plate = art('cabinet/plate-meter.webp');
ART.plaque = art('cabinet/btn-plaque.webp');
const CAST = { advent: 'santa', presents: 'santa', nose: 'rudolph', factory: 'elf', list: 'santa', cookies: 'mrs', globe: 'mrs', workshop: 'elf', sleigh: 'santa', wheel: 'santa' };
const STILL = {
  idle: [
    art('scenes/stage-idle-1-grand-hall.webp'),
    art('scenes/stage-idle-2-fireplace.webp'),
    art('scenes/stage-idle-3-candlelit-table.webp'),
    art('scenes/stage-idle-4-workshop-corner.webp'),
    art('scenes/stage-idle-5-village-window.webp'),
  ],
  bonus: {
    advent: art('scenes/stage-bonus-advent.webp'),
    presents: art('scenes/stage-bonus-presents.webp'),
    nose: art('scenes/stage-bonus-nose-glow.webp'),
    factory: art('scenes/stage-bonus-toy-factory.webp'),
    list: art('scenes/stage-bonus-naughty-nice.webp'),
    cookies: art('scenes/stage-bonus-cookies.webp'),
    globe: art('scenes/stage-bonus-snow-globe.webp'),
    workshop: art('scenes/stage-bonus-workshop.webp'),
    sleigh: art('scenes/stage-bonus-sleigh.webp'),
    wheel: art('scenes/stage-bonus-carol-stage.webp'),
  },
};
const SLOT = {
  scene: STILL.bonus,
  char: {
    santa: art('characters/santa.png'),
    mrs: art('characters/mrs-claus.png'),
    elf: art('characters/elves.png'),
    rudolph: art('characters/rudolph.png'),
  },
  prop: {
    gift: art('picks/present-closed.webp'),
    'gift-open': art('picks/present-open.webp'),
    coal: art('picks/coal.webp'),
    ribbon: art('picks/present-open.webp'),
    cookie: art('picks/cookie.webp'),
    door: art('picks/advent-door.webp'),
    'door-open': art('picks/advent-door.webp'),
    bauble: art('symbols/bauble-gold.webp'),
    toy: art('symbols/gingerbread-house.webp'),
    house: art('symbols/gingerbread-house.webp'),
    lantern: art('symbols/lantern.webp'),
  },
};
const prop = (name) => `<img class="prop" src="${SLOT.prop[name]}" alt="" draggable="false">`;

const NAME = {
  cane: 'Candy Cane', holly: 'Holly', bauble: 'Bauble', flake: 'Snowflake', tree: 'Pine',
  bell: 'Sleigh Bell', stocking: 'Stocking', candle: 'Candle', wreath: 'Wreath', cookie: 'Cookie',
  elf: 'Elf', mrs: 'Mrs. Claus', rudolph: 'Rudolph', santa: 'Santa', star: 'Hearth Star',
  advent: 'Advent Calendar', gift: 'Present', nose: "Rudolph's Nose", toy: 'Toy',
  list: 'Nice List', oven: 'Cookie Oven', globe: 'Snow Globe', lantern: 'Lantern',
  sleigh: 'Sleigh', chime: 'Carol Chime',
};
const BONUS_LIST = [
  { id: 'advent', name: 'Advent Calendar' },
  { id: 'presents', name: 'Present Opening' },
  { id: 'nose', name: "Rudolph's Nose Glow" },
  { id: 'factory', name: "Elves' Toy Factory" },
  { id: 'list', name: 'Naughty or Nice' },
  { id: 'cookies', name: "Mrs. Claus' Cookies" },
  { id: 'globe', name: 'Snow Globe Hold' },
  { id: 'workshop', name: 'Workshop Free Falls' },
  { id: 'sleigh', name: 'Sleigh Ride' },
  { id: 'wheel', name: 'Carol Wheel' },
];
const BONUS_KICK = {
  advent: 'December doors',
  presents: 'Tap until two coals',
  nose: 'The glow spreads',
  factory: 'Build four toys',
  list: 'Pick a list',
  cookies: 'Three bakes',
  globe: 'Lock the baubles',
  workshop: 'Falls with a rising multiplier',
  sleigh: 'Six rooftops',
  wheel: 'One spin',
};
const SCATTER = new Set(SCATTERS);
const ADVENT_KEY = 'christmas.advent.v1';
const $ = (sel, root = document) => root.querySelector(sel);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function creditsOf(mult) { return Math.max(0, Math.round(Number(mult) * stake())); }
function cred(mult) { return `${fmt(creditsOf(mult))} credits`; }
function ico(body, box = '0 0 64 64') {
  return `<svg class="ico" viewBox="${box}" aria-hidden="true">${body}</svg>`;
}
function icoGift(open) {
  const bow = open
    ? `<g transform="translate(0,-10)"><path d="M32 20c-7-14-22-8-12 2h12zm0 0c7-14 22-8 12 2H32z" fill="#f6d56a"/></g>`
    : `<path d="M32 26c-7-14-22-8-12 2h12zm0 0c7-14 22-8 12 2H32z" fill="#f6d56a"/>`;
  return ico(`${bow}<rect x="10" y="28" width="44" height="28" rx="4" fill="#d23b45"/><rect x="28" y="28" width="8" height="28" fill="#f6d56a"/><rect x="10" y="38" width="44" height="7" fill="#f6d56a"/>`);
}
function icoCoal() {
  return ico(`<ellipse cx="32" cy="40" rx="20" ry="14" fill="#2c2c32"/><ellipse cx="24" cy="34" rx="7" ry="4" fill="#5a5a64"/><ellipse cx="40" cy="36" rx="5" ry="3" fill="#1a1a1e"/>`);
}
function icoRibbon() {
  return ico(`<path d="M32 34c-10-16-26-6-14 6 6 6 14 4 14 4s8 2 14-4c12-12-4-22-14-6z" fill="#f0c14a"/><circle cx="32" cy="36" r="5" fill="#fff1c2"/>`);
}
function icoPudding() {
  return ico(`<ellipse cx="32" cy="40" rx="18" ry="12" fill="#c47a3a"/><ellipse cx="32" cy="34" rx="16" ry="8" fill="#f2e2c4"/><circle cx="26" cy="32" r="3" fill="#d23b45"/><circle cx="36" cy="30" r="2.5" fill="#2f6b45"/>`);
}
function icoSanta() {
  return ico(`<path d="M14 36 L32 8 L50 36z" fill="#d23b45"/><rect x="12" y="32" width="40" height="8" rx="4" fill="#fff"/><circle cx="32" cy="10" r="5" fill="#fff"/><circle cx="32" cy="44" r="12" fill="#f3c2a4"/><ellipse cx="32" cy="54" rx="16" ry="8" fill="#fff"/><circle cx="26" cy="43" r="1.6" fill="#2a1810"/><circle cx="38" cy="43" r="1.6" fill="#2a1810"/><circle cx="32" cy="47" r="2" fill="#e09090"/>`);
}
function icoElf() {
  return ico(`<path d="M18 34 L32 8 L46 34z" fill="#1f8a4c"/><rect x="16" y="32" width="32" height="6" rx="3" fill="#f6d56a"/><circle cx="32" cy="10" r="4" fill="#f6d56a"/><ellipse cx="14" cy="42" rx="6" ry="4" fill="#f3c2a4"/><ellipse cx="50" cy="42" rx="6" ry="4" fill="#f3c2a4"/><circle cx="32" cy="44" r="12" fill="#f3c2a4"/><circle cx="27" cy="43" r="1.6" fill="#2a1810"/><circle cx="37" cy="43" r="1.6" fill="#2a1810"/><path d="M28 48 Q32 52 36 48" stroke="#d23b45" fill="none" stroke-width="2"/>`);
}
function icoMrs() {
  return ico(`<circle cx="20" cy="28" r="8" fill="#fff"/><circle cx="44" cy="28" r="8" fill="#fff"/><circle cx="32" cy="20" r="9" fill="#fff"/><circle cx="32" cy="42" r="13" fill="#f3c2a4"/><ellipse cx="32" cy="58" rx="16" ry="8" fill="#d23b45"/><circle cx="26" cy="41" r="5" fill="#223"/><circle cx="38" cy="41" r="5" fill="#223"/><circle cx="26" cy="41" r="2" fill="#d7e6f2"/><circle cx="38" cy="41" r="2" fill="#d7e6f2"/><circle cx="32" cy="47" r="1.8" fill="#e09090"/>`);
}
function icoRudolph() {
  return ico(`<path d="M18 30 L10 12 M16 22 L6 18 M28 26 L30 8 M32 16 L42 8" stroke="#6a3a1c" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="30" cy="40" rx="16" ry="12" fill="#c4844a"/><ellipse cx="46" cy="38" rx="14" ry="11" fill="#d49258"/><ellipse cx="54" cy="44" rx="7" ry="5" fill="#f3d2b0"/><circle cx="42" cy="36" r="2" fill="#2a1810"/><circle class="nose-dot" cx="60" cy="40" r="7" fill="#e02020"/><circle cx="58" cy="38" r="2" fill="#ffd0c8"/>`);
}
function icoCookie(kind = 1) {
  const chip = kind % 2 ? '#6a3a1c' : '#d23b45';
  return ico(`<circle cx="32" cy="34" r="18" fill="#e2b072"/><circle cx="24" cy="28" r="3" fill="${chip}"/><circle cx="38" cy="30" r="2.5" fill="#6a3a1c"/><circle cx="30" cy="40" r="2.5" fill="${chip}"/><circle cx="40" cy="40" r="2" fill="#fff6e4"/>`);
}
function icoHouse(kind) {
  const win = kind === 'dark' ? '#1a2438' : '#ffe7a0';
  const smoke = kind === 'chimney' ? `<rect x="42" y="10" width="7" height="14" fill="#6a3030"/><ellipse cx="45" cy="8" rx="6" ry="3" fill="#eee"/>` : '';
  return ico(`<polygon points="32,8 58,30 6,30" fill="#f4f1ea"/>${smoke}<rect x="14" y="28" width="36" height="28" fill="#e4d2b4"/><rect x="27" y="40" width="10" height="16" fill="#6a3030"/><rect x="18" y="34" width="8" height="8" fill="${win}"/><rect x="38" y="34" width="8" height="8" fill="${win}"/>`);
}
function icoSleigh() {
  return ico(`<path d="M8 40 H56" stroke="#f6d56a" stroke-width="3"/><path d="M14 40 V32 H50 L44 22 H18 Z" fill="#d23b45"/><rect x="22" y="16" width="14" height="8" fill="#1f8a4c"/>`);
}
function icoDoor(open) {
  const panel = open ? '#f6e7c2' : '#7a3028';
  return ico(`<rect x="8" y="4" width="48" height="56" rx="4" fill="#4a221c"/><rect x="14" y="10" width="36" height="44" rx="3" fill="${panel}"/>${open ? '<path d="M22 28 h20 M22 36 h14" stroke="#c47a3a" stroke-width="2"/>' : '<circle cx="42" cy="34" r="2.5" fill="#f6d56a"/>'}<path d="M20 14 h24" stroke="#2f6b45" stroke-width="4"/>`, '0 0 64 64');
}
function icoBauble(n) {
  return ico(`<rect x="28" y="6" width="8" height="8" rx="2" fill="#f6d56a"/><circle cx="32" cy="36" r="20" fill="#e8f6ff"/><circle cx="32" cy="36" r="16" fill="#7ec8e8"/><ellipse cx="24" cy="28" rx="5" ry="8" fill="#ffffff" opacity=".7"/><text x="32" y="41" text-anchor="middle" font-size="12" font-family="Oswald,sans-serif" fill="#102030">${n || ''}</text>`);
}
function icoToy(on) {
  const wood = on ? '#e2b15a' : '#5a4030';
  return ico(`<rect x="8" y="34" width="48" height="8" rx="2" fill="#6a4a30"/><rect x="16" y="20" width="18" height="16" rx="3" fill="${wood}"/><circle cx="44" cy="26" r="8" fill="${on ? '#d23b45' : '#444'}"/>`);
}

function clock() {
  const q = params.get('date');
  const d = q ? new Date(`${q}T12:00:00`) : new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}
function loadBook() {
  try {
    const raw = JSON.parse(localStorage.getItem(ADVENT_KEY) || '{}');
    return { opened: raw.opened || {}, sprinkle: raw.sprinkle || '' };
  } catch { return { opened: {}, sprinkle: '' }; }
}
function saveBook(book) {
  try { localStorage.setItem(ADVENT_KEY, JSON.stringify(book)); } catch { /* private mode */ }
}

const state = {
  betIdx: BETS.indexOf(10),
  busy: false,
  bonusTest: false,
  bonusIdx: 0,
  forceBonus: null,
  previewCalendar: false,
  inBonus: false,
};

const stake = () => BETS[state.betIdx];

const root = document.getElementById('app');
root.innerHTML = `
  <div class="chimney" id="top">
    <div class="cab-topper">
      <img class="topper-img" src="${ART.topper}" alt="Christmas Extravaganza" draggable="false">
    </div>
    <div class="cab-video upper-video">
      <div class="uv-idle">
        <img class="uv-poster" alt="" draggable="false">
        <canvas class="uv-hold" aria-hidden="true"></canvas>
      </div>
      <div class="uv-curtain" aria-hidden="true">
        <div class="cur-valance"></div>
        <div class="cur-panel left"></div>
        <div class="cur-panel right"></div>
        <div class="cur-spot"></div>
      </div>
      <div class="uv-marquee" aria-hidden="true"><div class="mq-frame"><b class="mq-text"></b><span class="mq-sub"></span></div></div>
      <button class="uv-play-pill" type="button" hidden>Play</button>
    </div>
    <div class="reel-well">
      <div class="workshop-bar" id="workshop-bar" hidden></div>
      <div class="reels" id="reels" aria-label="Christmas reels"></div>
      <div class="bonus-layer" id="bonus-layer" hidden></div>
      <div class="win-flash" id="win-flash" hidden><span></span></div>
    </div>
    <div class="hearth-deck">
      <div class="deck-row">
        <button class="seal minus" type="button" data-act="minus" aria-label="Lower stake"></button>
        <div class="meter stake"><span>Stake</span><b class="stake-n">10</b></div>
        <button class="seal plus" type="button" data-act="plus" aria-label="Raise stake"></button>
        <button class="spin-seal" type="button" data-act="spin">Spin</button>
        <div class="meter win"><span>Win</span><b class="win-n">0</b></div>
        ${autoSpinHTML({ btnClass: 'plaque-btn', compact: true })}
        <button class="plaque-btn drawer-handle" type="button" data-act="drawer" aria-expanded="false">Paytable</button>
      </div>
      <p class="msg sr-only">Five touching symbols win.</p>
    </div>
    <div class="pt-drawer" id="pt-drawer" hidden></div>
  </div>
`;
document.querySelector('.chimney').style.backgroundImage = `url('${ART.body}')`;
document.querySelector('.reel-well').style.backgroundImage = `url('${ART.body}')`;
document.querySelector('.hearth-deck').style.backgroundImage = `url('${ART.hearth}')`;
document.querySelector('.spin-seal').style.backgroundImage = `url('${ART.spin}')`;
document.querySelector('.seal.minus').style.backgroundImage = `url('${ART.minus}')`;
document.querySelector('.seal.plus').style.backgroundImage = `url('${ART.plus}')`;
document.querySelectorAll('.meter').forEach((el) => { el.style.backgroundImage = `url('${ART.plate}')`; });

const creditsNum = document.getElementById('credits-num');
creditsNum.textContent = fmt(bank.get());
bank.onChange((v) => { creditsNum.textContent = fmt(v); });
mountVault({ button: '#vault-btn' });

let muted = localStorage.getItem('f1casino.muted') === '1';
let audioCtx = null;
let audioArmed = false;
let bedMode = 'off';
let spinningSound = false;
const beds = { bg: null, bonus: null, spin: null };
const bedGains = { bg: null, bonus: null, spin: null };
const bedBuffers = {};

function ensureCtx() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  if (!audioCtx) audioCtx = new C();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function writeBell(data, rate, t0, freq, amp, decay = 0.09) {
  const start = Math.floor(t0 * rate);
  const n = Math.floor(rate * decay * 4);
  for (let i = 0; i < n && start + i < data.length; i++) {
    const e = Math.exp(-i / (rate * decay));
    data[start + i] += Math.sin((2 * Math.PI * freq * i) / rate) * amp * e;
    data[start + i] += Math.sin((2 * Math.PI * freq * 2.37 * i) / rate) * amp * 0.28 * e;
  }
}
function makeBed(kind) {
  const c = audioCtx;
  const rate = c.sampleRate;
  const seconds = kind === 'spin' ? 0.7 : 2.4;
  const data = new Float32Array(Math.floor(rate * seconds));
  if (kind === 'spin') {
    let s = 0;
    for (let i = 0; i < data.length; i++) {
      s = s * 0.86 + (Math.random() * 2 - 1) * 0.14;
      const wob = 0.55 + 0.45 * Math.sin((2 * Math.PI * 7 * i) / rate);
      data[i] = s * wob * 0.55;
    }
  } else {
    const bright = kind === 'bonus';
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      data[i] += Math.sin(2 * Math.PI * (bright ? 262 : 196) * t) * 0.08;
      data[i] += Math.sin(2 * Math.PI * (bright ? 330 : 247) * t) * 0.05;
      data[i] += Math.sin(2 * Math.PI * (bright ? 392 : 294) * t) * 0.04;
    }
    const hits = bright ? [0, 0.16, 0.42, 0.58, 1.2, 1.36, 1.62, 1.78] : [0, 0.18, 0.55, 0.72, 1.2, 1.38, 1.75, 1.92];
    hits.forEach((t, n) => writeBell(data, rate, t, n % 2 ? 1568 : 2093, bright ? 0.22 : 0.16, 0.07));
  }
  const buf = c.createBuffer(1, data.length, rate);
  buf.copyToChannel(data, 0);
  return buf;
}
function applyBedGains() {
  if (bedGains.bg) bedGains.bg.gain.value = !muted && bedMode === 'bg' ? 0.07 : (!muted && bedMode === 'bonus' ? 0.02 : 0);
  if (bedGains.bonus) bedGains.bonus.gain.value = !muted && bedMode === 'bonus' ? 0.08 : 0;
  if (bedGains.spin) bedGains.spin.gain.value = !muted && spinningSound ? 0.05 : 0;
}
function startBed(kind) {
  const c = audioCtx;
  if (!c) return;
  if (!bedBuffers[kind]) bedBuffers[kind] = makeBed(kind);
  if (beds[kind]) return;
  const src = c.createBufferSource();
  src.buffer = bedBuffers[kind];
  src.loop = true;
  const g = c.createGain();
  g.gain.value = 0;
  src.connect(g).connect(c.destination);
  src.start();
  beds[kind] = src;
  bedGains[kind] = g;
  applyBedGains();
}
function armAudio(event) {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  const c = ensureCtx();
  if (!c) return;
  audioArmed = true;
  if (event?.target?.closest?.('#mute-btn')) return;
  if (!muted && bedMode === 'off') {
    bedMode = 'bg';
    startBed('bg');
  }
}
addEventListener('pointerdown', armAudio, true);
function tone(freq, dur, { type = 'sine', vol = 0.08, at = 0, slide = 0 } = {}) {
  armAudio();
  const c = audioCtx;
  if (!c || muted || !audioArmed) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.04);
}
function sfx(kind) {
  if (muted || !audioArmed && !(navigator.userActivation && navigator.userActivation.hasBeenActive)) return;
  if (!audioArmed) armAudio();
  if (muted) return;
  switch (kind) {
    case 'click':
      tone(640, 0.045, { type: 'triangle', vol: 0.05 });
      break;
    case 'spin':
      [392, 494, 587].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.05, at: i * 0.04, slide: 70 }));
      spinningSound = true;
      startBed('spin');
      applyBedGains();
      break;
    case 'stop':
      tone(140, 0.09, { type: 'triangle', vol: 0.07 });
      tone(220, 0.05, { type: 'sine', vol: 0.04, at: 0.02 });
      break;
    case 'scatter':
      [880, 1175, 1568].forEach((f, i) => tone(f, 0.16, { type: 'sine', vol: 0.05, at: i * 0.05 }));
      break;
    case 'tumble':
      [520, 440, 360].forEach((f, i) => tone(f, 0.08, { type: 'triangle', vol: 0.035, at: i * 0.04, slide: -80 }));
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.06, at: i * 0.06 }));
      break;
    case 'big':
      [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(f, 0.26, { type: 'triangle', vol: 0.07, at: i * 0.07 }));
      break;
    case 'bonus':
      [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, 0.24, { type: 'sine', vol: 0.06, at: i * 0.07 }));
      bedMode = 'bonus';
      startBed('bonus');
      applyBedGains();
      break;
    default:
      break;
  }
}
function endSpinSound() {
  spinningSound = false;
  applyBedGains();
}
function endBonusSound() {
  if (bedMode === 'bonus') bedMode = muted ? 'off' : 'bg';
  if (!muted && audioArmed) startBed('bg');
  applyBedGains();
}
function syncMute() {
  const btn = document.getElementById('mute-btn');
  btn.textContent = muted ? '🔇' : '🔊';
  btn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sounds');
}
syncMute();
document.getElementById('mute-btn').addEventListener('click', () => {
  ensureCtx();
  audioArmed = true;
  muted = !muted;
  localStorage.setItem('f1casino.muted', muted ? '1' : '0');
  if (!muted && bedMode === 'off') bedMode = 'bg';
  if (!muted) startBed('bg');
  applyBedGains();
  syncMute();
  if (!muted) sfx('click');
});

function toast(text) {
  const el = document.getElementById('toast');
  el.hidden = false;
  el.textContent = text;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 2400);
}

// One stage <video>, same swap Sleep Token uses: paint the last frame on a canvas, change src, fade in.
// The mp4s in the folder are 3 second stand-ins, so the webp still stays on screen until a longer clip is dropped in.
const video = (() => {
  const box = $('.cab-video');
  const wrap = box.querySelector('.uv-idle');
  const hold = wrap.querySelector('.uv-hold');
  const poster = wrap.querySelector('.uv-poster');
  const pill = box.querySelector('.uv-play-pill');
  const v = document.createElement('video');
  v.className = 'uv-vid';
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  v.autoplay = true;
  v.preload = 'auto';
  for (const a of ['muted', 'playsinline', 'webkit-playsinline', 'autoplay', 'disablepictureinpicture']) v.setAttribute(a, '');
  v.setAttribute('preload', 'auto');
  hold.after(v);

  let idx = 0;
  let bonusOn = false;
  let swapping = false;
  let playPending = false;
  let lastSwap = 0;

  const stillFor = (id) => (id ? STILL.bonus[id] : STILL.idle[idx]);
  const clipFor = (id) => (id ? BONUS_CLIP[id] : LOOPS[idx]);
  const realClip = () => Number.isFinite(v.duration) && v.duration > 3.2 && v.videoWidth >= 320;

  function paintHold() {
    if (!v.videoWidth || v.readyState < 2 || !realClip()) return false;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cw = Math.max(2, Math.round(wrap.clientWidth * dpr));
    const ch = Math.max(2, Math.round(wrap.clientHeight * dpr));
    if (hold.width !== cw || hold.height !== ch) { hold.width = cw; hold.height = ch; }
    const s = Math.max(cw / v.videoWidth, ch / v.videoHeight);
    const dw = v.videoWidth * s;
    const dh = v.videoHeight * s;
    try { hold.getContext('2d').drawImage(v, (cw - dw) / 2, (ch - dh) / 2, dw, dh); } catch { return false; }
    return true;
  }
  function reveal() {
    v.classList.toggle('front', realClip());
  }
  function play() {
    if (playPending) return;
    playPending = true;
    let attempt;
    try { attempt = v.play(); } catch { playPending = false; pill.hidden = false; return; }
    if (attempt && attempt.then) {
      attempt.then(() => { playPending = false; pill.hidden = true; reveal(); }, () => {
        playPending = false;
        if (realClip() && v.paused) pill.hidden = false;
      });
    } else playPending = false;
  }
  function go(id) {
    const still = stillFor(id);
    poster.src = still;
    v.poster = still;
    if (paintHold()) hold.classList.add('on');
    swapping = true;
    lastSwap = Date.now();
    v.src = clipFor(id);
    play();
  }
  function releaseHold() {
    if (!swapping) return;
    const done = () => { swapping = false; hold.classList.remove('on'); reveal(); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => done());
    setTimeout(done, 180);
  }
  function nextIdle() {
    if (bonusOn || document.hidden) return;
    if (Date.now() - lastSwap < 1200) return;
    idx = (idx + 1) % LOOPS.length;
    go(null);
  }
  v.addEventListener('playing', releaseHold);
  v.addEventListener('loadedmetadata', reveal);
  v.addEventListener('ended', () => {
    if (bonusOn) {
      try { v.currentTime = 0; } catch { /* not seekable */ }
      play();
      return;
    }
    nextIdle();
  });
  pill.addEventListener('click', (e) => { e.stopPropagation(); v.muted = true; play(); });
  box.addEventListener('click', () => { if (v.paused) { v.muted = true; play(); } });
  go(null);
  setTimeout(() => { if (realClip() && (v.paused || v.currentTime < 0.05)) pill.hidden = false; }, 1500);
  const queue = LOOPS.slice(1).concat(Object.values(BONUS_CLIP));
  let warm = 0;
  const preloadNext = () => {
    if (warm >= queue.length) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'fetch';
    link.href = queue[warm++];
    document.head.appendChild(link);
    setTimeout(preloadNext, 400);
  };
  setTimeout(preloadNext, 600);
  setInterval(() => {
    if (realClip() && !v.paused && !v.ended) return;
    nextIdle();
  }, 7500);
  return {
    setBonus(id) {
      bonusOn = Boolean(id);
      go(id || null);
    },
    unlock() { play(); },
    get front() { return v; },
  };
})();

const REEL_POOL = Object.keys(NAME);
function cellHTML(sym) {
  return `<div class="cell${SCATTER.has(sym) ? ' scatter' : ''}" data-sym="${sym}"><img src="${ART[sym]}" alt="${NAME[sym]}" draggable="false"></div>`;
}
function mountGrid(grid) {
  $('#reels').classList.remove('has-win');
  $('#reels').innerHTML = grid.map((col) => `<div class="reel"><div class="strip">${col.map(cellHTML).join('')}</div></div>`).join('');
}
function reelStrips() { return [...document.querySelectorAll('#reels .strip')]; }
function markWins(remove) {
  const cells = new Set(remove);
  const root = $('#reels');
  root.classList.add('has-win');
  root.querySelectorAll('.cell').forEach((el, i) => { if (cells.has(i)) el.classList.add('win'); });
}
function animateReel(index, targetCol, duration) {
  return new Promise((resolve) => {
    const strip = reelStrips()[index];
    const reel = strip.parentElement;
    const cellH = reel.clientHeight / ROWS;
    const fillerCount = Math.max(12, Math.round(duration / 42));
    const prev = [...strip.querySelectorAll('.cell')].slice(0, ROWS).map((el) => el.dataset.sym);
    const filler = Array.from({ length: fillerCount }, () => REEL_POOL[Math.floor(Math.random() * REEL_POOL.length)]);
    const seq = [...targetCol, ...filler, ...(prev.length === ROWS ? prev : targetCol)];
    strip.innerHTML = seq.map(cellHTML).join('');
    const total = (fillerCount + ROWS) * cellH;
    strip.style.transform = `translate3d(0,${-total}px,0)`;
    strip.classList.add('blur');
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      const ease = p < 0.86
        ? (1 - Math.pow(1 - p / 0.86, 2.3)) * 1.03
        : 1.03 - 0.03 * Math.sin(((p - 0.86) / 0.14) * (Math.PI / 2));
      strip.style.transform = `translate3d(0,${(-total * (1 - ease)).toFixed(1)}px,0)`;
      if (p > 0.74) strip.classList.remove('blur');
      if (p < 1) requestAnimationFrame(step);
      else {
        strip.innerHTML = targetCol.map(cellHTML).join('');
        strip.style.transform = '';
        strip.classList.remove('blur');
        reel.classList.add('reel-thud');
        setTimeout(() => reel.classList.remove('reel-thud'), 240);
        sfx('stop');
        if (targetCol.some((sym) => SCATTER.has(sym))) sfx('scatter');
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}
async function spinReels(grid, fast = false) {
  sfx('spin');
  const base = fast ? 380 : 680;
  const gap = fast ? 70 : 150;
  await Promise.all(grid.map((col, i) => animateReel(i, col, base + i * gap)));
  endSpinSound();
}
function tumbleTo(nextGrid, remove, fast = false) {
  const born = Array(COLS).fill(0);
  for (const i of remove) born[Math.floor(i / ROWS)] += 1;
  sfx('tumble');
  return Promise.all(nextGrid.map((col, i) => new Promise((resolve) => {
    const strip = reelStrips()[i];
    const reel = strip.parentElement;
    const cellH = reel.clientHeight / ROWS;
    const n = born[i];
    strip.innerHTML = col.map(cellHTML).join('');
    if (!n) { strip.style.transform = ''; resolve(); return; }
    const start = -n * cellH;
    const dur = fast ? 240 : 420;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const bounce = p > 0.78 ? Math.sin(((p - 0.78) / 0.22) * Math.PI) * cellH * 0.05 * (1 - p) : 0;
      strip.style.transform = `translate3d(0,${(start * (1 - ease) + bounce).toFixed(1)}px,0)`;
      if (p < 1) requestAnimationFrame(step);
      else { strip.style.transform = ''; resolve(); }
    };
    requestAnimationFrame(step);
  })));
}
function setWorkshopBar(label, sub) {
  const bar = $('#workshop-bar');
  if (!label) { bar.hidden = true; bar.innerHTML = ''; return bar; }
  bar.hidden = false;
  bar.style.backgroundImage = `url('${ART.plate}')`;
  bar.innerHTML = `<b>${label}</b><span class="mult-line">${sub || ''}</span>`;
  return bar;
}
function setMsg(text) { $('.msg').textContent = text; }
function setWin(n) { $('.win-n').textContent = fmt(n); }
function syncStake() { $('.stake-n').textContent = fmt(stake()); }
function flash(text) {
  const el = $('#win-flash');
  el.hidden = false;
  $('span', el).textContent = text;
  clearTimeout(flash._t);
  flash._t = setTimeout(() => { el.hidden = true; }, 800);
}
function layer() { return $('#bonus-layer'); }
function stageFrame(id, html) {
  const who = CAST[id];
  return `<div class="stage-scene scene-${id} in">
    <img class="scene-char" src="${SLOT.char[who]}" alt="">
    <div class="scene-fore">${html}</div>
  </div>`;
}
function openLayer(html, hud = false) {
  const el = layer();
  const id = state.sceneId;
  const workshop = id === 'workshop';
  el.className = hud ? 'bonus-layer hud' : `bonus-layer${workshop ? ' workshop-live' : ''}`;
  el.innerHTML = (!hud && id && !workshop) ? stageFrame(id, html) : html;
  el.hidden = false;
  el.querySelectorAll('.hud-card').forEach((card) => { card.style.backgroundImage = `url('${ART.plate}')`; });
}
function marquee(title, sub = '') {
  const uv = $('.cab-video');
  $('.mq-text').textContent = title;
  $('.mq-sub').textContent = sub;
  uv.classList.toggle('mq-on', Boolean(title));
}
async function stageEnter(id) {
  const name = BONUS_LIST.find((b) => b.id === id).name;
  const uv = $('.cab-video');
  video.setBonus(id);
  uv.classList.add('curtain-on', 'cur-closed');
  marquee(name, BONUS_KICK[id]);
  if (!state.bonusTest) await wait(680);
  uv.classList.remove('cur-closed');
  if (!state.bonusTest) await wait(520);
}
function stageExit() {
  const uv = $('.cab-video');
  uv.classList.remove('mq-on', 'curtain-on', 'cur-closed');
}
function closeLayer() { layer().hidden = true; layer().innerHTML = ''; }

function autoClick(sel, ms = 700) {
  if (!(state.bonusTest || state.autoBonus)) return;
  setTimeout(() => { const el = $(sel); if (el) el.click(); }, ms);
}

function adventModel(date, preview) {
  const book = preview ? { opened: {}, sprinkle: '' } : loadBook();
  const season = date.month === 12 && date.day >= 1 && date.day <= 25;
  if (!season) {
    const key = `p-${date.year}-${date.month}-${date.day}`;
    const repeat = Boolean(book.opened[key]);
    const full = adventPrize(12);
    return {
      season: false,
      note: 'Outside December 1 to 25 this is a practice door. The real doors open in December, and Christmas Day pays the most.',
      doors: [],
      practice: { key, pay: repeat ? full * 0.25 : full, label: repeat ? 'Extra practice gift' : 'Practice door' },
    };
  }
  const doors = [];
  for (let d = 1; d <= 25; d++) {
    const key = `${date.year}-12-${d}`;
    const done = Boolean(book.opened[key]);
    let mode = 'locked';
    let pay = 0;
    if (d < date.day) {
      mode = done ? 'opened' : 'missed';
      pay = done ? 0 : adventPrize(d) * 0.5;
    } else if (d === date.day) {
      if (!done) { mode = 'today'; pay = adventPrize(d); }
      else if (book.sprinkle !== key) { mode = 'opened'; pay = adventPrize(d) * 0.25; }
      else { mode = 'opened'; pay = 2; }
    }
    doors.push({ d, key, mode, pay });
  }
  return {
    season: true,
    note: `December ${date.day}. Today's door pays the full gift. A missed day pays half. One smaller extra after that. Christmas Day is the big one.`,
    doors,
  };
}

function adventHTML(model, revealDay = 0) {
  if (!model.season) {
    return `<div class="panel theme-doors"><h3>Advent Calendar</h3><p class="blurb">${model.note}</p>
      <button class="door today pop-in" type="button" data-door="practice">${prop('door-open')}<b>Practice</b><small>${cred(model.practice.pay)}</small></button></div>`;
  }
  const doors = model.doors.map((d) => {
    const open = d.d === revealDay || d.mode === 'opened' && d.pay === 0;
    const cls = d.d === revealDay ? 'today pop-in' : d.mode;
    const sub = d.d === revealDay ? cred(d.pay) : (d.mode === 'locked' ? '' : d.mode === 'missed' ? 'Half' : d.mode === 'today' ? 'Today' : '');
    const dead = d.mode === 'locked' || (d.mode === 'opened' && d.pay === 0);
    return `<button class="door ${cls}" type="button" data-door="${d.d}" ${dead ? 'disabled' : ''}>${prop(open || d.d === revealDay ? 'door-open' : 'door')}<b>${d.d}</b><small>${sub}</small></button>`;
  }).join('');
  return `<div class="panel theme-doors"><h3>Advent Calendar</h3><p class="blurb">${model.note}</p><div class="grid-fill doors">${doors}</div></div>`;
}

function faceOf(t) {
  if (t.kind === 'coal') return `${prop('coal')}<small>Coal</small>`;
  if (t.kind === 'ribbon') return `${prop('ribbon')}<small>Ribbon</small>`;
  if (t.kind === 'pudding') return `${prop('cookie')}<small>${fmt(creditsOf(t.v))}</small>`;
  return `${prop('gift-open')}<small>${fmt(creditsOf(t.v))}</small>`;
}
function presentsHTML(script, shown) {
  const tiles = script.tiles.map((t, i) => {
    if (i >= script.picked.length) return `<button class="gift shut" type="button" disabled>${prop('gift')}</button>`;
    if (i >= shown) return `<button class="gift shut" type="button" data-gift="${i}">${prop('gift')}</button>`;
    return `<button class="gift open pop-in" type="button" disabled>${faceOf(t)}</button>`;
  }).join('');
  return `<div class="panel theme-gifts"><h3>Present Opening</h3><p class="blurb">Tap a present. Two coals end it. A ribbon raises the gifts.</p><div class="grid-fill gifts">${tiles}</div></div>`;
}

function noseHTML(script) {
  const on = new Map(script.cells.map((c) => [c.i, c.bright]));
  const cells = Array.from({ length: 60 }, (_, i) => `<i class="${on.has(i) ? (on.get(i) ? 'bright' : 'on') : ''}"></i>`).join('');
  return `<div class="panel theme-nose"><h3>Rudolph's Nose Glow</h3><div class="grid-fill nose-map">${cells}</div><p class="blurb">${cred(script.total)}</p></div>`;
}

function factoryHTML(script) {
  const names = ['Wood', 'Paint', 'Bow'];
  const rows = script.toys.map((t) => `
    <div class="toy ${t.perfect ? 'pop-in' : ''}">${prop('toy')}<span class="pips">${t.stations.map((ok, n) => `<i class="${ok ? 'on' : ''}" title="${names[n]}"></i>`).join('')}</span><span>${t.perfect ? 'Perfect' : `${t.done} of 3`}<br>${cred(t.pay)}</span></div>`).join('');
  return `<div class="panel theme-factory"><h3>Elves' Toy Factory</h3><p class="blurb">Wood, paint, then a bow. Three lights make a perfect toy.</p><div class="bench">${rows}</div></div>`;
}

function listHTML() {
  return `<div class="panel theme-list"><h3>Naughty or Nice</h3>
    <div class="choices">
      <button class="choice nice" type="button" data-list="nice"><b>Nice</b><small>A steady gift</small></button>
      <button class="choice naughty" type="button" data-list="naughty"><b>Naughty</b><small>Coal or a sack</small></button>
    </div></div>`;
}

function cookiesHTML(script) {
  const cells = script.tray.map(() => `<div class="cookie pop-in">${prop('cookie')}</div>`).join('');
  return `<div class="panel theme-cookies"><h3>Mrs. Claus' Cookies</h3><div class="grid-fill cookies">${cells}</div><p class="blurb">${cred(script.total)}</p></div>`;
}

function globeHTML(cells, note) {
  const bits = cells.map((v) => `<div class="bauble${v ? ' lit pop-in' : ''}">${v ? `${prop('bauble')}<small>${fmt(Math.max(1, creditsOf(v)))}</small>` : ''}</div>`).join('');
  return `<div class="panel theme-globe"><h3>Snow Globe Hold</h3><div class="dome"><div class="glass"><div class="grid-fill baubles">${bits}</div></div><div class="stand"></div></div><p class="blurb">${note}</p></div>`;
}

function sleighHTML(script) {
  const houses = script.houses.map((h) => {
    const tag = h.kind === 'gift' ? fmt(creditsOf(h.pay)) : (h.kind === 'chimney' ? `x${h.mult}` : 'Dark');
    const pic = h.kind === 'chimney' ? prop('lantern') : prop('house');
    return `<div class="house ${h.kind}">${pic}<small>${tag}</small></div>`;
  }).join('');
  return `<div class="panel theme-sleigh"><h3>Sleigh Ride</h3><div class="grid-fill houses">${houses}</div><p class="blurb">${cred(script.total)}</p></div>`;
}

function wheelHTML(script) {
  const turn = script.index * -45 - 22;
  const labels = script.slices.map((pay, i) => {
    const ang = i * 45 - 70;
    return `<b style="--a:${ang}deg">${fmt(creditsOf(pay))}</b>`;
  }).join('');
  return `<div class="panel theme-wheel"><h3>Carol Wheel</h3><p class="blurb win-line">${cred(script.total)}</p><span class="slice-labels" hidden>${labels}</span></div>`;
}

function workshopHTML(label, sub) {
  return `<div class="hud-card"><b>${label}</b><span class="mult-line">${sub}</span></div>`;
}

async function finish(mult, host) {
  host = host || layer().querySelector('.panel, .hud-card');
  if (host && !host.querySelector('.collect')) {
    const btn = document.createElement('button');
    btn.className = 'collect';
    btn.type = 'button';
    btn.textContent = `Collect ${cred(mult)}`;
    host.appendChild(btn);
    autoClick('.collect', 450);
    await new Promise((resolve) => btn.addEventListener('click', () => resolve(), { once: true }));
  }
  return mult;
}

async function runBonus(b) {
  state.inBonus = true;
  state.sceneId = b.id;
  const preview = state.bonusTest || state.previewCalendar;
  await stageEnter(b.id);
  sfx('bonus');
  try {
    if (b.id === 'advent') return await runAdvent(preview);
    if (b.id === 'list') return await runList();
    if (b.id === 'presents') return await runPresents(b);
    if (b.id === 'nose') { openLayer(noseHTML(b)); return await finish(b.total); }
    if (b.id === 'factory') { openLayer(factoryHTML(b)); return await finish(b.total); }
    if (b.id === 'cookies') { openLayer(cookiesHTML(b)); return await finish(b.total); }
    if (b.id === 'sleigh') { openLayer(sleighHTML(b)); return await finish(b.total); }
    if (b.id === 'wheel') { openLayer(wheelHTML(b)); return await finish(b.total); }
    if (b.id === 'globe') return await runGlobe(b);
    if (b.id === 'workshop') return await runWorkshop(b);
    return b.total || 0;
  } finally {
    closeLayer();
    setWorkshopBar(null);
    endBonusSound();
    stageExit();
    video.setBonus(null);
    state.sceneId = null;
    state.inBonus = false;
  }
}

async function runAdvent(preview) {
  const date = preview ? { year: 2026, month: 12, day: 25 } : clock();
  const model = adventModel(date, preview);
  openLayer(adventHTML(model, preview && model.season ? 25 : 0));
  autoClick(preview ? '[data-door="25"]' : '[data-door="practice"], .door.today, .door.missed', 600);
  const pay = await new Promise((resolve) => {
    layer().addEventListener('click', (e) => {
      const btn = e.target.closest('[data-door]');
      if (!btn || btn.disabled) return;
      if (btn.dataset.door === 'practice') {
      if (!preview) {
        const book = loadBook();
        book.opened[model.practice.key] = true;
        saveBook(book);
      }
      resolve(model.practice.pay);
      return;
    }
    const door = model.doors.find((d) => String(d.d) === btn.dataset.door);
    if (!door || door.pay <= 0) return;
    if (!preview) {
      const book = loadBook();
      if (door.mode === 'today' || door.mode === 'missed') book.opened[door.key] = true;
      else book.sprinkle = door.key;
      saveBook(book);
    }
    resolve(door.pay);
    });
  });
  flash(cred(pay));
  return pay;
}

async function runList() {
  openLayer(listHTML());
  autoClick('[data-list="nice"]', 600);
  const choice = await new Promise((resolve) => {
    layer().addEventListener('click', (e) => {
      const btn = e.target.closest('[data-list]');
      if (btn) resolve(btn.dataset.list);
    });
  });
  const result = scriptList(choice, Math.random);
  openLayer(`<div class="panel"><h3>${result.choice === 'nice' ? 'Nice list' : (result.coal ? 'A lump of coal' : 'A big sack')}</h3><p class="blurb">${cred(result.total)}</p></div>`);
  return finish(result.total);
}

async function runPresents(script) {
  let shown = 0;
  const step = async () => {
    openLayer(presentsHTML(script, shown));
    if (shown >= script.picked.length) return;
    autoClick('[data-gift]', 350);
    await new Promise((resolve) => {
      const btn = $('[data-gift]');
      if (!btn) { resolve(); return; }
      btn.addEventListener('click', () => resolve(), { once: true });
    });
    shown += 1;
    await step();
  };
  await step();
  return finish(script.total);
}

async function runGlobe(script) {
  const snaps = script.snaps.length > 4
    ? [script.snaps[0], script.snaps[Math.floor(script.snaps.length / 2)], script.snaps[script.snaps.length - 1]]
    : script.snaps;
  for (let i = 0; i < snaps.length; i++) {
    openLayer(globeHTML(snaps[i], i === snaps.length - 1 ? `Filled ${script.filled} of 15. ${script.full ? 'The globe is full.' : 'Respins ended.'} ${cred(script.total)}` : 'Baubles lock. Three respins, and a new one resets the count.'));
    await wait(state.bonusTest ? 280 : 500);
  }
  return finish(script.total);
}

async function runWorkshop(script) {
  const fast = state.bonusTest;
  for (let i = 0; i < script.rounds.length; i++) {
    const round = script.rounds[i];
    setWorkshopBar(`Free fall ${i + 1} of ${script.spins}`, `Multiplier x${round.multStart}`);
    await spinReels(round.grid, fast);
    for (const step of round.steps) {
      markWins(step.remove);
      sfx(step.pay >= 8 ? 'big' : 'win');
      await wait(fast ? 160 : 380);
      await tumbleTo(step.next, step.remove, fast);
      $('#reels').classList.remove('has-win');
    }
  }
  const bar = setWorkshopBar('Workshop total', cred(script.total));
  return finish(script.total, bar);
}

let shownWin = 0;
async function spin(forced) {
  if (state.busy) return;
  if (!bank.take(stake())) {
    toast('Not enough credits. Open your vault to withdraw or collect a refill.');
    state.bonusTest = false;
    syncTest();
    autoSpin.stop();
    return;
  }
  state.busy = true;
  state.autoBonus = state.bonusTest || autoSpin.running;
  $('.spin-seal').disabled = true;
  const rand = Math.random;
  const grid = forced || makeGrid('base', rand);
  const fast = state.bonusTest;
  await spinReels(grid, fast);
  const preview = state.bonusTest;
  const date = preview ? { year: 2026, month: 12, day: 25 } : clock();
  const repeat = !preview && date.month === 12 && loadBook().opened[`${date.year}-12-${date.day}`];
  const result = playFromGrid(grid, rand, { date, repeat: Boolean(repeat) });
  let won = 0;
  for (const step of result.steps) {
    markWins(step.remove);
    const part = Math.round(step.pay * stake());
    won += part;
    flash(`+${fmt(part)} credits`);
    sfx(step.pay >= 8 ? 'big' : 'win');
    await wait(fast ? 180 : 460);
    await tumbleTo(step.next, step.remove, fast);
    $('#reels').classList.remove('has-win');
  }
  if (result.base > 0) setMsg(`Cluster win ${fmt(Math.round(result.base * stake()))} credits`);
  for (const b of result.bonuses) {
    autoSpin.pause();
    setMsg(BONUS_LIST.find((x) => x.id === b.id).name);
    const mult = await runBonus(b);
    const part = Math.round(mult * stake());
    won += part;
    flash(cred(mult));
  }
  if (won > 0) bank.add(won);
  shownWin = won;
  setWin(won);
  if (!result.bonuses.length && result.base <= 0) setMsg('No cluster that time. Five matching symbols need to touch.');
  state.busy = false;
  $('.spin-seal').disabled = false;
  autoSpin.afterBaseSpin(won > 0);
  autoTest.afterSpin();
}

function pressSpin() {
  if (state.busy) return;
  const forced = takeForced();
  spin(forced);
}
function takeForced() {
  if (state.forceBonus) {
    const id = state.forceBonus;
    state.forceBonus = null;
    return forceGrid(id);
  }
  if (state.bonusTest) {
    const id = BONUS_LIST[state.bonusIdx % BONUS_LIST.length].id;
    state.bonusIdx = (state.bonusIdx + 1) % BONUS_LIST.length;
    return forceGrid(id);
  }
  return null;
}

const autoSpin = createAutoSpin({
  canSpin: () => !state.busy && !state.inBonus,
  spin: () => { if (!state.busy) pressSpin(); },
  getCredits: () => bank.get(),
  totalBet: stake,
  toast,
});

const autoTestBtn = document.getElementById('auto-test-btn');
function syncTest() {
  autoTestBtn.classList.toggle('active', state.bonusTest);
  autoTestBtn.setAttribute('aria-pressed', String(state.bonusTest));
  autoTestBtn.textContent = state.bonusTest ? 'Stop Test' : 'Auto Test';
}
const autoTest = (() => {
  let timer = 0;
  return {
    afterSpin() {
      clearTimeout(timer);
      if (!state.bonusTest) return;
      timer = setTimeout(() => { if (state.bonusTest && !state.busy) pressSpin(); }, 700);
    },
    stop() { clearTimeout(timer); },
  };
})();
function toggleBonusTestMode(force) {
  state.bonusTest = typeof force === 'boolean' ? force : !state.bonusTest;
  syncTest();
  if (state.bonusTest) {
    if (autoSpin.running) autoSpin.stop();
    state.bonusIdx = 0;
    state.autoBonus = true;
    toast('Auto Test plays all 10 bonuses, then starts again.');
    if (!state.busy) setTimeout(() => { if (state.bonusTest && !state.busy) pressSpin(); }, 300);
  } else {
    state.autoBonus = false;
    autoTest.stop();
    toast('Auto Test off.');
  }
}
autoTestBtn.addEventListener('click', (e) => { e.stopPropagation(); sfx('click'); toggleBonusTestMode(); });

function startChosenBonus(id) {
  if (state.busy) { toast('Wait for this spin to finish, then pick a bonus.'); return; }
  if (autoSpin.running) autoSpin.stop();
  if (state.bonusTest) toggleBonusTestMode(false);
  state.forceBonus = id;
  state.autoBonus = false;
  pressSpin();
}

const pickSlot = document.getElementById('pick-bonus-slot');
if (pickSlot) pickSlot.outerHTML = pickBonusHTML(BONUS_LIST);
document.querySelectorAll('.pill-btn, .plaque-btn, .auto-spin-btn, .auto-spin-stop, .credits').forEach((el) => {
  el.style.backgroundImage = `url('${ART.plaque}')`;
});
document.querySelector('#mute-btn').style.backgroundImage = `url('${ART.spin}')`;
initPlayMenus();
document.querySelector('.top-tools')?.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  handlePlayAct(el.dataset.act, el, { startBonus: startChosenBonus, autoSpin, sfx });
});

function paytableHTML() {
  const order = ['star', 'santa', 'rudolph', 'mrs', 'elf', 'cookie', 'wreath', 'candle', 'stocking', 'bell', 'tree', 'flake', 'bauble', 'holly', 'cane'];
  const rows = order.map((id) => `<div class="pt-row"><img src="${ART[id]}" alt=""><span>${NAME[id]}</span>${[5, 8, 12, 16, 20].map((n) => `<b>${fmt(Math.round(payFor(id, n) * 10))}</b>`).join('')}</div>`).join('');
  const bonuses = BONUS_LIST.map((b) => `<li><b>${b.name}.</b> ${BONUS_KICK[b.id]}.</li>`).join('');
  return `<div class="pt-drawer-inner">
    <h3>Christmas Extravaganza</h3>
    <p>Play credits only. They have no cash value. A stake buys one spin of the 6 by 6 board. Five or more of the same symbol touching by the sides pay, then fall away so more can drop. The gold star joins one group. Diagonals do not count. Numbers below are about the credits you get on a 10 credit stake.</p>
    <div class="pt-head"><span></span><span>Symbol</span><b>5</b><b>8</b><b>12</b><b>16</b><b>20+</b></div>
    ${rows}
    <p>The ten bonuses stay inside the chimney. In December, the Advent door for today's date unlocks, missed days pay half, and December 25 pays the Christmas Day prize. Outside December you get one practice door. A door you already opened pays a smaller extra. Add <code>?date=2026-12-25</code> to try a December day.</p>
    <ul>${bonuses}</ul>
  </div>`;
}
function toggleDrawer(force) {
  const el = $('#pt-drawer');
  const open = typeof force === 'boolean' ? force : el.hidden;
  el.hidden = !open;
  if (open && !el.innerHTML) el.innerHTML = paytableHTML();
  $('.drawer-handle').setAttribute('aria-expanded', String(open));
}
document.getElementById('top-pt-btn').addEventListener('click', () => toggleDrawer());

root.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  if (act === 'spin') pressSpin();
  if (act === 'drawer') toggleDrawer();
  if (handlePlayAct(act, e.target.closest('[data-act]'), { startBonus: startChosenBonus, autoSpin, sfx })) return;
  if ((act === 'minus' || act === 'plus') && !state.busy && !autoSpin.running) {
    state.betIdx = Math.max(0, Math.min(BETS.length - 1, state.betIdx + (act === 'plus' ? 1 : -1)));
    sfx('click');
    syncStake();
  }
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space') {
    const tag = document.activeElement?.tagName;
    if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
    e.preventDefault();
    pressSpin();
  }
});

function showShot(id) {
  state.previewCalendar = true;
  state.sceneId = id === 'idle' ? null : id;
  if (id !== 'idle') {
    video.setBonus(id);
    marquee(BONUS_LIST.find((b) => b.id === id).name, BONUS_KICK[id]);
    $('.cab-video').classList.add('curtain-on');
  }
  if (id === 'idle') {
    window.__shotReady = true;
    return;
  }
  video.setBonus(id);
  const rand = mulberry32(40);
  if (id === 'advent') {
    openLayer(adventHTML(adventModel({ year: 2026, month: 12, day: 25 }, true), 25));
  } else   if (id === 'presents') openLayer(presentsHTML(scriptPresents(rand), 4));
  else if (id === 'nose') openLayer(noseHTML(scriptNose(rand)));
  else if (id === 'list') openLayer(listHTML());
  else if (id === 'workshop') {
    mountGrid(makeGrid('free', rand));
    setWorkshopBar('Free fall 2 of 6', 'Multiplier x3');
  } else {
    const result = playFromGrid(forceGrid(id), rand, { date: { year: 2026, month: 12, day: 25 } });
    const b = result.bonuses.find((x) => x.id === id) || result.bonuses[0];
    if (id === 'factory') openLayer(factoryHTML(b));
    else if (id === 'cookies') openLayer(cookiesHTML(b));
    else if (id === 'globe') openLayer(globeHTML(b.cells, `Filled ${b.filled} of 15. ${cred(b.total)}`));
    else if (id === 'sleigh') openLayer(sleighHTML(b));
    else if (id === 'wheel') openLayer(wheelHTML(b));
  }
  window.__shotReady = true;
}

mountGrid(shot ? quietGrid() : makeGrid('base', mulberry32(8)));
syncStake();

window.__christmas = { BONUS_LIST, forceGrid, startChosenBonus, state, spin, toggleBonusTestMode };
window.__christmasMath = null;

if (shot) showShot(shot);
else window.__shotReady = true;
