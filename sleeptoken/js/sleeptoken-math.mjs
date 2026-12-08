// Sleep Token: Take Me Back to Eden (3x5, 10-Payline) Slot Math Engine.
// Regular symbols: Vessel Bike, Vessel Mic, Eden Angel, The Reaper, Vessel Moth, Jerry the Flamingo (+ Crimson Seal Wild)
// Full-column expanding sticky band wilds: Vessel (x3), II (x2), III (x2), IV (x2)
// Scatters: Eden Portal (Free Spins), Blood Eclipse (3x5 Hold & Spin), Ritual Chest (Pick-a-Box Curtain Bonus)
// Verified full-game RTP ~96.04% (24M spins): lines 67.19%, Eden FS 10.87%, Hold & Spin 12.16%, Curtain Bonus 5.82%.

export const COLS = 5;
export const ROWS = 3;

export const LINES = [
  [1, 1, 1, 1, 1], // 1: center straight
  [0, 0, 0, 0, 0], // 2: top straight
  [2, 2, 2, 2, 2], // 3: bottom straight
  [0, 1, 2, 1, 0], // 4: V
  [2, 1, 0, 1, 2], // 5: inverted V
  [0, 0, 1, 0, 0], // 6: top dip
  [2, 2, 1, 2, 2], // 7: bottom peak
  [1, 0, 0, 0, 1], // 8: arch up
  [1, 2, 2, 2, 1], // 9: arch down
  [0, 1, 1, 1, 2], // 10: diagonal step
];

export const LINE_COLORS = [
  '#e61c3a', '#f5c84c', '#38e8ff', '#20e38c', '#c988ff',
  '#ff6b4a', '#ffe88a', '#ff4d8d', '#7ee8fa', '#e0aaff',
];

export const CHAR_SYMS = ['vessel', 'ii', 'iii', 'iv'];
export const CHAR_MULT = { vessel: 3, ii: 2, iii: 2, iv: 2 };
export const SCATTERS = ['portal', 'eclipse', 'chest'];

// Payout multipliers per line bet (3x5, 10 paylines)
export const PAY = {
  wild:   { 2: 2, 3: 14, 4: 44, 5: 140 },
  bike:   { 2: 2, 3: 9,  4: 26, 5: 80  },
  mic:    { 2: 1, 3: 5,  4: 15, 5: 45  },
  angel:  {       3: 4,  4: 11, 5: 32  },
  reaper: {       3: 3,  4: 8,  5: 22  },
  vmoth:  {       3: 2,  4: 6,  5: 16  },
  jerry:  {       3: 2,  4: 5,  5: 12  },
};

export const REGULAR_SYMS = ['bike', 'mic', 'angel', 'reaper', 'vmoth', 'jerry'];

// Ritual Chest raised 2.8 -> 4.0 (reel 5: 2.7 -> 3.9) and Jerry lowered 18.0 -> 16.2 so the
// Curtain Bonus lands ~1 in 72.8 spins (was ~1 in 198 for the old Summoning Wheel).
export const BASE_WEIGHTS = [
  { wild: 1.5, bike: 6.5, mic: 10.0, angel: 12.5, reaper: 14.5, vmoth: 16.5, jerry: 16.2, portal: 2.5, eclipse: 2.6, chest: 4.0 },
  { wild: 1.6, vessel: 0.42, ii: 0.42, bike: 6.5, mic: 10.0, angel: 12.5, reaper: 14.5, vmoth: 16.5, jerry: 16.2, portal: 2.5, eclipse: 2.6, chest: 4.0 },
  { wild: 1.7, vessel: 0.36, ii: 0.34, iii: 0.34, iv: 0.34, bike: 6.5, mic: 10.0, angel: 12.5, reaper: 14.5, vmoth: 16.5, jerry: 16.2, portal: 2.5, eclipse: 2.6, chest: 4.0 },
  { wild: 1.6, iii: 0.42, iv: 0.42, bike: 6.5, mic: 10.0, angel: 12.5, reaper: 14.5, vmoth: 16.5, jerry: 16.2, portal: 2.5, eclipse: 2.6, chest: 4.0 },
  { wild: 1.5, iv: 0.32, bike: 6.5, mic: 10.0, angel: 12.5, reaper: 14.5, vmoth: 16.5, jerry: 16.2, portal: 2.4, eclipse: 2.5, chest: 3.9 },
];

