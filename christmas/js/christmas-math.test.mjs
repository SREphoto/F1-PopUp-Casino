// Christmas Extravaganza math tests.
// node --test casino/christmas/js/christmas-math.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simulate, evaluate, makeGrid, forceGrid, quietGrid, payFor, adventPrize, adventDoor,
  scriptPresents, scriptNose, scriptFactory, scriptList, scriptCookies, scriptGlobe,
  scriptWorkshop, scriptSleigh, scriptWheel, bonusesFrom, SLEIGH_REELS, BONUS_ORDER,
  GLOBE_GRAND, WORKSHOP_CAP, NICE_PAYS, COLS, ROWS,
} from './christmas-math.mjs';

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function empty() {
  return Array.from({ length: COLS }, () => Array(ROWS).fill('advent'));
}

test('RTP 95-97% (fixed seed, 200k spins)', () => {
  const r = simulate(200_000, mulberry32(20261125));
  const rtp = r.rtp * 100;
  const hit = r.hit * 100;
  console.log(JSON.stringify({
    rtp: +rtp.toFixed(2),
    hit: +hit.toFixed(2),
    parts: Object.fromEntries(Object.entries(r.parts).map(([k, v]) => [k, +(v * 100).toFixed(2)])),
    oneIn: r.freq,
  }));
  assert.ok(rtp >= 95 && rtp <= 97, `RTP ${rtp.toFixed(2)}`);
  assert.ok(hit > 15 && hit < 45, `hit ${hit.toFixed(2)}`);
  for (const id of BONUS_ORDER) assert.ok(r.freq[id] && r.freq[id] < 5000, `${id} never landed`);
});

test('clusters pay on side touches only, and wilds join one group', () => {
  const row = empty();
  for (let c = 0; c < 4; c++) row[c][0] = 'cane';
  assert.equal(evaluate(row).total, 0);
  row[4][0] = 'cane';
  assert.equal(evaluate(row).wins.length, 1);
  assert.equal(evaluate(row).wins[0].n, 5);
  assert.equal(evaluate(row).wins[0].pay, payFor('cane', 5));

  const diag = empty();
  [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]].forEach(([c, r]) => { diag[c][r] = 'bell'; });
  assert.equal(evaluate(diag).total, 0);

  const bridged = empty();
  bridged[0][2] = 'santa';
  bridged[1][2] = 'santa';
  bridged[2][2] = 'star';
  bridged[3][2] = 'santa';
  bridged[4][2] = 'santa';
  const win = evaluate(bridged);
  assert.equal(win.wins.length, 1);
  assert.equal(win.wins[0].sym, 'santa');
  assert.equal(win.wins[0].n, 5);

  const split = empty();
  split[0][1] = 'cane'; split[1][1] = 'cane'; split[2][1] = 'cane'; split[3][1] = 'cane';
  split[2][2] = 'star';
  split[2][3] = 'santa'; split[3][3] = 'santa'; split[4][3] = 'santa'; split[5][3] = 'santa';
  const both = evaluate(split);
  const paid = both.wins.map((w) => w.sym).sort();
  assert.deepEqual(paid, ['santa']);
});

test('sleigh symbols only land on reels 1, 3 and 6', () => {
  const rand = mulberry32(3);
  for (let i = 0; i < 2000; i++) {
    const g = makeGrid('base', rand);
    g.forEach((col, c) => {
      if (!SLEIGH_REELS.includes(c)) assert.ok(!col.includes('sleigh'));
    });
  }
});

test('advent prizes grow through December and Christmas Day is the biggest', () => {
  let prev = 0;
  for (let d = 1; d <= 24; d++) {
    assert.ok(adventPrize(d) > prev);
    prev = adventPrize(d);
  }
  assert.ok(adventPrize(25) > adventPrize(24));
  const door = adventDoor({ year: 2026, month: 12, day: 25 }, false);
  assert.equal(door.total, 36);
  assert.equal(door.kind, 'door');
  const extra = adventDoor({ year: 2026, month: 12, day: 25 }, true);
  assert.equal(extra.kind, 'extra');
  assert.equal(extra.total, 9);
  const practice = adventDoor({ year: 2026, month: 7, day: 4 }, false);
  assert.equal(practice.kind, 'practice');
  assert.equal(practice.inSeason, false);
  assert.equal(practice.total, adventPrize(12));
});

test('each forced board triggers its own bonus and the quiet board pays nothing', () => {
  assert.equal(evaluate(quietGrid()).total, 0);
  const date = { year: 2026, month: 12, day: 10 };
  for (const id of BONUS_ORDER) {
    const g = forceGrid(id);
    const bonuses = bonusesFrom(g, mulberry32(4), { date, repeat: false });
    assert.ok(bonuses.some((b) => b.id === id), id);
    assert.ok(bonuses.every((b) => b.total > 0 && b.total < 500), id);
    assert.equal(evaluate(g).total, 0, id);
  }
});

test('bonus scripts stay inside their caps', () => {
  const rand = mulberry32(11);
  for (let i = 0; i < 200; i++) {
    const p = scriptPresents(rand);
    assert.equal(p.tiles.length, 12);
    assert.equal(p.tiles.filter((t) => t.kind === 'coal').length, 2);
    assert.ok(p.total >= 1.5 && p.total <= 28);
    const n = scriptNose(rand);
    assert.ok(n.total >= 3.5 && n.total <= 26);
    const f = scriptFactory(rand);
    assert.equal(f.toys.length, 4);
    assert.ok(f.total >= 2 && f.total <= 24);
    const nice = scriptList('nice', rand);
    const naughty = scriptList('naughty', rand);
    assert.ok(NICE_PAYS.includes(nice.total));
    assert.ok(naughty.total === 4 || naughty.total === 20);
    const c = scriptCookies(rand);
    assert.equal(c.tray.length, 9);
    assert.ok(c.total >= 2 && c.total <= 26);
    const s = scriptSleigh(rand);
    assert.equal(s.houses.length, 6);
    assert.ok(s.total >= 3 && s.total <= 36);
    const w = scriptWheel(rand);
    assert.ok(w.slices.includes(w.total));
  }
  const full = scriptGlobe(() => 0);
  assert.equal(full.full, true);
  assert.ok(full.total >= GLOBE_GRAND);
  const ws = scriptWorkshop(3, mulberry32(5));
  assert.equal(ws.spins, 6);
  assert.ok(ws.total <= WORKSHOP_CAP);
});
