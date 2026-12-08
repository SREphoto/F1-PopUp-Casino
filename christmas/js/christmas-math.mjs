// Christmas Extravaganza: 6 reel by 6 row cluster math.
// Wins are 5 or more of the same symbol touching by the sides. Winners fall away
// and new symbols drop in. Pays are multiples of the stake (play credits only).
// Ten bonuses share the rest of a 95% to 97% season payout.

export const COLS = 6;
export const ROWS = 6;
export const CELLS = COLS * ROWS;
export const MIN_CLUSTER = 5;
export const BETS = [1, 2, 3, 5, 10, 20, 25, 50, 100];
export const CASCADES_CAP = 12;
export const WORKSHOP_CAP = 160;
export const SLEIGH_REELS = [0, 2, 5];

export const PAY_SCALE = 17.7;

const BANDS = [5, 8, 12, 16, 20];
export const PAY = {
  cane:     { 5: 0.20, 8: 0.50, 12: 1.20, 16: 3.0, 20: 8 },
  holly:    { 5: 0.22, 8: 0.55, 12: 1.30, 16: 3.2, 20: 8 },
  bauble:   { 5: 0.25, 8: 0.65, 12: 1.50, 16: 3.6, 20: 9 },
  flake:    { 5: 0.30, 8: 0.75, 12: 1.80, 16: 4.2, 20: 11 },
  tree:     { 5: 0.35, 8: 0.90, 12: 2.20, 16: 5.0, 20: 13 },
  bell:     { 5: 0.40, 8: 1.10, 12: 2.60, 16: 6.0, 20: 16 },
  stocking: { 5: 0.60, 8: 1.60, 12: 4.00, 16: 9.0, 20: 22 },
  candle:   { 5: 0.70, 8: 1.90, 12: 4.60, 16: 11, 20: 26 },
  wreath:   { 5: 0.85, 8: 2.30, 12: 5.50, 16: 13, 20: 32 },
  cookie:   { 5: 1.00, 8: 2.80, 12: 6.50, 16: 16, 20: 40 },
  elf:      { 5: 1.40, 8: 3.80, 12: 9.00, 16: 22, 20: 55 },
  mrs:      { 5: 1.80, 8: 4.80, 12: 12.0, 16: 28, 20: 70 },
  rudolph:  { 5: 2.20, 8: 6.00, 12: 15.0, 16: 36, 20: 90 },
  santa:    { 5: 3.00, 8: 8.00, 12: 20.0, 16: 48, 20: 120 },
  star:     { 5: 4.00, 8: 12.0, 12: 28.0, 16: 70, 20: 160 },
};

export const LOWS = ['cane', 'holly', 'bauble', 'flake', 'tree', 'bell'];
export const SCATTERS = ['advent', 'gift', 'nose', 'toy', 'list', 'oven', 'globe', 'lantern', 'sleigh', 'chime'];
const SCATTER_SET = new Set(SCATTERS);

export const TUNE = {
  base: {
    cane: 18, holly: 16, bauble: 14, flake: 12, tree: 10, bell: 8,
    stocking: 5.5, candle: 4.5, wreath: 3.6, cookie: 2.8,
    elf: 2.2, mrs: 1.6, rudolph: 1.15, santa: 0.75,
    star: 1.7,
    advent: 0.78, gift: 0.68, nose: 0.74, toy: 0.74, list: 0.70,
    oven: 0.74, lantern: 0.68, chime: 0.74, globe: 1.15, sleigh: 0,
  },
  sleighOn: 2.15,
  freeStar: 2.6,
  freeSanta: 1.15,
  freeElf: 2.8,
};

export function payFor(sym, n) {
  const table = PAY[sym];
  if (!table || n < MIN_CLUSTER) return 0;
  let pay = 0;
  for (const b of BANDS) if (n >= b) pay = table[b];
  return pay * PAY_SCALE;
}

function weightRow(reel, mode) {
  const w = { ...TUNE.base };
  if (mode === 'free') {
    for (const s of SCATTERS) w[s] = 0;
    w.star = TUNE.freeStar;
    w.santa = TUNE.freeSanta;
    w.elf = TUNE.freeElf;
    w.globe = 0;
    w.sleigh = 0;
  } else if (SLEIGH_REELS.includes(reel)) {
    w.sleigh = TUNE.sleighOn;
  }
  return w;
}

