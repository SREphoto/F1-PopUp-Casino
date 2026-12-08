// Mushroom Hollow math tests: node --test casino/smurfs/js/smurfs-math.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simulate, grid, evaluate, expandGrid, colMults, baseExpandPlan, COL_CHARS, COL_MULT, MULT_CAP,
  escapeStage, escapeStep, escapeTotal, playEscape, ESCAPE_STAGES, ESCAPE_MIN,
  freeSpinStep, playFree, FREE_SPINS, CAULDRON_LADDER,
  playHoldSpin, landCell, hsTotal, JACKPOTS, HS_RESPINS, HS_TRIGGER,
  presentTiles, scorePresents, playPresents, applyMeter, METER_CAP, GIFT_REELS,
} from './smurfs-math.mjs';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('RTP 94.5-97.5% and hit rate 35-41% (fixed seed, 600k spins)', () => {
  const r = simulate(600_000, mulberry32(20261124));
  const rtp = r.rtp * 100, hit = r.hit * 100;
  console.log(JSON.stringify({ rtp: +rtp.toFixed(2), hit: +hit.toFixed(2), parts: Object.fromEntries(Object.entries(r.parts).map(([k, v]) => [k, +(v * 100).toFixed(2)])), oneIn: r.freq }));
  assert.ok(rtp >= 94.5 && rtp <= 97.5, `RTP ${rtp}`);
  assert.ok(hit >= 35 && hit <= 41, `hit ${hit}`);
});

test('gift scatters only land on reels 1, 3, 5', () => {
  const r = mulberry32(2);
  for (let i = 0; i < 3000; i++) {
    const g = grid('base', r);
    [1, 3].forEach((c) => assert.ok(!g[c].includes('gift')));
  }
  assert.deepEqual(GIFT_REELS, [0, 2, 4]);
});

test('expanded character columns multiply the lines through them (capped)', () => {
  const g = [['house', 'pie', 'leaf'], ['pie', 'wild', 'leaf'], ['house', 'capflute', 'clever'], ['leaf', 'pie', 'clever'], ['grumpy', 'strong', 'girl']];
  const plan = baseExpandPlan(g, () => 0.99);
  assert.deepEqual(plan.cols, [1]);
  const plain = evaluate(expandGrid(g, plan.cols));
  const mult = evaluate(expandGrid(g, plan.cols), colMults(plan.cols, ['elder']));
  assert.equal(mult.lineBets, plain.lineBets * 3);
  const capped = evaluate(expandGrid(g, [1, 2, 3]), [1, 3, 3, 3, 1]);
  assert.ok(capped.wins.every((w) => w.mult <= MULT_CAP));
  assert.deepEqual(COL_CHARS, ['elder', 'girl', 'strong', 'clever']);
  assert.equal(COL_MULT.elder, 3);
});

test('cage escape: 3 stages, each stage has one cat, payout never below the consolation', () => {
  ESCAPE_STAGES.forEach((_, i) => {
    const t = escapeStage(i, mulberry32(i + 1));
    assert.equal(t.filter((x) => x.kind === 'cat').length, 1);
  });
  let s = { credits: 0, mult: 1, freed: 0, over: false, escaped: false, stage: 0 };
  s = escapeStep(s, { kind: 'safe', v: 2 }); s = escapeStep(s, { kind: 'boom' }); s = escapeStep(s, { kind: 'safe', v: 4 });
  assert.equal(s.escaped, true);
  assert.equal(escapeTotal(s), (2 + 1 + 4) * 2 * 2);
  const r = mulberry32(4);
  for (let i = 0; i < 5000; i++) assert.ok(playEscape(r) >= ESCAPE_MIN);
});

