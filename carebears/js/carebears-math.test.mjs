// Care Bears math tests — run with: node --test casino/carebears/js/carebears-math.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simulate, grid, evaluate, expandGrid, baseExpandCols, freeExpandCols, EXPAND_REELS, COL_BEARS,
  heartPrize, playHoldSpin, JACKPOTS, HS_RESPINS, NLINES, applyMeter, METER_CAP,
  chargeTiles, scoreCharge, playCharge, CHARGE_MAX_MULT, PICKS, PICK_BEAMS, FREE_SPINS,
} from './carebears-math.mjs';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('RTP lands in 94–98% and hit rate in 38–45% (seeded 600k spins)', () => {
  const res = simulate(600_000, mulberry32(20261124));
  const rtp = res.rtp * 100, hit = res.hit * 100;
  console.log(JSON.stringify({ rtp: +rtp.toFixed(2), hit: +hit.toFixed(2), parts: Object.fromEntries(Object.entries(res.parts).map(([k, v]) => [k, +(v * 100).toFixed(2)])) }));
  assert.ok(rtp >= 94 && rtp <= 98, `RTP ${rtp.toFixed(2)}% outside 94–98%`);
  assert.ok(hit >= 38 && hit <= 45, `hit ${hit.toFixed(2)}% outside 38–45%`);
});

test('expandGrid turns whole columns into Rainbow Heart Wilds without mutating input', () => {
  const g = grid('base', mulberry32(1));
  const copy = JSON.stringify(g);
  const ex = expandGrid(g, [2]);
  assert.deepEqual(ex[2], ['wild', 'wild', 'wild']);
  assert.equal(JSON.stringify(g), copy);
  assert.deepEqual(ex[0], g[0]);
});

test('base wild on reels 2–4 expands; an expanded middle column never lowers the line win', () => {
  const g = [['cheer', 'shake', 'grumpy'], ['shake', 'wild', 'goodluck'], ['cheer', 'funshine', 'goodluck'], ['shake', 'grumpy', 'funshine'], ['goodluck', 'shake', 'cheer']];
  const { cols } = baseExpandCols(g, () => 0.99);
  assert.deepEqual(cols, [1]);
  assert.ok(evaluate(expandGrid(g, cols)).lineBets >= evaluate(g).lineBets);
  const none = [['cheer', 'shake', 'grumpy'], ['shake', 'cheer', 'goodluck'], ['cheer', 'funshine', 'goodluck'], ['shake', 'grumpy', 'funshine'], ['wild', 'shake', 'cheer']];
  assert.deepEqual(baseExpandCols(none, () => 0.99).cols, []);           // reel 5 wild never expands
  assert.equal(baseExpandCols(none, () => 0).surge, true);                 // Stomach Power Surge
  assert.ok(EXPAND_REELS.every((c) => c >= 1 && c <= 3));
  assert.equal(COL_BEARS.length, 4);
});

test('free spins beams hit 1–2 distinct reels', () => {
  const r = mulberry32(7);
  for (let i = 0; i < 2000; i++) {
    const c = freeExpandCols(r);
    assert.ok(c.length >= 1 && c.length <= 2);
    assert.equal(new Set(c).size, c.length);
    assert.ok(c.every((x) => x >= 0 && x <= 4));
  }
  assert.deepEqual(FREE_SPINS, { 3: 8, 4: 12, 5: 15 });
});

test('Hold & Spin heart prizes: credits 2–15× total bet, jackpots in line-bet units', () => {
  const r = mulberry32(3);
  for (let i = 0; i < 5000; i++) {
    const p = heartPrize(r);
    if (p.kind === 'credit') assert.ok(p.x >= 2 && p.x <= 15 && p.v === p.x);
    else { assert.ok(['MINI', 'MINOR', 'MAJOR'].includes(p.name)); assert.equal(p.v, JACKPOTS[p.name] / NLINES); }
  }
  assert.deepEqual(JACKPOTS, { MINI: 25, MINOR: 50, MAJOR: 150, GRAND: 500 });
  assert.equal(HS_RESPINS, 3);
});

test('Hold & Spin rounds start with 4–5 hearts, terminate, and full board adds the GRAND', () => {
  const r = mulberry32(11);
  for (let i = 0; i < 3000; i++) {
    const res = playHoldSpin(r);
    assert.ok(res.filled >= 4 && res.filled <= 15);
    assert.equal(res.full, res.filled === 15);
    assert.ok(res.totalBets >= 8);
  }
  const always = playHoldSpin(() => 0.01); // every slot lands -> full board
  assert.equal(always.full, true);
  assert.ok(always.totalBets >= JACKPOTS.GRAND / NLINES);
});

test('heart meters launch Overdrive once per METER_CAP hearts', () => {
  const m = { charge: 0 };
  assert.equal(applyMeter(m, METER_CAP - 1), 0);
  assert.equal(applyMeter(m, 1), 1);
  assert.equal(m.charge, 0);
});

test('Rainbow Charge: 4 credit + 4 prism tiles, multiplier caps at ×5', () => {
  const t = chargeTiles(mulberry32(5));
  assert.equal(t.length, 8);
  assert.equal(t.filter((x) => x.kind === 'mult').length, 4);
  const allMult = scoreCharge([...t.filter((x) => x.kind === 'mult'), { kind: 'credit', v: 3 }]);
  assert.equal(allMult.mult, CHARGE_MAX_MULT);
  assert.equal(allMult.totalBets, 15);
  const r = mulberry32(9);
  for (let i = 0; i < 5000; i++) assert.ok(playCharge(r) >= 1, 'Rainbow Charge always pays at least one credit bear');
});

test('Wishing Star picker offers the 5 belly-power bears with beam colors', () => {
  assert.deepEqual(Object.keys(PICKS).sort(), ['cheer', 'funshine', 'goodluck', 'grumpy', 'tenderheart']);
  for (const k of Object.keys(PICKS)) assert.match(PICK_BEAMS[k].color, /^#[0-9a-f]{6}$/i);
});
