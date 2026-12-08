// F1 Pop-Up Casino: hand-drawn SVG art (generic F1 styling, no real logos).
// Every function returns a full <svg> string on a 0..100 viewBox so it can be
// used inline, as an <img> data URI, or drawn onto a canvas texture.

export const GOLD = '#e9c46a';
export const GOLD_HI = '#fff1b8';
export const NAVY = '#0a1a4a';

let uid = 0;
// Give every SVG its own id namespace so inline copies never share gradients.
const wrap = (body, vb = '0 0 100 100', extra = '') => {
  const p = 'a' + (uid++).toString(36) + '_';
  body = body.replace(/id="([\w-]+)"/g, `id="${p}$1"`)
    .replace(/url\(#([\w-]+)\)/g, `url(#${p}$1)`)
    .replace(/href="#([\w-]+)"/g, `href="#${p}$1"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" ${extra}>${body}</svg>`;
};

export const toDataURI = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

const goldGrad = (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#fff4c2"/><stop offset=".45" stop-color="#e9c46a"/>
  <stop offset=".55" stop-color="#c8962e"/><stop offset="1" stop-color="#f6d67e"/></linearGradient>`;

// ---------- Slot / dice symbols ----------

export function helmet({ shell = '#1d3fbf', stripe = '#e10600', accent = '#ffd23f' } = {}) {
  return wrap(`<defs>${goldGrad('g')}
    <linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f86ff"/><stop offset=".35" stop-color="${shell}"/><stop offset="1" stop-color="#0a1650"/></linearGradient>
    <linearGradient id="vz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8af0"/><stop offset=".5" stop-color="#4b1aa8"/><stop offset="1" stop-color="#0b0b26"/></linearGradient></defs>
    <ellipse cx="52" cy="86" rx="34" ry="5" fill="#000" opacity=".35"/>
    <path d="M14 60 C12 32 34 14 58 14 C80 14 94 30 94 50 L94 62 C94 70 88 75 80 75 L34 79 C22 80 15 72 14 60 Z" fill="url(#sh)" stroke="url(#g)" stroke-width="2.4"/>
    <path d="M16 52 C30 50 52 50 94 48 L94 56 C60 57 34 58 17 62 Z" fill="${stripe}"/>
    <path d="M20 44 C34 42 54 41 93 40" stroke="${accent}" stroke-width="2" fill="none"/>
    <path d="M54 30 L92 30 C94 36 94 42 93 46 L60 46 C53 46 49 38 54 30 Z" fill="url(#vz)" stroke="url(#g)" stroke-width="1.8"/>
    <path d="M60 33 L86 33" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>
    <path d="M26 24 C36 18 48 16 58 16" stroke="#fff" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="36" cy="64" r="5" fill="none" stroke="url(#g)" stroke-width="1.6"/>
    <path d="M44 75 L82 72" stroke="#0a0f2a" stroke-width="3"/>`);
}

const TYRE_COLORS = { soft: '#ff2a2a', medium: '#ffd400', hard: '#f4f4f4', inter: '#2fd15c', wet: '#2a8cff' };
export function tyre(compound = 'soft', { label = true } = {}) {
  const c = TYRE_COLORS[compound] || compound;
  let spokes = '';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    spokes += `<line x1="${50 + Math.cos(a) * 9}" y1="${50 + Math.sin(a) * 9}" x2="${50 + Math.cos(a) * 23}" y2="${50 + Math.sin(a) * 23}" stroke="#2b2f3a" stroke-width="3.2" stroke-linecap="round"/>`;
  }
  let tread = '';
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    tread += `<line x1="${50 + Math.cos(a) * 43}" y1="${50 + Math.sin(a) * 43}" x2="${50 + Math.cos(a) * 46}" y2="${50 + Math.sin(a) * 46}" stroke="#3a3d45" stroke-width="1.4"/>`;
  }
  const marks = label ? `<path id="arc" d="M10.5 50 A39.5 39.5 0 0 1 89.5 50" fill="none"/>
    <text font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="6.2" fill="${c}" letter-spacing="1.6" dominant-baseline="middle"><textPath href="#arc" startOffset="50%" text-anchor="middle">${compound.toUpperCase()}</textPath></text>` : '';
  return wrap(`<defs><radialGradient id="rb" cx=".5" cy=".45" r=".55"><stop offset=".7" stop-color="#26272c"/><stop offset="1" stop-color="#0b0b0d"/></radialGradient>
    <radialGradient id="rim" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#f2f4f8"/><stop offset=".6" stop-color="#8d939e"/><stop offset="1" stop-color="#3b3f48"/></radialGradient></defs>
    <circle cx="50" cy="50" r="47" fill="url(#rb)"/>${tread}
    <circle cx="50" cy="50" r="36" fill="none" stroke="${c}" stroke-width="3.2"/>
    ${marks}
    <circle cx="50" cy="50" r="26" fill="url(#rim)"/>
    <circle cx="50" cy="50" r="25" fill="none" stroke="#0d0f14" stroke-width="1"/>
    ${spokes}
    <circle cx="50" cy="50" r="8" fill="#1b1d24" stroke="${GOLD}" stroke-width="1.6"/>
    <polygon points="50,44.5 54.8,47.2 54.8,52.8 50,55.5 45.2,52.8 45.2,47.2" fill="${GOLD}"/>
    <path d="M18 32 A36 36 0 0 1 40 14" stroke="#fff" stroke-opacity=".18" stroke-width="3" fill="none" stroke-linecap="round"/>`);
}

export function flag() {
  return wrap(`<defs>${goldGrad('g')}
    <pattern id="ck" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#f7f7f7"/><rect width="6" height="6" fill="#111"/><rect x="6" y="6" width="6" height="6" fill="#111"/></pattern>
    <linearGradient id="sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".0"/><stop offset=".35" stop-color="#000" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs>
    <rect x="16" y="10" width="4.5" height="84" rx="2" fill="url(#g)"/>
    <circle cx="18.2" cy="10" r="4" fill="url(#g)"/>
    <path d="M20 16 C36 8 52 24 68 16 C76 12 84 12 92 16 L92 60 C84 56 76 56 68 60 C52 68 36 52 20 60 Z" fill="url(#ck)" stroke="#111" stroke-width="1"/>
    <path d="M20 16 C36 8 52 24 68 16 C76 12 84 12 92 16 L92 60 C84 56 76 56 68 60 C52 68 36 52 20 60 Z" fill="url(#sh)"/>`);
}

export function steeringWheel() {
  return wrap(`<defs>${goldGrad('g')}
    <linearGradient id="bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f4d"/><stop offset="1" stop-color="#101219"/></linearGradient>
    <linearGradient id="scr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#103a7a"/><stop offset="1" stop-color="#06122e"/></linearGradient></defs>
    <path d="M8 34 C8 24 14 20 22 20 L78 20 C86 20 92 24 92 34 L92 62 C92 74 86 80 78 80 L70 80 C66 80 64 76 62 72 L38 72 C36 76 34 80 30 80 L22 80 C14 80 8 74 8 62 Z" fill="url(#bd)" stroke="url(#g)" stroke-width="2.2"/>
    <rect x="9" y="30" width="13" height="44" rx="6" fill="#16181e" stroke="#000" stroke-width="1"/>
    <rect x="78" y="30" width="13" height="44" rx="6" fill="#16181e" stroke="#000" stroke-width="1"/>
    <rect x="31" y="27" width="38" height="20" rx="2.5" fill="url(#scr)" stroke="url(#g)" stroke-width="1.3"/>
    <text x="50" y="42" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="13" fill="#4cff9a">7</text>
    <rect x="33" y="29.5" width="34" height="2" fill="#ff3b3b"/><rect x="33" y="29.5" width="22" height="2" fill="#2bff6b"/>
    <circle cx="30" cy="56" r="4" fill="#e10600"/><circle cx="70" cy="56" r="4" fill="#1e7bff"/>
    <circle cx="40" cy="62" r="3.4" fill="#ffd23f"/><circle cx="60" cy="62" r="3.4" fill="#22d36b"/>
    <circle cx="50" cy="58" r="5" fill="#222" stroke="url(#g)" stroke-width="1.3"/>
    <path d="M47 58 L53 58 M50 55 L50 61" stroke="${GOLD}" stroke-width="1.2"/>
    <path d="M14 24 L86 24" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/>`);
}

export function trophy() {
  return wrap(`<defs>${goldGrad('g')}
    <linearGradient id="cup" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8761c"/><stop offset=".3" stop-color="#ffe9a0"/><stop offset=".55" stop-color="#e9c46a"/><stop offset="1" stop-color="#8a5d12"/></linearGradient></defs>
    <path d="M30 18 L70 18 L68 40 C66 54 58 60 50 60 C42 60 34 54 32 40 Z" fill="url(#cup)" stroke="#6b4508" stroke-width="1.2"/>
    <path d="M30 22 C14 22 14 44 34 48" fill="none" stroke="url(#cup)" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M70 22 C86 22 86 44 66 48" fill="none" stroke="url(#cup)" stroke-width="4.5" stroke-linecap="round"/>
    <rect x="46" y="60" width="8" height="12" fill="url(#cup)"/>
    <path d="M36 72 L64 72 L68 80 L32 80 Z" fill="url(#cup)" stroke="#6b4508" stroke-width="1"/>
    <rect x="28" y="80" width="44" height="9" rx="1.5" fill="#1b1f33" stroke="url(#g)" stroke-width="1.4"/>
    <text x="50" y="87.2" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="6.5" fill="${GOLD}" letter-spacing="1.5">WINNER</text>
    <path d="M50 26 L52.6 32.6 L59.6 33 L54.2 37.4 L56 44.2 L50 40.4 L44 44.2 L45.8 37.4 L40.4 33 L47.4 32.6 Z" fill="#fff6d0" opacity=".9"/>
    <path d="M36 22 C36 34 38 44 44 52" stroke="#fff" stroke-opacity=".55" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
}

export function lucky7() {
  return wrap(`<defs>${goldGrad('g')}
    <radialGradient id="bg" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#ff3d6e"/><stop offset=".7" stop-color="#a0002a"/><stop offset="1" stop-color="#4a0014"/></radialGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <circle cx="50" cy="50" r="43" fill="url(#bg)" stroke="url(#g)" stroke-width="3"/>
    <circle cx="50" cy="50" r="37" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 3"/>
    <g filter="url(#glow)"><path d="M30 26 L72 26 L72 34 L52 76 L39 76 L58 36 L30 36 Z" fill="url(#g)" stroke="#fff6cf" stroke-width="1.6" stroke-linejoin="round" transform="skewX(-8) translate(6 0)"/></g>
    <path d="M22 44 L34 44 M18 52 L32 52 M22 60 L30 60" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>`);
}

export function drs() {
  return wrap(`<defs>${goldGrad('g')}
    <linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3f4f"/><stop offset="1" stop-color="#121521"/></linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect x="6" y="6" width="88" height="88" rx="14" fill="#04170e" stroke="#2bff88" stroke-width="2.2"/>
    <path d="M14 30 L18 64 L24 64 L22 30 Z M86 30 L82 64 L76 64 L78 30 Z" fill="url(#w)" stroke="url(#g)" stroke-width="1.2"/>
    <path d="M20 54 L80 54 L80 62 L20 62 Z" fill="url(#w)" stroke="url(#g)" stroke-width="1.2"/>
    <path d="M22 36 L78 30 L78 37 L22 43 Z" fill="#e10600" stroke="url(#g)" stroke-width="1.2"/>
    <path d="M50 46 L50 52 M44 49 L50 44 L56 49" stroke="#2bff88" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="47" y="62" width="6" height="12" fill="#1a1d29"/>
    <g filter="url(#glow)"><text x="50" y="90" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="16" fill="#2bff88" letter-spacing="3">DRS</text></g>`);
}

export function safetyCar() {
  return wrap(`<defs>${goldGrad('g')}
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8dde8"/><stop offset=".5" stop-color="#8f97a8"/><stop offset="1" stop-color="#3b4152"/></linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect x="6" y="6" width="88" height="88" rx="14" fill="#1d1505" stroke="#ffb000" stroke-width="2.2"/>
    <g filter="url(#glow)"><rect x="36" y="27" width="10" height="4" rx="1.5" fill="#ffb000"/><rect x="48" y="27" width="10" height="4" rx="1.5" fill="#2bff88"/></g>
    <path d="M10 62 C10 54 16 50 26 48 L38 36 C42 32 48 31 56 31 L66 32 C72 33 78 40 84 46 C90 48 92 52 92 58 L92 64 L10 64 Z" fill="url(#body)" stroke="url(#g)" stroke-width="1.6"/>
    <path d="M40 38 C43 35 48 34 56 34 L64 35 C68 36 72 40 75 45 L36 46 Z" fill="#0d1630" stroke="#596079" stroke-width="1"/>
    <path d="M14 56 L90 52" stroke="#ffb000" stroke-width="3"/>
    <path d="M14 60 L90 57" stroke="#2a2f3e" stroke-width="1.6"/>
    <circle cx="28" cy="64" r="8.5" fill="#111" stroke="#596079" stroke-width="2"/><circle cx="28" cy="64" r="3.5" fill="${GOLD}"/>
    <circle cx="76" cy="64" r="8.5" fill="#111" stroke="#596079" stroke-width="2"/><circle cx="76" cy="64" r="3.5" fill="${GOLD}"/>
    <text x="50" y="87" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="10" fill="#ffb000" letter-spacing="1.6">SAFETY CAR</text>`);
}

export function wildKing() {
  return wrap(`<defs>${goldGrad('g')}
    <linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16307e"/><stop offset="1" stop-color="#050d2c"/></linearGradient></defs>
    <rect x="18" y="6" width="64" height="88" rx="7" fill="url(#card)" stroke="url(#g)" stroke-width="2.4"/>
    <rect x="22" y="10" width="56" height="80" rx="5" fill="none" stroke="${GOLD}" stroke-width=".8" stroke-dasharray="1.5 1.5"/>
    <g fill="none" stroke="url(#g)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
      <path d="M36 30 L38 18 L44 25 L50 15 L56 25 L62 18 L64 30 Z"/>
      <circle cx="50" cy="15" r="1.6" fill="${GOLD}"/>
      <path d="M38 30 C38 46 62 46 62 30"/>
      <path d="M44 36 L46 36 M54 36 L56 36"/>
      <path d="M44 42 C46 50 54 50 56 42"/>
      <path d="M30 60 C34 50 42 48 50 50 C58 48 66 50 70 60"/>
    </g>
    <rect x="22" y="60" width="56" height="18" fill="#0a1a4a"/>
    <text x="50" y="74.5" text-anchor="middle" font-family="'Playfair Display',Georgia,serif" font-weight="900" font-size="15" fill="url(#g)" letter-spacing="1.2">WILD</text>
    <text x="27" y="88" font-family="'Playfair Display',Georgia,serif" font-size="9" font-weight="700" fill="${GOLD}">K</text>
    <path d="M70 82 l3 4 l3 -4 l-3 -4 Z" fill="${GOLD}"/>`);
}

// Polished reel symbols. Same keys as the slot paytable, framed like the chips and face cards.
function tyreCore(color) {
  return `<circle cx="50" cy="50" r="28" fill="#14161c" stroke="${color}" stroke-width="5"/>
    <circle cx="50" cy="50" r="16" fill="#d5d8e0" stroke="#6a7080" stroke-width="2"/>
    <circle cx="50" cy="50" r="5" fill="#1b1d24" stroke="${GOLD}" stroke-width="1.4"/>
    ${Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return `<line x1="${50 + Math.cos(a) * 6}" y1="${50 + Math.sin(a) * 6}" x2="${50 + Math.cos(a) * 14}" y2="${50 + Math.sin(a) * 14}" stroke="#5c6370" stroke-width="2.4" stroke-linecap="round"/>`;
    }).join('')}
    <path d="M28 30 A22 22 0 0 1 42 22" stroke="#fff" stroke-opacity=".45" stroke-width="2" fill="none" stroke-linecap="round"/>`;
}
export function slotSymbol(kind) {
  const accent = { soft: '#ff2a2a', medium: '#ffd400', hard: '#f4f4f4', drs: '#2bff88', sc: '#ffb000', seven: '#fff1b8', wild: '#e9c46a' }[kind] || '#e9c46a';
  const tyreColor = { soft: '#ff2a2a', medium: '#ffd400', hard: '#f2f2f2' }[kind];
  let icon = '';
  if (tyreColor) icon = tyreCore(tyreColor);
  else if (kind === 'helmet') icon = `<ellipse cx="50" cy="62" rx="26" ry="8" fill="#000" opacity=".25"/>
    <path d="M22 58 C20 36 34 20 52 18 C70 16 82 30 82 48 L82 58 C82 66 76 70 70 70 L32 72 C24 72 22 64 22 58 Z" fill="#1d4ed8" stroke="${GOLD}" stroke-width="2.2"/>
    <path d="M24 52 C40 50 60 50 82 48 L82 56 C58 58 36 60 24 62 Z" fill="#e10600"/>
    <path d="M48 28 L80 28 C82 34 82 40 80 46 L52 46 C46 46 44 36 48 28 Z" fill="#2a0a4a" stroke="${GOLD}" stroke-width="1.4"/>
    <path d="M28 22 C40 16 52 16 62 18" stroke="#fff" stroke-opacity=".7" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="36" cy="62" r="4" fill="none" stroke="${GOLD}" stroke-width="1.5"/>`;
  else if (kind === 'flag') icon = `<rect x="24" y="18" width="5" height="64" rx="2" fill="url(#g)"/>
    <path d="M29 20 H78 V52 H29 Z" fill="#111"/>
    ${Array.from({ length: 16 }, (_, i) => {
      const x = 29 + (i % 4) * 12.2, y = 20 + Math.floor(i / 4) * 8;
      return (Math.floor(i / 4) + i) % 2 ? '' : `<rect x="${x}" y="${y}" width="12.2" height="8" fill="#f7f7f7"/>`;
    }).join('')}
    <path d="M29 20 H78 V52 H29 Z" fill="none" stroke="${GOLD}" stroke-width="1.6"/>`;
  else if (kind === 'wheel') icon = `<circle cx="50" cy="48" r="30" fill="none" stroke="${GOLD}" stroke-width="5"/>
    <circle cx="50" cy="48" r="22" fill="#12141c" stroke="#3a4158" stroke-width="3"/>
    <circle cx="50" cy="48" r="8" fill="#0b0d14" stroke="${GOLD}" stroke-width="2"/>
    <path d="M50 20 V34 M50 62 V76 M22 48 H36 M64 48 H78" stroke="${GOLD}" stroke-width="3" stroke-linecap="round"/>
    <path d="M32 30 L40 40 M68 30 L60 40 M32 66 L40 56 M68 66 L60 56" stroke="#ffd56a" stroke-width="2" stroke-linecap="round"/>`;
  else if (kind === 'trophy') icon = `<path d="M34 22 H66 L64 42 C62 54 56 58 50 58 C44 58 38 54 36 42 Z" fill="url(#g)" stroke="#8a5d12" stroke-width="1.2"/>
    <path d="M36 26 C22 26 22 44 38 48" fill="none" stroke="url(#g)" stroke-width="4" stroke-linecap="round"/>
    <path d="M64 26 C78 26 78 44 62 48" fill="none" stroke="url(#g)" stroke-width="4" stroke-linecap="round"/>
    <rect x="46" y="58" width="8" height="10" fill="url(#g)"/>
    <path d="M32 70 H68 L72 80 H28 Z" fill="url(#g)" stroke="#6b4508" stroke-width="1"/>
    <path d="M50 30 L52.2 35.4 L58 36 L53.6 39.6 L55 45.2 L50 42.2 L45 45.2 L46.4 39.6 L42 36 L47.8 35.4 Z" fill="#fff6d0"/>
    <path d="M40 26 C40 36 42 46 48 52" stroke="#fff" stroke-opacity=".55" stroke-width="2" fill="none"/>`;
  else if (kind === 'seven') icon = `<circle cx="50" cy="50" r="30" fill="#9a0030" stroke="url(#g)" stroke-width="3"/>
    <path d="M34 32 H68 V38 L50 70 H40 L56 40 H34 Z" fill="url(#g)" stroke="#fff6cf" stroke-width="1.3" transform="translate(2 0)"/>
    <path d="M36 36 H60" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/>`;
  else if (kind === 'wild') icon = `<rect x="28" y="16" width="44" height="64" rx="6" fill="#10245f" stroke="url(#g)" stroke-width="2.4"/>
    <path d="M40 34 L42 24 L48 30 L50 22 L52 30 L58 24 L60 34 Z" fill="none" stroke="${GOLD}" stroke-width="1.6"/>
    <path d="M42 36 C42 48 58 48 58 36" fill="none" stroke="${GOLD}" stroke-width="1.5"/>
    <text x="50" y="62" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-weight="900" font-size="12" fill="${GOLD}">WILD</text>
    <text x="36" y="74" font-size="8" fill="${GOLD}" font-family="Playfair Display,Georgia,serif">K</text>`;
  else if (kind === 'drs') icon = `<path d="M18 58 L24 28 H32 L28 58 Z M82 58 L76 28 H68 L72 58 Z" fill="#2a3144" stroke="${GOLD}" stroke-width="1.2"/>
    <path d="M22 50 H78 V58 H22 Z" fill="#1c2233" stroke="${GOLD}" stroke-width="1.2"/>
    <path d="M24 34 H76 L74 42 H26 Z" fill="#e10600" stroke="${GOLD}" stroke-width="1"/>
    <text x="50" y="78" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="16" fill="#2bff88" letter-spacing="2">DRS</text>`;
  else if (kind === 'sc') icon = `<rect x="38" y="24" width="8" height="4" rx="1" fill="#ffb000"/><rect x="50" y="24" width="8" height="4" rx="1" fill="#2bff88"/>
    <path d="M16 58 C16 50 22 46 32 44 L42 34 H64 L78 46 H86 V58 Z" fill="#c5cad6" stroke="${GOLD}" stroke-width="1.6"/>
    <path d="M42 36 H62 L74 46 H40 Z" fill="#0d1630"/>
    <circle cx="30" cy="60" r="7" fill="#111" stroke="${GOLD}" stroke-width="1.4"/><circle cx="74" cy="60" r="7" fill="#111" stroke="${GOLD}" stroke-width="1.4"/>
    <text x="50" y="80" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="9" fill="#ffb000" letter-spacing="1">SAFETY</text>`;
  return wrap(`<defs>${goldGrad('g')}
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2450b8"/><stop offset="1" stop-color="#071033"/></linearGradient>
      <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <rect x="2" y="2" width="96" height="96" rx="18" fill="url(#bg)" stroke="url(#g)" stroke-width="3.4"/>
    <rect x="8" y="8" width="84" height="84" rx="14" fill="none" stroke="${accent}" stroke-width="1.1" opacity=".85"/>
    ${icon}
    <rect x="2" y="2" width="96" height="96" rx="18" fill="url(#shine)"/>`);
}

export function diceSymbol() {
  return wrap(`<defs>${goldGrad('g')}</defs>
    <g transform="rotate(-12 40 52)"><rect x="14" y="30" width="44" height="44" rx="9" fill="#0d2470" stroke="url(#g)" stroke-width="2.2"/>
    <circle cx="26" cy="42" r="4" fill="${GOLD}"/><circle cx="36" cy="52" r="4" fill="${GOLD}"/><circle cx="46" cy="62" r="4" fill="${GOLD}"/></g>
    <g transform="rotate(14 66 44)"><rect x="46" y="20" width="40" height="40" rx="8" fill="#e10600" stroke="url(#g)" stroke-width="2.2"/>
    <circle cx="57" cy="31" r="3.6" fill="#fff"/><circle cx="75" cy="31" r="3.6" fill="#fff"/><circle cx="57" cy="49" r="3.6" fill="#fff"/><circle cx="75" cy="49" r="3.6" fill="#fff"/></g>`);
}

// Race number plate (used on a die face)
export function numberPlate(n = '1') {
  return wrap(`<defs>${goldGrad('g')}</defs>
    <rect x="12" y="20" width="76" height="60" rx="10" fill="#fff" stroke="url(#g)" stroke-width="3"/>
    <rect x="17" y="25" width="66" height="50" rx="7" fill="none" stroke="#0a1a4a" stroke-width="1.2"/>
    <text x="50" y="68" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-style="italic" font-weight="700" font-size="44" fill="#0a1a4a">${n}</text>`);
}

// ---------- Line art (gold, no fill) used on dice faces and decorations ----------
const LINE = (d, w = 3) => `<g fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</g>`;
export const lineArt = {
  tyre: LINE(`<circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="29"/><circle cx="50" cy="50" r="17"/><circle cx="50" cy="50" r="5"/>
    ${Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return `<line x1="${50 + Math.cos(a) * 6}" y1="${50 + Math.sin(a) * 6}" x2="${50 + Math.cos(a) * 16}" y2="${50 + Math.sin(a) * 16}"/>`; }).join('')}`),
  helmet: LINE(`<path d="M14 60 C12 32 34 14 58 14 C80 14 92 30 92 50 L92 62 C92 70 86 75 80 75 L34 79 C22 80 15 72 14 60 Z"/>
    <path d="M54 30 L90 30 C92 36 92 42 91 46 L60 46 C53 46 49 38 54 30 Z"/><path d="M16 54 C34 52 60 52 92 52"/><circle cx="36" cy="64" r="5"/>`),
  flag: LINE(`<path d="M20 10 L20 92"/><path d="M20 16 C36 8 52 24 68 16 C76 12 84 12 92 16 L92 60 C84 56 76 56 68 60 C52 68 36 52 20 60 Z"/>
    <path d="M38 14 L38 58 M56 18 L56 62 M74 14 L74 58 M20 38 C36 30 52 46 68 38 C76 34 84 34 92 38"/>`, 2.6),
  wheel: LINE(`<path d="M8 34 C8 24 14 20 22 20 L78 20 C86 20 92 24 92 34 L92 62 C92 74 86 80 78 80 L70 80 C66 80 64 76 62 72 L38 72 C36 76 34 80 30 80 L22 80 C14 80 8 74 8 62 Z"/>
    <rect x="32" y="28" width="36" height="18" rx="2"/><circle cx="30" cy="57" r="3.5"/><circle cx="70" cy="57" r="3.5"/><circle cx="50" cy="59" r="4.5"/>`),
  trophy: LINE(`<path d="M30 16 L70 16 L68 40 C66 54 58 60 50 60 C42 60 34 54 32 40 Z"/><path d="M30 20 C14 20 14 44 34 48"/><path d="M70 20 C86 20 86 44 66 48"/>
    <path d="M46 60 L46 72 M54 60 L54 72"/><path d="M34 72 L66 72 L70 84 L30 84 Z"/><path d="M50 26 L52.6 32.6 L59.6 33 L54.2 37.4 L56 44.2 L50 40.4 L44 44.2 L45.8 37.4 L40.4 33 L47.4 32.6 Z" stroke-width="2"/>`),
  number: LINE(`<rect x="12" y="20" width="76" height="60" rx="10"/><path d="M40 34 L54 28 L54 72 M42 72 L66 72"/>`),
};

// Court cards are standalone images so a later livery reference can replace one
// file without touching the games. The king is Max Verstappen's Vegas 26
// rear-wing endplate card (showcase/assets/rb22_vegas26_max_v2_game.glb,
// texture "vegas_king_card"). Queen and jack match that framing until a
// reference for them arrives.
const COURT_CARD_FILE = {
  K: 'king-max-verstappen.png',
  Q: 'queen-vegas.png',
  J: 'jack-vegas.png',
};
export const COURT_CARD_ART = Object.fromEntries(
  Object.entries(COURT_CARD_FILE).map(([rank, file]) => [rank, new URL(`../assets/cards/${file}`, import.meta.url).href]),
);

const COURT_CARD_ALT = { K: 'King, M. Verstappen', Q: 'Queen of Vegas', J: 'Jack of the Grid' };

// Lobby hero and bay cards. Rank picks the file in COURT_CARD_ART.
export function bigCourtCard(kind = 'K') {
  return `<img src="${COURT_CARD_ART[kind]}" alt="${COURT_CARD_ALT[kind] || kind}" draggable="false">`;
}

const SUIT_FILE = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };
const SUIT_NAME = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };

// Number cards and aces are the approved stills. Kings, queens and jacks
// keep the existing face art for every suit.
export function cardImageURL(card) {
  if (card.r === 'K' || card.r === 'Q' || card.r === 'J') return COURT_CARD_ART[card.r];
  const suit = SUIT_FILE[card.s] || 'spades';
  const file = card.r === 'A' ? `ace-${suit}.webp` : `${card.r}-${suit}.png`;
  return new URL(`../assets/cards/${file}`, import.meta.url).href;
}
export function cardAlt(card) {
  if (card.r === 'K' || card.r === 'Q' || card.r === 'J') return COURT_CARD_ALT[card.r];
  return `${card.r} of ${SUIT_NAME[card.s] || 'spades'}`;
}
export const CARD_BACK_URL = new URL('../assets/cards/card-back.webp', import.meta.url).href;

export function cardBack() {
  return `<img src="${CARD_BACK_URL}" alt="Card back" draggable="false">`;
}

// Casino chips. Body colour is the value; compound is only a fallback for old callers.
const CHIP_LOOK = {
  10: { body: '#178a3e', lite: '#5ee08a', dark: '#0a4e22', ink: '#f4fff7', ring: '#f6e7b0' },
  25: { body: '#e2b23a', lite: '#ffe7a3', dark: '#8a6412', ink: '#1a1202', ring: '#fff4cc' },
  100: { body: '#c8102e', lite: '#ff6a78', dark: '#6c0616', ink: '#fff6f6', ring: '#f6e7b0' },
  500: { body: '#14161c', lite: '#3a4052', dark: '#05060a', ink: '#f6e7b0', ring: '#e9c46a' },
  1000: { body: '#163fbe', lite: '#6b93ff', dark: '#0a1d72', ink: '#f4f7ff', ring: '#f6e7b0' },
};
export function chip(value, compound) {
  const look = CHIP_LOOK[value] || {
    body: TYRE_COLORS[compound] || '#888', lite: '#ffffff', dark: '#222', ink: '#ffffff', ring: '#e9c46a',
  };
  const spots = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * 360;
    return `<rect x="45.2" y="-5.1" width="9.2" height="10.2" rx="1.4" fill="#f7f3e6" transform="rotate(${a} 50 50)"/>`;
  }).join('');
  const digits = String(value);
  const fs = digits.length >= 4 ? 17 : digits.length === 3 ? 22 : 26;
  const ty = digits.length >= 4 ? 55 : 57;
  return wrap(`<defs>
      <radialGradient id="body" cx=".34" cy=".28" r=".78"><stop offset="0" stop-color="${look.lite}"/><stop offset=".58" stop-color="${look.body}"/><stop offset="1" stop-color="${look.dark}"/></radialGradient>
      <radialGradient id="face" cx=".38" cy=".32" r=".72"><stop offset="0" stop-color="${look.lite}"/><stop offset=".62" stop-color="${look.body}"/><stop offset="1" stop-color="${look.dark}"/></radialGradient>
      <mask id="rim"><circle cx="50" cy="50" r="48" fill="#fff"/><circle cx="50" cy="50" r="36.2" fill="#000"/></mask>
    </defs>
    <circle cx="50" cy="50" r="48" fill="url(#body)"/>
    <circle cx="50" cy="50" r="47.2" fill="none" stroke="${look.dark}" stroke-width="1.4"/>
    <g mask="url(#rim)">${spots}</g>
    <circle cx="50" cy="50" r="36.2" fill="none" stroke="#f7f3e6" stroke-width="1.7"/>
    <circle cx="50" cy="50" r="30.5" fill="url(#face)" stroke="${look.ring}" stroke-width="1.7"/>
    <circle cx="50" cy="50" r="26.6" fill="none" stroke="${look.ring}" stroke-width=".8" opacity=".85"/>
    <ellipse cx="38" cy="30" rx="12" ry="6.5" fill="#fff" opacity=".2"/>
    <g transform="translate(41.5 69)">
      <rect width="3.4" height="3.4" fill="${look.ring}"/><rect x="3.4" width="3.4" height="3.4" fill="${look.dark}"/>
      <rect x="6.8" width="3.4" height="3.4" fill="${look.ring}"/><rect x="10.2" width="3.4" height="3.4" fill="${look.dark}"/>
      <rect y="3.4" width="3.4" height="3.4" fill="${look.dark}"/><rect x="3.4" y="3.4" width="3.4" height="3.4" fill="${look.ring}"/>
      <rect x="6.8" y="3.4" width="3.4" height="3.4" fill="${look.dark}"/><rect x="10.2" y="3.4" width="3.4" height="3.4" fill="${look.ring}"/>
    </g>
    <text x="50" y="${ty}" text-anchor="middle" font-family="Oswald,Arial Narrow,sans-serif" font-weight="700" font-size="${fs}" fill="${look.ink}">${value}</text>`);
}
export const CHIP_DEFS = [
  { value: 10, compound: 'inter' },
  { value: 25, compound: 'medium' },
  { value: 100, compound: 'soft' },
  { value: 500, compound: 'hard' },
  { value: 1000, compound: 'wet' },
];

// Simple stylised Las Vegas street circuit outline (for felt / lobby floor)
export const VEGAS_TRACK_PATH = 'M60 300 L60 120 C60 90 80 70 110 70 L330 70 C352 70 362 84 372 100 L400 140 C410 156 428 160 446 160 L700 160 C730 160 746 180 746 210 L746 290 C746 320 726 336 696 336 L420 336 C400 336 390 350 380 366 L366 388 C356 404 340 410 320 410 L100 410 C76 410 60 392 60 368 Z';
