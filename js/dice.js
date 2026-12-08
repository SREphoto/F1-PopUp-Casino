// Grid Dice: three custom F1 dice rendered in Three.js with 3D medallion art,
// deep velvet felt, dynamic AI tablemates, and the Victory Lap bonus round.
import * as A from './art.js?v=5';

const FACES = [
  null,
  { key: 'tyre', name: 'Tyre', file: 'tyre-soft.webp' },
  { key: 'helmet', name: 'Helmet', file: 'helmet.webp' },
  { key: 'wheel', name: 'Wheel', file: 'steering-wheel.webp' },
  { key: 'flag', name: 'Flag', file: 'checkered-flag.webp' },
  { key: 'trophy', name: 'Trophy', file: 'trophy.webp' },
  { key: 'p1', name: 'P1', file: 'pole-position.webp' },
];
const DICE_STYLES = [
  { body: '#1238a8', body2: '#1f54df', ink: '#ffe69a', edge: '#d4a644', shadow: '#06154a', sun: false },
  { body: '#b30c24', body2: '#df1b36', ink: '#ffe8a8', edge: '#e0b050', shadow: '#4f020e', sun: false },
  { body: '#dba006', body2: '#fad02c', ink: '#0a1a4a', edge: '#9a6800', shadow: '#8a5900', sun: true },
];
const AI_ROSTER = [
  { name: 'Marco', tag: 'SF', color: '#e10600' },
  { name: 'Elena', tag: 'RB', color: '#2454c4' },
  { name: 'Liam', tag: 'MC', color: '#f07800' },
  { name: 'Sora', tag: 'AM', color: '#008f6b' },
  { name: 'Nico', tag: 'MV', color: '#00a8b5' },
  { name: 'Chloe', tag: 'AP', color: '#e84393' },
  { name: 'Mateo', tag: 'WL', color: '#1b6ef3' },
  { name: 'Zara', tag: 'HA', color: '#b91c1c' },
];
const AI_BETS_POOL = ['tyre', 'helmet', 'wheel', 'flag', 'trophy', 'p1', 'slow', 'fast', 'triple'];

// value -> local face normal (BoxGeometry material order is +x,-x,+y,-y,+z,-z)
const NORMALS = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
const MAT_ORDER = [2, 5, 1, 6, 3, 4];
const DIE = 1.5;

function loadImg(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = url;
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function faceCanvases(value, style, artImg) {
  const S = 512;
  const mapCv = document.createElement('canvas');
  mapCv.width = mapCv.height = S;
  const g = mapCv.getContext('2d');

  // Rich metallic colored enamel cube chassis (pure color frame around a large recessed icon panel; no text, no dots)
  const grd = g.createLinearGradient(0, 0, S, S);
  grd.addColorStop(0, style.body2);
  grd.addColorStop(0.55, style.body);
  grd.addColorStop(1, style.shadow);
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);

  // Edge shading so the rounded 3D cube corners catch highlights
  const edgeShade = g.createRadialGradient(S * 0.42, S * 0.4, S * 0.25, S * 0.5, S * 0.5, S * 0.72);
  edgeShade.addColorStop(0, 'rgba(255,255,255,0.12)');
  edgeShade.addColorStop(0.75, 'rgba(0,0,0,0)');
  edgeShade.addColorStop(1, 'rgba(0,0,0,0.38)');
  g.fillStyle = edgeShade;
  g.fillRect(0, 0, S, S);

  const f = FACES[value];
  const pad = 36, size = S - pad * 2, rad = 58;

  // Dark recessed trench around the full-face rounded-square inlay
  roundRect(g, pad - 5, pad - 5, size + 10, size + 10, rad + 4);
  g.fillStyle = style.shadow;
  g.fill();

  // Clip interior rounded square and draw real 3D .webp art (trimmed past its outer border so only one clean gold bezel shows)
  g.save();
  roundRect(g, pad + 3, pad + 3, size - 6, size - 6, rad - 4);
  g.clip();
  const iw = artImg.naturalWidth || artImg.width;
  const ih = artImg.naturalHeight || artImg.height;
  const crop = f.key === 'helmet' ? 0.105 : 0.075;
  const sx = iw * crop, sy = ih * crop, sw = iw * (1 - crop * 2), sh = ih * (1 - crop * 2);
  g.drawImage(artImg, sx, sy, sw, sh, pad, pad, size, size);

  // Subtle top-left gloss across the inlaid medallion surface
  const gloss = g.createLinearGradient(pad, pad, pad + size * 0.7, pad + size * 0.7);
  gloss.addColorStop(0, 'rgba(255,255,255,0.12)');
  gloss.addColorStop(0.4, 'rgba(255,255,255,0.02)');
  gloss.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = gloss;
  g.fillRect(pad, pad, size, size);
  g.restore();

  // Single brushed-gold metallic inlay rim
  const rim = g.createLinearGradient(pad, pad, pad + size, pad + size);
  rim.addColorStop(0, '#fff4c4');
  rim.addColorStop(0.45, '#e9c46a');
  rim.addColorStop(1, '#8c5e12');
  roundRect(g, pad, pad, size, size, rad);
  g.lineWidth = 7;
  g.strokeStyle = rim;
  g.stroke();

  // Matching grayscale bump heightmap (raised outer enamel & gold rim, recessed icon face)
  const bumpCv = document.createElement('canvas');
  bumpCv.width = bumpCv.height = S;
  const bg = bumpCv.getContext('2d');
  bg.fillStyle = '#c8c8c8';
  bg.fillRect(0, 0, S, S);
  roundRect(bg, pad - 5, pad - 5, size + 10, size + 10, rad + 4);
  bg.fillStyle = '#202020';
  bg.fill();
  roundRect(bg, pad + 3, pad + 3, size - 6, size - 6, rad - 4);
  bg.fillStyle = '#686868';
  bg.fill();
  roundRect(bg, pad, pad, size, size, rad);
  bg.lineWidth = 8;
  bg.strokeStyle = '#f8f8f8';
  bg.stroke();

  return { mapCv, bumpCv };
}

