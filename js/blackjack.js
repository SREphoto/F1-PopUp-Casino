// Blackjack Legends: 3-seat 6-deck table with dynamic AI tablemates,
// dealer stands on all 17s, blackjack pays 3 to 2, double and split once.
import * as A from './art.js?v=5';

const SUITS = [
  { s: '♠', red: false }, { s: '♥', red: true }, { s: '♦', red: true }, { s: '♣', red: false },
];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const AI_CHIPS = [25, 50, 100, 250];
const AI_ROSTER = [
  { name: 'Marco', tag: 'SF', color: '#e10600', style: 'bold', min: 50, max: 250 },
  { name: 'Elena', tag: 'RB', color: '#2454c4', style: 'balanced', min: 25, max: 100 },
  { name: 'Liam', tag: 'MC', color: '#f07800', style: 'tight', min: 25, max: 100 },
  { name: 'Sora', tag: 'AM', color: '#008f6b', style: 'balanced', min: 50, max: 200 },
  { name: 'Nico', tag: 'MV', color: '#00a8b5', style: 'tight', min: 25, max: 100 },
  { name: 'Chloe', tag: 'AP', color: '#e84393', style: 'bold', min: 50, max: 250 },
  { name: 'Mateo', tag: 'WL', color: '#1b6ef3', style: 'balanced', min: 25, max: 150 },
  { name: 'Zara', tag: 'HA', color: '#b91c1c', style: 'bold', min: 100, max: 250 },
  { name: 'Lucas', tag: 'AU', color: '#d97706', style: 'tight', min: 25, max: 100 },
  { name: 'Maya', tag: 'CA', color: '#7c3aed', style: 'balanced', min: 50, max: 150 },
];

function newShoe(decks = 6) {
  const cards = [];
  for (let d = 0; d < decks; d++) for (const su of SUITS) for (const r of RANKS) cards.push({ r, ...su });
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards;
}
const cardVal = (c) => (c.r === 'A' ? 11 : ['J', 'Q', 'K'].includes(c.r) ? 10 : +c.r);
export function handValue(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { t += cardVal(c); if (c.r === 'A') aces++; }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { total: t, soft: aces > 0 && t <= 21 };
}
const isBJ = (cards) => cards.length === 2 && handValue(cards).total === 21;

export function cardFace(c) {
  return `<img src="${A.cardImageURL(c)}" alt="${A.cardAlt(c)}" draggable="false">`;
}
const BACK = A.cardBack();