export function pick(reel, mode, rand = Math.random) {
  const w = weightRow(reel, mode);
  let total = 0;
  for (const k in w) total += w[k];
  let r = rand() * total;
  for (const k in w) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return 'cane';
}

export function column(reel, mode, rand = Math.random) {
  const col = [];
  let guard = 0;
  while (col.length < ROWS && guard++ < 80) {
    const s = pick(reel, mode, rand);
    if (SCATTER_SET.has(s) && col.filter((x) => x === s).length >= 2) continue;
    col.push(s);
  }
  while (col.length < ROWS) col.push('cane');
  return col;
}

export function makeGrid(mode = 'base', rand = Math.random) {
  return Array.from({ length: COLS }, (_, c) => column(c, mode, rand));
}

export function indexOf(c, r) { return c * ROWS + r; }
export function rcOf(i) { return [Math.floor(i / ROWS), i % ROWS]; }

export function neighbors(i) {
  const c = Math.floor(i / ROWS);
  const r = i % ROWS;
  const out = [];
  if (r > 0) out.push(i - 1);
  if (r < ROWS - 1) out.push(i + 1);
  if (c > 0) out.push(i - ROWS);
  if (c < COLS - 1) out.push(i + ROWS);
  return out;
}

function flatten(grid) {
  const flat = new Array(CELLS);
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) flat[c * ROWS + r] = grid[c][r];
  return flat;
}

export function evaluate(grid) {
  const flat = flatten(grid);
  const paySym = (s) => Boolean(PAY[s]) && s !== 'star';
  const seen = new Uint8Array(CELLS);
  const comps = [];
  for (let i = 0; i < CELLS; i++) {
    if (seen[i] || !paySym(flat[i])) continue;
    const sym = flat[i];
    const cells = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const cur = stack.pop();
      cells.push(cur);
      for (const nb of neighbors(cur)) {
        if (!seen[nb] && flat[nb] === sym) {
          seen[nb] = 1;
          stack.push(nb);
        }
      }
    }
    comps.push({ sym, cells });
  }

  const wseen = new Uint8Array(CELLS);
  const groups = [];
  for (let i = 0; i < CELLS; i++) {
    if (wseen[i] || flat[i] !== 'star') continue;
    const cells = [];
    const stack = [i];
    wseen[i] = 1;
    while (stack.length) {
      const cur = stack.pop();
      cells.push(cur);
      for (const nb of neighbors(cur)) {
        if (!wseen[nb] && flat[nb] === 'star') {
          wseen[nb] = 1;
          stack.push(nb);
        }
      }
    }
    groups.push(cells);
  }

  const at = new Int16Array(CELLS).fill(-1);
  comps.forEach((comp, k) => comp.cells.forEach((i) => { at[i] = k; }));
  const parent = comps.map((_, i) => i);
  const find = (a) => {
    let x = a;
    while (parent[x] !== x) x = parent[x];
    let y = a;
    while (parent[y] !== x) { const n = parent[y]; parent[y] = x; y = n; }
    return x;
  };
  const union = (a, b) => { parent[find(b)] = find(a); };

  const assigned = [];
  const starOnly = [];
  for (const cells of groups) {
    const touched = new Map();
    for (const i of cells) {
      for (const nb of neighbors(i)) {
        if (at[nb] < 0) continue;
        const sym = comps[at[nb]].sym;
        const root = find(at[nb]);
        if (!touched.has(sym)) touched.set(sym, new Set());
        touched.get(sym).add(root);
      }
    }
    if (!touched.size) {
      if (cells.length >= MIN_CLUSTER) starOnly.push(cells);
      continue;
    }
    for (const roots of touched.values()) {
      const list = [...roots];
      for (let k = 1; k < list.length; k++) union(list[0], list[k]);
    }
    let bestSym = null;
    let bestScore = -1;
    let bestRoot = 0;
    for (const [sym, roots] of touched) {
      const root = find([...roots][0]);
      let size = cells.length;
      for (let k = 0; k < comps.length; k++) {
        if (comps[k].sym === sym && find(k) === root) size += comps[k].cells.length;
      }
      const score = payFor(sym, size) * 10000 + size;
      if (score > bestScore) {
        bestScore = score;
        bestSym = sym;
        bestRoot = root;
      }
    }
    assigned.push({ cells, sym: bestSym, root: bestRoot });
  }

  const buckets = new Map();
  for (let k = 0; k < comps.length; k++) {
    const key = `${comps[k].sym}#${find(k)}`;
    if (!buckets.has(key)) buckets.set(key, { sym: comps[k].sym, cells: [] });
    buckets.get(key).cells.push(...comps[k].cells);
  }
  for (const a of assigned) {
    const key = `${a.sym}#${find(a.root)}`;
    if (!buckets.has(key)) buckets.set(key, { sym: a.sym, cells: [] });
    buckets.get(key).cells.push(...a.cells);
  }
  starOnly.forEach((cells, n) => buckets.set(`star#${n}`, { sym: 'star', cells }));

  const wins = [];
  const remove = new Set();
  for (const b of buckets.values()) {
    const uniq = [...new Set(b.cells)];
    const pay = payFor(b.sym, uniq.length);
    if (pay > 0) {
      wins.push({ sym: b.sym, n: uniq.length, pay, cells: uniq });
      uniq.forEach((i) => remove.add(i));
    }
  }
  const total = wins.reduce((s, w) => s + w.pay, 0);
  return { wins, remove: [...remove], total };
}

