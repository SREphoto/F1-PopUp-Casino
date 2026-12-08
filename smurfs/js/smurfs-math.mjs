// Mushroom Hollow (Bay 08): slot math.
// Original characters: Elder Bramble, Primrose, Boulder, Grumbles, Quill, Jinx, Wizard Grimwold and Marmalade the cat.
// Target: ~96% RTP, ~35-40% hit rate.

export const LINES = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 0, 1, 2, 1],
];
export const NLINES = LINES.length;
export const BETS = [1, 2, 3, 5, 10, 20, 25, 50, 100];

// Line pays in line-bet units.
export const PAY = {
  capflute: { 2: 1, 3: 4, 4: 10, 5: 25 },
  leaf:     { 3: 6, 4: 15, 5: 40 },
  pie:      { 3: 8, 4: 20, 5: 55 },
  house:    { 3: 10, 4: 28, 5: 80 },
  clever:   { 3: 12, 4: 36, 5: 100 },
  grumpy:   { 2: 2, 3: 15, 4: 45, 5: 130 },
  strong:   { 2: 2, 3: 18, 4: 55, 5: 160 },
  girl:     { 2: 2, 3: 25, 4: 80, 5: 250 },
  elder:    { 2: 3, 3: 35, 4: 110, 5: 350 },
  wild:     { 2: 4, 3: 60, 4: 200, 5: 600 },
};
export const LOWS = ['capflute', 'leaf', 'pie'];
export const SPECIALS = new Set(['wizard', 'moon', 'basket', 'gift']);
export const GIFT_REELS = [0, 2, 4];

export const TUNE = {
  base: { capflute: 14.5, leaf: 14, pie: 10, house: 6, clever: 4.5, grumpy: 3, strong: 2.6, girl: 2.2, elder: 1.8, wild: 2.4 },
  wildMid: 0.85,
  wizard: 2.7, moon: 2.25, basket: 8.6, gift: 1.6,
  freeWild: 0.15, freeGirl: 0.6, freeElder: 1.0, freeMoon: 0.6,
};
const baseRow = (reel) => {
  const w = { ...TUNE.base };
  if (reel >= 1 && reel <= 3) w.wild = TUNE.wildMid;
  w.wizard = TUNE.wizard; w.moon = TUNE.moon; w.basket = TUNE.basket;
  w.gift = GIFT_REELS.includes(reel) ? TUNE.gift : 0;
  return w;
};
export const WEIGHTS = {
  base: [0, 1, 2, 3, 4].map(baseRow),
  free: [0, 1, 2, 3, 4].map((r) => ({ ...baseRow(r), wild: TUNE.freeWild, girl: TUNE.freeGirl, elder: TUNE.freeElder, wizard: 0, basket: 0, gift: 0, moon: TUNE.freeMoon })),
};

export function isScatter(s) { return SPECIALS.has(s); }
export function pick(reel, mode, rand = Math.random) {
  const w = WEIGHTS[mode][reel];
  let total = 0;
  for (const k in w) total += w[k];
  let r = rand() * total;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'capflute';
}
export function column(reel, mode, rand = Math.random) {
  const col = [];
  while (col.length < 3) {
    const s = pick(reel, mode, rand);
    if (isScatter(s) && s !== 'basket' && col.includes(s)) continue;
    col.push(s);
  }
  return col;
}
export function grid(mode = 'base', rand = Math.random) { return [0, 1, 2, 3, 4].map((r) => column(r, mode, rand)); }