export async function mount(root, api) {
  const { bank, sfx, toast, fmt, sleep, setTopAction } = api;
  const st = {
    shoe: newShoe(), phase: 'bet', pending: 0, lastBet: 0, hands: [], active: 0, dealer: [], busy: false,
    aiSeats: [null, null],
  };
  const chipImg = Object.fromEntries(A.CHIP_DEFS.map((c) => [c.value, A.toDataURI(A.chip(c.value, c.compound))]));

  const openRules = () => {
    const m = api.modal(`<p class="kicker">Table rules</p><h2>Blackjack Legends</h2>
      <p style="text-align:left;line-height:1.6">Get closer to 21 than the dealer without going over. Picture cards count 10 and aces count 1 or 11.
      You play Seat 2 alongside other paddock players at Seats 1 and 3 sharing the same 6-deck shoe.
      The dealer draws to 16 and stands on every 17. A two-card 21 is blackjack and pays 3 to 2. Wins pay even money and ties push.
      You can double on your first two cards (one more card, double bet) and split a pair once. Split aces get one card each.
      The dealer checks for blackjack when showing an ace or a ten.</p>
      <div class="row"><button class="btn" type="button">Back to the table</button></div>`);
    m.el.querySelector('.btn').onclick = () => m.close();
  };
  setTopAction?.('Rules', openRules);

  root.innerHTML = `
  <div class="game-head">
    <div class="head-mid">
      <h1><span class="bj-gold">Blackjack</span> <span class="bj-white">Legends</span></h1>
      <div class="sub">6 decks · dealer stands on 17 · blackjack pays 3 to 2</div>
    </div>
  </div>
  <div class="bj-rotate-overlay" role="region" aria-label="Rotate device to landscape">
    <div class="bj-rotate-card">
      <div class="bj-rotate-icon" aria-hidden="true">📱</div>
      <p class="kicker">Landscape Table</p>
      <h2>Rotate Your Phone</h2>
      <p>Blackjack Legends plays in landscape so all three seats and full-size cards sit right on the felt.</p>
      <button class="btn" type="button" data-act="lock-landscape">Switch to Landscape</button>
    </div>
  </div>
  <div class="bj-wrap">
    <div class="bj-rail">
      <div class="felt">
        ${feltArt()}
        <div class="felt-rules">
          <p class="felt-rule-main">Blackjack pays 3 to 2</p>
          <p class="felt-rule-sub">Dealer must draw to 16 and stand on all 17s</p>
        </div>
        <div class="shoe" aria-hidden="true"><div class="shoe-card">${BACK}</div><span>Shoe</span></div>
        <div class="tray" aria-hidden="true"></div>
        <div class="zone dealer-zone"><div class="hand dealer-hand"></div><div class="badge dealer-badge" hidden></div></div>
        <div class="ai-seat seat-1" data-ai="0"></div>
        <div class="zone player-zone"></div>
        <div class="ai-seat seat-3" data-ai="1"></div>
        <div class="bet-spot"><div class="stack"></div><div class="bet-amt">Place your bet</div></div>
      </div>
    </div>
    <div class="bj-dock">
      <div class="bj-dock-head">
        <div class="bj-dock-title"><span class="bj-gold">Blackjack</span> <span class="bj-white">Legends</span></div>
        <div class="bj-dock-sub">3 to 2 · Dealer stands on 17</div>
      </div>
      <div class="bj-banner" hidden></div>
      <div class="bj-controls">
        <div class="chip-rack">${A.CHIP_DEFS.map((c) => `<button type="button" class="chip-btn" data-v="${c.value}" aria-label="Add ${c.value}"><img src="${chipImg[c.value]}" alt=""></button>`).join('')}</div>
        <div class="bj-actions bet-actions">
          <button class="btn dark" type="button" data-act="clear">Clear</button>
          <button class="btn dark" type="button" data-act="rebet">Rebet</button>
          <button class="btn red" type="button" data-act="deal">Deal</button>
        </div>
        <div class="bj-actions play-actions" hidden>
          <button class="btn green" type="button" data-act="hit">Hit</button>
          <button class="btn red" type="button" data-act="stand">Stand</button>
          <button class="btn" type="button" data-act="double">Double</button>
          <button class="btn blue" type="button" data-act="split">Split</button>
        </div>
      </div>
    </div>
  </div>`;

  const $ = (s) => root.querySelector(s);
  const dealerHand = $('.dealer-hand');
  const playerZone = $('.player-zone');
  const banner = $('.bj-banner');

  // ---------- Dynamic AI Tablemates ----------
  function pickAIBet(seat) {
    const opts = AI_CHIPS.filter((v) => v >= seat.min && v <= Math.min(seat.max, seat.stack));
    if (!opts.length) return Math.min(25, seat.stack);
    return opts[Math.floor(Math.random() * opts.length)];
  }
  function makeAISeat(handsLeft) {
    const taken = new Set(st.aiSeats.filter(Boolean).map((s) => s.name));
    const pool = AI_ROSTER.filter((p) => !taken.has(p.name));
    const p = pool[Math.floor(Math.random() * pool.length)] || AI_ROSTER[0];
    const seat = {
      ...p,
      stack: 900 + Math.floor(Math.random() * 12) * 100,
      handsLeft: handsLeft ?? (3 + Math.floor(Math.random() * 4)),
      bet: 0,
      cards: [],
      doubled: false,
      status: 'Betting',
      result: null,
      leaving: false,
      joined: true,
    };
    seat.bet = pickAIBet(seat);
    return seat;
  }

  function aiTotalText(seat) {
    if (!seat.cards.length) return '';
    if (isBJ(seat.cards)) return 'BJ';
    const v = handValue(seat.cards);
    return v.total > 21 ? `Bust ${v.total}` : String(v.total);
  }

  function renderAISeatSlot(idx) {
    const seatEl = root.querySelector(`.ai-seat[data-ai="${idx}"]`);
    if (!seatEl) return;
    const seatNum = idx === 0 ? 1 : 3;
    const seat = st.aiSeats[idx];
    if (!seat) {
      seatEl.className = `ai-seat seat-${seatNum} empty`;
      seatEl.innerHTML = `<div class="ai-empty"><b>Seat ${seatNum}</b><span>Open seat</span></div>`;
      return;
    }
    seatEl.className = `ai-seat seat-${seatNum}${seat.active ? ' turn' : ''}${seat.leaving ? ' leaving' : ''}`;
    const total = aiTotalText(seat);
    const bust = seat.cards.length && handValue(seat.cards).total > 21;
    const bj = seat.cards.length && isBJ(seat.cards);
    const stateTag = seat.result ? seat.result.label : seat.status || '';
    const stateCls = seat.result ? `res ${seat.result.kind}` : seat.joined ? 'join' : seat.leaving ? 'leave' : '';
    seatEl.innerHTML = `
      <div class="ai-head">
        <span class="ai-avatar" style="--c:${seat.color}">${seat.tag}</span>
        <span class="ai-meta"><b>${seat.name}</b><small>Seat ${seatNum} · ${fmt(seat.stack)}</small></span>
      </div>
      <div class="ai-hand"></div>
      <div class="ai-foot">
        <span class="ai-bet">${seat.bet ? `Bet ${fmt(seat.bet)}` : 'Waiting'}</span>
        ${total ? `<span class="ai-badge${bust ? ' bust' : ''}${bj ? ' bj' : ''}">${total}</span>` : ''}
      </div>
      <div class="ai-pill ${stateCls}" ${stateTag ? '' : 'hidden'}>${stateTag}</div>`;
    const handEl = seatEl.querySelector('.ai-hand');
    seat.cards.forEach((c, ci) => {
      const el = cardEl(c, true);
      if (seat.doubled && ci === seat.cards.length - 1) el.classList.add('sideways');
      handEl.appendChild(el);
    });
  }

  function updateAISeatHUD(idx) {
    const seatEl = root.querySelector(`.ai-seat[data-ai="${idx}"]`);
    const seat = st.aiSeats[idx];
    if (seatEl && seat) {
      seatEl.classList.toggle('turn', Boolean(seat.active));
      seatEl.classList.toggle('leaving', Boolean(seat.leaving));
      const foot = seatEl.querySelector('.ai-foot');
      const total = aiTotalText(seat);
      const bust = seat.cards.length && handValue(seat.cards).total > 21;
      const bj = seat.cards.length && isBJ(seat.cards);
      if (foot) {
        foot.innerHTML = `<span class="ai-bet">${seat.bet ? `Bet ${fmt(seat.bet)}` : 'Waiting'}</span>
          ${total ? `<span class="ai-badge${bust ? ' bust' : ''}${bj ? ' bj' : ''}">${total}</span>` : ''}`;
      }
      const meta = seatEl.querySelector('.ai-meta small');
      if (meta) meta.textContent = `Seat ${idx === 0 ? 1 : 3} · ${fmt(seat.stack)}`;
      const pill = seatEl.querySelector('.ai-pill');
      const stateTag = seat.result ? seat.result.label : seat.status || '';
      const stateCls = seat.result ? `res ${seat.result.kind}` : seat.joined ? 'join' : seat.leaving ? 'leave' : '';
      if (pill) {
        pill.textContent = stateTag;
        pill.className = `ai-pill ${stateCls}`;
        pill.hidden = !stateTag;
      }
    }
  }

  function renderAISeats() {
    renderAISeatSlot(0);
    renderAISeatSlot(1);
  }

  function tickAITable() {
    if (root.hidden || st.busy || (st.phase !== 'bet' && st.phase !== 'done')) return;
    let changed = false;
    for (let idx = 0; idx < 2; idx++) {
      const s = st.aiSeats[idx];
      if (!s) {
        if (Math.random() < 0.65) {
          const fresh = makeAISeat();
          st.aiSeats[idx] = fresh;
          fresh.status = 'Joined';
          changed = true;
          setTimeout(() => {
            if (st.aiSeats[idx] === fresh) { fresh.joined = false; if (fresh.status === 'Joined') fresh.status = 'Ready'; updateAISeatHUD(idx); }
          }, 1800);
        }
      } else if (s.leaving || s.handsLeft <= 0 || s.stack < s.min) {
        if (!s.leaving) {
          s.leaving = true;
          s.status = 'Cashing out';
          changed = true;
          setTimeout(() => {
            if (st.aiSeats[idx] === s && !st.busy && (st.phase === 'bet' || st.phase === 'done')) {
              st.aiSeats[idx] = null;
              renderAISeatSlot(idx);
              renderAIBar();
            }
          }, 1400);
        } else if (!st.busy) {
          st.aiSeats[idx] = null;
          changed = true;
        }
      } else if (Math.random() < 0.25 && st.phase === 'bet') {
        s.bet = pickAIBet(s);
        s.status = 'Ready';
        changed = true;
      }
    }
    if (changed) renderAISeats();
  }

  let aiTimer = 0;
  function startAITimer() {
    if (aiTimer) return;
    aiTimer = setInterval(tickAITable, 7500);
  }
  function stopAITimer() {
    clearInterval(aiTimer);
    aiTimer = 0;
  }

  st.aiSeats[0] = makeAISeat(4);
  st.aiSeats[1] = makeAISeat(2);
  st.aiSeats.forEach((s) => { if (s) { s.joined = false; s.status = 'Ready'; } });
  renderAISeats();
  startAITimer();

  // ---------- Seat 2 (Human) UI ----------
  function stackHTML(amount) {
    const parts = [];
    let left = amount;
    for (const c of [...A.CHIP_DEFS].reverse()) while (left >= c.value && parts.length < 9) { parts.push(c.value); left -= c.value; }
    return parts.map((v, i) => `<img src="${chipImg[v]}" alt="" style="transform:translateY(${-i * 7}px) rotate(${(i * 37) % 30 - 15}deg)">`).join('');
  }
  function syncBetSpot() {
    const amt = st.phase === 'bet' ? st.pending : st.hands.reduce((a, h) => a + h.bet, 0);
    $('.bet-spot .stack').innerHTML = stackHTML(amt);
    $('.bet-amt').textContent = amt ? fmt(amt) : 'Place your bet';
    $('.bet-spot').classList.toggle('has', amt > 0);
  }
  function syncButtons() {
    const betting = st.phase === 'bet' || st.phase === 'done';
    $('.bet-actions').hidden = !betting;
    $('.play-actions').hidden = betting;
    root.querySelectorAll('.chip-btn').forEach((b) => (b.disabled = !betting || st.busy));
    $('[data-act="deal"]').disabled = st.busy || !(st.pending > 0);
    $('[data-act="clear"]').disabled = st.busy || !(st.pending > 0);
    $('[data-act="rebet"]').disabled = st.busy || !st.lastBet || st.pending === st.lastBet;
    if (!betting) {
      const h = st.hands[st.active];
      const can = st.phase === 'play' && !st.busy && h && !h.done;
      $('[data-act="hit"]').disabled = !can;
      $('[data-act="stand"]').disabled = !can;
      $('[data-act="double"]').disabled = !(can && h.cards.length === 2 && bank.get() >= h.bet);
      $('[data-act="split"]').disabled = !(can && st.hands.length === 1 && h.cards.length === 2 && cardVal(h.cards[0]) === cardVal(h.cards[1]) && bank.get() >= h.bet);
    }
  }
  function badgeText(cards, hideHole) {
    if (hideHole) return String(handValue([cards[0]]).total);
    if (isBJ(cards)) return 'Blackjack';
    const v = handValue(cards);
    return v.total > 21 ? `Bust ${v.total}` : v.soft && v.total < 21 ? `Soft ${v.total}` : String(v.total);
  }
  function renderPlayer() {
    playerZone.innerHTML = st.hands.map((h, i) => `<div class="phand ${i === st.active && st.phase === 'play' && st.hands.length > 1 ? 'active' : ''}" data-h="${i}">
      <div class="hand"></div><div class="ph-foot"><div class="badge" ${h.cards.length ? '' : 'hidden'}>${badgeText(h.cards)}</div>
      <div class="result" hidden></div></div></div>`).join('');
    st.hands.forEach((h, i) => {
      const el = playerZone.querySelector(`[data-h="${i}"] .hand`);
      h.cards.forEach((c) => el.appendChild(cardEl(c, true)));
    });
  }
  function updateBadges() {
    st.hands.forEach((h, i) => {
      const ph = playerZone.querySelector(`[data-h="${i}"]`);
      if (!ph) return;
      const b = ph.querySelector('.badge'); b.hidden = !h.cards.length; b.textContent = badgeText(h.cards);
      b.classList.toggle('bust', handValue(h.cards).total > 21);
      b.classList.toggle('bj', isBJ(h.cards) && st.hands.length === 1);
      ph.classList.toggle('active', i === st.active && st.phase === 'play' && st.hands.length > 1);
    });
    const db = $('.dealer-badge');
    db.hidden = !st.dealer.length;
    if (st.dealer.length) {
      db.textContent = badgeText(st.dealer, !st.holeShown);
      db.classList.toggle('bust', st.holeShown && handValue(st.dealer).total > 21);
    }
  }
  function cardEl(c, faceUp) {
    const d = document.createElement('div');
    d.className = 'pcard' + (faceUp ? ' up' : '');
    d.innerHTML = `<div class="pc-inner"><div class="pc-face pc-front">${cardFace(c)}</div><div class="pc-face pc-back">${BACK}</div></div>`;
    return d;
  }
  async function deal(target, c, faceUp = true, fast = false) {
    if (st.shoe.length < 1) st.shoe = newShoe();
    const el = cardEl(c, false);
    target.appendChild(el);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      if (faceUp) el.classList.add('up');
      sfx('card');
      await sleep(30);
      return el;
    }
    const shoe = $('.shoe').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    el.classList.add('dealing');
    el.style.transition = 'none';
    el.style.transform = `translate(${shoe.left - r.left}px, ${shoe.top - r.top}px) rotate(-28deg) scale(.65)`;
    void el.offsetWidth;
    el.style.transition = '';
    el.style.transform = '';
    sfx('card');
    await sleep(fast ? 180 : 260);
    el.classList.remove('dealing');
    if (faceUp) { el.classList.add('up'); await sleep(fast ? 100 : 180); }
    return el;
  }
  const draw = () => { if (st.shoe.length < 52) { st.shoe = newShoe(); toast('Fresh six-deck shoe shuffled in.'); } return st.shoe.pop(); };

  function showBanner(text, kind) {
    banner.innerHTML = text; banner.className = 'bj-banner show ' + (kind || ''); banner.hidden = false;
  }
  function hideBanner() { banner.hidden = true; banner.className = 'bj-banner'; }

  // ---------- AI Turn Logic ----------
  function aiDecision(seat, dealerUp) {
    const v = handValue(seat.cards);
    if (seat.cards.length === 2 && seat.stack >= seat.bet) {
      if (v.total === 11 && dealerUp <= 10) return 'double';
      if (v.total === 10 && dealerUp <= 9 && seat.style === 'bold') return 'double';
    }
    if (v.total <= 11) return 'hit';
    if (v.soft) {
      if (v.total <= 17) return 'hit';
      if (v.total === 18 && dealerUp >= 9) return 'hit';
      return 'stand';
    }
    if (v.total === 12) {
      if (dealerUp <= 3 || dealerUp >= 7) return 'hit';
      return seat.style === 'bold' && dealerUp === 6 ? 'hit' : 'stand';
    }
    if (v.total <= 16) return dealerUp >= 7 ? 'hit' : 'stand';
    return 'stand';
  }

  async function playAISeat(idx, dealerUp) {
    const seat = st.aiSeats[idx];
    if (!seat || !seat.cards.length) return;
    if (isBJ(seat.cards)) {
      seat.status = 'Blackjack!';
      updateAISeatHUD(idx);
      return;
    }
    seat.active = true;
    seat.status = 'Thinking…';
    updateAISeatHUD(idx);
    await sleep(240);
    const handEl = () => root.querySelector(`.ai-seat[data-ai="${idx}"] .ai-hand`) || document.createElement('div');
    for (let step = 0; step < 6; step++) {
      const move = aiDecision(seat, dealerUp);
      if (move === 'stand') {
        const tot = handValue(seat.cards).total;
        seat.status = tot === 21 ? '21' : 'Stand';
        updateAISeatHUD(idx);
        break;
      }
      if (move === 'double') {
        seat.stack -= seat.bet;
        seat.bet *= 2;
        seat.doubled = true;
        seat.status = 'Double';
        updateAISeatHUD(idx);
        sfx('chip');
        const c = draw();
        seat.cards.push(c);
        const el = await deal(handEl(), c, true, true);
        el.classList.add('sideways');
        const tot = handValue(seat.cards).total;
        seat.status = tot > 21 ? `Bust ${tot}` : 'Stand';
        updateAISeatHUD(idx);
        break;
      }
      seat.status = 'Hit';
      updateAISeatHUD(idx);
      const c = draw();
      seat.cards.push(c);
      await deal(handEl(), c, true, true);
      const tot = handValue(seat.cards).total;
      if (tot > 21) { seat.status = `Bust ${tot}`; updateAISeatHUD(idx); break; }
      if (tot === 21) { seat.status = '21!'; updateAISeatHUD(idx); break; }
      updateAISeatHUD(idx);
      await sleep(160);
    }
    seat.active = false;
    updateAISeatHUD(idx);
  }

  async function startRound() {
    if (st.busy || !(st.pending > 0)) return;
    if (!bank.take(st.pending)) { toast('Not enough credits for that bet.', 'bad'); return; }
    st.busy = true;
    st.lastBet = st.pending;
    hideBanner();
    dealerHand.innerHTML = ''; st.dealer = []; st.holeShown = false;
    st.hands = [{ cards: [], bet: st.pending, done: false }]; st.active = 0;

    // Prepare AI seats for the new hand (replace leaving seats if any, lock bets)
    for (let idx = 0; idx < 2; idx++) {
      const s = st.aiSeats[idx];
      if (!s) continue;
      if (s.leaving || s.stack < s.min) { st.aiSeats[idx] = null; continue; }
      s.cards = []; s.doubled = false; s.result = null; s.active = false; s.joined = false;
      s.bet = pickAIBet(s);
      s.stack -= s.bet;
      s.handsLeft -= 1;
      s.status = 'In';
    }
    renderAISeats();

    st.phase = 'play';
    renderPlayer(); syncBetSpot(); syncButtons(); updateBadges();

    const pHand = () => playerZone.querySelector('[data-h="0"] .hand');
    const aiHand = (idx) => root.querySelector(`.ai-seat[data-ai="${idx}"] .ai-hand`) || document.createElement('div');
    const s1 = st.aiSeats[0];
    const s3 = st.aiSeats[1];

    // Pass 1 clockwise: Seat 1 -> Seat 2 (You) -> Seat 3 -> Dealer
    if (s1) { const c = draw(); s1.cards.push(c); await deal(aiHand(0), c, true, true); updateAISeatHUD(0); }
    const p1 = draw(); st.hands[0].cards.push(p1); await deal(pHand(), p1); updateBadges();
    if (s3) { const c = draw(); s3.cards.push(c); await deal(aiHand(1), c, true, true); updateAISeatHUD(1); }
    const d1 = draw(); st.dealer.push(d1); await deal(dealerHand, d1); updateBadges();

    // Pass 2 clockwise: Seat 1 -> Seat 2 (You) -> Seat 3 -> Dealer hole
    if (s1) { const c = draw(); s1.cards.push(c); await deal(aiHand(0), c, true, true); updateAISeatHUD(0); }
    const p2 = draw(); st.hands[0].cards.push(p2); await deal(pHand(), p2); updateBadges();
    if (s3) { const c = draw(); s3.cards.push(c); await deal(aiHand(1), c, true, true); updateAISeatHUD(1); }
    const d2 = draw(); st.dealer.push(d2); st.holeEl = await deal(dealerHand, d2, false); updateBadges();

    // Dealer peek for blackjack
    if (cardVal(d1) >= 10 && isBJ(st.dealer)) { await revealHole(); return settle(); }

    // Seat 1 AI acts before Seat 2 (You)
    if (s1) await playAISeat(0, cardVal(d1));

    // If Seat 2 (You) has natural blackjack, finish Seat 3 & settle
    if (isBJ(st.hands[0].cards)) {
      st.hands[0].done = true;
      await nextHand();
      return;
    }

    st.busy = false;
    syncButtons();
  }

  async function revealHole() {
    if (st.holeShown) return;
    st.holeShown = true; st.holeEl?.classList.add('up'); sfx('card'); updateBadges(); await sleep(420);
  }
  async function nextHand() {
    while (st.active < st.hands.length && st.hands[st.active].done) st.active++;
    if (st.active < st.hands.length) { updateBadges(); syncButtons(); return; }
    st.phase = 'dealer'; st.busy = true; syncButtons();
    if (st.aiSeats[1]?.cards.length && !isBJ(st.dealer)) {
      await playAISeat(1, cardVal(st.dealer[0]));
    }
    await revealHole();
    const aiLive = (s) => s && s.cards.length && !isBJ(s.cards) && handValue(s.cards).total <= 21;
    const pLive = st.hands.some((h) => !(isBJ(h.cards) && st.hands.length === 1) && handValue(h.cards).total <= 21);
    const anyLive = pLive || aiLive(st.aiSeats[0]) || aiLive(st.aiSeats[1]);
    while (anyLive && handValue(st.dealer).total < 17) {
      await sleep(320);
      const c = draw(); st.dealer.push(c); await deal(dealerHand, c); updateBadges();
    }
    settle();
  }
  async function act(kind) {
    const h = st.hands[st.active];
    if (st.phase !== 'play' || st.busy || !h || h.done) return;
    st.busy = true; syncButtons();
    const handEl = playerZone.querySelector(`[data-h="${st.active}"] .hand`);
    if (kind === 'hit') {
      const c = draw(); h.cards.push(c); await deal(handEl, c); updateBadges();
      if (handValue(h.cards).total >= 21) h.done = true;
    } else if (kind === 'stand') {
      h.done = true;
    } else if (kind === 'double') {
      if (!bank.take(h.bet)) { toast('Not enough credits to double.', 'bad'); st.busy = false; syncButtons(); return; }
      h.bet *= 2; h.doubled = true; syncBetSpot(); sfx('chip');
      const c = draw(); h.cards.push(c); const el = await deal(handEl, c); el.classList.add('sideways'); updateBadges();
      h.done = true;
    } else if (kind === 'split') {
      if (!bank.take(h.bet)) { toast('Not enough credits to split.', 'bad'); st.busy = false; syncButtons(); return; }
      const aces = h.cards[0].r === 'A';
      st.hands = [{ cards: [h.cards[0]], bet: h.bet, done: false }, { cards: [h.cards[1]], bet: h.bet, done: false }];
      renderPlayer(); syncBetSpot(); sfx('chip');
      for (let i = 0; i < 2; i++) {
        const c = draw(); st.hands[i].cards.push(c);
        await deal(playerZone.querySelector(`[data-h="${i}"] .hand`), c);
        if (aces || handValue(st.hands[i].cards).total === 21) st.hands[i].done = true;
      }
      updateBadges();
    }
    st.busy = false;
    await nextHand();
  }
  function settle() {
    st.phase = 'done';
    st.busy = false;
    const dv = handValue(st.dealer).total, dBJ = isBJ(st.dealer);
    let net = 0, paid = 0;
    const results = st.hands.map((h, i) => {
      const pv = handValue(h.cards).total;
      const pBJ = isBJ(h.cards) && st.hands.length === 1;
      let out, pay = 0;
      if (pv > 21) out = 'bust';
      else if (pBJ && !dBJ) { out = 'bj'; pay = h.bet + Math.floor(h.bet * 1.5); }
      else if (dBJ && !pBJ) out = 'lose';
      else if (pBJ && dBJ) { out = 'push'; pay = h.bet; }
      else if (dv > 21 || pv > dv) { out = 'win'; pay = h.bet * 2; }
      else if (pv === dv) { out = 'push'; pay = h.bet; }
      else out = 'lose';
      paid += pay; net += pay - h.bet;
      const r = playerZone.querySelector(`[data-h="${i}"] .result`);
      const label = { bj: `Blackjack +${fmt(pay - h.bet)}`, win: `Win +${fmt(pay - h.bet)}`, push: 'Push', lose: 'Dealer wins', bust: 'Bust' }[out];
      if (r) { r.hidden = false; r.textContent = label; r.className = 'result ' + out; }
      return out;
    });

    // Settle AI seats cleanly (no impact on player's bank)
    st.aiSeats.forEach((s, idx) => {
      if (!s || !s.cards.length) return;
      const sv = handValue(s.cards).total;
      const sBJ = isBJ(s.cards);
      let out = 'lose', pay = 0;
      if (sv > 21) out = 'bust';
      else if (sBJ && !dBJ) { out = 'bj'; pay = s.bet + Math.floor(s.bet * 1.5); }
      else if (dBJ && !sBJ) out = 'lose';
      else if (sBJ && dBJ) { out = 'push'; pay = s.bet; }
      else if (dv > 21 || sv > dv) { out = 'win'; pay = s.bet * 2; }
      else if (sv === dv) { out = 'push'; pay = s.bet; }
      s.stack += pay;
      const label = { bj: `BJ +${fmt(pay - s.bet)}`, win: `Win +${fmt(pay - s.bet)}`, push: 'Push', lose: 'Dealer', bust: 'Bust' }[out];
      s.result = { kind: out, label };
      if (s.handsLeft <= 0 || s.stack < s.min) s.leaving = true;
      updateAISeatHUD(idx);
    });

    if (paid) bank.add(paid);
    const main = results.includes('bj') ? 'bj' : net > 0 ? 'win' : net === 0 && results.every((r) => r === 'push') ? 'push' : net === 0 ? 'push' : 'lose';
    const allBust = st.hands.every((h) => handValue(h.cards).total > 21);
    const dealerTxt = dBJ ? 'Dealer has blackjack' : results.includes('bj') ? 'Paid 3 to 2' : allBust ? `Dealer holds ${dv}` : dv > 21 ? `Dealer busts with ${dv}` : `Dealer stands on ${dv}`;
    const head = { bj: 'Blackjack!', win: 'Chequered flag!', push: 'Push', lose: results.every((r) => r === 'bust') ? 'Bust' : 'Dealer takes it' }[main];
    showBanner(`<b>${head}</b><span>${dealerTxt} · ${net > 0 ? `you win ${fmt(net)}` : net < 0 ? `you lose ${fmt(-net)}` : 'bet returned'}</span>`, main);
    sfx(main === 'bj' ? 'big' : main === 'win' ? 'win' : main === 'push' ? 'click' : 'lose');
    st.pending = bank.get() >= st.lastBet ? st.lastBet : 0;
    syncButtons();
    $('.bet-amt').textContent = st.pending ? `Next bet ${fmt(st.pending)} · Deal` : 'Place your bet';
  }
  function resetForBetting() {
    if (st.phase === 'done') {
      st.phase = 'bet'; dealerHand.innerHTML = ''; st.dealer = []; st.hands = []; renderPlayer(); updateBadges(); hideBanner();
      st.aiSeats.forEach((s, idx) => {
        if (!s) return;
        if (s.leaving || s.stack < s.min) { st.aiSeats[idx] = null; return; }
        s.cards = []; s.doubled = false; s.result = null; s.active = false;
        s.bet = pickAIBet(s); s.status = 'Ready';
      });
      renderAISeats();
    }
  }

  root.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip-btn');
    if (chip && !chip.disabled) {
      if (st.phase === 'done') { resetForBetting(); st.pending = 0; }
      const v = +chip.dataset.v;
      if (st.pending + v > bank.get()) { toast('That is more than your credits.', 'bad'); return; }
      st.pending += v; sfx('chip'); syncBetSpot(); syncButtons();
      return;
    }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (!a) return;
    if (a === 'clear') { st.pending = 0; resetForBetting(); syncBetSpot(); syncButtons(); sfx('click'); }
    if (a === 'rebet') { resetForBetting(); st.pending = Math.min(st.lastBet, bank.get()); syncBetSpot(); syncButtons(); sfx('chip'); }
    if (a === 'deal') { resetForBetting(); startRound(); }
    if (a === 'lock-landscape') {
      sfx('click');
      Promise.resolve(document.documentElement.requestFullscreen?.())
        .catch(() => {})
        .then(() => screen.orientation?.lock?.('landscape'))
        .catch(() => toast('Turn your phone sideways to play Blackjack Legends.'));
    }
    if (['hit', 'stand', 'double', 'split'].includes(a)) act(a);
  });
  const onKey = (e) => {
    if (root.hidden || document.querySelector('.modal-wrap')) return;
    const map = { KeyH: 'hit', KeyS: 'stand', KeyD: 'double', KeyP: 'split' };
    if (map[e.code]) act(map[e.code]);
    if (e.code === 'Enter' && (st.phase === 'bet' || st.phase === 'done')) { resetForBetting(); startRound(); }
  };
  addEventListener('keydown', onKey);

  renderPlayer(); syncBetSpot(); syncButtons();
  window.__casinoBJ = { st, handValue, tickAITable };
  return {
    show() { setTopAction?.('Rules', openRules); syncButtons(); startAITimer(); },
    hide() { stopAITimer(); },
  };
}

