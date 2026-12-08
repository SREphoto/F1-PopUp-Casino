// Full-screen vault door and the room inside it. Used by the lobby and every machine.
import {
  bank, vaultBox, piggy, fmt, getState, onState, collectDaily, collectHourly,
  mercyRefill, START, LEVELS,
} from './bank.mjs?v=1';

const REDUCE = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function asset(name) {
  return new URL(`../assets/lobby/${name}`, import.meta.url).href;
}

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function formatMs(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

const ROOT_HTML = `
<div id="vault-root" class="vault-root" hidden>
  <div class="vault-scene" data-phase="closed">
    <button class="vault-x" type="button" data-vault-close aria-label="Close the vault">Close</button>
    <div class="vault-stage">
      <div class="vault-frame">
        <div class="vault-door-wrap">
          <img class="vault-door-img" src="${asset('vault-door.jpg')}" alt="">
          <div class="vault-bolts" aria-hidden="true">${Array.from({ length: 12 }, (_, i) =>
            `<span class="vault-bolt" style="--i:${i}"></span>`).join('')}</div>
        </div>
        <div class="vault-room" style="background-image:url('${asset('vault-inside.jpg')}')">
          <div class="vault-room-shade">
            <header class="vault-head">
              <h2 class="vault-title">Your Vault</h2>
              <p class="vault-tag">Play credits only. Nothing here can be bought or cashed out.</p>
            </header>
            <div class="vault-grid">
              <section class="vault-card" id="vault-balances">
                <h3>Pocket and vault</h3>
                <div class="vault-bal-row">
                  <div><span class="vault-k">Pocket</span><b id="vault-pocket">0</b></div>
                  <div><span class="vault-k">In the vault</span><b id="vault-saved">0</b></div>
                </div>
                <div class="vault-chips" id="vault-amt-chips">
                  <button type="button" data-amt="100">100</button>
                  <button type="button" data-amt="500">500</button>
                  <button type="button" data-amt="1000">1,000</button>
                  <button type="button" data-amt="5000">5,000</button>
                  <button type="button" data-amt="all">All</button>
                </div>
                <label class="vault-amount-label">Amount
                  <input id="vault-amount" type="number" inputmode="numeric" min="1" step="1" value="1000" aria-label="Amount to move">
                </label>
                <div class="vault-actions">
                  <button type="button" class="vault-btn-gold" id="vault-deposit">Deposit to vault</button>
                  <button type="button" class="vault-btn-ghost" id="vault-withdraw">Withdraw to pocket</button>
                </div>
                <p class="vault-msg" id="vault-move-msg" hidden></p>
                <button type="button" class="vault-btn-ghost" id="vault-mercy" hidden>Refill pocket to ${fmt(START)}</button>
              </section>

              <section class="vault-card" id="vault-piggy-card">
                <h3>Piggy bank</h3>
                <div class="piggy-row">
                  <img class="piggy-img" src="${asset('piggy.jpg')}" alt="">
                  <div class="piggy-meta">
                    <b id="piggy-val">0</b>
                    <span id="piggy-cap">of 0</span>
                    <div class="piggy-bar" aria-hidden="true"><i id="piggy-bar"></i></div>
                    <p class="vault-help">A little of every bet drips in here. Break it open to add the credits to your pocket.</p>
                  </div>
                </div>
                <button type="button" class="vault-btn-gold" id="piggy-break">Break open</button>
              </section>

              <section class="vault-card" id="vault-daily-card">
                <h3>Daily streak</h3>
                <ol class="streak-days" id="streak-days">${
                  Array.from({ length: 7 }, (_, i) => `<li data-day="${i + 1}"><span>${i + 1}</span></li>`).join('')
                }</ol>
                <p class="vault-help">Come back each day for a bigger gift. Miss a day and the streak starts over.</p>
                <button type="button" class="vault-btn-gold" id="daily-collect">Collect daily gift</button>
              </section>

              <section class="vault-card" id="vault-chest-card">
                <h3>Hourly chest</h3>
                <p class="chest-count" id="chest-count">Ready</p>
                <p class="vault-help">A small gift you can collect about once an hour.</p>
                <button type="button" class="vault-btn-gold" id="hourly-collect">Collect chest</button>
              </section>

              <section class="vault-card vault-card-wide" id="vault-medals-card">
                <h3>Vault level</h3>
                <p class="level-line">Current level: <b id="vault-level-name">Iron</b></p>
                <ol class="medal-row" id="medal-row">${
                  LEVELS.map((L, i) => `<li data-level="${i}" title="${L.name}"><i></i><span>${L.name}</span></li>`).join('')
                }</ol>
                <p class="vault-help" id="vault-level-help">Collect gifts to raise your vault. Higher levels hold a bigger piggy and pay more.</p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>`;

let root, scene, amountInput, moveMsg, chestTimer, unlockTimer, closeBtn;
let mounted = false;
let busy = false;

function say(node, text, kind = '') {
  if (!node) return;
  node.hidden = !text;
  node.textContent = text || '';
  node.className = 'vault-msg' + (kind ? ' ' + kind : '');
}

function paint(state) {
  if (!root) return;
  const s = state || getState();
  const pocketEl = root.querySelector('#vault-pocket');
  const savedEl = root.querySelector('#vault-saved');
  if (pocketEl) pocketEl.textContent = fmt(s.pocket);
  if (savedEl) savedEl.textContent = fmt(s.vault);
  const piggyVal = root.querySelector('#piggy-val');
  const piggyCap = root.querySelector('#piggy-cap');
  const piggyBar = root.querySelector('#piggy-bar');
  if (piggyVal) piggyVal.textContent = fmt(s.piggy);
  if (piggyCap) piggyCap.textContent = 'of ' + fmt(s.piggyCap);
  if (piggyBar) piggyBar.style.width = `${s.piggyCap ? Math.min(100, (s.piggy / s.piggyCap) * 100) : 0}%`;
  const breakBtn = root.querySelector('#piggy-break');
  if (breakBtn) {
    breakBtn.disabled = s.piggy <= 0;
    breakBtn.textContent = s.piggyFull ? 'Break open, piggy is full' : 'Break open';
  }
  const days = root.querySelectorAll('#streak-days li');
  const marked = s.canDaily ? s.nextStreak - 1 : s.streak;
  days.forEach((li) => {
    const d = Number(li.dataset.day);
    li.classList.toggle('done', d <= marked);
    li.classList.toggle('next', s.canDaily && d === s.nextStreak);
  });
  const dailyBtn = root.querySelector('#daily-collect');
  if (dailyBtn) {
    dailyBtn.disabled = !s.canDaily;
    dailyBtn.textContent = s.canDaily ? `Collect ${fmt(s.dailyAmount)} credits, day ${s.nextStreak}` : 'Come back tomorrow';
  }
  const chestBtn = root.querySelector('#hourly-collect');
  const chestCount = root.querySelector('#chest-count');
  if (chestBtn) {
    chestBtn.disabled = !s.canHourly;
    chestBtn.textContent = s.canHourly ? `Collect ${fmt(s.hourlyAmount)} credits` : 'Chest is locked';
  }
  if (chestCount) {
    chestCount.textContent = s.canHourly ? 'Ready to collect' : `Ready in ${formatMs(s.hourlyRemainingMs)}`;
    chestCount.classList.toggle('ready', s.canHourly);
  }
  const levelName = root.querySelector('#vault-level-name');
  if (levelName) levelName.textContent = s.level.name;
  root.querySelectorAll('#medal-row li').forEach((li) => {
    const i = Number(li.dataset.level);
    li.classList.toggle('on', i <= s.levelIndex);
    li.classList.toggle('current', i === s.levelIndex);
  });
  const help = root.querySelector('#vault-level-help');
  if (help) {
    help.textContent = s.nextLevel
      ? `Collect ${fmt(Math.max(0, s.nextLevel.xp - s.levelXp))} more gift credits to reach ${s.nextLevel.name}. Higher levels hold a bigger piggy and pay more.`
      : 'Your vault is at the top level. Enjoy the Crown piggy and the best daily gifts.';
  }
  const mercy = root.querySelector('#vault-mercy');
  if (mercy) {
    mercy.hidden = !s.canMercy;
  }
  document.querySelectorAll('.vault-btn').forEach((btn) => {
    btn.classList.toggle('ready', s.ready);
    const dot = btn.querySelector('.vault-btn-dot');
    if (dot) dot.hidden = !s.ready;
  });
}

function parseAmount(allFrom) {
  const raw = amountInput?.value.trim() || '';
  if (raw.toLowerCase() === 'all') return allFrom;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) ? n : 0;
}

