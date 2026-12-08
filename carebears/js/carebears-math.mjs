// Care Bears: Care-a-Lot Cloud Kingdom slot math.
// Calibrated to 38%–43% hit frequency and 95%–97.5% RTP per the slot-machine skill.

export const LINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1],
];

// 6 consolidated regular paying symbols + Wild (pays 2..5)
export const PAY = {
  shake:       { 3: 5, 4: 13, 5: 36 },
  goodluck:    { 3: 6, 4: 18, 5: 50 },
  funshine:    { 3: 8, 4: 22, 5: 65 },
  grumpy:      { 3: 11, 4: 34, 5: 95 },
  cheer:       { 2: 2, 3: 18, 4: 55, 5: 160 },
  tenderheart: { 2: 2, 3: 34, 4: 105, 5: 340 },
  wild:        { 2: 4, 3: 70, 4: 240, 5: 650 },
};

const ROW = (wild, castle, car, star, heart) => ({
  shake: 12.0, goodluck: 8.8, funshine: 7.5, grumpy: 6.0, cheer: 4.2, tenderheart: 2.8,
  wild, castle, car, star, heart,
});
export const WILD_MID = 0.5;
export const FREE_WILD = 0.15;
const BASE_ROW = ROW(1.85, 1.02, 1.12, 1.20, 0.55);

export const WEIGHTS = {
  // Rainbow Heart Wilds on reels 2–4 expand into full-column Stomach-Power Bears, so they are rarer there.
  base: [
    { ...BASE_ROW, wild: 1.05 },
    { ...BASE_ROW, wild: WILD_MID },
    { ...BASE_ROW, wild: WILD_MID },
    { ...BASE_ROW, wild: WILD_MID },
    { ...BASE_ROW },
  ],
  free: [0, 1, 2, 3, 4].map(() => ({ ...BASE_ROW, car: 0, star: 0, wild: FREE_WILD })),
  bonus: [0, 1, 2, 3, 4].map(() => ({ ...BASE_ROW, castle: 0, car: 0, star: 0, heart: 0 })),
};

export const SPECIALS = new Set(['castle', 'car', 'star', 'heart']);
export const FREE_SPINS = { 3: 8, 4: 12, 5: 15 };
export const FREE_RETRIGGER = 5;
export const FREE_MULT = 2;
export const STAR_SPINS = 10;
// Wishing Star Belly-Power Sticky Spins: 5 pickable bears, each with its own lock rate / volatility.
export const PICKS = { goodluck: 0.07, funshine: 0.06, grumpy: 0.052, cheer: 0.042, tenderheart: 0.032 };
export const PICK_LABELS = {
  goodluck: 'Clover beam: locks often, frequent wins',
  funshine: 'Sunburst beam: balanced sunny pace',
  grumpy: 'Cloud-heart sparks: steady storm',
  cheer: 'Rainbow beam: bold volatility',
  tenderheart: 'Ruby heart beam: huge full-screen wins',
};
export const PICK_BEAMS = {
  tenderheart: { color: '#ff3352', beam: 'Ruby Heart Beam' },
  cheer: { color: '#ff6ec7', beam: 'Rainbow Beam' },
  grumpy: { color: '#44a8ff', beam: 'Cloud-Heart Sparks' },
  funshine: { color: '#ffd93d', beam: 'Sunburst Beam' },
  goodluck: { color: '#2bff8c', beam: 'Clover Beam' },
};
export const BONUS_CAP = 5000;
export const METER_CAP = 60;
export const METER_BANK = 0.5;
export const METER_FULL_MULT = 2;
export const BETS = [1, 2, 3, 5, 10, 20, 25, 50, 100];
export const NLINES = LINES.length;

export function isScatter(sym) { return SPECIALS.has(sym); }

export function pick(reel, mode, rand = Math.random, picked = null) {
  const w = { ...WEIGHTS[mode][reel] };
  if (mode === 'bonus' && picked) w[picked] = 0;
  const keys = Object.keys(w);
  let total = 0;
  for (const k of keys) total += w[k];
  let r = rand() * total;
  for (const k of keys) { r -= w[k]; if (r <= 0) return k; }
  return keys[0];
}

export function column(reel, mode, rand = Math.random, picked = null) {
  const col = [];
  while (col.length < 3) {
    const s = pick(reel, mode, rand, picked);
    if (isScatter(s) && col.includes(s)) continue;
    col.push(s);
  }
  return col;
}

export function grid(mode, rand = Math.random, picked = null) {
  return [0, 1, 2, 3, 4].map((reel) => column(reel, mode, rand, picked));
}