export function cascade(grid, removeIdx, mode, rand = Math.random) {
  const dead = Array.from({ length: COLS }, () => Array(ROWS).fill(false));
  for (const i of removeIdx) dead[Math.floor(i / ROWS)][i % ROWS] = true;
  return grid.map((col, c) => {
    const kept = [];
    for (let r = 0; r < ROWS; r++) if (!dead[c][r]) kept.push(col[r]);
    const born = [];
    while (born.length + kept.length < ROWS) born.push(pick(c, mode, rand));
    return born.concat(kept);
  });
}

export function resolveBoard(grid, rand = Math.random, mode = 'base', multStart = 1, grow = false) {
  let g = grid.map((col) => col.slice());
  let mult = multStart;
  let total = 0;
  const steps = [];
  for (let n = 0; n < CASCADES_CAP; n++) {
    const ev = evaluate(g);
    if (!ev.wins.length) break;
    const pay = ev.total * mult;
    total += pay;
    const next = cascade(g, ev.remove, mode, rand);
    steps.push({ grid: g, wins: ev.wins, remove: ev.remove, mult, pay, next });
    if (grow) mult = Math.min(8, mult + 1);
    g = next;
  }
  return { total, steps, final: g, mult };
}

export function countSpecials(grid) {
  const n = Object.fromEntries(SCATTERS.map((s) => [s, 0]));
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const s = grid[c][r];
    if (n[s] != null) n[s] += 1;
  }
  n.sleighSet = SLEIGH_REELS.every((c) => grid[c].includes('sleigh'));
  return n;
}

// ----- Bonus 1: Advent Calendar -----
// December 1 to 25, the door for today's date pays more as the month goes on.
// Door 25 is the Christmas Day prize. A repeat trigger the same day pays a quarter.
// Outside 1-25 December, a practice door pays the 12 December amount.
export function adventPrize(day) {
  const d = Math.max(1, Math.min(25, day | 0));
  if (d === 25) return 36;
  return +(4 + (d - 1) * 0.42).toFixed(2);
}

export function adventDoor(date, repeat = false) {
  const inSeason = date && date.month === 12 && date.day >= 1 && date.day <= 25;
  if (!inSeason) {
    const full = adventPrize(12);
    const pay = repeat ? +(full * 0.25).toFixed(2) : full;
    return { kind: 'practice', day: 12, pay, total: pay, inSeason: false };
  }
  const full = adventPrize(date.day);
  const pay = repeat ? +(full * 0.25).toFixed(2) : full;
  return { kind: repeat ? 'extra' : 'door', day: date.day, pay, total: pay, inSeason: true };
}

