// Sleep Token slot math checks. Run: node --test casino/sleeptoken/js/sleeptoken-math.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLS, ROWS, LINES, BASE_WEIGHTS, spinGrid, detectNewExpansions, evaluate, simulateHoldAndSpin,
  CURTAIN_BOXES, CURTAIN_START_SPINS, CURTAIN_SPIN_CAP, CURTAIN_LINE_SCALE, CURTAIN_BANDS, CURTAIN_BAND_KEYS,
  CURTAIN_WEIGHTS, COIN_VALUES, setupCurtainBonus, spinCurtainGrid, evaluateCurtain, simulateCurtainBonus,
} from './sleeptoken-math.mjs';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LINE_BET = 1;
const TOTAL_BET = LINES.length * LINE_BET; // 10

test('base reels carry the retuned Ritual Chest / Jerry weights', () => {
  assert.deepEqual(BASE_WEIGHTS.map((w) => w.chest), [4.0, 4.0, 4.0, 4.0, 3.9]);
  assert.deepEqual(BASE_WEIGHTS.map((w) => w.jerry), [16.2, 16.2, 16.2, 16.2, 16.2]);
});

test('curtain bonus configuration matches the verified spec', () => {
  assert.deepEqual([...CURTAIN_BOXES].sort(), [2, 2, 3, 4, 5]);
  assert.equal(CURTAIN_START_SPINS, 4);
  assert.equal(CURTAIN_SPIN_CAP, 20);
  assert.equal(CURTAIN_LINE_SCALE, 1 / 3);
  assert.deepEqual(CURTAIN_BAND_KEYS.sort(), ['sheep_smokin', 'sleep_and_broke_man', 'sleepy_tolkien', 'street_polka']);
  for (const k of CURTAIN_BAND_KEYS) {
    for (const f of ['name', 'sticky', 'bwild', 'plus1', 'coin']) assert.ok(CURTAIN_BANDS[k][f], `${k}.${f}`);
  }
  assert.deepEqual(CURTAIN_WEIGHTS.map((w) => w.sticky || 0), [0, 1.8, 1.8, 1.8, 0]);
  assert.deepEqual(CURTAIN_WEIGHTS.map((w) => w.bwild || 0), [0, 1.3, 1.3, 1.3, 1.3]);
  assert.deepEqual(CURTAIN_WEIGHTS.map((w) => w.plus1), [2.6, 2.6, 2.6, 2.6, 2.6]);
  assert.deepEqual(CURTAIN_WEIGHTS.map((w) => w.coin), [1.1, 1.1, 1.1, 1.1, 1.1]);
  for (const w of CURTAIN_WEIGHTS) {
    assert.equal(w.wild, undefined, 'no Crimson Seal wild on curtain reels');
    for (const k of ['portal', 'eclipse', 'chest', 'vessel', 'ii', 'iii', 'iv']) assert.equal(w[k], undefined, k);
  }
  const coinMean = COIN_VALUES.reduce((a, o) => a + o.v * o.w, 0) / COIN_VALUES.reduce((a, o) => a + o.w, 0);
  assert.ok(Math.abs(coinMean - 0.32) < 1e-9, `coin mean ${coinMean}`);
});

test('setupCurtainBonus shuffles [2,2,3,4,5] and picks bands uniformly', () => {
  const rng = mulberry32(7);
  const bandCount = Object.fromEntries(CURTAIN_BAND_KEYS.map((k) => [k, 0]));
  const firstBox = { 2: 0, 3: 0, 4: 0, 5: 0 };
  const N = 40000;
  for (let i = 0; i < N; i++) {
    const { boxes, band } = setupCurtainBonus(rng);
    assert.deepEqual([...boxes].sort(), [2, 2, 3, 4, 5]);
    bandCount[band]++; firstBox[boxes[0]]++;
  }
  for (const k of CURTAIN_BAND_KEYS) assert.ok(Math.abs(bandCount[k] / N - 0.25) < 0.012, `${k} ${bandCount[k]}`);
  assert.ok(Math.abs(firstBox[2] / N - 0.4) < 0.012);
  for (const m of [3, 4, 5]) assert.ok(Math.abs(firstBox[m] / N - 0.2) < 0.012);
});