// colMult: optional [m0..m4] multipliers for expanded columns (product of those inside the win, capped at MULT_CAP).
export const MULT_CAP = 8;
export function evaluate(g, colMult = null) {
  const wins = [];
  let lineBets = 0;
  LINES.forEach((line, li) => {
    const syms = line.map((row, i) => g[i][row]);
    const lead = syms.find((s) => s !== 'wild') || 'wild';
    let n = 0;
    for (const s of syms) { if (isScatter(s)) break; if (s === lead || s === 'wild') n++; else break; }
    let wn = 0;
    for (const s of syms) { if (s === 'wild') wn++; else break; }
    const leadPay = (!isScatter(lead) && PAY[lead]?.[n]) || 0;
    const wildPay = PAY.wild[wn] || 0;
    const best = wildPay > leadPay ? { sym: 'wild', n: wn, pay: wildPay } : { sym: lead, n, pay: leadPay };
    if (best.pay > 0) {
      let m = 1;
      if (colMult) for (let i = 0; i < best.n; i++) m *= colMult[i] || 1;
      m = Math.min(MULT_CAP, m);
      wins.push({ line: li, ...best, base: best.pay, mult: m, pay: best.pay * m });
      lineBets += best.pay * m;
    }
  });
  const flat = g.flat();
  const count = (k) => flat.filter((s) => s === k).length;
  return {
    wins, lineBets, totalBets: lineBets / NLINES,
    wizard: count('wizard'), moon: count('moon'), basket: count('basket'),
    gift: GIFT_REELS.filter((r) => g[r].includes('gift')).length,
    elder: count('elder'), girl: count('girl'),
  };
}
export function scatterTeaseFrom(g, sym) {
  const reels = [];
  g.forEach((col, i) => { if (col.includes(sym)) reels.push(i); });
  const second = reels[1];
  return reels.length >= 2 && second < 4 ? second : null;
}

// ---------- Expanding full-column character wilds ----------
export const EXPAND_REELS = [1, 2, 3];
export const COL_CHARS = ['elder', 'girl', 'strong', 'clever'];
export const COL_MULT = { elder: 3, girl: 2, strong: 2, clever: 2 };
const COL_W = [['elder', 0.2], ['girl', 0.27], ['strong', 0.27], ['clever', 0.26]];
export const SURGE_P = 0.025;
export function pickColChar(rand = Math.random) {
  let r = rand();
  for (const [k, w] of COL_W) { r -= w; if (r <= 0) return k; }
  return 'clever';
}
export function expandGrid(g, cols) { return g.map((col, i) => (cols.includes(i) ? ['wild', 'wild', 'wild'] : col.slice())); }
export function colMults(cols, chars) { const m = [1, 1, 1, 1, 1]; cols.forEach((c, k) => { m[c] = COL_MULT[chars[k]]; }); return m; }
export function baseExpandPlan(g, rand = Math.random) {
  let cols = EXPAND_REELS.filter((i) => g[i].includes('wild'));
  let surge = false;
  if (!cols.length && rand() < SURGE_P) {
    const clean = EXPAND_REELS.filter((i) => !g[i].some((s) => SPECIALS.has(s)));
    if (clean.length) { cols = [clean[Math.floor(rand() * clean.length)]]; surge = true; }
  }
  const chars = cols.map(() => pickColChar(rand));
  return { cols, chars, surge };
}

// ---------- Elixir tube meter (baskets fill it; full = Jinx's Present Pick) ----------
export const METER_CAP = 220;
export function applyMeter(state, n) {
  let fills = 0;
  for (let i = 0; i < n; i++) { state.charge += 1; if (state.charge >= METER_CAP) { fills++; state.charge = 0; } }
  return fills;
}