// ----- Bonus 2: Present Opening -----
export function scriptPresents(rand = Math.random) {
  const tiles = [
    { kind: 'coin', v: 0.6 }, { kind: 'coin', v: 0.8 }, { kind: 'coin', v: 1.0 },
    { kind: 'coin', v: 1.2 }, { kind: 'coin', v: 1.6 }, { kind: 'pudding', v: 2.4 },
    { kind: 'ribbon' }, { kind: 'ribbon' }, { kind: 'coin', v: 0.7 }, { kind: 'coin', v: 0.9 },
    { kind: 'coal' }, { kind: 'coal' },
  ];
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  const picked = [];
  let credits = 0;
  let mult = 1;
  let coals = 0;
  for (const t of tiles) {
    picked.push(t);
    if (t.kind === 'coal') coals += 1;
    else if (t.kind === 'ribbon') mult += 1;
    else credits += t.v;
    if (coals >= 2) break;
  }
  credits = Math.max(1.5, credits);
  const total = Math.min(28, credits * mult);
  return { tiles, picked, credits, mult, total };
}

// ----- Bonus 3: Rudolph's Nose Glow -----
export function scriptNose(rand = Math.random) {
  const start = Math.floor(rand() * CELLS);
  const lit = new Set([start]);
  const waves = [[start]];
  for (let p = 0; p < 4; p++) {
    const add = [];
    for (const i of [...lit]) {
      for (const nb of neighbors(i)) {
        if (!lit.has(nb) && rand() < 0.55) add.push(nb);
      }
    }
    const fresh = [...new Set(add)].filter((i) => !lit.has(i));
    if (!fresh.length) break;
    fresh.forEach((i) => lit.add(i));
    waves.push(fresh);
    if (lit.size >= 18) break;
  }
  const cells = [...lit].map((i) => ({ i, bright: rand() < 0.1, pay: 0 }));
  cells.forEach((c) => { c.pay = c.bright ? 0.9 : 0.22; });
  const raw = cells.reduce((s, c) => s + c.pay, 0);
  const total = Math.max(3.5, Math.min(26, raw));
  return { start, waves, cells, total };
}

// ----- Bonus 4: Elves' Toy Factory -----
export function scriptFactory(rand = Math.random) {
  const toys = [];
  for (let t = 0; t < 4; t++) {
    const stations = [0, 1, 2].map(() => rand() < 0.62);
    const done = stations.filter(Boolean).length;
    const perfect = done === 3;
    const pay = done * 0.85 + (perfect ? 2.4 : 0);
    toys.push({ stations, done, perfect, pay });
  }
  const total = Math.min(24, toys.reduce((s, t) => s + t.pay, 0));
  return { toys, total: Math.max(2, total) };
}

// ----- Bonus 5: Naughty or Nice -----
// Both choices pay the same on average (12x). Nice is steady. Naughty is coal or a sack.
export const NICE_PAYS = [9, 10, 12, 12, 14, 15];
export function scriptList(choice, rand = Math.random) {
  const pickNice = choice === 'nice' || (choice !== 'naughty' && rand() < 0.5);
  if (pickNice) {
    const pay = NICE_PAYS[Math.floor(rand() * NICE_PAYS.length)];
    return { choice: 'nice', pay, coal: false, total: pay };
  }
  const coal = rand() < 0.5;
  const pay = coal ? 4 : 20;
  return { choice: 'naughty', pay, coal, total: pay };
}

// ----- Bonus 6: Mrs. Claus' Cookies -----
const COOKIE_MATCH = { 1: 3.2, 2: 4, 3: 5, 4: 6.5, 5: 8 };
export function scriptCookies(rand = Math.random) {
  const tray = [];
  const count = {};
  let total = 0;
  const matches = [];
  for (let wave = 0; wave < 3; wave++) {
    const baked = [];
    for (let k = 0; k < 3; k++) {
      const type = 1 + Math.floor(rand() * 5);
      baked.push(type);
      tray.push(type);
      count[type] = (count[type] || 0) + 1;
      if (count[type] >= 3) {
        total += COOKIE_MATCH[type];
        count[type] -= 3;
        matches.push(type);
      }
    }
  }
  let left = 0;
  for (const k in count) left += count[k];
  total += left * 0.25;
  total = Math.max(2, Math.min(26, total));
  return { tray, matches, total };
}

