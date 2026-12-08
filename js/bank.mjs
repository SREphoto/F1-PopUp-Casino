// Shared play-money bank for the lobby and every machine.
// Pocket stays on f1casino.credits.v1 so existing balances carry over.
// There is no real money, no shop, and no dollar signs.

export const POCKET_KEY = 'f1casino.credits.v1';
export const VAULT_KEY = 'f1casino.vault.v1';
export const PIGGY_KEY = 'f1casino.piggy.v1';
export const META_KEY = 'f1casino.vaultMeta.v1';
export const JACKPOT_KEY = 'f1casino.jackpot.v1';
export const START = 5000;
export const PIGGY_CUT = 0.02;
export const HOUR_MS = 60 * 60 * 1000;
export const MERCY_MS = 4 * 60 * 60 * 1000;
export const JACKPOT_START = 8754321;

export const LEVELS = [
  { name: 'Iron', cap: 500, daily: 400, hourly: 120, xp: 0 },
  { name: 'Steel', cap: 1000, daily: 600, hourly: 180, xp: 2000 },
  { name: 'Bronze', cap: 2500, daily: 900, hourly: 260, xp: 8000 },
  { name: 'Silver', cap: 5000, daily: 1400, hourly: 400, xp: 20000 },
  { name: 'Gold', cap: 10000, daily: 2200, hourly: 600, xp: 50000 },
  { name: 'Crown', cap: 25000, daily: 3500, hourly: 900, xp: 100000 },
];

export const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');

function writeNum(key, v) {
  try { localStorage.setItem(key, String(Math.max(0, Math.floor(v)))); } catch { /* private mode */ }
}

function todayStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayStamp() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function defaultMeta() {
  return { streak: 0, lastDaily: '', lastHourly: 0, levelXp: 0, lastMercy: 0 };
}

function loadMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return defaultMeta();
    return { ...defaultMeta(), ...JSON.parse(raw) };
  } catch {
    return defaultMeta();
  }
}

function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* private mode */ }
}

function loadPocket() {
  try {
    const raw = localStorage.getItem(POCKET_KEY);
    if (raw == null || raw === '') return START;
    const v = Number(raw);
    return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : START;
  } catch {
    return START;
  }
}

function loadStored(key, fallback = 0) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null || raw === '') return fallback;
    const v = Number(raw);
    return Number.isFinite(v) ? Math.max(0, Math.floor(v)) : fallback;
  } catch {
    return fallback;
  }
}

const pocketListeners = new Set();
const vaultListeners = new Set();
const stateListeners = new Set();

let pocket = loadPocket();
let vaultBal = loadStored(VAULT_KEY, 0);
let piggyBal = loadStored(PIGGY_KEY, 0);
let meta = loadMeta();

function notifyPocket() { pocketListeners.forEach((fn) => { try { fn(pocket); } catch { /* ignore */ } }); notifyState(); }
function notifyVault() { vaultListeners.forEach((fn) => { try { fn(vaultBal); } catch { /* ignore */ } }); notifyState(); }
function notifyState() { const s = getState(); stateListeners.forEach((fn) => { try { fn(s); } catch { /* ignore */ } }); }

export function currentLevel() {
  let lvl = LEVELS[0];
  for (const L of LEVELS) if (meta.levelXp >= L.xp) lvl = L;
  return lvl;
}

export function levelIndex() {
  return LEVELS.findIndex((L) => L.name === currentLevel().name);
}

function addXp(n) {
  meta.levelXp = Math.max(0, Math.floor(meta.levelXp + Math.max(0, n)));
  saveMeta();
}

function fillPiggy(n) {
  const cap = currentLevel().cap;
  const next = Math.min(cap, piggyBal + Math.max(0, Math.floor(n)));
  if (next === piggyBal) return;
  piggyBal = next;
  writeNum(PIGGY_KEY, piggyBal);
  notifyState();
}

export const bank = {
  get: () => pocket,
  set(v) {
    pocket = Math.max(0, Math.floor(v));
    writeNum(POCKET_KEY, pocket);
    notifyPocket();
  },
  add(v) { this.set(pocket + v); },
  take(v) {
    const amt = Math.max(0, Math.floor(v));
    if (amt > pocket) return false;
    this.set(pocket - amt);
    if (amt > 0) fillPiggy(Math.max(1, Math.floor(amt * PIGGY_CUT)));
    return true;
  },
  onChange(fn) { pocketListeners.add(fn); return () => pocketListeners.delete(fn); },
};