function feltArt() {
  const track = 'translate(255 170) scale(.58)';
  return `<svg class="felt-art" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="bjfelt" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#102870"/><stop offset=".55" stop-color="#08184d"/><stop offset="1" stop-color="#040c2a"/></radialGradient>
      <pattern id="bjweave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 L6 0" stroke="#fff" stroke-opacity=".035"/></pattern>
    </defs>
    <rect width="1000" height="600" fill="url(#bjfelt)"/>
    <rect width="1000" height="600" fill="url(#bjweave)"/>
    <g transform="${track}" opacity=".14"><path d="${A.VEGAS_TRACK_PATH}" fill="none" stroke="#e9c46a" stroke-width="22" stroke-linejoin="round"/></g>
    <g transform="${track}" opacity=".42"><path d="${A.VEGAS_TRACK_PATH}" fill="none" stroke="#e9c46a" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="9 9"/></g>
    <path d="M-20 450 Q500 635 1020 450" fill="none" stroke="#06103a" stroke-width="76" stroke-opacity=".75"/>
    <path d="M-20 412 Q500 597 1020 412" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="26 16" stroke-opacity=".55"/>
    <path d="M-20 488 Q500 673 1020 488" fill="none" stroke="#fff" stroke-width="2.5" stroke-opacity=".55"/>
  </svg>`;
}