export function evaluate(g) {
  const wins = [];
  let lineBets = 0;
  LINES.forEach((line, li) => {
    const syms = line.map((row, i) => g[i][row]);
    const lead = syms.find((s) => s !== 'wild') || 'wild';
    let n = 0;
    for (const s of syms) {
      if (isScatter(s)) break;
      if (s === lead || s === 'wild') n++;
      else break;
    }
    let wn = 0;
    for (const s of syms) { if (s === 'wild') wn++; else break; }
    const leadPay = (!isScatter(lead) && PAY[lead]?.[n]) || 0;
    const wildPay = PAY.wild[wn] || 0;
    const best = wildPay > leadPay ? { sym: 'wild', n: wn, pay: wildPay } : { sym: lead, n, pay: leadPay };
    if (best.pay > 0) {
      wins.push({ line: li, ...best });
      lineBets += best.pay;
    }
  });
  const flat = g.flat();
  const count = (k) => flat.filter((s) => s === k).length;
  return {
    wins,
    lineBets,
    totalBets: lineBets / NLINES,
    castle: count('castle'),
    car: count('car'),
    star: count('star'),
    heart: count('heart'),
  };
}

export function starOrder(g) {
  const reels = [];
  g.forEach((col, i) => { if (col.includes('star')) reels.push(i); });
  const color = {};
  reels.forEach((ri, idx) => { color[ri] = idx === 0 ? 'red' : idx === 1 ? 'yellow' : 'green'; });
  const second = reels[1];
  const tease = reels.length >= 2 && second < 4;
  return { reels, color, teaseFrom: tease ? second : null, bonus: reels.length >= 3 };
}

export function scatterTeaseFrom(g, sym) {
  const reels = [];
  g.forEach((col, i) => { if (col.includes(sym)) reels.push(i); });
  const second = reels[1];
  return reels.length >= 2 && second < 4 ? second : null;
}

// ---------- Heart Meters -> Care Heart Overdrive Hold & Spin trigger ----------
// Returns how many times the meters overflowed (each overflow launches a Hold & Spin round).
export function applyMeter(state, hearts) {
  let fills = 0;
  for (let i = 0; i < hearts; i++) {
    state.charge += 1;
    if (state.charge >= METER_CAP) { fills++; state.charge = 0; }
  }
  return fills;
}

// ---------- Expanding full-column Stomach-Power Bear Wilds ----------
export const EXPAND_REELS = [1, 2, 3];          // reels 2, 3, 4
export const SURGE_P = 0.03;                   // random "Stomach Power Surge!" base trigger
export const FREE_TWO_P = 0.3;              // chance the belly beams strike two reels
export const FREE_BIG_P = 0.2;                 // "big spin" — beams may hit any reel 1–5
export const COL_BEARS = ['tenderheart', 'cheer', 'grumpy', 'funshine'];

export function expandGrid(g, cols) {
  return g.map((col, i) => (cols.includes(i) ? ['wild', 'wild', 'wild'] : col.slice()));
}
// Base game: a Rainbow Heart Wild on reels 2–4 expands; otherwise a rare random surge.
export function baseExpandCols(g, rand = Math.random) {
  const cols = EXPAND_REELS.filter((i) => g[i].includes('wild'));
  if (cols.length) return { cols, surge: false };
  if (rand() < SURGE_P) {
    const clean = EXPAND_REELS.filter((i) => !g[i].some((s) => SPECIALS.has(s)));
    if (clean.length) return { cols: [clean[Math.floor(rand() * clean.length)]], surge: true };
  }
  return { cols: [], surge: false };
}
// Free spins: belly beams strike 1–2 reels every spin.
export function freeExpandCols(rand = Math.random) {
  const big = rand() < FREE_BIG_P;
  const pool = big ? [0, 1, 2, 3, 4] : EXPAND_REELS.slice();
  const n = rand() < FREE_TWO_P ? 2 : 1;
  const cols = [];
  while (cols.length < n) {
    const c = pool[Math.floor(rand() * pool.length)];
    if (!cols.includes(c)) cols.push(c);
  }
  return cols.sort((a, b) => a - b);
}

// ---------- Care Heart Overdrive Hold & Spin ----------
export const HS_RESPINS = 3;
export const HS_LAND_P = 0.035;               // chance each empty slot lands a Care Heart per respin
export const HS_CREDITS = [[2, 44], [3, 26], [5, 14], [8, 7], [10, 4], [15, 2]]; // × total bet
export const JACKPOTS = { MINI: 25, MINOR: 50, MAJOR: 150, GRAND: 500 };      // × line bet
const JP_W = [['MINI', 2.2], ['MINOR', 0.8], ['MAJOR', 0.18]];
// Prize in units of TOTAL bet (line bet = total / NLINES).
export function heartPrize(rand = Math.random) {
  const totalW = HS_CREDITS.reduce((a, [, w]) => a + w, 0) + JP_W.reduce((a, [, w]) => a + w, 0);
  let r = rand() * totalW;
  for (const [name, w] of JP_W) { r -= w; if (r <= 0) return { kind: 'jp', name, x: JACKPOTS[name], v: JACKPOTS[name] / NLINES }; }
  for (const [x, w] of HS_CREDITS) { r -= w; if (r <= 0) return { kind: 'credit', x, v: x }; }
  return { kind: 'credit', x: 2, v: 2 };
}
export function playHoldSpin(rand = Math.random) {
  const cells = Array(15).fill(null);
  const start = 4 + (rand() < 0.5 ? 1 : 0);
  const free = () => cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  for (let k = 0; k < start; k++) { const f = free(); cells[f[Math.floor(rand() * f.length)]] = heartPrize(rand); }
  let respins = HS_RESPINS, spins = 0;
  while (respins > 0 && free().length) {
    spins++;
    let landed = 0;
    for (const i of free()) if (rand() < HS_LAND_P) { cells[i] = heartPrize(rand); landed++; }
    respins = landed ? HS_RESPINS : respins - 1;
  }
  const full = free().length === 0;
  let total = cells.reduce((a, c) => a + (c ? c.v : 0), 0);
  if (full) total += JACKPOTS.GRAND / NLINES;
  return { totalBets: total, filled: cells.filter(Boolean).length, full, spins };
}