// ----- Bonus 7: Snow Globe Hold -----
export const GLOBE_CELLS = 15;
export const GLOBE_RESPINS = 3;
export const GLOBE_LAND = 0.055;
export const GLOBE_VALUES = [[0.4, 40], [0.8, 28], [1.2, 16], [2, 8], [3, 4], [5, 2], [8, 1]];
export const GLOBE_GRAND = 40;
function globeValue(rand) {
  const all = GLOBE_VALUES.map(([v, w]) => [v, w]);
  const t = all.reduce((s, [, w]) => s + w, 0);
  let r = rand() * t;
  for (const [v, w] of all) { r -= w; if (r <= 0) return v; }
  return 0.4;
}
export function scriptGlobe(rand = Math.random) {
  const cells = Array(GLOBE_CELLS).fill(null);
  const start = [0, 3, 6, 9, 12];
  start.forEach((i) => { cells[i] = globeValue(rand); });
  let respins = GLOBE_RESPINS;
  const snaps = [cells.map((v) => v)];
  const free = () => cells.map((v, i) => (v == null ? i : -1)).filter((i) => i >= 0);
  let guard = 0;
  while (respins > 0 && free().length && guard++ < 40) {
    let landed = 0;
    for (const i of free()) if (rand() < GLOBE_LAND) { cells[i] = globeValue(rand); landed += 1; }
    respins = landed ? GLOBE_RESPINS : respins - 1;
    snaps.push(cells.map((v) => v));
  }
  const filled = cells.filter((v) => v != null).length;
  const full = filled === GLOBE_CELLS;
  let total = cells.reduce((s, v) => s + (v || 0), 0) + (full ? GLOBE_GRAND : 0);
  total = Math.min(80, total);
  return { cells, snaps, filled, full, total };
}

// ----- Bonus 8: Workshop Free Falls -----
export const FREE_SPINS = { 3: 6, 4: 8, 5: 10 };
export function scriptWorkshop(count, rand = Math.random) {
  const spins = Math.min(10, FREE_SPINS[Math.min(5, Math.max(3, count))] || 6);
  let left = spins;
  let mult = 1;
  let total = 0;
  const rounds = [];
  let guard = 0;
  while (left > 0 && guard++ < 24) {
    const grid = makeGrid('free', rand);
    const board = resolveBoard(grid, rand, 'free', mult, true);
    rounds.push({ grid, steps: board.steps, pay: board.total, multStart: mult, multEnd: board.mult });
    total += board.total;
    mult = board.mult;
    left -= 1;
    if (total >= WORKSHOP_CAP) { total = WORKSHOP_CAP; break; }
  }
  return { spins, rounds, total: Math.min(WORKSHOP_CAP, total) };
}

// ----- Bonus 9: Sleigh Ride -----
export function scriptSleigh(rand = Math.random) {
  let mult = 1;
  let credits = 0;
  const houses = [];
  for (let i = 0; i < 6; i++) {
    const roll = rand();
    if (roll < 0.24) houses.push({ kind: 'dark' });
    else if (roll < 0.46) {
      mult += 1;
      houses.push({ kind: 'chimney', mult });
    } else {
      const gift = [1, 1.2, 1.6, 2.2][Math.floor(rand() * 4)];
      const pay = gift * mult;
      credits += pay;
      houses.push({ kind: 'gift', gift, pay, mult });
    }
  }
  const total = Math.max(3, Math.min(36, credits));
  return { houses, total };
}

// ----- Bonus 10: Carol Wheel -----
export const WHEEL = [
  { pay: 4, w: 26 }, { pay: 6, w: 22 }, { pay: 8, w: 16 }, { pay: 10, w: 12 },
  { pay: 14, w: 10 }, { pay: 18, w: 8 }, { pay: 28, w: 4 }, { pay: 45, w: 2 },
];
export function scriptWheel(rand = Math.random) {
  const t = WHEEL.reduce((s, x) => s + x.w, 0);
  let r = rand() * t;
  let index = 0;
  for (let i = 0; i < WHEEL.length; i++) {
    r -= WHEEL[i].w;
    if (r <= 0) { index = i; break; }
  }
  return { index, total: WHEEL[index].pay, slices: WHEEL.map((x) => x.pay) };
}

export const BONUS_ORDER = ['advent', 'presents', 'nose', 'factory', 'list', 'cookies', 'globe', 'workshop', 'sleigh', 'wheel'];

