// Ghostbusters: Who Ya Gonna Call? (3x5, 10-Payline) Slot Math Engine.
// Regular symbols: Ecto-1, Stay Puft, Slimer, Firehouse HQ, Proton Pack, P.K.E. Meter (+ Golden No-Ghost Wild)
// Full-column expanding sticky Ghostbusters: Peter (x3), Ray (x2), Egon (x2), Winston (x2)
// Scatters: Ghost Trap (3x5 Hold & Spin), Plasma Orb (Stay Puft 7-Frame Boss Battle), Gozer Portal (Free Spins)

export const COLS = 5;
export const ROWS = 3;

export const LINES = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 2],
];

export const LINE_COLORS = [
  '#2dff7a', '#ffae00', '#38e8ff', '#ff3352', '#c96bff',
  '#ffe866', '#00f5d4', '#ff7b29', '#a8ff3e', '#ff4fa8',
];

export const BUSTER_SYMS = ['peter', 'ray', 'egon', 'winston'];
export const BUSTER_MULT = { peter: 3, ray: 2, egon: 2, winston: 2 };
export const SCATTERS = ['gozer', 'trap', 'orb'];

export const PAY = {
  wild:      { 2: 2, 3: 13, 4: 40, 5: 130 },
  ecto1:     { 2: 2, 3: 8,  4: 24, 5: 75  },
  staypuft:  { 2: 1, 3: 5,  4: 14, 5: 42  },
  slimer:    {       3: 4,  4: 10, 5: 30  },
  firehouse: {       3: 3,  4: 8,  5: 20  },
  proton:    {       3: 2,  4: 6,  5: 15  },
  pke:       {       3: 2,  4: 5,  5: 12  },
};

export const REGULAR_SYMS = ['ecto1', 'staypuft', 'slimer', 'firehouse', 'proton', 'pke'];

const BASE_WEIGHTS = [
  { wild: 1.5, ecto1: 6.5, staypuft: 10.0, slimer: 12.5, firehouse: 14.5, proton: 16.5, pke: 18.0, gozer: 2.5, trap: 2.6, orb: 2.7 },
  { wild: 1.6, peter: 0.42, ray: 0.42, ecto1: 6.5, staypuft: 10.0, slimer: 12.5, firehouse: 14.5, proton: 16.5, pke: 18.0, gozer: 2.5, trap: 2.6, orb: 2.7 },
  { wild: 1.7, peter: 0.36, ray: 0.34, egon: 0.34, winston: 0.34, ecto1: 6.5, staypuft: 10.0, slimer: 12.5, firehouse: 14.5, proton: 16.5, pke: 18.0, gozer: 2.5, trap: 2.6, orb: 2.7 },
  { wild: 1.6, egon: 0.42, winston: 0.42, ecto1: 6.5, staypuft: 10.0, slimer: 12.5, firehouse: 14.5, proton: 16.5, pke: 18.0, gozer: 2.5, trap: 2.6, orb: 2.7 },
  { wild: 1.5, winston: 0.32, ecto1: 6.5, staypuft: 10.0, slimer: 12.5, firehouse: 14.5, proton: 16.5, pke: 18.0, gozer: 2.4, trap: 2.5, orb: 2.6 },
];

const FREE_WEIGHTS = BASE_WEIGHTS.map((w, col) => {
  const out = { ...w, gozer: 0.5, trap: 0, orb: 0 };
  if (col >= 1 && col <= 3) {
    out.wild = (out.wild || 0) * 1.1;
    if (out.peter) out.peter *= 1.15;
    if (out.ray) out.ray *= 1.1;
    if (out.egon) out.egon *= 1.1;
    if (out.winston) out.winston *= 1.1;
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
  return 'pke';
}

export function spinGrid(mode = 'base', rng = Math.random) {
  const table = mode === 'free' ? FREE_WEIGHTS : BASE_WEIGHTS;
  const grid = [];
  for (let c = 0; c < COLS; c++) {
    const col = [];
    let hasScatter = false;
    let hasBuster = false;
    for (let r = 0; r < ROWS; r++) {
      let sym = pickWeighted(table[c], rng);
      if (SCATTERS.includes(sym)) {
        if (hasScatter) sym = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else hasScatter = true;
      }
      if (BUSTER_SYMS.includes(sym)) {
        if (hasBuster) sym = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else hasBuster = true;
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
      if (BUSTER_SYMS.includes(s)) {
        newly[c] = { buster: s, mult: BUSTER_MULT[s] || 2 };
        break;
      }
    }
  }
  return newly;
}

export function isWildCell(sym, col, expandedCols) {
  return sym === 'wild' || BUSTER_SYMS.includes(sym) || Boolean(expandedCols && expandedCols[col]);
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

  let gozers = 0, traps = 0, orbs = 0;
  for (let c = 0; c < COLS; c++) {
    if (expandedCols[c]) continue;
    for (let r = 0; r < ROWS; r++) {
      const s = grid[c][r];
      if (s === 'gozer') gozers++;
      else if (s === 'trap') traps++;
      else if (s === 'orb') orbs++;
    }
  }

  const freeSpins = gozers >= 5 ? 15 : gozers === 4 ? 12 : gozers === 3 ? 8 : 0;
  const trapBonus = traps >= 3;
  const bossBonus = orbs >= 3;

  return { wins, linePay, gozers, traps, orbs, freeSpins, trapBonus, bossBonus };
}

// Ghost Trap 3x5 Hold & Spin (15 slots): 3 respins resetting on every landed orb.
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

export function simulateTrapHoldAndSpin(initialOrbs = 3, rng = Math.random) {
  const totalSlots = COLS * ROWS;
  let locked = Math.min(totalSlots, Math.max(3, initialOrbs));
  let sumMult = 0;
  for (let i = 0; i < locked; i++) sumMult += pickOrbMult(rng);
  let respins = 3;
  while (respins > 0 && locked < totalSlots) {
    let landed = 0;
    const empty = totalSlots - locked;
    for (let i = 0; i < empty; i++) {
      if (rng() < 0.082) {
        landed++; locked++; sumMult += pickOrbMult(rng);
        if (locked >= totalSlots) break;
      }
    }
    if (landed > 0) respins = 3;
    else respins--;
  }
  const grand = locked >= totalSlots;
  return { locked, sumMult: sumMult + (grand ? 100 : 0), grand };
}

// Stay Puft Boss Battle total-bet multiplier distribution (average ~10.2x)
const BOSS_TIERS = [
  { mult: 6,  w: 24 },
  { mult: 8,  w: 28 },
  { mult: 12, w: 24 },
  { mult: 18, w: 15 },
  { mult: 25, w: 7  },
  { mult: 40, w: 2  },
];

export function rollBossMult(rng = Math.random) {
  let tot = 0;
  for (const b of BOSS_TIERS) tot += b.w;
  let r = rng() * tot;
  for (const b of BOSS_TIERS) { r -= b.w; if (r <= 0) return b.mult; }
  return 8;
}
