// Pit Lane Slots. Math lives in slots-math.mjs so the headless RTP test matches the game.
import {
  LINES, PAY, BETS, NLINES, grid as makeGrid, evaluate, lightOrder, fsTeaseFrom, scTeaseFrom,
  applyTank, FREE_SPINS, FREE_RETRIGGER, LIGHTS_SPINS, PICKS, PICK_LABELS, BONUS_CAP, TANK_CAP,
} from './slots-math.mjs?v=33';

import {
  pickBonusHTML, autoSpinHTML, initPlayMenus, handlePlayAct, createAutoSpin, autoClick,
} from './play-controls.mjs';

const art = (file) => new URL(`../assets/slots/${file}`, import.meta.url).href;
const ART = {
  soft: art('tyre-soft.webp'), medium: art('tyre-medium.webp'), hard: art('tyre-hard.webp'),
  helmet: art('helmet.webp'), flag: art('checkered-flag.webp'), wheel: art('steering-wheel.webp'),
  trophy: art('trophy.webp'), seven: art('seven.webp'), wild: art('king-wild.webp'),
  fs: art('free-spins.webp'), sc: art('safety-car.webp'), pole: art('pole-position.webp'),
  drs: art('drs.webp'), tank: art('fuel-tank-frame.webp'), pitCar: art('pit-car-topdown.webp'),
  light: { off: art('light-off.webp'), red: art('light-red.webp'), yellow: art('light-yellow.webp'), green: art('light-green.webp') },
};
const NAME = {
  soft: 'Soft tyre', medium: 'Medium tyre', hard: 'Hard tyre', helmet: 'Helmet', flag: 'Chequered flag',
  wheel: 'Steering wheel', trophy: 'Trophy', seven: 'Lucky 7', wild: 'Gold King (wild)',
  fs: 'Free Spins', sc: 'Safety car', light: 'Starting light', pole: 'Pole Position',
};
const LINE_COLORS = ['#ff3fb4', '#3fe7ff', '#ffd23f', '#2bff88', '#ff7a2b', '#b07bff', '#ff4f6a', '#7bd0ff', '#f6ff5a', '#ff9ef0'];
const FUEL_KEY = 'f1casino.fuel.v1';
const TANKS_META = [
  { key: 'green', cls: 'tank-green' },
  { key: 'yellow', cls: 'tank-yellow' },
  { key: 'red', cls: 'tank-red' },
];
// Never disable slot reel spinning due to OS reduced-motion setting; spinning reels are the core game visual.
const reduce = () => false;

function visualTankPct(charges) {
  // Apparent fill keeps rising toward 80-99% and keeps swelling while players chase the overdrive pop
  const c = Math.max(0, charges);
  if (c === 0) return 22;
  if (c === 1) return 44;
  if (c === 2) return 64;
  if (c === 3) return 80;
  if (c === 4) return 89;
  return Math.min(99, 91 + Math.min(8, (c - 4) * 1.35));
}

function loadFuel() {
  try {
    const s = JSON.parse(localStorage.getItem(FUEL_KEY) || '');
    if (s && s.v === 1) {
      const f = Math.min(TANK_CAP - 1, s.fuel | 0);
      const tanks = Array.isArray(s.tanks) && s.tanks.length === 3
        ? s.tanks.map((v) => Math.max(0, Number(v) || 0))
        : [Math.max(2, f - 1), Math.max(3, f), Math.max(2, f - 2)];
      return { fuel: f, pot: Number(s.pot) || 0, tanks };
    }
  } catch { /* fresh tank */ }
  return { fuel: 0, pot: 0, tanks: [2, 3, 2] };
}
function saveFuel(fuel) {
  try { localStorage.setItem(FUEL_KEY, JSON.stringify({ v: 1, fuel: fuel.fuel, pot: fuel.pot, tanks: fuel.tanks })); } catch { /* private mode */ }
}