function bind() {
  root.querySelectorAll('[data-vault-close]').forEach((b) => b.addEventListener('click', () => closeVault()));
  root.querySelector('#vault-amt-chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-amt]');
    if (!b) return;
    const s = getState();
    if (b.dataset.amt === 'all') amountInput.value = String(Math.max(s.pocket, s.vault) || 0);
    else amountInput.value = b.dataset.amt;
  });
  root.querySelector('#vault-deposit').addEventListener('click', () => {
    const s = getState();
    const amt = parseAmount(s.pocket);
    if (vaultBox.deposit(amt)) say(moveMsg, `Moved ${fmt(amt)} credits into the vault.`, 'good');
    else say(moveMsg, amt > s.pocket ? 'You do not have that many credits in your pocket.' : 'Enter an amount to deposit.', 'bad');
  });
  root.querySelector('#vault-withdraw').addEventListener('click', () => {
    const s = getState();
    const amt = parseAmount(s.vault);
    if (vaultBox.withdraw(amt)) say(moveMsg, `Moved ${fmt(amt)} credits into your pocket.`, 'good');
    else say(moveMsg, amt > s.vault ? 'The vault does not hold that many credits.' : 'Enter an amount to withdraw.', 'bad');
  });
  root.querySelector('#piggy-break').addEventListener('click', () => {
    const amt = piggy.breakOpen();
    if (amt) say(moveMsg, `Broke the piggy open for ${fmt(amt)} credits.`, 'good');
  });
  root.querySelector('#daily-collect').addEventListener('click', () => {
    const amt = collectDaily();
    if (amt) say(moveMsg, `Daily gift collected: ${fmt(amt)} credits.`, 'good');
  });
  root.querySelector('#hourly-collect').addEventListener('click', () => {
    const amt = collectHourly();
    if (amt) say(moveMsg, `Hourly chest collected: ${fmt(amt)} credits.`, 'good');
  });
  root.querySelector('#vault-mercy').addEventListener('click', () => {
    const amt = mercyRefill();
    if (amt) say(moveMsg, `Pocket refilled to ${fmt(amt)} credits.`, 'good');
    else say(moveMsg, 'A refill is not available right now.', 'bad');
  });
  root.addEventListener('click', (e) => {
    if (e.target === root) closeVault();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root && !root.hidden) closeVault();
  });
}

