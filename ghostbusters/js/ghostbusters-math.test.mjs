import {
  COLS, ROWS, LINES, spinGrid, detectNewExpansions, evaluate,
  simulateTrapHoldAndSpin, rollBossMult,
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

const rng = mulberry32(19840608);
const SPINS = 200000;
const LINE_BET = 1;
const TOTAL_BET = LINES.length * LINE_BET;

let wagered = 0, returned = 0, lineRet = 0, freeRet = 0, trapRet = 0, bossRet = 0, hits = 0;
let lockedCols = {};

for (let i = 0; i < SPINS; i++) {
  wagered += TOTAL_BET;
  const grid = spinGrid('base', rng);
  const newly = detectNewExpansions(grid, lockedCols);
  for (const c in newly) lockedCols[c] = { ...newly[c], spinsLeft: 2 };
  const res = evaluate(grid, lockedCols);
  let spinWin = res.linePay * LINE_BET;
  lineRet += spinWin;

  if (res.trapBonus) {
    const hs = simulateTrapHoldAndSpin(res.traps, rng);
    const w = hs.sumMult * TOTAL_BET;
    trapRet += w; spinWin += w;
  }
  if (res.bossBonus) {
    const w = rollBossMult(rng) * TOTAL_BET;
    bossRet += w; spinWin += w;
  }
  if (res.freeSpins > 0) {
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

const rtp = (returned / wagered) * 100;
const hitRate = (hits / SPINS) * 100;
console.log(JSON.stringify({
  grid: `${ROWS}x${COLS}`,
  spins: SPINS,
  rtp: rtp.toFixed(2) + '%',
  lineRtp: ((lineRet / wagered) * 100).toFixed(2) + '%',
  freeRtp: ((freeRet / wagered) * 100).toFixed(2) + '%',
  trapRtp: ((trapRet / wagered) * 100).toFixed(2) + '%',
  bossRtp: ((bossRet / wagered) * 100).toFixed(2) + '%',
  hitRate: hitRate.toFixed(2) + '%',
}, null, 2));

if (rtp < 94.5 || rtp > 98.5) process.exit(1);
if (hitRate < 38) process.exit(1);