export async function mount(root, api) {
  const { bank, sfx, toast, modal, fmt, sleep, setTopAction } = api;
  const params = new URLSearchParams(location.search);
  const demo = params.get('demo');
  const state = { betIdx: 3, spinning: false, grid: makeGrid('base'), free: 0, freeTotal: 0, freeWon: 0, mode: 'base', bonusTest: false, bonusIdx: 0, forceBonus: null, assist: false };
  const fuel = loadFuel();
  const locks = [0, 1, 2, 3, 4].map(() => [false, false, false]);
  let lineTimer = 0;
  let idleTimer = 0;
  let lastEval = null;
  let lastMult = 1;
  const lineBet = () => BETS[state.betIdx];
  const totalBet = () => lineBet() * NLINES;

  const order = ['wild', 'seven', 'trophy', 'wheel', 'helmet', 'flag', 'soft'];
  const ptRowsHTML = order.map((k) => `<div class="pt-row"><img src="${ART[k]}" alt=""><span>${NAME[k]}</span><b>${PAY[k][2] || '—'}</b><b>${PAY[k][3] || '—'}</b><b>${PAY[k][4]}</b><b>${PAY[k][5]}</b></div>`).join('');

  root.innerHTML = `
  <div class="slot-layout">
    <div class="cabinet">
      <div class="cab-topper">
        <div class="marquee">
          <div class="marquee-text">Pit Lane <b>Slots</b></div>
          <div class="mq-sub"><span class="g">DRS free spins</span> · <span class="a">Lights out</span> · <span class="k">King is wild</span></div>
        </div>
        <div class="bonus-lamps" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
        <div class="fs-banner" hidden><img src="${ART.fs}" alt=""><span>DRS open · free spin <b class="fs-n">1</b> of <b class="fs-of">8</b> · wins ×2</span></div>
      </div>
      <div class="cab-body">
        <div class="cab-pillar cab-pillar-l" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
        <div class="cab-stage">
          <div class="fuel-tank fuel-side fuel-mobile" aria-label="Fuel tanks"></div>
          <div class="cab-screen-bezel">
            <div class="reel-zone">
              <div class="line-tags l">${LINES.map((_, i) => `<span data-line="${i}" style="--c:${LINE_COLORS[i]};--r:${LINES[i][0]}">${i + 1}</span>`).join('')}</div>
              <div class="reels">
                ${[0, 1, 2, 3, 4].map((i) => `<div class="reel"><div class="strip" data-r="${i}"></div></div>`).join('')}
                <div class="lock-layer"></div>
                <svg class="lines-overlay" preserveAspectRatio="none"></svg>
                <canvas class="coin-canvas"></canvas>
                <div class="win-flash"><span></span></div>
                <div class="screen-glass" aria-hidden="true"></div>
              </div>
              <div class="line-tags r">${LINES.map((_, i) => `<span data-line="${i}" style="--c:${LINE_COLORS[i]};--r:${LINES[i][4]}">${i + 1}</span>`).join('')}</div>
            </div>
          </div>
        </div>
        <div class="cab-pillar cab-pillar-r" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
      </div>
      <div class="cab-deck">
        <div class="status-bar">
          <div class="msg-box"><div class="msg">10 PAYLINES · 3 FREE SPINS, 3 LIGHTS OR 3 SAFETY CARS TRIGGER BONUS</div></div>
          <div class="spin-well">
            <button class="spin-btn" type="button" data-act="spin" aria-label="Spin to win"><span>Spin to Win</span></button>
          </div>
          <div class="win-box"><span>Win</span><b class="win-n">0</b></div>
        </div>
        <div class="controls">
          <div class="bet-ctl cut-box">
            <button class="round-btn" type="button" data-act="minus" aria-label="Lower bet">−</button>
            <div class="bet-read"><span>Line bet</span><b class="line-bet">5</b></div>
            <button class="round-btn" type="button" data-act="plus" aria-label="Raise bet">+</button>
          </div>
          <div class="bet-read total cut-box"><span>Total bet</span><b class="total-bet">50</b></div>
          ${autoSpinHTML()}
        </div>
        <div class="cab-deck-lip" aria-hidden="true"></div>
      </div>
      <div class="cab-belly">
        <i class="cab-grille" aria-hidden="true"></i>
        <button class="drawer-handle" type="button" data-act="drawer" aria-expanded="false">
          <span>FORMULA PIT LANE · 10 LINES · PAYTABLE DRAWER</span>
          <em class="drawer-chevron">▾</em>
        </button>
        <i class="cab-grille" aria-hidden="true"></i>
      </div>
      <div class="pt-drawer" id="pt-drawer" aria-hidden="true">
        <div class="pt-drawer-inner">
          <div class="pt-drawer-head">
            <div>
              <span class="kicker">Pull-Down Drawer</span>
              <h3>Pit Lane Slots Paytable</h3>
            </div>
            <button class="pill-btn" type="button" data-act="drawer">Close ▴</button>
          </div>
          <p class="pt-drawer-note">Wins pay left to right (line bet × multiplier). Hover any numbered square beside the reels to preview that payline.</p>
          <div class="pt-head"><span></span><span>Symbol</span><b>×2</b><b>×3</b><b>×4</b><b>×5</b></div>
          ${ptRowsHTML}
          <div class="pt-scatters-grid">
            <div class="pt-scatter"><img src="${ART.fs}" alt=""><div><b>3+ Free Spins</b><br>8, 12 or 15 DRS free spins at ×2 pay.</div></div>
            <div class="pt-scatter"><img src="${ART.light.red}" alt=""><div><b>3 Starting Lights</b><br>10 Lights Out spins with your chosen sticky symbol.</div></div>
            <div class="pt-scatter"><img src="${ART.sc}" alt=""><div><b>3+ Safety Cars</b><br>Pit Stop Challenge tyre pick & wheel gun multiplier up to ×5.</div></div>
            <div class="pt-scatter"><img src="${ART.pole}" alt=""><div><b>Pole Position</b><br>Charges the Green, Yellow & Red overdrive tanks toward a bonus burst.</div></div>
          </div>
          <div class="pt-test-bar">
            <div class="pt-test-copy">
              <b>Bonus Testing Mode</b>
              <span>Cycles straight through every bonus round on each spin (Pit Stop Challenge → DRS Free Spins → Lights Out → Full Tank Overdrive).</span>
            </div>
            <button class="pill-btn test-mode-btn" type="button" data-act="test-mode" aria-pressed="false">Auto Test</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;

  const $ = (s) => root.querySelector(s);
  const strips = [...root.querySelectorAll('.strip')];
  const msg = $('.msg');
  const winN = $('.win-n');
  const spinBtn = $('.spin-btn');
  const view = root.closest('#view-slots') || document.getElementById('view-slots');

  function srcFor(sym, lamp) {
    if (sym === 'light') return ART.light[lamp] || ART.light.off;
    return ART[sym];
  }
  function cellHTML(sym, lamp = 'off', extra = '') {
    return `<div class="cell ${extra}" data-s="${sym}"><img src="${srcFor(sym, lamp)}" alt="${NAME[sym]}" draggable="false"></div>`;
  }
  function paint() {
    const plan = lightOrder(state.grid);
    strips.forEach((st, i) => {
      st.innerHTML = state.grid[i].map((s) => cellHTML(s, s === 'light' ? plan.color[i] : 'off')).join('');
      st.style.transform = 'translateY(0)';
    });
  }
  function paintTank() {
    if (!Array.isArray(fuel.tanks) || fuel.tanks.length !== 3) {
      fuel.tanks = [Math.max(2, fuel.fuel - 1), Math.max(3, fuel.fuel), Math.max(2, fuel.fuel - 2)];
    }
    const items = TANKS_META.map((t, idx) => {
      const charges = fuel.tanks[idx];
      const pct = visualTankPct(charges);
      const hot = pct >= 85 ? 'hot' : '';
      return `<div class="tank-unit ${t.cls} ${hot}" data-t="${idx}">
        <div class="tank-horiz">
          <div class="tank-art">
            <img src="${ART.tank}" alt="">
            <div class="tank-glass"><div class="tank-fill" style="height:${pct}%"></div><div class="tank-ticks">${'<i></i>'.repeat(11)}</div></div>
          </div>
        </div>
      </div>`;
    }).join('');
    const html = `<div class="tank-card">
      <div class="tanks-trio">${items}</div>
      <div class="tank-tagline">TANK UP TO WIN BONUS</div>
    </div>`;
    root.querySelectorAll('.fuel-tank').forEach((el) => { el.innerHTML = html; });
  }
  function paintLocks() {
    const layer = $('.lock-layer');
    const items = [];
    for (let r = 0; r < 5; r++) {
      for (let row = 0; row < 3; row++) {
        if (locks[r][row]) {
          items.push(`<i style="--i:${r};--j:${row}"><img src="${ART[state.sticky]}" alt="${NAME[state.sticky]}"></i>`);
        }
      }
    }
    layer.innerHTML = items.join('');
    layer.classList.toggle('on', items.length > 0);
  }
  function syncBet() { $('.line-bet').textContent = fmt(lineBet()); $('.total-bet').textContent = fmt(totalBet()); }
  function bumpIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (state.spinning || reduce()) return;
      const cells = [...root.querySelectorAll('.cell')];
      cells[Math.floor(Math.random() * cells.length)]?.classList.add('shimmer');
      setTimeout(() => root.querySelectorAll('.shimmer').forEach((c) => c.classList.remove('shimmer')), 700);
    }, 6000);
  }
  paint(); paintTank(); syncBet(); bumpIdle();
  if (demo === 'fuel') { fuel.fuel = 7; fuel.pot = 7 * 1.5 * totalBet(); fuel.tanks = [4, 7, 5]; saveFuel(fuel); paintTank(); }
  if (demo === 'tank') { fuel.fuel = 11; fuel.pot = 11 * 1.5 * totalBet(); fuel.tanks = [6, 11, 7]; saveFuel(fuel); paintTank(); }

  function clearWins() {
    clearInterval(lineTimer);
    lastEval = null;
    $('.lines-overlay').innerHTML = '';
    root.querySelectorAll('.cell.win, .cell.cell-land, .line-tags span.on').forEach((c) => c.classList.remove('win', 'cell-land', 'on'));
    $('.reels').classList.remove('has-win');
    $('.cabinet')?.classList.remove('win-pulse');
  }
  function previewLine(lineIdx) {
    if (state.spinning) return;
    clearInterval(lineTimer);
    const reelsEl = $('.reels');
    const W = reelsEl.clientWidth, H = reelsEl.clientHeight;
    const overlay = $('.lines-overlay');
    overlay.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const cw = W / 5, ch = H / 3;
    const pts = LINES[lineIdx].map((r, i) => `${(i + 0.5) * cw},${(r + 0.5) * ch}`).join(' ');
    const c = LINE_COLORS[lineIdx];
    root.querySelectorAll('.cell.win, .line-tags span.on').forEach((el) => el.classList.remove('win', 'on'));
    LINES[lineIdx].forEach((r, i) => strips[i].children[r]?.classList.add('win'));
    root.querySelectorAll(`.line-tags span[data-line="${lineIdx}"]`).forEach((t) => t.classList.add('on'));
    reelsEl.classList.add('has-win');
    const px = 2.5 * cw;
    const py = (LINES[lineIdx][2] + 0.5) * ch;
    overlay.innerHTML = `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="11" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline points="${pts}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
      <g class="line-pill" transform="translate(${px},${py})">
        <rect x="-40" y="-13" width="80" height="26" rx="13" fill="#040a24" stroke="${c}" stroke-width="2"/>
        <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="13">LINE ${lineIdx + 1}</text>
      </g>`;
  }
  function endPreviewLine() {
    if (state.spinning) return;
    root.querySelectorAll('.cell.win, .line-tags span.on').forEach((el) => el.classList.remove('win', 'on'));
    if (lastEval && lastEval.wins?.length) {
      showWins(lastEval, lastMult);
    } else {
      $('.lines-overlay').innerHTML = '';
      $('.reels').classList.remove('has-win');
    }
  }
  function showWins(res, mult = 1) {
    lastEval = res;
    lastMult = mult;
    const reelsEl = $('.reels');
    const W = reelsEl.clientWidth, H = reelsEl.clientHeight;
    const overlay = $('.lines-overlay');
    overlay.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const cw = W / 5, ch = H / 3;
    const draw = (list) => list.map((w) => {
      const pts = LINES[w.line].map((r, i) => `${(i + 0.5) * cw},${(r + 0.5) * ch}`).join(' ');
      const c = LINE_COLORS[w.line];
      LINES[w.line].slice(0, w.n).forEach((r, i) => strips[i].children[r]?.classList.add('win'));
      root.querySelectorAll(`.line-tags span:nth-child(${w.line + 1})`).forEach((t) => t.classList.add('on'));
      const midIdx = Math.min(w.n - 1, 1);
      const px = (midIdx + 0.5) * cw;
      const py = (LINES[w.line][midIdx] + 0.5) * ch;
      const payout = fmt(Math.round(w.pay * lineBet() * mult));
      return `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="11" stroke-opacity=".28" stroke-linejoin="round" stroke-linecap="round"/>
        <polyline class="ln" points="${pts}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 8px ${c})"/>
        <g class="line-pill" transform="translate(${px},${py})">
          <rect x="-34" y="-13" width="68" height="26" rx="13" fill="#040a24" stroke="${c}" stroke-width="2"/>
          <text x="0" y="5" text-anchor="middle" fill="#fff6d6" font-family="Oswald, sans-serif" font-weight="700" font-size="14">+${payout}</text>
        </g>`;
    }).join('');
    overlay.innerHTML = draw(res.wins);
    if (res.wins.length) reelsEl.classList.add('has-win');
    if (res.wins.length > 1) {
      let i = 0;
      lineTimer = setInterval(() => {
        root.querySelectorAll('.cell.win, .line-tags span.on').forEach((c) => c.classList.remove('win', 'on'));
        const w = res.wins[i % res.wins.length];
        overlay.innerHTML = draw([w]);
        i++;
      }, 1150);
    }
  }
  function banner(text, cls, hold) {
    const f = $('.win-flash');
    f.firstElementChild.textContent = text;
    f.className = 'win-flash show ' + cls;
    setTimeout(() => { if (f.classList.contains('show')) f.className = 'win-flash'; }, hold);
  }
  function burst(mult) {
    if (mult <= 0) return;
    const cv = $('.coin-canvas');
    const ctx = cv.getContext('2d');
    cv.width = cv.clientWidth; cv.height = cv.clientHeight;
    const n = Math.max(28, Math.min(160, Math.round(28 + 14 * mult)));
    const colors = ['#ffd76a', '#fff4b8', '#ff3fb4', '#3fe7ff', '#ffb000'];
    const bits = Array.from({ length: n }, (_, idx) => ({
      x: cv.width * (0.15 + Math.random() * 0.7),
      y: cv.height * (0.35 + Math.random() * 0.35),
      vx: (Math.random() - 0.5) * 8.5,
      vy: -5.5 - Math.random() * 7.5,
      r: 3.5 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.28,
      coin: idx % 3 !== 0,
      c: colors[idx % colors.length],
    }));
    const dur = Math.min(2200, 1100 + mult * 45);
    const t0 = performance.now();
    const frame = (now) => {
      const dt = now - t0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const alpha = Math.max(0, 1 - Math.max(0, dt - dur * 0.65) / (dur * 0.35));
      ctx.globalAlpha = alpha;
      bits.forEach((b) => {
        b.x += b.vx; b.y += b.vy; b.vy += 0.24; b.rot += b.vrot;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        if (b.coin) {
          ctx.scale(Math.max(0.25, Math.abs(Math.cos(b.rot))), 1);
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fillStyle = '#ffd23f';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#fff6cf';
          ctx.stroke();
        } else {
          ctx.fillStyle = b.c;
          ctx.fillRect(-b.r * 0.7, -b.r * 0.7, b.r * 1.4, b.r * 1.4);
        }
        ctx.restore();
      });
      ctx.globalAlpha = 1;
      if (dt < dur) requestAnimationFrame(frame); else ctx.clearRect(0, 0, cv.width, cv.height);
    };
    requestAnimationFrame(frame);
  }
  async function rollup(amount) {
    const ms = Math.min(3200, 480 + 36 * (amount / Math.max(1, totalBet())));
    const t0 = performance.now();
    let nextTick = 0;
    await new Promise((res) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        winN.textContent = fmt(Math.round(amount * k));
        if (now > nextTick) { sfx('tick'); nextTick = now + 70; }
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }
  function flyPole(from, colIdx = 1) {
    const img = from.querySelector('img');
    if (!img) return;
    const a = img.getBoundingClientRect();
    const targetIdx = colIdx <= 1 ? 0 : colIdx === 2 ? 1 : 2;
    const units = [...root.querySelectorAll('.fuel-tank .tank-unit')];
    const unit = units[targetIdx] || units[1] || root.querySelector('.fuel-tank .tank-horiz');
    if (!unit) return;
    const tank = unit.getBoundingClientRect();
    const ghost = img.cloneNode();
    ghost.className = 'pole-ghost';
    ghost.style.left = a.left + 'px'; ghost.style.top = a.top + 'px';
    document.body.appendChild(ghost);
    ghost.animate([
      { transform: 'translate(0,0) scale(1.15)' },
      { transform: `translate(${(tank.left + tank.width / 2) - a.left - 24}px, ${(tank.top + tank.height / 2) - a.top - 24}px) scale(.38)` },
    ], { duration: 620, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).finished.then(() => {
      ghost.remove();
      unit.classList.remove('surge');
      void unit.offsetWidth;
      unit.classList.add('surge');
      root.querySelectorAll('.tank-card').forEach((tc) => {
        tc.classList.remove('surge');
        void tc.offsetWidth;
        tc.classList.add('surge');
      });
    });
  }

  function spinReel(i, col, dur, colors) {
    const st = strips[i];
    const reel = st.parentElement;
    const h = (reel.clientHeight || 270) / 3;
    const fast = reel.classList.contains('will-tease');
    const prevCol = (state.grid && state.grid[i] && state.grid[i].length === 3) ? state.grid[i] : col;
    const n = Math.round((16 + i * 5) * (fast ? 2.2 : 1));
    const filler = Array.from({ length: n }, () => makeGrid(state.mode)[i][0]);
    // Place the new target column at top (idx 0..2), scrolling filler in middle, and previous visible column at bottom
    // so frame 0 starts seamlessly on the exact symbols already on screen without any flash.
    const seq = [...col, ...filler, ...prevCol];
    st.innerHTML = seq.map((s, idx) => {
      const isFinal = idx < 3;
      const lamp = s === 'light' ? (isFinal ? (colors[i] || 'off') : 'off') : 'off';
      const extra = s === 'light' && isFinal ? 'lamp-off' : '';
      return cellHTML(s, lamp, extra);
    }).join('');

    const startY = -(seq.length - 3) * h;
    const windUp = Math.min(105, dur * 0.14);
    const bounceDur = Math.min(185, dur * 0.24);
    const rollDur = Math.max(120, dur - windUp - bounceDur);
    const pullPx = h * 0.26;
    const overPx = h * 0.28;

    st.style.transition = 'none';
    st.style.transform = `translate3d(0, ${startY}px, 0)`;
    reel.classList.add('spinning');

    return new Promise((resolve) => {
      const t0 = performance.now();
      let lastRow = -1;
      let lastTickAt = 0;

      const step = (now) => {
        const el = now - t0;
        let y = 0;
        if (el < windUp) {
          // Phase 1: upward wind-up pull-back before launching downward
          const k = el / windUp;
          y = startY - Math.sin(k * Math.PI * 0.5) * pullPx;
        } else if (el < windUp + rollDur) {
          // Phase 2: high-speed vertical symbol streaming into mechanical overshoot
          const k = (el - windUp) / rollDur;
          const ease = k < 0.18
            ? 2.2 * k * k
            : 1 - Math.pow(1 - k, 2.35) * 0.9288;
          const fromY = startY - pullPx;
          const toY = overPx;
          y = fromY + (toY - fromY) * Math.min(1, ease);
          const blurOn = k > 0.06 && k < 0.84;
          st.classList.toggle('blur', blurOn);

          const curRow = Math.floor(Math.abs(y) / h);
          if (curRow !== lastRow && (i === 0 || fast) && now - lastTickAt > (fast ? 45 : 75)) {
            lastRow = curRow;
            lastTickAt = now;
            sfx('tick');
          }
        } else if (el < dur) {
          // Phase 3: damped spring snap-back from overshoot into 0 detent
          st.classList.remove('blur');
          const k = (el - windUp - rollDur) / bounceDur;
          y = overPx * Math.cos(k * Math.PI * 1.35) * Math.pow(1 - k, 1.35);
        } else {
          // Final lock-in
          st.classList.remove('blur');
          st.style.transform = 'translate3d(0, 0, 0)';
          st.innerHTML = col.map((s) => cellHTML(s, s === 'light' ? colors[i] : 'off')).join('');
          reel.classList.remove('spinning', 'tease', 'will-tease');
          reel.classList.remove('reel-thud');
          void reel.offsetWidth;
          reel.classList.add('reel-thud');

          // Pop any landed special or wild symbol on this reel
          [...st.children].forEach((cell) => {
            const sym = cell.dataset.s;
            if (sym === 'light' || sym === 'fs' || sym === 'sc' || sym === 'pole' || sym === 'wild') {
              cell.classList.add('cell-land');
              const ring = document.createElement('b');
              ring.className = 'lamp-ring';
              cell.appendChild(ring);
              if (sym === 'light') sfx('light');
            }
          });
          sfx('stop');
          resolve();
          return;
        }
        st.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  async function presentWin(res, amount, mult = 1) {
    if (amount <= 0) return;
    showWins(res, mult);
    const betMult = amount / totalBet();
    burst(betMult);
    if (betMult >= 3) $('.cabinet')?.classList.add('win-pulse');
    if (betMult >= 100) banner(`EPIC WIN · ${fmt(amount)}`, 'epic', 3400);
    else if (betMult >= 35) banner(`MEGA WIN · ${fmt(amount)}`, 'mega', 2600);
    else if (betMult >= 12) banner(`BIG WIN · ${fmt(amount)}`, 'big', 2000);
    else if (betMult >= 3.5) banner(`NICE WIN · +${fmt(amount)}`, 'big', 1350);
    if (betMult >= 12) sfx('big'); else sfx('win');
    await rollup(amount);
  }

  async function lightsBonus(triggerBet) {
    view.classList.add('lights-mode');
    banner('LIGHTS OUT AND AWAY WE GO', 'lights', 1300);
    await sleep(reduce() ? 200 : 1600);
    const pick = await new Promise((resolve) => {
      if (demo === 'sticky' || params.get('pick')) { resolve(params.get('pick') || 'seven'); return; }
      const m = modal(`<p class="kicker">Bonus</p><h2>Lights out and away we go!</h2>
        <p>Pick one symbol. It sticks for 10 spins. Every choice pays about the same on average.</p>
        <div class="pick-row">${Object.keys(PICKS).map((k) => `<button type="button" class="pick" data-p="${k}"><img src="${ART[k]}" alt=""><b>${NAME[k]}</b><span>${PICK_LABELS[k]}</span></button>`).join('')}</div>`, 'lights-modal');
      m.el.querySelectorAll('.pick').forEach((b) => (b.onclick = () => { sfx('click'); m.close(); resolve(b.dataset.p); }));
      if (state.bonusTest || state.assist) { const picks = [...m.el.querySelectorAll('.pick')]; autoClick(picks[Math.floor(Math.random() * picks.length)], 800, () => state.bonusTest || state.assist); }
    });
    state.sticky = pick;
    locks.forEach((col) => col.fill(false));
    const cap = BONUS_CAP * triggerBet * NLINES;
    let won = 0;
    $('.bonus-lamps').classList.add('on');
    for (let n = 1; n <= LIGHTS_SPINS; n++) {
      clearWins();
      [...$('.bonus-lamps').children].forEach((el, i) => el.classList.toggle('lit', i < n));
      msg.textContent = `Bonus spin ${n} of 10 · ${NAME[pick]} is sticky`;
      paintLocks();
      const g = makeGrid('bonus', Math.random, pick);
      for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) {
        if (!locks[r][row] && Math.random() < PICKS[pick]) g[r][row] = pick;
      }
      const fresh = [];
      for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (!locks[r][row] && g[r][row] === pick) fresh.push([r, row]);
      await Promise.all(g.map((col, i) => spinReel(i, col, reduce() ? 120 : 700 + i * 80, {})));
      fresh.forEach(([r, row]) => { locks[r][row] = true; strips[r].children[row]?.classList.add('locked'); sfx('gun'); });
      for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (locks[r][row]) g[r][row] = pick;
      paintLocks();
      state.grid = g;
      const ev = evaluate(g);
      const rawPay = Math.round(ev.lineBets * triggerBet);
      const pay = Math.max(0, Math.min(rawPay, cap - won));
      if (pay > 0) {
        won += pay;
        bank.add(pay);
        winN.textContent = fmt(won);
        showWins(ev);
        sfx('win');
      }
      if (demo === 'sticky' && n === 1) await sleep(8000);
    }
    clearWins();
    $('.bonus-lamps').classList.remove('on');
    view.classList.remove('lights-mode');
    locks.forEach((col) => col.fill(false));
    paintLocks();
    await new Promise((resolve) => {
      const m = modal(`<p class="kicker">Lights out</p><h2>Bonus complete</h2><div class="big-win">${fmt(won)}</div><p>credits from the sticky ${NAME[pick]}</p><div class="row"><button class="btn" type="button">Back to the reels</button></div>`);
      m.el.querySelector('button').onclick = () => { m.close(); resolve(); };
      if (state.bonusTest || state.assist) autoClick(m.el.querySelector('button'), 900, () => state.bonusTest || state.assist);
    });
    return won;
  }

  async function spin(forced) {
    if (state.spinning) return;
    const isFree = state.free > 0;
    if (!isFree && !bank.take(totalBet())) {
      toast(bank.get() < totalBet() ? 'Out of credits. Head back to the lobby for a pit wall refill.' : 'Not enough credits for that bet.', 'bad');
      if (autoSpin.running) autoSpin.stop('Auto Spin stopped. Not enough credits.');
      return;
    }
    state.spinning = true; state.mode = isFree ? 'free' : 'base';
    spinBtn.disabled = true;
    clearWins(); winN.textContent = '0'; bumpIdle();
    if (isFree) { $('.fs-n').textContent = state.freeTotal - state.free + 1; }
    msg.textContent = isFree ? 'DRS is open. Wins pay double.' : 'Lights out…';
    sfx('spin');
    const g = forced || takeForcedGrid() || (state.bonusTest && !isFree ? nextBonusTestGrid() : makeGrid(state.mode));
    const plan = lightOrder(g);
    const fsHold = fsTeaseFrom(g);
    const scHold = scTeaseFrom(g);
    const stops = g.map((_, i) => 1020 + 280 * i);
    const teaseAt = plan.teaseFrom ?? fsHold ?? scHold;
    if (teaseAt != null) {
      for (let i = teaseAt + 1; i < 5; i++) {
        strips[i].parentElement.classList.add('will-tease');
        stops[i] = stops[teaseAt] + 1250 * (i - teaseAt);
      }
      setTimeout(() => {
        sfx('tease');
        for (let i = teaseAt + 1; i < 5; i++) strips[i].parentElement.classList.add('tease');
      }, stops[teaseAt]);
    }
    await Promise.all(g.map((col, i) => spinReel(i, col, stops[i], plan.color)));
    state.grid = g;
    const ev = evaluate(g);
    const mult = isFree ? 2 : 1;
    const amount = Math.round(ev.lineBets * lineBet() * mult);
    if (amount > 0) {
      bank.add(amount);
      if (isFree) state.freeWon += amount;
      msg.textContent = `${ev.wins.length} winning line${ev.wins.length > 1 ? 's' : ''} paid ${fmt(amount)} credits!`;
      await presentWin(ev, amount, mult);
    } else msg.textContent = isFree ? 'DRS stays open — spin again!' : 'No line this time. Keep pushing.';
    const poles = [...root.querySelectorAll('.cell[data-s="pole"]')];
    if (poles.length) {
      poles.forEach((cell) => {
        const colIdx = Number(cell.parentElement?.dataset.r || 1);
        const tIdx = colIdx <= 1 ? 0 : colIdx === 2 ? 1 : 2;
        if (!Array.isArray(fuel.tanks) || fuel.tanks.length !== 3) fuel.tanks = [2, 3, 2];
        fuel.tanks[tIdx] += 1;
        flyPole(cell, colIdx);
      });
      sfx('chip');
      await sleep(reduce() ? 40 : 720);
    }
    const before = fuel.fuel;
    const tankPay = applyTank(fuel, ev.pole, isFree ? state.freeBet : totalBet());
    if (tankPay > 0 && Array.isArray(fuel.tanks)) {
      // Reset the fullest tank to a fresh base charge while keeping the other 2 tanks hot so the player keeps chasing them
      let maxIdx = 1;
      fuel.tanks.forEach((v, idx) => { if (v > fuel.tanks[maxIdx]) maxIdx = idx; });
      fuel.tanks[maxIdx] = 2;
    }
    saveFuel(fuel); paintTank();
    if (tankPay > 0) {
      bank.add(Math.round(tankPay));
      banner('TANK OVERDRIVE BONUS', 'tank', 2500);
      await rollup(Math.round(tankPay));
      sfx('big');
      paintTank();
    } else if (fuel.fuel !== before) paintTank();
    if (ev.fs >= 3) {
      root.querySelectorAll('.cell[data-s="fs"]').forEach((c) => { c.classList.add('spin-symbol'); });
      await sleep(reduce() ? 40 : 500);
    }
    if (isFree) { state.free--; updateFs(); }
    if (ev.light >= 3 && !isFree) await lightsBonus(lineBet());
    if (ev.fs >= 3) await triggerFree(ev.fs, isFree);
    if (ev.sc >= 3 && !isFree) await pitStopBonus();
    state.spinning = false; spinBtn.disabled = false; bumpIdle();
    if (state.free > 0) { await sleep(500); if (!root.hidden) spin(); }
    else {
      if (state.freeTotal > 0) await endFree();
      autoTest.afterSpin(amount > 0);
      autoSpin.afterBaseSpin(amount > 0);
      if (!state.bonusTest) state.assist = false;
    }
  }

  function updateFs() {
    $('.fs-banner').hidden = state.freeTotal === 0;
    $('.fs-of').textContent = state.freeTotal;
    view.classList.toggle('free-mode', state.freeTotal > 0);
  }
  async function triggerFree(n, during) {
    const add = during ? FREE_RETRIGGER : FREE_SPINS[Math.min(n, 5)];
    sfx('bonus');
    if (during) { state.free += add; state.freeTotal += add; banner('+5 FREE SPINS', 'big', 1200); updateFs(); return; }
    state.freeBet = totalBet();
    await new Promise((resolve) => {
      const m = modal(`<p class="kicker">Bonus round</p><h2>DRS Free Spins</h2>
        <div class="bonus-art"><img src="${ART.fs}" alt=""></div>
        <p>DRS is open for <b style="color:#2bff88">${add} free spins</b> and every win pays double. Three more Free Spins adds five.</p>
        <div class="row"><button class="btn green" type="button">Open the flap</button></div>`, 'drs-modal');
      m.el.querySelector('button').onclick = () => { sfx('click'); m.close(); resolve(); };
      if (state.bonusTest || state.assist) autoClick(m.el.querySelector('button'), 900, () => state.bonusTest || state.assist);
      if (demo === 'fs') window.__casinoSlots.release = () => { m.close(); resolve(); };
    });
    state.free = add; state.freeTotal = add; state.freeWon = 0; updateFs();
  }
  async function endFree() {
    const won = state.freeWon;
    state.freeTotal = 0; state.free = 0; updateFs();
    await new Promise((resolve) => {
      const m = modal(`<p class="kicker">DRS closed</p><h2>Free spins complete</h2><div class="big-win">${fmt(won)}</div><div class="row"><button class="btn" type="button">Back to the reels</button></div>`);
      m.el.querySelector('button').onclick = () => { m.close(); resolve(); };
      if (state.bonusTest || state.assist) autoClick(m.el.querySelector('button'), 900, () => state.bonusTest || state.assist);
    });
  }

  async function pitStopBonus() {
    sfx('bonus');
    const base = totalBet();
    const prizes = [3, 5, 8].sort(() => Math.random() - 0.5);
    const m = modal('', 'pit-modal');
    const host = m.el;
    // Step 1: choose tyres
    const picked = await new Promise((resolve) => {
      host.innerHTML = `<p class="kicker">Bonus round · step 1 of 2</p><h2>Pit Stop Challenge</h2>
        <p>Box, box! Pick a set of tyres. Each set hides a prize.</p>
        <div class="tyre-pick">${['soft', 'medium', 'hard'].map((c, i) => `<button type="button" class="tp" data-i="${i}">
          <img src="${ART[c]}" alt="${c} tyres"><span class="tp-name">${c}</span><span class="tp-prize">?</span></button>`).join('')}</div>`;
      if (state.bonusTest || state.assist) setTimeout(() => { if (state.bonusTest || state.assist) host.querySelector('.tp')?.click(); }, 800);
      host.querySelectorAll('.tp').forEach((b) => (b.onclick = () => {
        if (host.querySelector('.tyre-pick.done')) return;
        const i = +b.dataset.i;
        host.querySelector('.tyre-pick').classList.add('done');
        host.querySelectorAll('.tp').forEach((x, j) => {
          x.querySelector('.tp-prize').textContent = fmt(prizes[j] * base);
          x.classList.add(j === i ? 'chosen' : 'other');
        });
        sfx('win');
        setTimeout(() => resolve(i), demo === 'pit' ? 250 : 1200);
      }));
    });
    const prize = prizes[picked] * base;
    // Step 2: beat the pit stop
    const time = await new Promise((resolve) => {
      host.innerHTML = `<p class="kicker">Bonus round · step 2 of 2</p><h2>Beat the pit stop</h2>
        <p>Prize on the table: <b class="gold">${fmt(prize)}</b>. When the lights go out, tap each glowing wheel as fast as you can.</p>
        <div class="pit-stage">
          <div class="pit-lights">${'<i></i>'.repeat(5)}</div>
          <div class="pit-car">${carTopDown()}</div>
          <div class="pit-side">
            <div class="pit-timer">0.00<small>s</small></div>
            <ul class="pit-tiers"><li data-t="1.8">Under 1.8s <b>×5</b></li><li data-t="2.4">Under 2.4s <b>×3</b></li><li data-t="3.2">Under 3.2s <b>×2</b></li><li data-t="99">Slower <b>×1</b></li></ul>
          </div>
        </div>
        <div class="row"><button class="btn red go-btn" type="button">I'm ready</button></div>`;
      const lights = [...host.querySelectorAll('.pit-lights i')];
      const timerEl = host.querySelector('.pit-timer');
      const wheels = [...host.querySelectorAll('.pw')];
      let t0 = 0, raf = 0, penalty = 0, order = [], idx = 0, live = false;
      const tick = () => { timerEl.firstChild.nodeValue = ((performance.now() - t0) / 1000 + penalty).toFixed(2); raf = requestAnimationFrame(tick); };
      const light = () => { wheels.forEach((w) => w.classList.remove('lit')); wheels[order[idx]].classList.add('lit'); };
      wheels.forEach((w, wi) => (w.onclick = () => {
        if (!live) return;
        if (wi !== order[idx]) {
          penalty += 0.5;
          sfx('lose');
          host.querySelector('.pit-stage').classList.add('shake');
          setTimeout(() => host.querySelector('.pit-stage')?.classList.remove('shake'), 300);
          return;
        }
        sfx('gun'); w.classList.remove('lit'); w.classList.add('done'); idx++;
        if (idx >= 4) {
          live = false; cancelAnimationFrame(raf);
          const t = (performance.now() - t0) / 1000 + penalty;
          timerEl.firstChild.nodeValue = t.toFixed(2);
          setTimeout(() => resolve(t), demo === 'pit' ? 300 : 900);
        } else light();
      }));
      host.querySelector('.go-btn').onclick = async (e) => {
        e.target.disabled = true; e.target.textContent = 'Wait for lights out…';
        for (const l of lights) { await sleep(demo === 'pit' ? 80 : 420); l.classList.add('on'); sfx('light'); }
        await sleep(demo === 'pit' ? 150 : 400 + Math.random() * 900);
        lights.forEach((l) => l.classList.remove('on'));
        sfx('go'); e.target.textContent = 'Go go go!';
        order = [0, 1, 2, 3].sort(() => Math.random() - 0.5); idx = 0; live = true;
        t0 = performance.now(); tick(); light();
        if (window.__casinoAutoPit) window.__casinoAutoPit(wheels, order);
        if (state.bonusTest || state.assist) order.forEach((wi, i) => setTimeout(() => wheels[wi].click(), 200 + i * 160));
      };
      if (state.bonusTest || state.assist) autoClick(host.querySelector('.go-btn'), 700, () => state.bonusTest || state.assist);
    });
    const mult = time < 1.8 ? 5 : time < 2.4 ? 3 : time < 3.2 ? 2 : 1;
    const win = prize * mult;
    bank.add(win);
    sfx(mult >= 3 ? 'big' : 'win');
    await new Promise((resolve) => {
      host.innerHTML = `<p class="kicker">Pit stop complete</p><h2>${time.toFixed(2)} seconds</h2>
        <p>${mult >= 5 ? 'Record pace. The crew is going wild.' : mult >= 3 ? 'Mega stop. Undercut is on.' : mult >= 2 ? 'Clean stop, good work.' : 'A slow one, but you are back out on track.'}</p>
        <div class="pit-result"><span>${fmt(prize)}</span><i>×${mult}</i><span>=</span><b>${fmt(win)}</b></div>
        <div class="row"><button class="btn" type="button">Back to the reels</button></div>`;
      host.querySelector('button').onclick = () => { m.close(); resolve(); };
      if (state.bonusTest || state.assist) autoClick(host.querySelector('button'), 900, () => state.bonusTest || state.assist);
    });
    winN.textContent = fmt(win);
    msg.textContent = `Pit stop bonus paid ${fmt(win)} credits.`;
  }

  function toggleDrawer(forceOpen) {
    const drawer = $('#pt-drawer');
    const handle = $('.drawer-handle');
    if (!drawer) return;
    const open = typeof forceOpen === 'boolean' ? forceOpen : !drawer.classList.contains('open');
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    handle?.setAttribute('aria-expanded', String(open));
    if (open) {
      setTimeout(() => drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 140);
    }
  }
  function paytable() {
    toggleDrawer();
  }

  root.querySelectorAll('.line-tags span[data-line]').forEach((tag) => {
    const idx = Number(tag.dataset.line);
    tag.addEventListener('pointerenter', () => previewLine(idx));
    tag.addEventListener('pointerleave', () => endPreviewLine());
    tag.addEventListener('click', () => previewLine(idx));
  });

  const BONUS_LIST = [
    { id: 'pit', name: 'Pit Stop Challenge' },
    { id: 'fs', name: 'DRS Free Spins' },
    { id: 'lights', name: 'Lights Out' },
    { id: 'tank', name: 'Full Tank Overdrive' },
  ];
  function bonusGrid(key) {
    if (key === 'tank') {
      fuel.fuel = TANK_CAP - 1;
      fuel.pot = Math.max(fuel.pot, totalBet() * 6);
      fuel.tanks = [6, 7, 6];
      paintTank();
      return decks.tank;
    }
    return decks[key];
  }
  function nextBonusTestGrid() {
    const cycle = BONUS_LIST.map((b) => b.id);
    const key = cycle[state.bonusIdx % cycle.length];
    state.bonusIdx = (state.bonusIdx + 1) % cycle.length;
    return bonusGrid(key);
  }
  function takeForcedGrid() {
    if (!state.forceBonus) return null;
    const key = state.forceBonus;
    state.forceBonus = null;
    return bonusGrid(key);
  }
  function startChosenBonus(key) {
    if (state.spinning || state.free > 0 || document.querySelector('.modal-wrap')) { toast('Wait for this spin to finish, then pick a bonus.'); return; }
    if (autoSpin.running) autoSpin.stop();
    if (state.bonusTest) toggleBonusTestMode(false);
    state.assist = true;
    state.forceBonus = key;
    spin();
  }

  const pickSlot = document.getElementById('slots-pick-bonus');
  if (pickSlot) pickSlot.outerHTML = pickBonusHTML(BONUS_LIST);
  initPlayMenus();

  const autoSpin = createAutoSpin({
    canSpin: () => !state.spinning && state.free === 0 && !document.querySelector('.modal-wrap') && !root.hidden,
    spin: () => { if (!state.spinning && state.free === 0 && !root.hidden) spin(); },
    getCredits: () => bank.get(),
    totalBet,
    toast,
  });

  const autoTestBtn = document.getElementById('auto-test-btn');
  function syncTestButtons() {
    const on = state.bonusTest;
    for (const b of [autoTestBtn, $('.test-mode-btn')]) {
      if (!b) continue;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? 'Stop Test' : 'Auto Test';
    }
  }
  const autoTest = (() => {
    let timer = 0;
    return {
      afterSpin(hadWin) {
        clearTimeout(timer);
        if (!state.bonusTest || root.hidden) return;
        timer = setTimeout(() => { if (state.bonusTest && !state.spinning && state.free === 0 && !root.hidden) spin(); }, hadWin ? 2400 : 1600);
      },
      stop() { clearTimeout(timer); timer = 0; },
    };
  })();
  function toggleBonusTestMode(force) {
    state.bonusTest = typeof force === 'boolean' ? force : !state.bonusTest;
    syncTestButtons();
    if (state.bonusTest) {
      if (autoSpin.running) autoSpin.stop();
      state.bonusIdx = 0;
      state.assist = true;
      toggleDrawer(false);
      toast('Auto Test ON — Pit Stop, DRS Free Spins, Lights Out, Full Tank Overdrive, hands-free!', 'good');
      if (!state.spinning && state.free === 0) setTimeout(() => { if (state.bonusTest && !state.spinning) spin(); }, 300);
    } else {
      autoTest.stop();
      if (!state.forceBonus) state.assist = false;
      toast('Auto Test OFF — back to normal manual play.');
    }
  }
  autoTestBtn?.addEventListener('click', (e) => { e.stopPropagation(); sfx('click'); toggleBonusTestMode(); });
  document.getElementById('slots-tools')?.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    const act = el?.dataset.act;
    if (!act) return;
    handlePlayAct(act, el, { startBonus: startChosenBonus, autoSpin, sfx });
  });
  syncTestButtons();

  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'spin') spin();
    if (act === 'paytable' || act === 'drawer') { sfx('click'); toggleDrawer(); }
    if (act === 'test-mode') { sfx('click'); toggleBonusTestMode(); }
    if (handlePlayAct(act, e.target.closest('[data-act]'), { startBonus: startChosenBonus, autoSpin, sfx })) return;
    if ((act === 'minus' || act === 'plus') && !state.spinning && state.free === 0 && !autoSpin.running) {
      state.betIdx = Math.max(0, Math.min(BETS.length - 1, state.betIdx + (act === 'plus' ? 1 : -1)));
      sfx('chip'); syncBet();
    }
  });
  addEventListener('keydown', (e) => {
    if (root.hidden || document.querySelector('.modal-wrap')) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); spin(); }
  });

  const decks = {
    lights: [['light', 'soft', 'helmet'], ['flag', 'light', 'wheel'], ['seven', 'medium', 'light'], ['hard', 'seven', 'flag'], ['helmet', 'soft', 'trophy']],
    tease: [['light', 'soft', 'helmet'], ['flag', 'light', 'wheel'], ['seven', 'medium', 'hard'], ['trophy', 'flag', 'soft'], ['helmet', 'wheel', 'trophy']],
    fs: [['fs', 'soft', 'helmet'], ['flag', 'fs', 'wheel'], ['seven', 'medium', 'fs'], ['hard', 'seven', 'flag'], ['helmet', 'soft', 'trophy']],
    pole: [['pole', 'soft', 'helmet'], ['flag', 'trophy', 'wheel'], ['seven', 'medium', 'hard'], ['trophy', 'seven', 'flag'], ['helmet', 'soft', 'medium']],
    tank: [['pole', 'soft', 'helmet'], ['flag', 'trophy', 'wheel'], ['seven', 'medium', 'hard'], ['trophy', 'seven', 'flag'], ['helmet', 'soft', 'medium']],
    win: [['soft', 'seven', 'helmet'], ['flag', 'seven', 'wheel'], ['medium', 'seven', 'hard'], ['trophy', 'seven', 'flag'], ['helmet', 'seven', 'soft']],
    pit: [['soft', 'sc', 'helmet'], ['flag', 'trophy', 'sc'], ['sc', 'wheel', 'medium'], ['hard', 'seven', 'flag'], ['helmet', 'soft', 'trophy']],
    sticky: [['light', 'soft', 'helmet'], ['flag', 'light', 'wheel'], ['seven', 'medium', 'light'], ['hard', 'seven', 'flag'], ['helmet', 'soft', 'trophy']],
  };
  window.__casinoSlots = { spin: (g) => spin(g), evaluate, fuel, locks, state, toggleBonusTestMode, startChosenBonus, autoSpin, release() {} };
  setTopAction?.('Paytable', paytable);
  if (decks[demo]) setTimeout(() => spin(decks[demo]), 400);
  return { show() { setTopAction?.('Paytable', paytable); syncTestButtons(); syncBet(); paintTank(); }, hide() { if (state.bonusTest) toggleBonusTestMode(false); if (autoSpin.running) autoSpin.stop(); } };
}

function carTopDown() {
  // Real top-down 3D render of the Vegas 26 RB22 with clickable wheel gun targets.
  const wheels = [
    { id: 'FL', x: 22.8, y: 17.5, w: 15.8, h: 14.5 },
    { id: 'FR', x: 61.3, y: 17.5, w: 15.8, h: 14.5 },
    { id: 'RL', x: 22.8, y: 76.2, w: 15.8, h: 15.0 },
    { id: 'RR', x: 61.3, y: 76.2, w: 15.8, h: 15.0 },
  ];
  return `<div class="pit-box">
    <img class="pit-car-img" src="${ART.pitCar}" alt="Vegas 26 Formula 1 car in pit box" draggable="false">
    <div class="pit-box-line"><span>PIT BOX</span></div>
    ${wheels.map((wh) => `<button type="button" class="pw" data-w="${wh.id}" aria-label="Wheel ${wh.id}" style="--x:${wh.x}%;--y:${wh.y}%;--w:${wh.w}%;--h:${wh.h}%">
      <span class="pw-ring" aria-hidden="true"></span>
      <span class="pw-lbl">${wh.id}</span>
    </button>`).join('')}
  </div>`;
}