function feltCanvas() {
  const W = 2048, H = 1280, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(W / 2, H * 0.45, 50, W / 2, H / 2, W * 0.65);
  grd.addColorStop(0, '#0d205c'); grd.addColorStop(0.55, '#06123b'); grd.addColorStop(1, '#02081c');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // diamond lattice
  g.strokeStyle = 'rgba(233,196,106,.06)'; g.lineWidth = 2;
  for (let i = -H; i < W + H; i += 90) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke(); g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.stroke(); }
  // track outline
  g.save(); g.translate(W / 2 - 403 * 2.1, H / 2 - 240 * 2.1); g.scale(2.1, 2.1);
  const p = new Path2D(A.VEGAS_TRACK_PATH);
  g.strokeStyle = 'rgba(233,196,106,.14)'; g.lineWidth = 16; g.lineJoin = 'round'; g.stroke(p);
  g.strokeStyle = 'rgba(233,196,106,.55)'; g.lineWidth = 1.6; g.setLineDash([7, 7]); g.stroke(p);
  g.restore();
  // chequered strip at the right (where dice are thrown from)
  for (let y = 0; y < H; y += 32) for (let x = 0; x < 64; x += 32) {
    g.fillStyle = ((x + y) / 32) % 2 ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.65)';
    g.fillRect(W - 140 + x, y, 32, 32);
  }
  return cv;
}

