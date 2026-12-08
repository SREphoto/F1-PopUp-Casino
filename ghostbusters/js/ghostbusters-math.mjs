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

// ======================================================================================
// BONUS 2 · Ghost Trap Hold & Spin (3+ Ghost Traps). Runs on the reels themselves.
// 15 slots, 3 respins that reset whenever a new plasma orb lands. The live game and this
// simulation share trapRespin(), so the board you see uses the same odds as the RTP test.
// Orb values are multiples of the TOTAL bet. MINI / MAJOR orbs are labelled jackpots, a full
// board adds the GRAND.
// ======================================================================================
export const TRAP_RESPINS = 3;
export const TRAP_LAND_P = 0.055;
export const GRAND_MULT = 100;
export const ORB_VALUES = [
  { mult: 1, w: 36 },
  { mult: 2, w: 28 },
  { mult: 3, w: 18 },
  { mult: 5, w: 11 },
  { mult: 10, w: 5, tag: 'MINI' },
  { mult: 25, w: 2, tag: 'MAJOR' },
];

export function trapOrb(rng = Math.random) {
  let tot = 0;
  for (const o of ORB_VALUES) tot += o.w;
  let r = rng() * tot;
  for (const o of ORB_VALUES) { r -= o.w; if (r <= 0) return { mult: o.mult, tag: o.tag || '' }; }
  return { mult: 1, tag: '' };
}
export function pickOrbMult(rng = Math.random) { return trapOrb(rng).mult; }

// Seeds the 15-slot board from the triggering grid (row-major index r * COLS + c).
export function trapStartCells(grid, rng = Math.random) {
  const cells = Array.from({ length: COLS * ROWS }, () => null);
  let n = 0;
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (grid[c][r] === 'trap') { cells[r * COLS + c] = trapOrb(rng); n++; }
    }
  }
  while (n < 3) {
    const i = Math.floor(rng() * cells.length);
    if (!cells[i]) { cells[i] = trapOrb(rng); n++; }
  }
  return cells;
}

// One respin: every empty slot has TRAP_LAND_P to catch a new orb. Mutates cells, returns landed indexes.
export function trapRespin(cells, rng = Math.random) {
  const landed = [];
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i] && rng() < TRAP_LAND_P) { cells[i] = trapOrb(rng); landed.push(i); }
  }
  return landed;
}

export function trapTotal(cells) {
  const sum = cells.reduce((a, c) => a + (c ? c.mult : 0), 0);
  const grand = cells.every(Boolean);
  return { sumMult: sum + (grand ? GRAND_MULT : 0), grand, locked: cells.filter(Boolean).length };
}

export function simulateTrapHoldAndSpin(grid, rng = Math.random) {
  const cells = trapStartCells(grid, rng);
  let respins = TRAP_RESPINS;
  while (respins > 0 && cells.some((c) => !c)) {
    const landed = trapRespin(cells, rng);
    respins = landed.length ? TRAP_RESPINS : respins - 1;
  }
  return trapTotal(cells);
}

// ======================================================================================
// BONUS 1 · Stay Puft Showdown (3+ Plasma Orbs).
// Reel-spinning boss battle against the Stay Puft Marshmallow Man:
// - Starts with BOSS_START_SPINS free spins (up to BOSS_SPIN_CAP with +1 SPIN symbols).
// - Special symbols introduced on the bonus reels:
//     px2   -> Persistent x2 Proton Wild (locks on its cell for all remaining spins)
//     px3   -> Persistent x3 Proton Wild (locks on its cell for all remaining spins)
//     px4   -> Persistent x4 Proton Wild (locks on its cell for all remaining spins)
//     plus1 -> +1 Extra Spin (adds 1 free spin up to BOSS_SPIN_CAP)
// - Every persistent wild acts as Wild on paylines and multiplies any line win using it
//   by x2, x3 or x4 (combined up to x12), plus blasts Stay Puft on the upper screen!
// ======================================================================================
export const BOSS_START_SPINS = 5;
export const BOSS_SPIN_CAP = 15;
export const BOSS_LINE_SCALE = 0.46;
export const BOSS_BLAST_SCALE = 0.45;
export const BOSS_SPECIALS = ['px2', 'px3', 'px4', 'plus1'];
export const BOSS_PERSIST_MULT = { px2: 2, px3: 3, px4: 4 };

