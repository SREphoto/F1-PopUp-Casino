// Gremlins math tests: node --test gremlins/js/gremlins-math.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simulate, grid, evaluate, expandGrid, colMults, baseExpandPlan, COL_CHARS, COL_MULT, MULT_CAP,
  showdownStage, showdownStep, showdownTotal, playShowdown, SHOWDOWN_STAGES, SHOWDOWN_MIN,
  freeSpinStep, playFree, FREE_SPINS, RULES_LADDER,
  playHoldSpin, landCell, hsTotal, JACKPOTS, HS_RESPINS, HS_TRIGGER,
  chaosTiles, scoreChaos, playChaos, applyMeter, METER_CAP, RULES_REELS,
} from './gremlins-math.mjs';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('RTP 95.0-97.0% and hit rate 35-41% (fixed seed, 600k spins)', () => {
  const r = simulate(600_000, mulberry32(20261208));
  const rtp = r.rtp * 100, hit = r.hit * 100;
  console.log(JSON.stringify({ rtp: +rtp.toFixed(2), hit: +hit.toFixed(2), parts: Object.fromEntries(Object.entries(r.parts).map(([k, v]) => [k, +(v * 100).toFixed(2)])), oneIn: r.freq }));
  assert.ok(rtp >= 95.0 && rtp <= 97.0, `RTP ${rtp}`);
  assert.ok(hit >= 35 && hit <= 41, `hit ${hit}`);
});

test('rules scatters only land on reels 1, 3, 5', () => {
  const r = mulberry32(2);
  for (let i = 0; i < 3000; i++) {
    const g = grid('base', r);
    [1, 3].forEach((c) => assert.ok(!g[c].includes('rules')));
  }
  assert.deepEqual(RULES_REELS, [0, 2, 4]);
});

test('expanded character columns multiply the lines through them (capped)', () => {
  const g = [['car', 'box', 'snack'], ['box', 'wild', 'snack'], ['car', 'blender', 'kate'], ['snack', 'box', 'kate'], ['rand', 'mrwing', 'billy']];
  const plan = baseExpandPlan(g, () => 0.99);
  assert.deepEqual(plan.cols, [1]);
  const plain = evaluate(expandGrid(g, plan.cols));
  const mult = evaluate(expandGrid(g, plan.cols), colMults(plan.cols, ['gizmo']));
  assert.equal(mult.lineBets, plain.lineBets * 3);
  const capped = evaluate(expandGrid(g, [1, 2, 3]), [1, 3, 3, 3, 1]);
  assert.ok(capped.wins.every((w) => w.mult <= MULT_CAP));
  assert.deepEqual(COL_CHARS, ['gizmo', 'billy', 'mrwing', 'stripe']);
  assert.equal(COL_MULT.gizmo, 3);
});

test('department store showdown: 3 stages, each stage has one ambush, payout never below consolation', () => {
  SHOWDOWN_STAGES.forEach((_, i) => {
    const t = showdownStage(i, mulberry32(i + 1));
    assert.equal(t.filter((x) => x.kind === 'ambush').length, 1);
  });
  let s = { credits: 0, mult: 1, cleared: 0, over: false, escaped: false, stage: 0 };
  s = showdownStep(s, { kind: 'safe', v: 2 });
  s = showdownStep(s, { kind: 'gizmo-boost' });
  s = showdownStep(s, { kind: 'safe', v: 4 });
  assert.equal(s.escaped, true);
  assert.equal(showdownTotal(s), (2 + 1 + 4) * 2 * 2);
  const r = mulberry32(4);
  for (let i = 0; i < 5000; i++) assert.ok(playShowdown(r) >= SHOWDOWN_MIN);
});