export async function mount(root, api) {
  const { bank, sfx, toast, modal, fmt, sleep, setTopAction } = api;
  const slotIcon = (file) => new URL(`../assets/slots/${file}`, import.meta.url).href;
  const icons = {
    tyre: slotIcon('tyre-soft.webp'),
    helmet: slotIcon('helmet.webp'),
    wheel: slotIcon('steering-wheel.webp'),
    flag: slotIcon('checkered-flag.webp'),
    trophy: slotIcon('trophy.webp'),
    p1: slotIcon('pole-position.webp'),
    slow: slotIcon('tyre-medium.webp'),
    podium: slotIcon('trophy.webp'),
    fast: slotIcon('checkered-flag.webp'),
  };

  const openRules = () => {
    const m = modal(`<p class="kicker">How to play</p><h2>Grid Dice</h2>
      <div class="dice-legend">${FACES.slice(1).map((f, i) => `<div><img src="${icons[f.key]}" alt="${f.name}"><b>${i + 1} · ${f.name}</b><span>Counts as ${i + 1}</span></div>`).join('')}</div>
      <p style="text-align:left;line-height:1.6">Each die has six F1 faces numbered 1 (Tyre) through 6 (P1), shown in the boxes below the dice and on each tile.
      Bet on a picture and you win 1 to 1 for each die that shows it, 2 to 1 for two, and 10 to 1 for all three.
      Slow lap wins when the total adds up to 4 to 10, Fast lap when it adds to 11 to 17. Three alike loses both of those but pays the Podium spot 30 to 1.
      Two trophies or three alike starts the Victory Lap bonus.</p>
      <div class="row"><button class="btn" type="button">Let's roll</button></div>`);
    m.el.querySelector('.btn').onclick = () => m.close();
  };
  setTopAction?.('How to play', openRules);

  root.innerHTML = `
  <div class="game-head">
    <div class="head-mid"><h1>Grid Dice</h1><div class="sub">three custom F1 dice · victory lap bonus</div></div>
  </div>
  <div class="dice-layout">
    <div class="dice-stage">
      <div class="stage-banner">
        <span>Podium pays 30 to 1 · Victory Lap bonus</span>
      </div>
      <div class="dice-rail" aria-label="Paddock players at the table"></div>
      <canvas class="dice-canvas"></canvas>
      <div class="vl-hud" hidden><b>Victory Lap</b><span class="vl-throw">Throw 1 of 3</span><span class="vl-meter">Meter <em>1×</em></span></div>
      <div class="roll-readout"></div>
      <div class="stage-loading"><span></span>Warming up the dice…</div>
    </div>
    <div class="dice-board">
      <div class="board-head"><span>Choose a chip, then tap a spot</span>
        <div class="chip-pick">${A.CHIP_DEFS.slice(0, 4).map((c, i) => `<button type="button" class="cp ${i === 1 ? 'on' : ''}" data-v="${c.value}" aria-label="Chip ${c.value}"><img src="${A.toDataURI(A.chip(c.value, c.compound))}" alt=""></button>`).join('')}</div>
      </div>
      <div class="spots">
        ${FACES.slice(1).map((f, i) => `<button type="button" class="spot motif" data-bet="${f.key}">
          <span class="spot-num">${i + 1}</span>
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="" data-icon="${f.key}">
          <span class="spot-name">${f.name}</span>
          <span class="spot-pay">1 to 1</span>
          <span class="spot-cond">per die</span>
          <span class="spot-stack"></span>
          <span class="spot-amt"></span></button>`).join('')}
        <button type="button" class="spot wide" data-bet="slow">
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="" data-icon="slow">
          <span class="spot-copy"><span class="spot-name">Slow lap</span><span class="spot-pay">1 to 1</span><span class="spot-cond">Pips 4 to 10</span></span>
          <span class="spot-stack"></span><span class="spot-amt"></span></button>
        <button type="button" class="spot wide podium" data-bet="triple">
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="" data-icon="podium">
          <span class="spot-copy"><span class="spot-name">Podium</span><span class="spot-pay">30 to 1</span><span class="spot-cond">Any three alike</span></span>
          <span class="spot-stack"></span><span class="spot-amt"></span></button>
        <button type="button" class="spot wide" data-bet="fast">
          <span class="spot-ai"></span>
          <img class="spot-ic" alt="" data-icon="fast">
          <span class="spot-copy"><span class="spot-name">Fast lap</span><span class="spot-pay">1 to 1</span><span class="spot-cond">Pips 11 to 17</span></span>
          <span class="spot-stack"></span><span class="spot-amt"></span></button>
      </div>
      <div class="board-foot">
        <div class="stake">Stake <b class="stake-n">0</b></div>
        <button class="btn dark" type="button" data-act="clear">Clear</button>
        <button class="btn dark" type="button" data-act="rebet">Rebet</button>
        <button class="btn red roll-btn" type="button" data-act="roll">Roll</button>
      </div>
      <p class="board-note">Two trophies or any three alike starts the <b>Victory Lap</b> bonus: three free throws that build a multiplier.</p>
    </div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const chipImg = Object.fromEntries(A.CHIP_DEFS.map((c) => [c.value, A.toDataURI(A.chip(c.value, c.compound))]));
  root.querySelectorAll('[data-icon]').forEach((img) => { img.src = icons[img.dataset.icon] || ''; });

  // ---------- Dynamic AI Paddock Tablemates ----------
  const diceAI = [null, null, null];
  function pickAIBets() {
    const k1 = AI_BETS_POOL[Math.floor(Math.random() * AI_BETS_POOL.length)];
    const amt1 = [25, 50, 100][Math.floor(Math.random() * 3)];
    const out = { [k1]: amt1 };
    if (Math.random() < 0.45) {
      const k2 = AI_BETS_POOL[Math.floor(Math.random() * AI_BETS_POOL.length)];
      if (k2 !== k1) out[k2] = 25;
    }
    return out;
  }
  function makeDiceAI() {
    const taken = new Set(diceAI.filter(Boolean).map((p) => p.name));
    const pool = AI_ROSTER.filter((p) => !taken.has(p.name));
    const p = pool[Math.floor(Math.random() * pool.length)] || AI_ROSTER[0];
    return {
      ...p,
      stack: 600 + Math.floor(Math.random() * 14) * 100,
      rollsLeft: 2 + Math.floor(Math.random() * 4),
      bets: pickAIBets(),
      note: 'Ready',
      leaving: false,
    };
  }
  function renderDiceAI() {
    const rail = $('.dice-rail');
    if (rail) {
      rail.innerHTML = diceAI.map((p, i) => {
        if (!p) return `<div class="dr-pill empty"><span>Spot ${i + 1} · Open</span></div>`;
        const bText = Object.entries(p.bets).map(([k, v]) => `${k.toUpperCase()} ${fmt(v)}`).join(' · ');
        return `<div class="dr-pill${p.winFlash ? ' win' : ''}${p.leaving ? ' leaving' : ''}">
          <span class="dr-dot" style="background:${p.color}">${p.tag}</span>
          <div class="dr-copy"><b>${p.name}</b><span>${p.note === 'Ready' ? bText : p.note}</span></div>
        </div>`;
      }).join('');
    }
    root.querySelectorAll('.spot').forEach((s) => {
      const key = s.dataset.bet;
      const markers = diceAI.filter((p) => p && !p.leaving && p.bets[key])
        .map((p) => `<i style="background:${p.color}" title="${p.name}: ${fmt(p.bets[key])}">${p.tag}</i>`).join('');
      const el = s.querySelector('.spot-ai');
      if (el) el.innerHTML = markers;
    });
  }
  function tickAIDice() {
    if (root.hidden || busy || animating) return;
    let changed = false;
    for (let i = 0; i < 3; i++) {
      const p = diceAI[i];
      if (!p) {
        if (Math.random() < 0.6) {
          diceAI[i] = makeDiceAI();
          diceAI[i].note = 'Joined table';
          changed = true;
          const cur = diceAI[i];
          setTimeout(() => { if (diceAI[i] === cur && cur.note === 'Joined table') { cur.note = 'Ready'; renderDiceAI(); } }, 2000);
        }
      } else if (p.leaving || p.rollsLeft <= 0 || p.stack < 50) {
        if (!p.leaving) {
          p.leaving = true; p.note = 'Cashing out'; changed = true;
          const cur = p;
          setTimeout(() => { if (diceAI[i] === cur && !busy) { diceAI[i] = null; renderDiceAI(); } }, 1500);
        } else { diceAI[i] = null; changed = true; }
      } else if (Math.random() < 0.35) {
        p.bets = pickAIBets(); p.note = 'Ready'; p.winFlash = false; changed = true;
      }
    }
    if (changed) renderDiceAI();
  }
  let aiTimer = 0;
  const startAITimer = () => { if (!aiTimer) aiTimer = setInterval(tickAIDice, 8500); };
  const stopAITimer = () => { clearInterval(aiTimer); aiTimer = 0; };

  diceAI[0] = makeDiceAI();
  diceAI[1] = makeDiceAI();
  renderDiceAI();
  startAITimer();

  // ---------- Preload 3D .webp Art & Setup Three.js ----------
  const faceImgs = await Promise.all(FACES.slice(1).map((f) => loadImg(slotIcon(f.file))));
  const THREE = await import('three');
  const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  try { await document.fonts.load('700 40px Oswald'); await document.fonts.load('900 40px "Playfair Display"'); } catch { /* fallback fonts */ }

  const canvas = $('.dice-canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) {
    $('.stage-loading').innerHTML = '3D dice need WebGL, which this browser has turned off.';
    throw e;
  }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#02081c');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 100);

  // felt + rails
  const feltTex = new THREE.CanvasTexture(feltCanvas());
  feltTex.colorSpace = THREE.SRGBColorSpace; feltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const felt = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.94, metalness: 0, envMapIntensity: 0.22 }));
  felt.rotation.x = -Math.PI / 2; felt.receiveShadow = true; scene.add(felt);
  const railMat = new THREE.MeshStandardMaterial({ color: '#1a0e08', roughness: 0.45, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#e9c46a', roughness: 0.25, metalness: 1 });
  const addRail = (w, d, x, z) => {
    const r = new THREE.Mesh(new RoundedBoxGeometry(w, 0.7, d, 3, 0.25), railMat); r.position.set(x, 0.35, z); r.castShadow = r.receiveShadow = true; scene.add(r);
    const t = new THREE.Mesh(new THREE.BoxGeometry(w * (w > d ? 0.98 : 0.2), 0.04, d * (d > w ? 0.98 : 0.2)), trimMat); t.position.set(x, 0.72, z); scene.add(t);
  };
  addRail(16.6, 0.8, 0, -5.3); addRail(16.6, 0.8, 0, 5.3); addRail(0.8, 10.6, -8.3, 0); addRail(0.8, 10.6, 8.3, 0);

  // Balanced studio lighting: warm key, soft hemisphere, cool fill, golden rim
  scene.add(new THREE.HemisphereLight('#6074a8', '#0c0806', 0.22));
  const key = new THREE.SpotLight('#fff4e2', 125, 28, 0.48, 0.55, 0.9);
  key.position.set(-4.5, 14, 7.5); key.target.position.set(0, 0, 0.2); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.radius = 6;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#9eb0e0', 0.38); fill.position.set(4, 6, 5); scene.add(fill);
  const rim = new THREE.DirectionalLight('#ffe6b3', 0.85); rim.position.set(7, 9, -6); scene.add(rim);
  const pink = new THREE.PointLight('#ff3fb4', 6, 16, 1.8); pink.position.set(-6, 2.4, -2); scene.add(pink);
  const cyan = new THREE.PointLight('#3fe7ff', 4.5, 16, 1.8); cyan.position.set(6, 2.2, -2); scene.add(cyan);

  // dice with full-face 3D inlaid .webp art + metallic bump relief
  const geo = new RoundedBoxGeometry(1, 1, 1, 6, 0.13);
  const dice = [];
  for (let i = 0; i < 3; i++) {
    const style = DICE_STYLES[i];
    const isYellow = i === 2;
    const mats = MAT_ORDER.map((v) => {
      const { mapCv, bumpCv } = faceCanvases(v, style, faceImgs[v - 1]);
      const tex = new THREE.CanvasTexture(mapCv);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const bumpTex = new THREE.CanvasTexture(bumpCv);
      bumpTex.anisotropy = 4;
      return new THREE.MeshPhysicalMaterial({
        map: tex,
        bumpMap: bumpTex,
        bumpScale: 0.026,
        roughness: isYellow ? 0.30 : 0.28,
        metalness: 0.16,
        clearcoat: isYellow ? 0.52 : 0.62,
        clearcoatRoughness: 0.16,
        envMapIntensity: isYellow ? 0.36 : 0.44,
      });
    });
    const m = new THREE.Mesh(geo, mats);
    m.castShadow = true; m.receiveShadow = true;
    m.scale.setScalar(DIE);
    scene.add(m);
    dice.push(m);
  }
  const UP = new THREE.Vector3(0, 1, 0);
  const TEX_UP = { 1: [0, 0, -1], 6: [0, 0, 1], 2: [0, 1, 0], 5: [0, 1, 0], 3: [0, 1, 0], 4: [0, 1, 0] };
  const targetQuat = (v, jitter) => {
    const n = new THREE.Vector3(...NORMALS[v]);
    const q = new THREE.Quaternion().setFromUnitVectors(n, UP);
    const u = new THREE.Vector3(...TEX_UP[v]).applyQuaternion(q);
    const yaw = Math.PI - Math.atan2(u.x, u.z) + jitter;
    return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(q);
  };
  const REST_Y = DIE / 2;

  const shadowCv = document.createElement('canvas');
  shadowCv.width = shadowCv.height = 256;
  {
    const sg = shadowCv.getContext('2d');
    const grd = sg.createRadialGradient(128, 128, 18, 128, 128, 124);
    grd.addColorStop(0, 'rgba(0,0,0,0.9)');
    grd.addColorStop(0.42, 'rgba(0,0,0,0.5)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = grd; sg.fillRect(0, 0, 256, 256);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCv);
  const shadows = dice.map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), new THREE.MeshBasicMaterial({
      map: shadowTex, transparent: true, depthWrite: false, toneMapped: false,
    }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02; scene.add(m); return m;
  });
  function parkShadows() {
    dice.forEach((d, i) => {
      const lift = Math.max(0, d.position.y - REST_Y);
      const fade = Math.max(0, 1 - lift / 2.6);
      const s = shadows[i];
      s.position.x = d.position.x;
      s.position.z = d.position.z;
      s.scale.setScalar(0.92 + lift * 0.22);
      s.material.opacity = 0.9 * fade;
      s.visible = fade > 0.04;
    });
  }
  function showFacesReadout(vals, lineHtml) {
    $('.roll-readout').innerHTML = `<div class="rr-faces">${vals.map((v, i) => `<span style="--c:${DICE_STYLES[i].body};--i:${DICE_STYLES[i].ink}"><b>${v}</b>${FACES[v].name}</span>`).join('')}</div>
      <div class="rr-line">${lineHtml}</div>`;
    $('.roll-readout').classList.add('show');
  }
  [5, 2, 1].forEach((v, i) => {
    dice[i].quaternion.copy(targetQuat(v, (i - 1) * 0.35));
    dice[i].position.set(-2.3 + i * 2.3, REST_Y, 0.5 + (i === 1 ? -0.5 : 0));
  });
  showFacesReadout([5, 2, 1], 'Total 8 · Tap a spot and roll');
  parkShadows();

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const phone = w < 520 || h < 300;
    const tall = !phone && camera.aspect < 1.2;
    camera.fov = phone ? 34 : tall ? 40 : camera.aspect < 1.5 ? 34 : 30;
    camera.position.set(0, phone ? 9.2 : 11, phone ? 5.5 : 6.2);
    camera.lookAt(0, 0, phone ? 0.25 : 0.35);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  resize();
  $('.stage-loading').remove();

  let animating = false;
  function rollTo(values) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const plans = dice.map((d, i) => {
        const T = 1500 + i * 140 + Math.random() * 120;
        const xf = -2.4 + i * 2.4 + (Math.random() - 0.5) * 0.5;
        const zf = 0.3 + (Math.random() - 0.5) * 1.4;
        return {
          T, x0: 6.6 + Math.random() * 0.4, z0: 2.4 - i * 1.4, y0: 2.4 + Math.random() * 0.6, xf, zf,
          axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
          spin: Math.PI * (5 + Math.random() * 3),
          q: targetQuat(values[i], (Math.random() - 0.5) * 0.7),
        };
      });
      animating = true;
      sfx('dice');
      const tmp = new THREE.Quaternion();
      const frame = (now) => {
        let done = true;
        plans.forEach((p, i) => {
          const k = Math.min(1, (now - t0) / p.T);
          if (k < 1) done = false;
          const e = 1 - Math.pow(1 - k, 3);
          const d = dice[i];
          d.position.x = p.x0 + (p.xf - p.x0) * e;
          d.position.z = p.z0 + (p.zf - p.z0) * e;
          d.position.y = REST_Y + p.y0 * Math.pow(1 - e, 2) * Math.abs(Math.cos(Math.PI * 2.5 * e));
          tmp.setFromAxisAngle(p.axis, p.spin * Math.pow(1 - e, 2));
          d.quaternion.copy(p.q).multiply(tmp);
        });
        parkShadows();
        renderer.render(scene, camera);
        if (!done) requestAnimationFrame(frame);
        else { animating = false; resolve(); }
      };
      requestAnimationFrame(frame);
    });
  }

  // ---------- Betting ----------
  const bets = {}; let lastBets = {}; let chipV = 25; let busy = false;
  const stake = () => Object.values(bets).reduce((a, b) => a + b, 0);
  function stackHTML(amount) {
    const parts = [];
    let left = amount;
    for (const c of [...A.CHIP_DEFS].reverse()) {
      while (left >= c.value && parts.length < 5) { parts.push(c.value); left -= c.value; }
    }
    if (amount && !parts.length) parts.push(A.CHIP_DEFS[0].value);
    return parts.map((v, i) => `<img src="${chipImg[v]}" alt="" style="--i:${i}">`).join('');
  }
  function syncBoard() {
    root.querySelectorAll('.spot').forEach((s) => {
      const v = bets[s.dataset.bet] || 0;
      s.querySelector('.spot-amt').textContent = v ? fmt(v) : '';
      s.querySelector('.spot-stack').innerHTML = v ? stackHTML(v) : '';
      s.classList.toggle('has', v > 0);
    });
    $('.stake-n').textContent = fmt(stake());
    $('[data-act="roll"]').disabled = busy || stake() === 0;
    $('[data-act="clear"]').disabled = busy || stake() === 0;
    $('[data-act="rebet"]').disabled = busy || !Object.keys(lastBets).length;
  }
  syncBoard();

  function settleBets(vals, betMap) {
    const counts = {}; vals.forEach((v) => (counts[FACES[v].key] = (counts[FACES[v].key] || 0) + 1));
    const sum = vals.reduce((a, b) => a + b, 0);
    const triple = vals[0] === vals[1] && vals[1] === vals[2];
    let paid = 0; const lines = [];
    for (const [k, amt] of Object.entries(betMap)) {
      let mult = 0;
      if (FACES.some((f) => f && f.key === k)) { const c = counts[k] || 0; mult = c === 3 ? 10 : c; }
      else if (k === 'slow') mult = !triple && sum <= 10 ? 1 : 0;
      else if (k === 'fast') mult = !triple && sum >= 11 ? 1 : 0;
      else if (k === 'triple') mult = triple ? 30 : 0;
      if (mult > 0) { paid += amt * (mult + 1); lines.push(k); }
    }
    return { paid, sum, triple, counts, winners: lines };
  }
  function readout(vals, res, extra = '') {
    const net = res.paid - stake();
    showFacesReadout(vals, `Total ${res.sum}${res.triple ? ' · Podium!' : ''} · ${res.paid ? `<b class="up">Paid ${fmt(res.paid)}</b>` : '<b class="dn">No win</b>'}${extra}`);
    root.querySelectorAll('.spot').forEach((s) => s.classList.toggle('won', res.winners.includes(s.dataset.bet)));
    return net;
  }

  async function roll(forced) {
    if (busy || animating) return;
    const total = stake();
    if (!total) { toast('Put a chip on a spot first.'); return; }
    if (!bank.take(total)) { toast('Not enough credits for these bets.', 'bad'); return; }
    busy = true; syncBoard();
    $('.roll-readout').classList.remove('show');
    root.querySelectorAll('.spot.won').forEach((s) => s.classList.remove('won'));
    const vals = forced || [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6));
    await rollTo(vals);
    const res = settleBets(vals, bets);
    if (res.paid) { bank.add(res.paid); sfx(res.paid >= total * 5 ? 'big' : 'win'); } else sfx('lose');
    readout(vals, res);

    // Settle AI tablemates cleanly without touching player's bank
    diceAI.forEach((p) => {
      if (!p || p.leaving) return;
      const staked = Object.values(p.bets).reduce((a, b) => a + b, 0);
      const aiRes = settleBets(vals, p.bets);
      p.stack = Math.max(0, p.stack - staked + aiRes.paid);
      p.rollsLeft -= 1;
      const netAI = aiRes.paid - staked;
      p.winFlash = netAI > 0;
      p.note = aiRes.triple && aiRes.paid ? 'Podium!!' : netAI > 0 ? `+${fmt(netAI)}!` : 'Next roll';
      if (p.rollsLeft <= 0 || p.stack < 50) p.leaving = true;
    });
    renderDiceAI();
    setTimeout(() => {
      let refresh = false;
      diceAI.forEach((p, idx) => {
        if (!p) return;
        p.winFlash = false;
        if (p.leaving && !busy) { diceAI[idx] = null; refresh = true; }
        else if (!p.leaving) { p.bets = pickAIBets(); p.note = 'Ready'; refresh = true; }
      });
      if (refresh) renderDiceAI();
    }, 3600);

    lastBets = { ...bets };
    const trophies = vals.filter((v) => v === 5).length;
    if (res.triple || trophies >= 2) { await sleep(900); await victoryLap(total); }
    busy = false; syncBoard();
  }

  async function victoryLap(base) {
    sfx('bonus');
    await new Promise((resolve) => {
      const m = modal(`<p class="kicker">Bonus round</p><h2>Victory Lap</h2>
        <div class="vl-dice">${[icons.trophy, icons.p1, icons.flag].map((u) => `<img src="${u}" alt="">`).join('')}</div>
        <p>Three free throws. Every <b class="gold">Trophy</b> adds 1× to the meter and every <b class="gold">P1</b> adds 2×. At the flag you win your stake of ${fmt(base)} times the meter.</p>
        <div class="row"><button class="btn" type="button">Start the lap</button></div>`, 'vl-modal');
      m.el.querySelector('.btn').onclick = () => { sfx('click'); m.close(); resolve(); };
    });
    const hud = $('.vl-hud'); hud.hidden = false; root.classList.add('vl-on');
    let meter = 1;
    hud.querySelector('em').textContent = '1×';
    for (let t = 1; t <= 3; t++) {
      hud.querySelector('.vl-throw').textContent = `Throw ${t} of 3`;
      await sleep(650);
      const vals = demoVL && t === 1 ? [5, 6, 2] : [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6));
      await rollTo(vals);
      const add = vals.filter((v) => v === 5).length + vals.filter((v) => v === 6).length * 2;
      meter += add;
      hud.querySelector('em').textContent = meter + '×';
      if (add) { hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump'); sfx('win'); } else sfx('click');
      showFacesReadout(vals, add ? `<b class="up">+${add}× on the meter</b>` : 'No trophies this throw');
      await sleep(1100);
    }
    const win = base * meter;
    bank.add(win); sfx('big');
    await new Promise((resolve) => {
      const m = modal(`<p class="kicker">Chequered flag</p><h2>Victory Lap complete</h2><div class="big-win">${fmt(win)}</div>
        <p>Meter finished at ${meter}× on a stake of ${fmt(base)}.</p><div class="row"><button class="btn" type="button">Back to the table</button></div>`);
      m.el.querySelector('.btn').onclick = () => { m.close(); resolve(); };
    });
    hud.hidden = true; root.classList.remove('vl-on');
  }

  root.addEventListener('click', (e) => {
    const cp = e.target.closest('.cp');
    if (cp) { chipV = +cp.dataset.v; root.querySelectorAll('.cp').forEach((c) => c.classList.toggle('on', c === cp)); sfx('chip'); return; }
    const spot = e.target.closest('.spot');
    if (spot && !busy) {
      if (stake() + chipV > bank.get()) { toast('That is more than your credits.', 'bad'); return; }
      bets[spot.dataset.bet] = (bets[spot.dataset.bet] || 0) + chipV; sfx('chip'); syncBoard(); return;
    }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'roll') roll();
    if (a === 'clear' && !busy) { for (const k in bets) delete bets[k]; syncBoard(); sfx('click'); }
    if (a === 'rebet' && !busy) { for (const k in bets) delete bets[k]; Object.assign(bets, lastBets); syncBoard(); sfx('chip'); }
  });
  const onKey = (e) => { if (!root.hidden && !document.querySelector('.modal-wrap') && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); roll(); } };
  addEventListener('keydown', onKey);

  const demoVL = new URLSearchParams(location.search).get('demo') === 'victory';
  if (demoVL) { bets.trophy = 25; syncBoard(); setTimeout(() => roll([5, 5, 3]), 500); }
  window.__casinoDice = { roll, rollTo, aiPlayers: diceAI, tickAIDice };

  return {
    show() { setTopAction?.('How to play', openRules); startAITimer(); resize(); },
    hide() { stopAITimer(); },
  };
}