export function bonusesFrom(grid, rand = Math.random, ctx = {}) {
  const n = countSpecials(grid);
  const out = [];
  if (n.advent >= 3) out.push({ id: 'advent', ...adventDoor(ctx.date, ctx.repeat) });
  if (n.gift >= 3) out.push({ id: 'presents', ...scriptPresents(rand) });
  if (n.nose >= 3) out.push({ id: 'nose', ...scriptNose(rand) });
  if (n.toy >= 3) out.push({ id: 'factory', ...scriptFactory(rand) });
  if (n.list >= 3) out.push({ id: 'list', ...scriptList(ctx.choice || 'either', rand) });
  if (n.oven >= 3) out.push({ id: 'cookies', ...scriptCookies(rand) });
  if (n.globe >= 4) out.push({ id: 'globe', ...scriptGlobe(rand) });
  if (n.lantern >= 3) out.push({ id: 'workshop', ...scriptWorkshop(n.lantern, rand) });
  if (n.sleighSet) out.push({ id: 'sleigh', ...scriptSleigh(rand) });
  if (n.chime >= 3) out.push({ id: 'wheel', ...scriptWheel(rand) });
  return out;
}

export function playFromGrid(grid, rand = Math.random, ctx = {}) {
  const board = resolveBoard(grid, rand, 'base', 1, false);
  const bonuses = bonusesFrom(grid, rand, ctx);
  const bonusPay = bonuses.reduce((s, b) => s + b.total, 0);
  return {
    grid,
    steps: board.steps,
    final: board.final,
    base: board.total,
    bonuses,
    total: board.total + bonusPay,
  };
}

export function playSpin(rand = Math.random, ctx = {}) {
  return playFromGrid(ctx.grid || makeGrid('base', rand), rand, ctx);
}

const MIX = ['holly', 'bauble', 'flake', 'tree', 'bell', 'stocking', 'candle', 'wreath', 'cookie', 'elf'];
export function quietGrid() {
  return Array.from({ length: COLS }, (_, c) => Array.from({ length: ROWS }, (_, r) => MIX[(c * 3 + r) % MIX.length]));
}

export function forceGrid(id) {
  const g = quietGrid();
  const put = (c, r, s) => { g[c][r] = s; };
  if (id === 'advent') { put(0, 1, 'advent'); put(2, 3, 'advent'); put(5, 5, 'advent'); }
  if (id === 'presents') { put(1, 0, 'gift'); put(3, 2, 'gift'); put(5, 4, 'gift'); }
  if (id === 'nose') { put(0, 4, 'nose'); put(2, 1, 'nose'); put(5, 5, 'nose'); }
  if (id === 'factory') { put(1, 0, 'toy'); put(3, 3, 'toy'); put(5, 5, 'toy'); }
  if (id === 'list') { put(1, 5, 'list'); put(3, 2, 'list'); put(5, 0, 'list'); }
  if (id === 'cookies') { put(0, 2, 'oven'); put(3, 5, 'oven'); put(5, 1, 'oven'); }
  if (id === 'globe') [[0, 0], [1, 3], [2, 5], [4, 1]].forEach(([c, r]) => put(c, r, 'globe'));
  if (id === 'workshop') { put(1, 2, 'lantern'); put(3, 0, 'lantern'); put(5, 4, 'lantern'); }
  if (id === 'sleigh') { put(0, 2, 'sleigh'); put(2, 4, 'sleigh'); put(5, 1, 'sleigh'); }
  if (id === 'wheel') { put(1, 1, 'chime'); put(3, 4, 'chime'); put(5, 0, 'chime'); }
  return g;
}

export function simulate(spins, rand = Math.random) {
  let returned = 0;
  let hits = 0;
  const parts = Object.fromEntries(['cluster', ...BONUS_ORDER].map((k) => [k, 0]));
  const trig = Object.fromEntries(BONUS_ORDER.map((k) => [k, 0]));
  for (let i = 0; i < spins; i++) {
    const day = 1 + (i % 25);
    const result = playSpin(rand, { date: { year: 2026, month: 12, day }, repeat: rand() < 0.35 });
    parts.cluster += result.base;
    if (result.base > 0 || result.bonuses.length) hits += 1;
    for (const b of result.bonuses) {
      parts[b.id] += b.total;
      trig[b.id] += 1;
    }
    returned += result.total;
  }
  for (const k in parts) parts[k] /= spins;
  const freq = Object.fromEntries(Object.entries(trig).map(([k, v]) => [k, v ? Math.round(spins / v) : null]));
  return { rtp: returned / spins, hit: hits / spins, parts, freq, spins };
}