const FREE_WEIGHTS = BASE_WEIGHTS.map((w, col) => {
  const out = { ...w, portal: 0.5, eclipse: 0, chest: 0 };
  if (col >= 1 && col <= 3) {
    out.wild = (out.wild || 0) * 1.1;
    if (out.vessel) out.vessel *= 1.15;
    if (out.ii) out.ii *= 1.1;
    if (out.iii) out.iii *= 1.1;
    if (out.iv) out.iv *= 1.1;
  }
  return out;
});

function pickWeighted(weights, rng) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let r = rng() * total;
  for (const k in weights) {
    r -= weights[k];
    if (r <= 0) return k;
  }
  return 'jerry';
}

export function spinGrid(mode = 'base', rng = Math.random) {
  const table = mode === 'free' ? FREE_WEIGHTS : BASE_WEIGHTS;
  const grid = [];
  for (let c = 0; c < COLS; c++) {
    const col = [];
    let hasScatter = false;
    let hasChar = false;
    for (let r = 0; r < ROWS; r++) {
      let sym = pickWeighted(table[c], rng);
      if (SCATTERS.includes(sym)) {
        if (hasScatter) sym = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else hasScatter = true;
      }
      if (CHAR_SYMS.includes(sym)) {
        if (hasChar) sym = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else hasChar = true;
      }
      col.push(sym);
    }
    grid.push(col);
  }
  return grid;
}

export function detectNewExpansions(grid, lockedCols = {}) {
  const newly = {};
  for (let c = 0; c < COLS; c++) {
    if (lockedCols[c]) continue;
    for (let r = 0; r < ROWS; r++) {
      const s = grid[c][r];
      if (CHAR_SYMS.includes(s)) {
        newly[c] = { char: s, mult: CHAR_MULT[s] || 2 };
        break;
      }
    }
  }
  return newly;
}

export function isWildCell(sym, col, expandedCols) {
  return sym === 'wild' || CHAR_SYMS.includes(sym) || Boolean(expandedCols && expandedCols[col]);
}

export function evaluate(grid, expandedCols = {}) {
  const wins = [];
  let linePay = 0;

  for (let li = 0; li < LINES.length; li++) {
    const path = LINES[li];
    const syms = path.map((r, c) => (expandedCols[c] ? 'wild' : grid[c][r]));

    let wildN = 0;
    for (let c = 0; c < COLS; c++) {
      if (isWildCell(syms[c], c, expandedCols)) wildN++;
      else break;
    }
    const pureWildPay = PAY.wild[wildN] || 0;

    let target = null;
    for (let c = 0; c < COLS; c++) {
      const s = syms[c];
      if (SCATTERS.includes(s)) break;
      if (!isWildCell(s, c, expandedCols)) { target = s; break; }
    }

    let bestSym = null, bestN = 0, bestBase = 0;
    if (target && PAY[target]) {
      let n = 0;
      for (let c = 0; c < COLS; c++) {
        const s = syms[c];
        if (s === target || isWildCell(s, c, expandedCols)) n++;
        else break;
      }
      const p = PAY[target][n] || 0;
      if (p > bestBase) { bestSym = target; bestN = n; bestBase = p; }
    }
    if (pureWildPay > bestBase) {
      bestSym = 'wild'; bestN = wildN; bestBase = pureWildPay;
    }

    if (bestBase > 0) {
      let mult = 1;
      for (let c = 0; c < bestN; c++) {
        if (expandedCols[c]) mult *= expandedCols[c].mult || 2;
      }
      mult = Math.min(8, mult);
      const pay = bestBase * mult;
      linePay += pay;
      wins.push({ line: li, sym: bestSym, n: bestN, pay, mult });
    }
  }

  let portals = 0, eclipses = 0, chests = 0;
  for (let c = 0; c < COLS; c++) {
    if (expandedCols[c]) continue;
    for (let r = 0; r < ROWS; r++) {
      const s = grid[c][r];
      if (s === 'portal') portals++;
      else if (s === 'eclipse') eclipses++;
      else if (s === 'chest') chests++;
    }
  }

  const freeSpins = portals >= 5 ? 15 : portals === 4 ? 12 : portals === 3 ? 8 : 0;
  const eclipseBonus = eclipses >= 3;
  const chestBonus = chests >= 3;

  return { wins, linePay, portals, eclipses, chests, freeSpins, eclipseBonus, chestBonus };
}