// ======================================================================
// BONUS 1: Grimwold's Cage Escape (3+ Wizard & Cat scatters), 3-stage pick-a-path
// ======================================================================
export const ESCAPE_STAGES = [
  { name: 'Hovel Garden', spots: ['hide-barrow', 'hide-well', 'hide-bush', 'hide-oak'], credits: [0.5, 1, 1, 1.5], cats: 1, booms: 1 },
  { name: 'Darkwood Trail', spots: ['hide-oak', 'hide-toadstool', 'hide-bush', 'hide-well'], credits: [1, 1.5, 2, 3], cats: 1, booms: 1 },
  { name: 'Village Gate', spots: ['hide-toadstool', 'hide-oak', 'hide-barrow'], credits: [2, 3, 4, 5], cats: 1, booms: 0 },
];
export const SAVE_P = 0.35;     // Tumble trips the wizard: a cat pounce is forgiven
export const GATE_MULT = 2;     // escaping all 3 stages doubles the prize
export const ESCAPE_MIN = 2;    // consolation (x total bet)
export function escapeStage(stageIdx, rand = Math.random) {
  const st = ESCAPE_STAGES[stageIdx];
  const out = [];
  for (let i = 0; i < st.cats; i++) out.push({ kind: 'cat' });
  for (let i = 0; i < st.booms; i++) out.push({ kind: 'boom' });
  while (out.length < st.spots.length) out.push({ kind: 'safe', v: st.credits[Math.floor(rand() * st.credits.length)] });
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
// Applies one reveal to a running escape state { credits, mult, freed, over, escaped, stage }.
export function escapeStep(s, tile, rand = Math.random) {
  const r = { ...s, saved: false };
  if (tile.kind === 'safe') { r.credits += tile.v; r.freed += 1; }
  else if (tile.kind === 'boom') { r.mult += 1; r.credits += 1; }
  else if (tile.kind === 'cat') {
    if (rand() < SAVE_P) r.saved = true;
    else { r.over = true; return r; }
  }
  r.stage += 1;
  if (r.stage >= ESCAPE_STAGES.length) { r.over = true; r.escaped = true; }
  return r;
}
export function escapeTotal(s) {
  const raw = s.credits * s.mult * (s.escaped ? GATE_MULT : 1);
  return Math.max(ESCAPE_MIN, raw);
}
export function playEscape(rand = Math.random) {
  let s = { credits: 0, mult: 1, freed: 0, over: false, escaped: false, stage: 0 };
  while (!s.over) {
    const tiles = escapeStage(s.stage, rand);
    s = escapeStep(s, tiles[Math.floor(rand() * tiles.length)], rand);
  }
  return escapeTotal(s);
}

// ======================================================================
// BONUS 2: Blue Moon Potion Lab Free Spins (3+ Blue Moons)
// ======================================================================
export const FREE_SPINS = { 3: 8, 4: 12, 5: 16 };
export const FREE_RETRIGGER = 5;
export const POTION_P = 0.3;
export const STICKY_SPINS = 2;
export const CAULDRON_STEP = 3;
export const CAULDRON_LADDER = [1, 2, 3, 5, 8];
export const CAULDRON_BONUS_SPINS = 2;
export const FREE_CAP = 400; // x total bet
// One free spin. fs = { sticky: Map(key->spinsLeft), drops, level }. Returns details for the UI.
export function freeSpinStep(fs, rand = Math.random, raw = null) {
  const g0 = raw || grid('free', rand);
  const g = g0.map((c) => c.slice());
  // Potion toss: 1-3 low symbols turn wild
  const potion = [];
  if (rand() < POTION_P) {
    const lows = [];
    g.forEach((col, c) => col.forEach((s, r) => { if (LOWS.includes(s)) lows.push([c, r]); }));
    const n = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < n && lows.length; k++) { const [cr] = lows.splice(Math.floor(rand() * lows.length), 1); potion.push(cr); g[cr[0]][cr[1]] = 'wild'; }
  }
  // Primrose landings: sticky wilds + cauldron drops
  const fresh = [];
  g0.forEach((col, c) => col.forEach((s, r) => { if (s === 'girl') fresh.push([c, r]); }));
  let levelUps = 0;
  for (const [c, r] of fresh) {
    fs.sticky.set(`${c},${r}`, STICKY_SPINS + 1);
    fs.drops += 1;
    if (fs.drops % CAULDRON_STEP === 0 && fs.level < CAULDRON_LADDER.length - 1) { fs.level += 1; levelUps += 1; }
  }
  for (const k of fs.sticky.keys()) { const [c, r] = k.split(',').map(Number); g[c][r] = 'wild'; }
  // Duo beam: Elder + Primrose on the same spin turns the row between them wild
  const beam = [];
  const elders = [];
  g0.forEach((col, c) => col.forEach((s, r) => { if (s === 'elder') elders.push([c, r]); }));
  if (elders.length && fresh.length) {
    const [gc, gr] = fresh[0];
    const [ec] = elders[0];
    const a = Math.min(gc, ec), b = Math.max(gc, ec);
    for (let c = a; c <= b; c++) { if (!isScatter(g[c][gr])) { g[c][gr] = 'wild'; beam.push([c, gr]); } }
  }
  const ev = evaluate(g);
  const mult = CAULDRON_LADDER[fs.level];
  // age sticky wilds
  for (const [k, v] of [...fs.sticky]) { if (v <= 1) fs.sticky.delete(k); else fs.sticky.set(k, v - 1); }
  return { raw: g0, grid: g, ev, mult, totalBets: ev.totalBets * mult, potion, fresh, beam, levelUps, extraSpins: levelUps * CAULDRON_BONUS_SPINS, retrigger: ev.moon >= 3 };
}
export function playFree(start, rand = Math.random) {
  const fs = { sticky: new Map(), drops: 0, level: 0 };
  let rem = start, total = 0;
  while (rem > 0) {
    const r = freeSpinStep(fs, rand);
    total += r.totalBets;
    rem -= 1;
    rem += r.extraSpins;
    if (r.retrigger) rem += FREE_RETRIGGER;
  }
  return Math.min(total, FREE_CAP);
}