test('potion lab: Primrose sticks for 2 more spins and fills the cauldron ladder', () => {
  const fs = { sticky: new Map(), drops: 0, level: 0 };
  const g = [['girl', 'leaf', 'pie'], ['house', 'leaf', 'pie'], ['girl', 'clever', 'house'], ['girl', 'pie', 'leaf'], ['house', 'clever', 'leaf']];
  const r1 = freeSpinStep(fs, () => 0.99, g);
  assert.equal(r1.fresh.length, 3);
  assert.equal(fs.level, 1);
  assert.equal(r1.mult, CAULDRON_LADDER[1]);
  assert.equal(r1.extraSpins, 2);
  const blank = [['house', 'leaf', 'pie'], ['house', 'leaf', 'pie'], ['clever', 'clever', 'house'], ['leaf', 'pie', 'leaf'], ['house', 'clever', 'leaf']];
  const r2 = freeSpinStep(fs, () => 0.99, blank);
  assert.equal(r2.grid[0][0], 'wild');
  freeSpinStep(fs, () => 0.99, blank);
  assert.equal(fs.sticky.size, 0);
  assert.deepEqual(FREE_SPINS, { 3: 8, 4: 12, 5: 16 });
  const rr = mulberry32(9);
  for (let i = 0; i < 300; i++) assert.ok(playFree(8, rr) >= 0);
});

test('potion lab duo beam turns the row between Elder and Primrose wild', () => {
  const fs = { sticky: new Map(), drops: 0, level: 0 };
  const g = [['house', 'girl', 'pie'], ['house', 'leaf', 'pie'], ['clever', 'pie', 'house'], ['elder', 'pie', 'leaf'], ['house', 'clever', 'leaf']];
  const r = freeSpinStep(fs, () => 0.99, g);
  assert.deepEqual(r.beam.map(([c]) => c), [0, 1, 2, 3]);
  assert.ok([0, 1, 2, 3].every((c) => r.grid[c][1] === 'wild'));
});

test('berry harvest: respins reset to 3, helpers work, full board pays the 500x GRAND', () => {
  assert.equal(HS_RESPINS, 3); assert.equal(HS_TRIGGER, 6); assert.equal(JACKPOTS.GRAND, 500);
  const cells = Array(15).fill(null);
  cells[0] = { kind: 'berry', v: 2 }; cells[4] = { kind: 'berry', v: 3 };
  landCell(cells, 1, (() => { let k = 0; return () => (k++ === 0 ? 0.01 : 0.5); })()); // collector
  assert.equal(cells[1].helper, 'collector');
  assert.equal(cells[1].v, 5);
  landCell(cells, 7, (() => { let k = 0; return () => (k++ === 0 ? 0.1 : 0.5); })()); // booster
  assert.equal(cells[7].helper, 'booster');
  assert.equal(cells[0].v, 3);
  const full = playHoldSpin([0, 1, 2, 3, 4, 5], () => 0.001);
  assert.equal(full.full, true);
  assert.ok(full.total >= 500);
  const r = mulberry32(12);
  for (let i = 0; i < 2000; i++) { const x = playHoldSpin([0, 3, 6, 9, 12, 14], r); assert.ok(x.filled >= 6 && x.filled <= 15); }
  assert.equal(hsTotal(Array(15).fill({ kind: 'berry', v: 1 })).total, 515);
});

test("Jinx's present pick: 12 presents with exactly 2 booms, ends on the second boom", () => {
  const t = presentTiles(mulberry32(3));
  assert.equal(t.length, 12);
  assert.equal(t.filter((x) => x.kind === 'boom').length, 2);
  const s = scorePresents([{ kind: 'coin', v: 1 }, { kind: 'mult', v: 1 }, { kind: 'boom' }, { kind: 'grumble', v: 1 }, { kind: 'boom' }], 3);
  assert.equal(s.totalBets, 2 * 2 * 3);
  const r = mulberry32(8);
  for (let i = 0; i < 3000; i++) assert.ok(playPresents(r) >= 1, 'mega present is at least x2 on a 0.5x floor');
});

test('elixir tube launches the present pick once per METER_CAP baskets', () => {
  const m = { charge: 0 };
  assert.equal(applyMeter(m, METER_CAP - 1), 0);
  assert.equal(applyMeter(m, 1), 1);
  assert.equal(m.charge, 0);
});
