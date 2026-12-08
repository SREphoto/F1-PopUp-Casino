// Pit Lane Slots math. Mirrors SPEC.md and the Monte Carlo in the bonus spec.
// Money helpers that return "line bets" are converted to total bets by / LINES.length.

export const LINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1],
];

export const PAY = {
  soft: { 3: 5, 4: 13, 5: 36 },
  medium: { 3: 5, 4: 13, 5: 36 },
  hard: { 3: 5, 4: 13, 5: 36 },
  flag: { 3: 6, 4: 18, 5: 50 },
  helmet: { 3: 8, 4: 22, 5: 65 },
  wheel: { 3: 11, 4: 34, 5: 95 },
  trophy: { 2: 2, 3: 18, 4: 55, 5: 160 },
  seven: { 2: 2, 3: 34, 4: 105, 5: 340 },
  wild: { 2: 4, 3: 70, 4: 240, 5: 650 },
};

// Consolidated reel strip: one iconic Soft Tyre (no conflicting medium/hard tyres on reels)
// and higher Pole Position frequency so the sideways battery charges every few spins.
const ROW = (wild, fs, sc, light, pole) => ({
  soft: 12.0, medium: 0, hard: 0, flag: 8.8, helmet: 7.5, wheel: 6.0, trophy: 4.2, seven: 2.8,
  wild, fs, sc, light, pole,
});
const BASE_ROW = ROW(1.85, 1.28, 1.12, 1.20, 0.52);
export const WEIGHTS = {
  base: [
    { ...BASE_ROW, wild: 1.05 },
    { ...BASE_ROW },
    { ...BASE_ROW },
    { ...BASE_ROW },
    { ...BASE_ROW },
  ],
  free: [0, 1, 2, 3, 4].map(() => ({ ...BASE_ROW, sc: 0, light: 0, wild: 3.0 })),
  bonus: [0, 1, 2, 3, 4].map(() => ({ ...BASE_ROW, fs: 0, sc: 0, light: 0, pole: 0 })),
};

export const SPECIALS = new Set(['fs', 'sc', 'light', 'pole']);
export const FREE_SPINS = { 3: 8, 4: 12, 5: 15 };
export const FREE_RETRIGGER = 5;
export const FREE_MULT = 2;
export const LIGHTS_SPINS = 10;
export const PICKS = { soft: 0.072, helmet: 0.058, trophy: 0.042, seven: 0.032 };
export const PICK_LABELS = {
  soft: 'Steady: locks often, smaller wins',
  helmet: 'Balanced',
  trophy: 'Bold',
  seven: 'All or nothing: rare locks, the biggest wins',
};
export const BONUS_CAP = 5000;
export const TANK_CAP = 12;
export const TANK_BANK = 0.5;
export const TANK_FULL_MULT = 2;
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
  return { wins, lineBets, totalBets: lineBets / NLINES, fs: count('fs'), sc: count('sc'), light: count('light'), pole: count('pole') };
}

export function lightOrder(g) {
  const reels = [];
  g.forEach((col, i) => { if (col.includes('light')) reels.push(i); });
  const color = {};
  reels.forEach((ri, idx) => { color[ri] = idx === 0 ? 'red' : idx === 1 ? 'yellow' : 'green'; });
  const second = reels[1];
  const tease = reels.length >= 2 && second < 4;
  return { reels, color, teaseFrom: tease ? second : null, bonus: reels.length >= 3 };
}

export function fsTeaseFrom(g) {
  const reels = [];
  g.forEach((col, i) => { if (col.includes('fs')) reels.push(i); });
  const second = reels[1];
  return reels.length >= 2 && second < 4 ? second : null;
}

export function scTeaseFrom(g) {
  const reels = [];
  g.forEach((col, i) => { if (col.includes('sc')) reels.push(i); });
  const second = reels[1];
  return reels.length >= 2 && second < 4 ? second : null;
}

export function applyTank(state, poles, totalBet) {
  let paid = 0;
  for (let i = 0; i < poles; i++) {
    state.fuel += 1;
    state.pot += TANK_BANK * totalBet;
    if (state.fuel >= TANK_CAP) {
      paid += state.pot * TANK_FULL_MULT;
      const overflowFuel = state.fuel - TANK_CAP;
      const overflowPot = overflowFuel * TANK_BANK * totalBet;
      state.fuel = overflowFuel;
      state.pot = overflowPot;
    }
  }
  return paid;
}

const PIT_PRIZES = [3, 5, 8];
const PIT_MULT = [5, 3, 2, 1];
const PIT_P = [0.15, 0.35, 0.35, 0.15];

export function pitExpected(rand = Math.random) {
  const prize = PIT_PRIZES[Math.floor(rand() * PIT_PRIZES.length)];
  let r = rand();
  let mult = PIT_MULT[PIT_MULT.length - 1];
  for (let i = 0; i < PIT_P.length; i++) { r -= PIT_P[i]; if (r <= 0) { mult = PIT_MULT[i]; break; } }
  return prize * mult;
}

export function playFree(start, rand = Math.random) {
  let rem = start;
  let totalBets = 0;
  let poles = 0;
  while (rem > 0) {
    const g = grid('free', rand);
    const ev = evaluate(g);
    totalBets += ev.totalBets * FREE_MULT;
    poles += ev.pole;
    rem -= 1;
    if (ev.fs >= 3) rem += FREE_RETRIGGER;
  }
  return { totalBets, poles };
}

export function playLights(pick, rand = Math.random) {
  const q = PICKS[pick];
  const locks = [0, 1, 2, 3, 4].map(() => [false, false, false]);
  let totalBets = 0;
  for (let s = 0; s < LIGHTS_SPINS; s++) {
    const g = grid('bonus', rand, pick);
    for (let reel = 0; reel < 5; reel++) {
      for (let row = 0; row < 3; row++) {
        if (!locks[reel][row] && rand() < q) g[reel][row] = pick;
        if (g[reel][row] === pick) locks[reel][row] = true;
        if (locks[reel][row]) g[reel][row] = pick;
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
  const tank = { fuel: 0, pot: 0 };
  for (let i = 0; i < spins; i++) {
    const g = grid('base', rand);
    const ev = evaluate(g);
    let spinReturn = ev.totalBets;
    line += ev.totalBets;
    if (ev.lineBets > 0 || ev.fs >= 3 || ev.sc >= 3 || ev.light >= 3) hits++;
    const tankPay = applyTank(tank, ev.pole, 1);
    spinReturn += tankPay;
    if (ev.light >= 3) {
      const pick = PICK_NAMES[Math.floor(rand() * PICK_NAMES.length)];
      spinReturn += playLights(pick, rand);
    }
    if (ev.fs >= 3) {
      const n = FREE_SPINS[Math.min(ev.fs, 5)];
      const fr = playFree(n, rand);
      spinReturn += fr.totalBets;
      spinReturn += applyTank(tank, fr.poles, 1);
    }
    if (ev.sc >= 3) spinReturn += pitExpected(rand);
    returned += spinReturn;
  }
  return { rtp: returned / spins, lineRtp: line / spins, hit: hits / spins, spins };
}