export const vaultBox = {
  get: () => vaultBal,
  deposit(n) {
    const amt = Math.max(0, Math.floor(n));
    if (amt <= 0 || amt > pocket) return false;
    pocket -= amt;
    writeNum(POCKET_KEY, pocket);
    vaultBal += amt;
    writeNum(VAULT_KEY, vaultBal);
    notifyPocket();
    notifyVault();
    return true;
  },
  withdraw(n) {
    const amt = Math.max(0, Math.floor(n));
    if (amt <= 0 || amt > vaultBal) return false;
    vaultBal -= amt;
    writeNum(VAULT_KEY, vaultBal);
    pocket += amt;
    writeNum(POCKET_KEY, pocket);
    notifyVault();
    notifyPocket();
    return true;
  },
  onChange(fn) { vaultListeners.add(fn); return () => vaultListeners.delete(fn); },
};

export const piggy = {
  get: () => piggyBal,
  cap: () => currentLevel().cap,
  isFull: () => piggyBal > 0 && piggyBal >= currentLevel().cap,
  breakOpen() {
    const amt = piggyBal;
    if (amt <= 0) return 0;
    piggyBal = 0;
    writeNum(PIGGY_KEY, 0);
    bank.add(amt);
    addXp(amt);
    notifyState();
    return amt;
  },
};

export function nextStreakIfCollect() {
  if (meta.lastDaily === todayStamp()) return meta.streak || 1;
  if (meta.lastDaily === yesterdayStamp()) return Math.min(7, (meta.streak || 0) + 1);
  return 1;
}

export function canCollectDaily() {
  return meta.lastDaily !== todayStamp();
}

export function dailyAmountFor(day) {
  const d = Math.min(7, Math.max(1, day));
  return Math.round(currentLevel().daily * (1 + (d - 1) / 6));
}

export function collectDaily() {
  if (!canCollectDaily()) return 0;
  const streak = nextStreakIfCollect();
  const amount = dailyAmountFor(streak);
  meta.streak = streak;
  meta.lastDaily = todayStamp();
  saveMeta();
  bank.add(amount);
  addXp(amount);
  notifyState();
  return amount;
}

export function canCollectHourly() {
  if (!meta.lastHourly) return true;
  return Date.now() >= meta.lastHourly + HOUR_MS;
}

export function hourlyRemainingMs() {
  if (!meta.lastHourly) return 0;
  return Math.max(0, meta.lastHourly + HOUR_MS - Date.now());
}

export function collectHourly() {
  if (!canCollectHourly()) return 0;
  const amount = currentLevel().hourly;
  meta.lastHourly = Date.now();
  saveMeta();
  bank.add(amount);
  addXp(amount);
  notifyState();
  return amount;
}

export function canMercy() {
  if (pocket > 0) return false;
  if (!meta.lastMercy) return true;
  return Date.now() >= meta.lastMercy + MERCY_MS;
}

export function mercyRefill() {
  if (!canMercy()) return 0;
  bank.set(START);
  meta.lastMercy = Date.now();
  saveMeta();
  notifyState();
  return START;
}

export function isReady() {
  return canCollectDaily() || canCollectHourly() || piggy.isFull();
}

export function getState() {
  const level = currentLevel();
  const idx = levelIndex();
  const streakNow = canCollectDaily() ? nextStreakIfCollect() : (meta.streak || 0);
  return {
    pocket,
    vault: vaultBal,
    piggy: piggyBal,
    piggyCap: level.cap,
    piggyFull: piggy.isFull(),
    streak: meta.streak || 0,
    nextStreak: streakNow,
    lastDaily: meta.lastDaily,
    canDaily: canCollectDaily(),
    dailyAmount: dailyAmountFor(streakNow || 1),
    canHourly: canCollectHourly(),
    hourlyAmount: level.hourly,
    hourlyRemainingMs: hourlyRemainingMs(),
    level,
    levelIndex: idx,
    levelXp: meta.levelXp,
    nextLevel: LEVELS[idx + 1] || null,
    canMercy: canMercy(),
    ready: isReady(),
  };
}

export function onState(fn) {
  stateListeners.add(fn);
  return () => stateListeners.delete(fn);
}

export function getJackpot() {
  return loadStored(JACKPOT_KEY, JACKPOT_START);
}

export function bumpJackpot(by) {
  const next = getJackpot() + Math.max(1, Math.floor(by || 1));
  writeNum(JACKPOT_KEY, next);
  return next;
}