test('portal free spins: Gizmo sticks for 2 more spins and fills the 3-Rules ladder', () => {
  const fs = { sticky: new Map(), drops: 0, level: 0 };
  const g = [['gizmo', 'snack', 'box'], ['car', 'snack', 'box'], ['gizmo', 'kate', 'car'], ['gizmo', 'box', 'snack'], ['car', 'kate', 'snack']];
  const r1 = freeSpinStep(fs, () => 0.99, g);
  assert.equal(r1.fresh.length, 3);
  assert.equal(fs.level, 1);
  assert.equal(r1.mult, RULES_LADDER[1]);
  assert.equal(r1.extraSpins, 2);
  const blank = [['car', 'snack', 'box'], ['car', 'snack', 'box'], ['kate', 'kate', 'car'], ['snack', 'box', 'snack'], ['car', 'kate', 'snack']];
  const r2 = freeSpinStep(fs, () => 0.99, blank);
  assert.equal(r2.grid[0][0], 'wild');
  freeSpinStep(fs, () => 0.99, blank);
  assert.equal(fs.sticky.size, 0);
  assert.deepEqual(FREE_SPINS, { 3: 8, 4: 12, 5: 16 });
  const rr = mulberry32(9);
  for (let i = 0; i < 300; i++) assert.ok(playFree(8, rr) >= 0);
});

test('portal free spins flashlight beam turns the row between Billy and Gizmo wild', () => {
  const fs = { sticky: new Map(), drops: 0, level: 0 };
  const g = [['car', 'gizmo', 'box'], ['car', 'snack', 'box'], ['kate', 'box', 'car'], ['billy', 'box', 'snack'], ['car', 'kate', 'snack']];
  const r = freeSpinStep(fs, () => 0.99, g);
  assert.deepEqual(r.beam.map(([c]) => c), [0, 1, 2, 3]);
  assert.ok([0, 1, 2, 3].every((c) => r.grid[c][1] === 'wild'));
});

test('after midnight hold & spin: respins reset to 3, helpers work, full board pays 500x GRAND', () => {
  assert.equal(HS_RESPINS, 3); assert.equal(HS_TRIGGER, 6); assert.equal(JACKPOTS.GRAND, 500);
  const cells = Array(15).fill(null);
  cells[0] = { kind: 'clock', v: 2 }; cells[4] = { kind: 'clock', v: 3 };
  landCell(cells, 1, (() => { let k = 0; return () => (k++ === 0 ? 0.01 : 0.5); })()); // collector (Brain)
  assert.equal(cells[1].helper, 'collector');
  assert.equal(cells[1].v, 5);
  landCell(cells, 7, (() => { let k = 0; return () => (k++ === 0 ? 0.1 : 0.5); })()); // booster (Cinema 3D)
  assert.equal(cells[7].helper, 'booster');
  assert.equal(cells[0].v, 3);
  const full = playHoldSpin([0, 1, 2, 3, 4, 5], () => 0.001);
  assert.equal(full.full, true);
  assert.ok(full.total >= 500);
  const r = mulberry32(12);
  for (let i = 0; i < 2000; i++) { const x = playHoldSpin([0, 3, 6, 9, 12, 14], r); assert.ok(x.filled >= 6 && x.filled <= 15); }
  assert.equal(hsTotal(Array(15).fill({ kind: 'clock', v: 1 })).total, 515);
});

test('clamp tower chaos pick: 12 tiles with 2 water splashes, ends on second splash', () => {
  const t = chaosTiles(mulberry32(3));
  assert.equal(t.length, 12);
  assert.equal(t.filter((x) => x.kind === 'splash').length, 2);
  const s = scoreChaos([{ kind: 'coin', v: 1 }, { kind: 'mult', v: 1 }, { kind: 'splash' }, { kind: 'daffy', v: 1 }, { kind: 'splash' }], 3);
  assert.equal(s.totalBets, 2 * 2 * 3);
  const r = mulberry32(8);
  for (let i = 0; i < 3000; i++) assert.ok(playChaos(r) >= 1);
});

test('midnight rule meter launches chaos pick once per METER_CAP clocks', () => {
  const m = { charge: 0 };
  assert.equal(applyMeter(m, METER_CAP - 1), 0);
  assert.equal(applyMeter(m, 1), 1);
  assert.equal(m.charge, 0);
});