const BOSS_REGULAR = { ecto1: 6.5, staypuft: 10.0, slimer: 12.5, firehouse: 14.5, proton: 16.5, pke: 18.0 };
const BOSS_SPECIAL_W = {
  px2:   [0.55, 1.35, 1.45, 1.35, 0.55],
  px3:   [0.25, 0.72, 0.82, 0.72, 0.25],
  px4:   [0.10, 0.34, 0.42, 0.34, 0.10],
  plus1: [1.85, 1.85, 1.85, 1.85, 1.85],
};
export const BOSS_WEIGHTS = Array.from({ length: COLS }, (_, c) => {
  const w = { ...BOSS_REGULAR };
  for (const k of BOSS_SPECIALS) if (BOSS_SPECIAL_W[k][c] > 0) w[k] = BOSS_SPECIAL_W[k][c];
  return w;
});

export const bossCellKey = (c, r) => c * ROWS + r;

/**
 * Spin one Stay Puft Showdown 3x5 grid.
 * `locked` is a Map of bossCellKey(c,r) -> { sym: 'px2'|'px3'|'px4', mult: 2|3|4 }.
 * Locked cells persist in place for the rest of the bonus.
 */
export function spinBossGrid(locked = new Map(), rng = Math.random) {
  const grid = [];
  const newPersistent = [];
  let plus1 = 0;
  let newLockedCount = locked.size;
  for (let c = 0; c < COLS; c++) {
    const col = [];
    let hasPlus = false;
    let hasPersist = false;
    for (let r = 0; r < ROWS; r++) {
      const key = bossCellKey(c, r);
      const existing = locked.get(key);
      if (existing) {
        col.push(existing.sym);
        continue;
      }
      let s = pickWeighted(BOSS_WEIGHTS[c], rng);
      if (s === 'plus1') {
        if (hasPlus) s = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else hasPlus = true;
      } else if (BOSS_PERSIST_MULT[s]) {
        if (hasPersist || newLockedCount >= 9) s = REGULAR_SYMS[Math.floor(rng() * REGULAR_SYMS.length)];
        else {
          hasPersist = true;
          newLockedCount++;
          newPersistent.push({ key, c, r, sym: s, mult: BOSS_PERSIST_MULT[s] });
        }
      }
      if (s === 'plus1') plus1++;
      col.push(s);
    }
    grid.push(col);
  }
  return { grid, newPersistent, plus1 };
}

/**
 * Evaluate 10 paylines on a Stay Puft Showdown grid with persistent x2/x3/x4 wilds.
 * Each persistent wild on a winning payline multiplies that line's payout by its x2/x3/x4
 * value (combined up to x12).
 */
export function evaluateBoss(grid, locked = new Map()) {
  const wins = [];
  let linePay = 0;
  const isWild = (s) => s === 'wild' || Boolean(BOSS_PERSIST_MULT[s]);

  for (let li = 0; li < LINES.length; li++) {
    const path = LINES[li];
    const syms = path.map((r, c) => {
      const ex = locked.get(bossCellKey(c, r));
      return ex ? ex.sym : grid[c][r];
    });

    let wildN = 0;
    for (let c = 0; c < COLS; c++) {
      if (isWild(syms[c])) wildN++;
      else break;
    }
    const pureWildPay = PAY.wild[wildN] || 0;

    let target = null;
    for (let c = 0; c < COLS; c++) {
      const s = syms[c];
      if (s === 'plus1') break;
      if (!isWild(s)) { target = s; break; }
    }

    let bestSym = null, bestN = 0, bestBase = 0;
    if (target && PAY[target]) {
      let n = 0;
      for (let c = 0; c < COLS; c++) {
        const s = syms[c];
        if (s === target || isWild(s)) n++;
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
        const r = path[c];
        const ex = locked.get(bossCellKey(c, r));
        const m = ex ? ex.mult : (BOSS_PERSIST_MULT[syms[c]] || 1);
        if (m > 1) mult *= m;
      }
      mult = Math.min(12, mult);
      const pay = bestBase * mult;
      linePay += pay;
      wins.push({ line: li, sym: bestSym, n: bestN, pay, mult });
    }
  }
  return { wins, linePay };
}

/**
 * Simulate a full Stay Puft Showdown bonus round.
 * Returns total win in multiples of TOTAL bet, plus stats.
 */