const ORB_VALUES = [
  { mult: 1, w: 36 },
  { mult: 2, w: 28 },
  { mult: 3, w: 18 },
  { mult: 5, w: 11 },
  { mult: 10, w: 5 },
  { mult: 25, w: 2 },
];

export function pickOrbMult(rng = Math.random) {
  let tot = 0;
  for (const o of ORB_VALUES) tot += o.w;
  let r = rng() * tot;
  for (const o of ORB_VALUES) { r -= o.w; if (r <= 0) return o.mult; }
  return 1;
}

// Chance that each empty cell lands a new Eclipse Orb on a Hold & Spin respin (shared by UI + sim).
export const HS_LAND_P = 0.082;
export const HS_GRAND_MULT = 100;

export function simulateHoldAndSpin(initialOrbs = 3, rng = Math.random) {
  const totalSlots = COLS * ROWS;
  let locked = Math.min(totalSlots, Math.max(3, initialOrbs));
  let sumMult = 0;
  for (let i = 0; i < locked; i++) sumMult += pickOrbMult(rng);
  let respins = 3;
  while (respins > 0 && locked < totalSlots) {
    let landed = 0;
    const empty = totalSlots - locked;
    for (let i = 0; i < empty; i++) {
      if (rng() < HS_LAND_P) {
        landed++;
        locked++;
        sumMult += pickOrbMult(rng);
        if (locked >= totalSlots) break;
      }
    }
    if (landed > 0) respins = 3;
    else respins--;
  }
  const grand = locked >= totalSlots;
  return { locked, sumMult: sumMult + (grand ? HS_GRAND_MULT : 0), grand };
}

// ---------------------------------------------------------------------------
// Pick-a-Box Velvet Curtain Bonus (3+ Ritual Chests) — replaces the Summoning Wheel.
// 5 hidden boxes hold a shuffled [x2, x2, x3, x4, x5] curtain multiplier; a parody band is
// picked uniformly. 4 starting free spins (cap 20 total) on dedicated bonus reels.
// ---------------------------------------------------------------------------
export const CURTAIN_BOXES = [2, 2, 3, 4, 5];
export const CURTAIN_START_SPINS = 4;
export const CURTAIN_SPIN_CAP = 20;
export const CURTAIN_LINE_SCALE = 1 / 3;

export const CURTAIN_BANDS = {
  sheep_smokin:        { name: "Sheep Smokin'",       sticky: 'flip_lighter', bwild: 'sheep_face',   plus1: 'no_smoking', coin: 'shears' },
  street_polka:        { name: 'Street Polka',        sticky: 'accordion',    bwild: 'polka_face',   plus1: 'beer_stein', coin: 'tuba' },
  sleep_and_broke_man: { name: 'Sleep & Broke Man',   sticky: 'couch',        bwild: 'slacker_face', plus1: 'tip_bucket', coin: 'acoustic_guitar' },
  sleepy_tolkien:      { name: 'Sleepy J.R. Tolkien', sticky: 'wizard',       bwild: 'hobbit',       plus1: 'elf',        coin: 'gollum' },
};
export const CURTAIN_BAND_KEYS = Object.keys(CURTAIN_BANDS);

// Special bonus symbol ids on the curtain reels.
export const CURTAIN_SPECIALS = ['sticky', 'bwild', 'plus1', 'coin'];

const CURTAIN_REGULAR = { bike: 6.5, mic: 10.0, angel: 12.5, reaper: 14.5, vmoth: 16.5, jerry: 18.0 };
const CURTAIN_SPECIAL_W = {
  sticky: [0, 1.8, 1.8, 1.8, 0],      // Persistent Wild: reels 2-4, locks its cell for the rest of the bonus
  bwild:  [0, 1.3, 1.3, 1.3, 1.3],    // Band Wild: reels 2-5, wild for that spin only
  plus1:  [2.6, 2.6, 2.6, 2.6, 2.6],  // +1 Free Spin: max 1 per reel
  coin:   [1.1, 1.1, 1.1, 1.1, 1.1],  // Cash Coin: max 1 per reel
};
export const CURTAIN_WEIGHTS = Array.from({ length: COLS }, (_, c) => {
  const w = { ...CURTAIN_REGULAR };
  for (const k of CURTAIN_SPECIALS) if (CURTAIN_SPECIAL_W[k][c] > 0) w[k] = CURTAIN_SPECIAL_W[k][c];
  return w;
});