function setPhase(phase) {
  if (scene) scene.dataset.phase = phase;
}

export function isVaultOpen() {
  return !!(root && !root.hidden);
}

export async function openVault() {
  if (!mounted) mountVault();
  if (!root || busy) return;
  say(moveMsg, '');
  root.hidden = false;
  document.body.classList.add('vault-open');
  root.setAttribute('aria-hidden', 'false');
  setPhase(REDUCE ? 'inside' : 'closed');
  paint();
  closeBtn?.focus();
  if (REDUCE) return;
  busy = true;
  requestAnimationFrame(() => setPhase('unlocking'));
  await new Promise((r) => { unlockTimer = setTimeout(r, 700); });
  setPhase('opening');
  await new Promise((r) => { unlockTimer = setTimeout(r, 900); });
  setPhase('inside');
  busy = false;
}

export function closeVault() {
  if (!root || root.hidden) return;
  clearTimeout(unlockTimer);
  busy = false;
  setPhase('closed');
  root.hidden = true;
  document.body.classList.remove('vault-open');
  root.setAttribute('aria-hidden', 'true');
  const trigger = document.getElementById('vault-btn');
  trigger?.focus();
}

export function mountVault(opts = {}) {
  if (mounted) {
    paint();
    return root;
  }
  document.body.appendChild(el(ROOT_HTML));
  root = document.getElementById('vault-root');
  scene = root.querySelector('.vault-scene');
  amountInput = root.querySelector('#vault-amount');
  moveMsg = root.querySelector('#vault-move-msg');
  closeBtn = root.querySelector('.vault-x');
  bind();
  onState(paint);
  paint();
  chestTimer = setInterval(() => {
    if (root && !root.hidden) paint();
    document.querySelectorAll('.vault-btn').forEach((btn) => {
      const s = getState();
      btn.classList.toggle('ready', s.ready);
      const dot = btn.querySelector('.vault-btn-dot');
      if (dot) dot.hidden = !s.ready;
    });
  }, 1000);
  const button = typeof opts.button === 'string'
    ? document.querySelector(opts.button)
    : (opts.button || document.getElementById('vault-btn'));
  if (button) {
    button.addEventListener('click', () => {
      if (isVaultOpen()) closeVault();
      else openVault();
    });
  }
  document.querySelectorAll('[data-open-vault]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      openVault();
    });
  });
  mounted = true;
  paint();
  return root;
}

export { bank, fmt };