// ======================================================================
// BONUS 3: Berry Harvest Hold & Spin (6+ Berry Baskets)
// ======================================================================
export const HS_TRIGGER = 6;
export const HS_RESPINS = 3;
export const HS_LAND_P = 0.028;
export const BERRY_CREDITS = [[1, 40], [2, 28], [3, 16], [5, 8], [8, 4], [10, 2], [15, 1.2], [25, 0.5]]; // x total bet
export const JACKPOTS = { MINI: 20, MINOR: 50, MAJOR: 150, GRAND: 500 };                     // x total bet
const JP_W = [['MINI', 0.8], ['MINOR', 0.2], ['MAJOR', 0.04]];
export const HELPER_W = { collector: 0.07, booster: 0.06, mystery: 0.06 };
function wpick(list, rand) {
  const t = list.reduce((a, [, w]) => a + w, 0);
  let r = rand() * t;
  for (const [k, w] of list) { r -= w; if (r <= 0) return k; }
  return list[0][0];
}
export function berryPrize(rand = Math.random) {
  const all = [...JP_W.map(([k, w]) => [`jp:${k}`, w]), ...BERRY_CREDITS.map(([x, w]) => [`c:${x}`, w])];
  const k = wpick(all, rand);
  if (k.startsWith('jp:')) { const name = k.slice(3); return { kind: 'jp', name, v: JACKPOTS[name] }; }
  return { kind: 'berry', v: Number(k.slice(2)) };
}
export function mysteryPrize(rand = Math.random) {
  const r = rand();
  if (r < 0.06) return { kind: 'jp', name: 'MINOR', v: JACKPOTS.MINOR, helper: 'mystery' };
  if (r < 0.2) return { kind: 'jp', name: 'MINI', v: JACKPOTS.MINI, helper: 'mystery' };
  return { kind: 'berry', v: [10, 15, 20, 30, 50][Math.floor(rand() * 5)], helper: 'mystery' };
}
export const neighbors = (i) => {
  const c = Math.floor(i / 3), r = i % 3, out = [];
  if (r > 0) out.push(i - 1); if (r < 2) out.push(i + 1);
  if (c > 0) out.push(i - 3); if (c < 4) out.push(i + 3);
  return out;
};
// Lands one new cell; mutates cells. Returns {prize, effects}.
export function landCell(cells, i, rand = Math.random) {
  const h = rand();
  let prize;
  const fx = { boosted: [] };
  if (h < HELPER_W.collector) {
    const sum = neighbors(i).reduce((a, j) => a + (cells[j] && cells[j].kind === 'berry' ? cells[j].v : 0), 0);
    prize = { kind: 'berry', v: Math.max(2, sum), helper: 'collector' };
  } else if (h < HELPER_W.collector + HELPER_W.booster) {
    cells.forEach((c, j) => { if (c && c.kind === 'berry') { c.v += 1; fx.boosted.push(j); } });
    prize = { kind: 'berry', v: 2, helper: 'booster' };
  } else if (h < HELPER_W.collector + HELPER_W.booster + HELPER_W.mystery) {
    prize = mysteryPrize(rand);
  } else prize = berryPrize(rand);
  cells[i] = prize;
  return { prize, fx };
}
export function hsTotal(cells) {
  const full = cells.every(Boolean);
  return { total: cells.reduce((a, c) => a + (c ? c.v : 0), 0) + (full ? JACKPOTS.GRAND : 0), full };
}
export function playHoldSpin(startCells, rand = Math.random) {
  const cells = Array(15).fill(null);
  for (const i of startCells) cells[i] = berryPrize(rand);
  let respins = HS_RESPINS;
  const free = () => cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  while (respins > 0 && free().length) {
    let landed = 0;
    for (const i of free()) if (rand() < HS_LAND_P) { landCell(cells, i, rand); landed++; }
    respins = landed ? HS_RESPINS : respins - 1;
  }
  return { ...hsTotal(cells), filled: cells.filter(Boolean).length };
}
export function basketCells(g) {
  const out = [];
  g.forEach((col, c) => col.forEach((s, r) => { if (s === 'basket') out.push(c * 3 + r); }));
  return out;
}