// Cash Coin values in multiples of TOTAL bet (mean 0.32x), multiplied by the curtain multiplier.
export const COIN_VALUES = [
  { v: 0.1, w: 40 },
  { v: 0.2, w: 30 },
  { v: 0.5, w: 20 },
  { v: 1.0, w: 8 },
  { v: 2.0, w: 2 },
];

export function pickCoinValue(rng = Math.random) {
  let tot = 0;
  for (const o of COIN_VALUES) tot += o.w;
  let r = rng() * tot;
  for (const o of COIN_VALUES) { r -= o.w; if (r <= 0) return o.v; }
  return COIN_VALUES[0].v;
}

/** Shuffle the 5 boxes and pick the parody band for this Curtain Bonus. */
export function setupCurtainBonus(rng = Math.random) {
  const boxes = CURTAIN_BOXES.slice();
  for (let i = boxes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [boxes[i], boxes[j]] = [boxes[j], boxes[i]];
  }
  const band = CURTAIN_BAND_KEYS[Math.floor(rng() * CURTAIN_BAND_KEYS.length)];
  return { boxes, band };
}

const cellKey = (c, r) => c * ROWS + r;

/**
 * Spin one Curtain Bonus grid. `locked` is a Set of cellKey(c, r) Persistent Wild cells that
 * never re-roll. Returns { grid, coins: {cellKey: value}, newSticky: [keys], plus1, bwilds }.
 * Locked cells come back as 'sticky'.
 */
export function spinCurtainGrid(locked = new Set(), rng = Math.random) {
  const grid = [];
  const coins = {};
  const newSticky = [];
  let plus1 = 0, bwilds = 0;
  for (let c = 0; c < COLS; c++) {
    const col = [];
    let hasPlus = false, hasCoin = false;
    for (let r = 0; r < ROWS; r++) {
      const key = cellKey(c, r);
      if (locked.has(key)) { col.push('sticky'); continue; }
      let s = pickWeighted(CURTAIN_WEIGHTS[c], rng);
      if (s === 'plus1') {
        if (hasPlus) s = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else hasPlus = true;
      } else if (s === 'coin') {
        if (hasCoin) s = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else hasCoin = true;
      }
      if (s === 'sticky') newSticky.push(key);
      else if (s === 'bwild') bwilds++;
      else if (s === 'plus1') plus1++;
      else if (s === 'coin') coins[key] = pickCoinValue(rng);
      col.push(s);
    }
    grid.push(col);
  }
  return { grid, coins, newSticky, plus1, bwilds };
}

/** Paylines for a curtain grid: Persistent + Band Wilds act as Wild; +1 / Coin pay nothing on lines. */
export function evaluateCurtain(grid) {
  const g = grid.map((col) => col.map((s) => (s === 'sticky' || s === 'bwild' ? 'wild' : s)));
  const res = evaluate(g, {});
  return { wins: res.wins, linePay: res.linePay };
}

/**
 * Full Curtain Bonus simulation. Returns wins in multiples of TOTAL bet (after curtain mult).
 */
export function simulateCurtainBonus(mult, rng = Math.random) {
  const locked = new Set();
  let left = CURTAIN_START_SPINS, total = CURTAIN_START_SPINS, played = 0;
  let lineWin = 0, coinWin = 0, nSticky = 0, nWild = 0, nPlus = 0, nCoin = 0, live = 0;
  while (left > 0) {
    left--; played++;
    const sp = spinCurtainGrid(locked, rng);
    for (const k of sp.newSticky) locked.add(k);
    const coinKeys = Object.keys(sp.coins);
    if (sp.newSticky.length + sp.bwilds + sp.plus1 + coinKeys.length > 0) live++;
    nSticky += sp.newSticky.length; nWild += sp.bwilds; nPlus += sp.plus1; nCoin += coinKeys.length;
    for (let i = 0; i < sp.plus1; i++) {
      if (total < CURTAIN_SPIN_CAP) { left++; total++; }
    }
    for (const k of coinKeys) coinWin += sp.coins[k];
    lineWin += (evaluateCurtain(sp.grid).linePay / LINES.length) * CURTAIN_LINE_SCALE;
  }
  return {
    win: (lineWin + coinWin) * mult, line: lineWin * mult, coin: coinWin * mult,
    spins: played, sticky: nSticky, wilds: nWild, plus1: nPlus, coins: nCoin, live,
  };
}