test('curtain reels: special symbol rates, max one +1/coin per reel, locked cells never re-roll', () => {
  const rng = mulberry32(99);
  const N = 120000;
  const hits = { sticky: [0, 0, 0, 0, 0], bwild: [0, 0, 0, 0, 0], plus1: [0, 0, 0, 0, 0], coin: [0, 0, 0, 0, 0] };
  const locked = new Set([1 * ROWS + 0, 3 * ROWS + 2]);
  for (let i = 0; i < N; i++) {
    const { grid, coins } = spinCurtainGrid(locked, rng);
    assert.equal(grid[1][0], 'sticky');
    assert.equal(grid[3][2], 'sticky');
    for (let c = 0; c < COLS; c++) {
      let p = 0, k = 0;
      for (let r = 0; r < ROWS; r++) {
        const s = grid[c][r];
        if (locked.has(c * ROWS + r)) continue;
        if (hits[s]) hits[s][c]++;
        if (s === 'plus1') p++;
        if (s === 'coin') { k++; assert.ok(coins[c * ROWS + r] > 0); }
      }
      assert.ok(p <= 1 && k <= 1);
    }
  }
  // Unlocked cells per reel: reels 1 & 3 have 2 free cells, others 3.
  const cells = [3, 2, 3, 2, 3].map((n) => n * N);
  const rate = (k, c) => hits[k][c] / cells[c];
  assert.equal(hits.sticky[0] + hits.sticky[4] + hits.bwild[0], 0, 'reel restrictions');
  for (const c of [1, 2, 3]) assert.ok(Math.abs(rate('sticky', c) - 0.0213) < 0.002, `sticky reel ${c} ${rate('sticky', c)}`);
  for (const c of [1, 2, 3, 4]) assert.ok(Math.abs(rate('bwild', c) - 0.0155) < 0.002, `bwild reel ${c}`);
  for (let c = 0; c < COLS; c++) {
    assert.ok(rate('plus1', c) > 0.026 && rate('plus1', c) < 0.033, `plus1 reel ${c} ${rate('plus1', c)}`);
    assert.ok(rate('coin', c) > 0.0115 && rate('coin', c) < 0.0145, `coin reel ${c} ${rate('coin', c)}`);
  }
});

test('evaluateCurtain treats Persistent + Band Wilds as Wild and pays nothing for +1 / coins', () => {
  const g = [['bike', 'jerry', 'mic'], ['sticky', 'mic', 'jerry'], ['bwild', 'angel', 'reaper'], ['bike', 'vmoth', 'jerry'], ['mic', 'plus1', 'coin']];
  const res = evaluateCurtain(g);
  const top = res.wins.find((w) => w.line === 1); // top straight: bike, sticky, bwild, bike, mic
  assert.equal(top.sym, 'bike'); assert.equal(top.n, 4); assert.equal(top.pay, 26);
  const allPlus = [['plus1', 'coin', 'plus1'], ['coin', 'plus1', 'coin'], ['plus1', 'coin', 'plus1'], ['coin', 'plus1', 'coin'], ['plus1', 'coin', 'plus1']];
  assert.equal(evaluateCurtain(allPlus).linePay, 0);
});