export function simulateBossBonus(rng = Math.random) {
  const locked = new Map();
  let left = BOSS_START_SPINS;
  let total = BOSS_START_SPINS;
  let played = 0;
  let lineMultTotal = 0;
  let blastMultTotal = 0;
  let nPlus = 0;
  while (left > 0) {
    left--;
    played++;
    const sp = spinBossGrid(locked, rng);
    for (const p of sp.newPersistent) {
      locked.set(p.key, { sym: p.sym, mult: p.mult });
      // Landing a persistent x2/x3/x4 blasts Stay Puft for an instant BOSS_BLAST_SCALE * mult total bet
      blastMultTotal += BOSS_BLAST_SCALE * p.mult;
    }
    for (let i = 0; i < sp.plus1; i++) {
      if (total < BOSS_SPIN_CAP) { left++; total++; nPlus++; }
    }
    const ev = evaluateBoss(sp.grid, locked);
    lineMultTotal += (ev.linePay / LINES.length) * BOSS_LINE_SCALE;
  }
  return {
    totalMult: lineMultTotal + blastMultTotal,
    lineMult: lineMultTotal,
    blastMult: blastMultTotal,
    spins: played,
    persistentCount: locked.size,
    plus1: nPlus,
  };
}

// Keep legacy helpers exported so existing imports never break
const BOSS_TIERS = [
  { mult: 6,  w: 24 },
  { mult: 8,  w: 28 },
  { mult: 12, w: 24 },
  { mult: 18, w: 15 },
  { mult: 25, w: 7  },
  { mult: 40, w: 2  },
];
export const BOSS_SHOTS = 4;
export function rollBossMult(rng = Math.random) {
  let tot = 0;
  for (const b of BOSS_TIERS) tot += b.w;
  let r = rng() * tot;
  for (const b of BOSS_TIERS) { r -= b.w; if (r <= 0) return b.mult; }
  return 8;
}
export function bossShots(finalMult, rng = Math.random) {
  const w = [0.6 + rng() * 0.6, 0.6 + rng() * 0.6, 0.6 + rng() * 0.6];
  const lead = finalMult * 0.55;
  const sw = w.reduce((a, b) => a + b, 0);
  const shots = w.map((x) => Math.round((lead * x) / sw * 2) / 2);
  const used = shots.reduce((a, b) => a + b, 0);
  shots.push(Math.round((finalMult - used) * 2) / 2);
  return shots;
}

// ======================================================================================
// BONUS 4 · Containment Breach (tube meter). Wild symbols and Ghostbusters that land in the
// base game add charge to the 3 containment tubes. When all 3 are full the unit breaches:
// a match-3 pick on 12 canisters. The first ghost found 3 times pays its prize.
// ======================================================================================
export const TUBE_SEG = 8;
export const METER_CAP = TUBE_SEG * 3;
export const BREACH_GHOSTS = [
  { id: 'electro', name: 'Volt Ghost',      mult: 2,  w: 50 },
  { id: 'taxi',    name: 'Cabbie Ghost',    mult: 3,  w: 28 },
  { id: 'library', name: 'Librarian Ghost', mult: 6,  w: 15 },
  { id: 'slimer',  name: 'Green Glutton',   mult: 15, w: 7  },
];

export function meterCharges(grid) {
  let n = 0;
  for (const col of grid) for (const s of col) if (s === 'wild' || BUSTER_SYMS.includes(s)) n++;
  return n;
}

// Adds charge; returns how many breaches fired (0 or 1, overflow carries).
export function applyMeter(meter, charges) {
  meter.charge += charges;
  let fires = 0;
  if (meter.charge >= METER_CAP) { fires = 1; meter.charge = Math.min(METER_CAP - 1, meter.charge - METER_CAP); }
  return fires;
}

function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Builds a reveal order: the winner's third copy is the last pick, every other ghost shows at most 2.
export function breachPlan(rng = Math.random) {
  let tot = 0;
  for (const g of BREACH_GHOSTS) tot += g.w;
  let r = rng() * tot, win = BREACH_GHOSTS[0];
  for (const g of BREACH_GHOSTS) { r -= g.w; if (r <= 0) { win = g; break; } }
  const before = [win.id, win.id];
  const rest = [win.id];
  for (const g of BREACH_GHOSTS) {
    if (g.id === win.id) continue;
    const k = Math.floor(rng() * 3); // 0..2 shown before the win
    for (let i = 0; i < 3; i++) (i < k ? before : rest).push(g.id);
  }
  const picks = [...shuffle(before, rng), win.id];
  return { winner: win, picks, leftovers: shuffle(rest.slice(1), rng), mult: win.mult };
}
