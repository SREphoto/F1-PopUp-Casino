import {
  COLS, ROWS, LINES, spinGrid, detectNewExpansions, evaluate,
  simulateTrapHoldAndSpin, simulateBossBonus, spinBossGrid, evaluateBoss, BOSS_START_SPINS, BOSS_SPIN_CAP,
  meterCharges, applyMeter, METER_CAP, breachPlan, BREACH_GHOSTS,
} from './ghostbusters-math.mjs';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(Number(process.env.SEED || 19840608));
const SPINS = Number(process.env.SPINS || 400000);
const LINE_BET = 1;
const TOTAL_BET = LINES.length * LINE_BET;

let wagered = 0, returned = 0, lineRet = 0, freeRet = 0, trapRet = 0, bossRet = 0, breachRet = 0, hits = 0;
let nTrap = 0, nBoss = 0, nFree = 0, nBreach = 0;
let lockedCols = {};
const meter = { charge: 0 };

for (let i = 0; i < SPINS; i++) {
  wagered += TOTAL_BET;
  const grid = spinGrid('base', rng);
  const newly = detectNewExpansions(grid, lockedCols);
  for (const c in newly) lockedCols[c] = { ...newly[c], spinsLeft: 2 };
  const res = evaluate(grid, lockedCols);
  let spinWin = res.linePay * LINE_BET;
  lineRet += spinWin;

  // Containment tubes (base game only)
  if (applyMeter(meter, meterCharges(grid))) {
    const plan = breachPlan(rng);
    const w = plan.mult * TOTAL_BET;
    breachRet += w; spinWin += w; nBreach++;
  }
  if (res.trapBonus) {
    const hs = simulateTrapHoldAndSpin(grid, rng);
    const w = hs.sumMult * TOTAL_BET;
    trapRet += w; spinWin += w; nTrap++;
  }
  if (res.bossBonus) {
    const b = simulateBossBonus(rng);
    const w = b.totalMult * TOTAL_BET;
    bossRet += w; spinWin += w; nBoss++;
  }
  if (res.freeSpins > 0) {
    nFree++;
    let fsLeft = res.freeSpins;
    const fsLocked = {};
    while (fsLeft > 0) {
      fsLeft--;
      const fg = spinGrid('free', rng);
      const fn = detectNewExpansions(fg, fsLocked);
      for (const c in fn) fsLocked[c] = { ...fn[c], spinsLeft: 99 };
      const fr = evaluate(fg, fsLocked);
      const fw = fr.linePay * LINE_BET;
      freeRet += fw; spinWin += fw;
      if (fr.freeSpins > 0) fsLeft += Math.min(8, fr.freeSpins);
    }
  }

  for (const c in lockedCols) {
    lockedCols[c].spinsLeft--;
    if (lockedCols[c].spinsLeft <= 0) delete lockedCols[c];
  }
  returned += spinWin;
  if (spinWin > 0) hits++;
}

// Sanity: Stay Puft Showdown persistent x2/x3/x4 and extra spins, plus breach plans.
for (let i = 0; i < 2000; i++) {
  const b = simulateBossBonus(rng);
  if (b.spins < BOSS_START_SPINS || b.spins > BOSS_SPIN_CAP || b.totalMult < 0) {
    console.error('bad boss simulation', b);
    process.exit(1);
  }
  const locked = new Map();
  const sp = spinBossGrid(locked, rng);
  const ev = evaluateBoss(sp.grid, locked);
  if (sp.grid.length !== COLS || ev.linePay < 0) {
    console.error('bad boss grid', sp, ev);
    process.exit(1);
  }
  const p = breachPlan(rng);
  const all = [...p.picks, ...p.leftovers];
  const count = (arr, id) => arr.filter((x) => x === id).length;
  if (all.length !== 12) { console.error('bad breach board', p); process.exit(1); }
  for (const g of BREACH_GHOSTS) {
    if (count(all, g.id) !== 3) { console.error('bad breach counts', p); process.exit(1); }
    const firstTo3 = p.picks.findIndex((_, k) => count(p.picks.slice(0, k + 1), g.id) === 3);
    if (g.id === p.winner.id ? firstTo3 !== p.picks.length - 1 : firstTo3 !== -1) { console.error('bad breach order', p); process.exit(1); }
  }
}

const pct = (x) => ((x / wagered) * 100).toFixed(2) + '%';
const rtp = (returned / wagered) * 100;
const hitRate = (hits / SPINS) * 100;
console.log(JSON.stringify({
  grid: `${ROWS}x${COLS}`,
  spins: SPINS,
  rtp: rtp.toFixed(2) + '%',
  lineRtp: pct(lineRet),
  freeRtp: pct(freeRet),
  trapRtp: pct(trapRet),
  bossRtp: pct(bossRet),
  breachRtp: pct(breachRet),
  oneIn: {
    free: Math.round(SPINS / Math.max(1, nFree)),
    trap: Math.round(SPINS / Math.max(1, nTrap)),
    boss: Math.round(SPINS / Math.max(1, nBoss)),
    breach: Math.round(SPINS / Math.max(1, nBreach)),
  },
  meterCap: METER_CAP,
  hitRate: hitRate.toFixed(2) + '%',
}, null, 2));

if (rtp < 94.5 || rtp > 98.5) { console.error('RTP out of the 94.5 to 98.5% band'); process.exit(1); }
if (hitRate < 38) process.exit(1);