// ======================================================================
// BONUS 4: Jinx's Exploding Present Pick (3 gifts on reels 1,3,5, or a full elixir tube)
// ======================================================================
export const PRESENT_COINS = [0.1, 0.1, 0.2, 0.2, 0.3];
export const PRESENT_GOLD = 1;
export const PRESENT_GRUMBLE = 0.5;
export const MEGA_MULTS = [[2, 70], [3, 22], [5, 7], [10, 1]];
export function presentTiles(rand = Math.random) {
  const t = [
    ...PRESENT_COINS.map((v) => ({ kind: 'coin', v })),
    { kind: 'gold', v: PRESENT_GOLD },
    { kind: 'grumble', v: PRESENT_GRUMBLE },
    { kind: 'mult', v: 1 }, { kind: 'coin', v: 0.2 }, { kind: 'coin', v: 0.2 },
    { kind: 'boom' }, { kind: 'boom' },
  ];
  for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; }
  return t;
}
export function megaMult(rand = Math.random) { return Number(wpick(MEGA_MULTS.map(([m, w]) => [String(m), w]), rand)); }
export function scorePresents(picked, mega = 1) {
  let credits = 0, mult = 1, booms = 0;
  for (const t of picked) {
    if (t.kind === 'coin' || t.kind === 'gold' || t.kind === 'grumble') credits += t.v;
    else if (t.kind === 'mult') mult += 1;
    else if (t.kind === 'boom') booms += 1;
  }
  credits = Math.max(0.5, credits);
  return { credits, mult, booms, mega, totalBets: credits * mult * mega };
}
export function playPresents(rand = Math.random) {
  const tiles = presentTiles(rand);
  const picked = [];
  for (const t of tiles) { picked.push(t); if (picked.filter((x) => x.kind === 'boom').length >= 2) break; }
  return scorePresents(picked, megaMult(rand)).totalBets;
}

// ======================================================================
// Full-game simulation
// ======================================================================
export function simulate(spins, rand = Math.random) {
  let returned = 0, hits = 0;
  const parts = { line: 0, escape: 0, free: 0, hold: 0, presents: 0 };
  const trig = { escape: 0, free: 0, hold: 0, presents: 0 };
  const meter = { charge: 0 };
  for (let i = 0; i < spins; i++) {
    const raw = grid('base', rand);
    const sc = evaluate(raw);
    const plan = baseExpandPlan(raw, rand);
    const ev = plan.cols.length ? evaluate(expandGrid(raw, plan.cols), colMults(plan.cols, plan.chars)) : sc;
    let r = ev.totalBets; parts.line += ev.totalBets;
    const bonus = sc.wizard >= 3 || sc.moon >= 3 || sc.basket >= HS_TRIGGER || sc.gift >= 3;
    if (ev.lineBets > 0 || bonus) hits++;
    let presents = sc.gift >= 3 ? 1 : 0;
    presents += applyMeter(meter, sc.basket);
    if (sc.wizard >= 3) { const v = playEscape(rand); r += v; parts.escape += v; trig.escape++; }
    if (sc.moon >= 3) { const v = playFree(FREE_SPINS[Math.min(5, sc.moon)], rand); r += v; parts.free += v; trig.free++; }
    if (sc.basket >= HS_TRIGGER) { const v = playHoldSpin(basketCells(raw), rand).total; r += v; parts.hold += v; trig.hold++; }
    for (let p = 0; p < presents; p++) { const v = playPresents(rand); r += v; parts.presents += v; trig.presents++; }
    returned += r;
  }
  for (const k in parts) parts[k] /= spins;
  const freq = Object.fromEntries(Object.entries(trig).map(([k, v]) => [k, v ? Math.round(spins / v) : null]));
  return { rtp: returned / spins, hit: hits / spins, parts, freq, spins };
}
