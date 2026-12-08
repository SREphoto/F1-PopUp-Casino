// Shared play controls for every Pit Lane Casino slot machine:
// line bets, Auto Test / Pick Bonus menus, and Auto Spin.

export const LINE_BETS = [1, 2, 3, 5, 10, 20, 25, 50, 100];
export const AUTO_SPIN_CHOICES = [10, 25, 50, 100, 250];

export function defaultBetIdx(bets = LINE_BETS, prefer = 5) {
  const i = bets.indexOf(prefer);
  return i >= 0 ? i : Math.min(2, bets.length - 1);
}

export function pickBonusHTML(bonuses, btnClass = 'pill-btn') {
  return `<div class="pick-bonus">
    <button class="${btnClass} pick-bonus-btn" type="button" data-act="bonus-menu" aria-expanded="false" aria-haspopup="true">Pick Bonus</button>
    <div class="pick-bonus-menu" role="menu" hidden>
      ${bonuses.map((b) => `<button type="button" role="menuitem" data-act="pick-bonus" data-bonus="${b.id}">${b.name}</button>`).join('')}
    </div>
  </div>`;
}

export function autoSpinHTML({ btnClass = 'pill-btn', compact = false } = {}) {
  const start = compact ? 'AUTO<small>SPIN</small>' : 'Auto Spin';
  const stop = compact
    ? 'STOP<small class="auto-left"></small>'
    : '<span class="auto-spin-stop-label">Stop</span> <small class="auto-left"></small>';
  return `<div class="auto-spin">
    <button class="${btnClass} auto-spin-btn" type="button" data-act="auto-menu" aria-expanded="false" aria-haspopup="true">${start}</button>
    <div class="auto-spin-menu" role="menu" hidden>
      <div class="auto-spin-label">How many spins?</div>
      ${AUTO_SPIN_CHOICES.map((n) => `<button type="button" data-act="auto-start" data-count="${n}">${n} Spins</button>`).join('')}
      <button type="button" data-act="auto-start" data-count="0">Until Stopped</button>
    </div>
    <button class="${btnClass} auto-spin-stop" type="button" data-act="auto-stop" hidden>${stop}</button>
  </div>`;
}

export function closePlayMenus(scope = document) {
  scope.querySelectorAll('.pick-bonus-menu, .auto-spin-menu').forEach((el) => { el.hidden = true; });
  scope.querySelectorAll('[data-act="bonus-menu"], [data-act="auto-menu"]').forEach((el) => {
    el.setAttribute('aria-expanded', 'false');
  });
}

function toggleMenu(btn) {
  const menu = btn.parentElement?.querySelector('.pick-bonus-menu, .auto-spin-menu');
  if (!menu) return;
  const open = menu.hidden;
  closePlayMenus();
  if (open) {
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  }
}

let menusBound = false;
export function initPlayMenus() {
  if (menusBound) return;
  menusBound = true;
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.pick-bonus, .auto-spin')) closePlayMenus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePlayMenus();
  });
}

export function handlePlayAct(act, el, { startBonus, autoSpin, sfx } = {}) {
  if (act === 'bonus-menu') { sfx?.('click'); toggleMenu(el); return true; }
  if (act === 'pick-bonus') { sfx?.('click'); closePlayMenus(); startBonus?.(el.dataset.bonus); return true; }
  if (act === 'auto-menu') { sfx?.('click'); toggleMenu(el); return true; }
  if (act === 'auto-start') {
    sfx?.('click');
    closePlayMenus();
    autoSpin?.start(Number(el.dataset.count));
    return true;
  }
  if (act === 'auto-stop') { sfx?.('click'); autoSpin?.stop(); return true; }
  return false;
}

export function syncAutoSpinUI({ running, left, untilStopped, paused } = {}) {
  const leftText = !running ? ''
    : untilStopped ? (paused ? 'Paused' : 'Until Stopped')
      : (paused ? `Paused · ${left}` : `${left} left`);
  const stopLabel = !running ? 'Stop'
    : untilStopped ? (paused ? 'Stop · Paused' : 'Stop · Until Stopped')
      : (paused ? `Stop · Paused · ${left}` : `Stop · ${left} left`);
  document.querySelectorAll('.auto-spin').forEach((wrap) => {
    const startBtn = wrap.querySelector('.auto-spin-btn');
    const stopBtn = wrap.querySelector('.auto-spin-stop');
    const leftEl = wrap.querySelector('.auto-left');
    const labelEl = wrap.querySelector('.auto-spin-stop-label');
    if (startBtn) startBtn.hidden = Boolean(running);
    if (stopBtn) {
      stopBtn.hidden = !running;
      if (!leftEl && !labelEl) stopBtn.textContent = stopLabel;
    }
    if (labelEl) labelEl.textContent = 'Stop';
    if (leftEl) leftEl.textContent = leftText;
  });
}

export function createAutoSpin({ canSpin, spin, getCredits, totalBet, toast } = {}) {
  let left = 0;
  let timer = 0;
  let paused = false;

  function emit() {
    syncAutoSpinUI({
      running: left !== 0,
      left,
      untilStopped: left < 0,
      paused,
    });
  }

  function stop(reason) {
    left = 0;
    paused = false;
    clearTimeout(timer);
    timer = 0;
    emit();
    if (reason) toast?.(reason);
  }

  function queue(ms) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (left === 0) return;
      if (typeof canSpin === 'function' && !canSpin()) { queue(280); return; }
      const credits = getCredits?.() ?? 0;
      const bet = totalBet?.() ?? 0;
      if (bet > 0 && credits < bet) { stop('Auto Spin stopped. Not enough credits.'); return; }
      spin?.();
    }, ms);
  }

  return {
    start(n) {
      left = n === 0 ? -1 : Math.max(1, Number(n) || 0);
      if (left === 0) return;
      paused = false;
      emit();
      queue(200);
    },
    stop: () => stop(),
    get running() { return left !== 0; },
    pause() {
      if (left === 0) return;
      paused = true;
      clearTimeout(timer);
      timer = 0;
      emit();
    },
    resume(ms = 800) {
      if (left === 0) return;
      paused = false;
      emit();
      queue(ms);
    },
    afterBaseSpin(hadWin) {
      if (left === 0) return;
      if (left > 0) {
        left -= 1;
        if (left === 0) { stop(); return; }
      }
      const credits = getCredits?.() ?? 0;
      const bet = totalBet?.() ?? 0;
      if (bet > 0 && credits < bet) { stop('Auto Spin stopped. Not enough credits.'); return; }
      paused = false;
      emit();
      queue(hadWin ? 1800 : 900);
    },
  };
}

export function autoClick(el, delay = 900, condition = () => true) {
  if (!el) return;
  setTimeout(() => { if (condition()) el.click(); }, delay);
}