// ---------- Care Bear Stare Rainbow Charge (pick bonus) ----------
// 8 bears: 4 hide credit prizes, 4 hide +1 Rainbow Prism multiplier steps (×1 -> ×5). Pick 5, or stop early at ×5;
// the round never ends on an empty credit pot (it keeps going until a credit bear is found).
export const CHARGE_CREDITS = [1, 2, 2, 3];   // × total bet
export const CHARGE_PICKS = 5;
export const CHARGE_MAX_MULT = 5;
export function chargeTiles(rand = Math.random) {
  const tiles = [...CHARGE_CREDITS.map((v) => ({ kind: 'credit', v })), ...[0, 1, 2, 3].map(() => ({ kind: 'mult', v: 1 }))];
  for (let i = tiles.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; }
  return tiles;
}
export function scoreCharge(picked) {
  let credits = 0, mult = 1;
  for (const t of picked) { if (t.kind === 'credit') credits += t.v; else mult = Math.min(CHARGE_MAX_MULT, mult + 1); }
  return { credits, mult, totalBets: credits * mult };
}
export function playCharge(rand = Math.random) {
  const tiles = chargeTiles(rand);
  const picked = [];
  for (const t of tiles) {
    picked.push(t);
    const s = scoreCharge(picked);
    if ((picked.length >= CHARGE_PICKS || s.mult >= CHARGE_MAX_MULT) && s.credits > 0) break;
  }
  return scoreCharge(picked).totalBets;
}

export function playFree(start, rand = Math.random) {
  let rem = start;
  let totalBets = 0;
  let hearts = 0;
  while (rem > 0) {
    const raw = grid('free', rand);
    const g = expandGrid(raw, freeExpandCols(rand));
    const ev = evaluate(g);
    const sc = evaluate(raw);
    totalBets += ev.totalBets * FREE_MULT;
    hearts += sc.heart;
    rem -= 1;
    if (sc.castle >= 3) rem += FREE_RETRIGGER;
  }
  return { totalBets, hearts };
}

export function playStars(pickSym, rand = Math.random, spins = STAR_SPINS) {
  const q = PICKS[pickSym];
  const locks = [0, 1, 2, 3, 4].map(() => [false, false, false]);
  let totalBets = 0;
  for (let s = 0; s < spins; s++) {
    const g = grid('bonus', rand, pickSym);
    for (let reel = 0; reel < 5; reel++) {
      for (let row = 0; row < 3; row++) {
        if (!locks[reel][row] && rand() < q) g[reel][row] = pickSym;
        if (g[reel][row] === pickSym) locks[reel][row] = true;
        if (locks[reel][row]) g[reel][row] = pickSym;
      }
    }
    totalBets += evaluate(g).totalBets;
  }
  return Math.min(totalBets, BONUS_CAP);
}

const PICK_NAMES = Object.keys(PICKS);

export function simulate(spins, rand = Math.random) {
  let returned = 0;
  let line = 0;
  let hits = 0;
  const parts = { line: 0, free: 0, star: 0, charge: 0, hold: 0 };
  const meter = { charge: 0 };
  for (let i = 0; i < spins; i++) {
    const raw = grid('base', rand);
    const sc = evaluate(raw);
    const ex = baseExpandCols(raw, rand);
    const ev = ex.cols.length ? evaluate(expandGrid(raw, ex.cols)) : sc;
    let spinReturn = ev.totalBets;
    line += ev.totalBets; parts.line += ev.totalBets;
    if (ev.lineBets > 0 || sc.castle >= 3 || sc.car >= 3 || sc.star >= 3) hits++;
    let fills = applyMeter(meter, sc.heart);
    if (sc.star >= 3) {
      const p = PICK_NAMES[Math.floor(rand() * PICK_NAMES.length)];
      const v = playStars(p, rand); spinReturn += v; parts.star += v;
    }
    if (sc.castle >= 3) {
      const n = FREE_SPINS[Math.min(sc.castle, 5)];
      const fr = playFree(n, rand);
      spinReturn += fr.totalBets; parts.free += fr.totalBets;
      fills += applyMeter(meter, fr.hearts);
    }
    if (sc.car >= 3) { const v = playCharge(rand); spinReturn += v; parts.charge += v; }
    for (let f = 0; f < fills; f++) { const v = playHoldSpin(rand).totalBets; spinReturn += v; parts.hold += v; }
    returned += spinReturn;
  }
  for (const k of Object.keys(parts)) parts[k] /= spins;
  return { rtp: returned / spins, lineRtp: line / spins, hit: hits / spins, spins, parts };
}