test('curtain bonus: 4 start spins, cap 20, averages match the 200k-round verification', () => {
  const rng = mulberry32(31337);
  const N = 200000;
  let win = 0, spins = 0, live = 0, stickyAny = 0, coinAny = 0, plusAny = 0, maxSpins = 0, minSpins = 99;
  const byMult = { 2: [0, 0], 3: [0, 0], 4: [0, 0], 5: [0, 0] };
  for (let i = 0; i < N; i++) {
    const { boxes } = setupCurtainBonus(rng);
    const mult = boxes[Math.floor(rng() * 5)];
    const r = simulateCurtainBonus(mult, rng);
    win += r.win; spins += r.spins; live += r.live;
    if (r.sticky) stickyAny++;
    if (r.coins) coinAny++;
    if (r.plus1) plusAny++;
    maxSpins = Math.max(maxSpins, r.spins); minSpins = Math.min(minSpins, r.spins);
    byMult[mult][0] += r.win; byMult[mult][1]++;
  }
  const stats = {
    avgWinXTB: +(win / N).toFixed(3), avgSpins: +(spins / N).toFixed(3),
    pctSpinsWithSpecial: +(100 * live / spins).toFixed(2), pctGe1Sticky: +(100 * stickyAny / N).toFixed(2),
    pctGe1Coin: +(100 * coinAny / N).toFixed(2), pctGe1Plus: +(100 * plusAny / N).toFixed(2), maxSpins, minSpins,
    byMult: Object.fromEntries(Object.entries(byMult).map(([m, [w, n]]) => [`x${m}`, +(w / n).toFixed(3)])),
  };
  console.log('Curtain Bonus 200k:', JSON.stringify(stats));
  assert.equal(minSpins, CURTAIN_START_SPINS);
  assert.ok(maxSpins <= CURTAIN_SPIN_CAP);
  assert.ok(stats.avgWinXTB > 4.0 && stats.avgWinXTB < 4.45, `avg ${stats.avgWinXTB}`);
  assert.ok(stats.avgSpins > 6.9 && stats.avgSpins < 7.2, `spins ${stats.avgSpins}`);
  assert.ok(stats.pctSpinsWithSpecial > 62 && stats.pctSpinsWithSpecial < 66);
  assert.ok(stats.pctGe1Sticky > 70.5 && stats.pctGe1Sticky < 74);
  assert.ok(stats.pctGe1Plus > 82.5 && stats.pctGe1Plus < 86);
  assert.ok(stats.pctGe1Coin > 69 && stats.pctGe1Coin < 73.5);
});

test('full game 200k spins: RTP in band, hit rate, ~1 in 72.8 Curtain Bonus trigger', () => {
  const rng = mulberry32(20261122);
  const SPINS = 200000;
  let wagered = 0, returned = 0, lineRet = 0, freeRet = 0, eclipseRet = 0, curtainRet = 0, hits = 0;
  let expansions = 0, eclipseTriggers = 0, curtainTriggers = 0, freeTriggers = 0;
  let lockedCols = {};
  for (let i = 0; i < SPINS; i++) {
    wagered += TOTAL_BET;
    const grid = spinGrid('base', rng);
    const newly = detectNewExpansions(grid, lockedCols);
    for (const c in newly) { lockedCols[c] = { ...newly[c], spinsLeft: 2 }; expansions++; }
    const res = evaluate(grid, lockedCols);
    let spinWin = res.linePay * LINE_BET;
    lineRet += spinWin;
    if (res.eclipseBonus) {
      eclipseTriggers++;
      const w = simulateHoldAndSpin(res.eclipses, rng).sumMult * TOTAL_BET;
      eclipseRet += w; spinWin += w;
    }
    if (res.chestBonus) {
      curtainTriggers++;
      const { boxes } = setupCurtainBonus(rng);
      const mult = boxes[Math.floor(rng() * boxes.length)];
      const w = simulateCurtainBonus(mult, rng).win * TOTAL_BET;
      curtainRet += w; spinWin += w;
    }
    if (res.freeSpins > 0) {
      freeTriggers++;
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
  const pct = (x) => (100 * x / wagered);
  const rtp = pct(returned);
  const hitRate = 100 * hits / SPINS;
  const curtainOneIn = SPINS / curtainTriggers;
  console.log(JSON.stringify({
    grid: `${ROWS}x${COLS}`, lines: LINES.length, spins: SPINS,
    rtp: rtp.toFixed(2) + '%', lineRtp: pct(lineRet).toFixed(2) + '%', freeRtp: pct(freeRet).toFixed(2) + '%',
    eclipseRtp: pct(eclipseRet).toFixed(2) + '%', curtainRtp: pct(curtainRet).toFixed(2) + '%',
    hitRate: hitRate.toFixed(2) + '%', curtainOneIn: curtainOneIn.toFixed(1),
    expansions, eclipseTriggers, curtainTriggers, freeTriggers,
  }, null, 2));
  assert.ok(rtp >= 94.5 && rtp <= 98.5, `RTP ${rtp.toFixed(2)}% out of target band (94.5% - 98.5%)`);
  assert.ok(hitRate >= 41.0 && hitRate <= 43.5, `hit rate ${hitRate.toFixed(2)}%`);
  assert.ok(curtainOneIn > 66 && curtainOneIn < 80, `curtain 1 in ${curtainOneIn.toFixed(1)}`);
  assert.ok(pct(lineRet) > 65 && pct(lineRet) < 69.5, `line RTP ${pct(lineRet).toFixed(2)}%`);
});
