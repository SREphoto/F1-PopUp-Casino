// Premium video-slot tiles. Same files feed the reels and the paytable.
const S = 512;

function round(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function frame(g) {
  const bg = g.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#1a3f9a');
  bg.addColorStop(1, '#07102e');
  round(g, 16, 16, S - 32, S - 32, 72);
  g.fillStyle = bg;
  g.fill();
  g.save();
  g.clip();
  const vig = g.createRadialGradient(S * 0.5, S * 0.42, 40, S * 0.5, S * 0.5, S * 0.62);
  vig.addColorStop(0, 'rgba(255,255,255,.16)');
  vig.addColorStop(1, 'rgba(0,0,0,.28)');
  g.fillStyle = vig;
  g.fillRect(0, 0, S, S);
  g.restore();
}
function rim(g) {
  round(g, 22, 22, S - 44, S - 44, 64);
  const gold = g.createLinearGradient(0, 0, S, S);
  gold.addColorStop(0, '#fff4c2');
  gold.addColorStop(0.45, '#e9c46a');
  gold.addColorStop(0.55, '#a87420');
  gold.addColorStop(1, '#ffe7a0');
  g.lineWidth = 18;
  g.strokeStyle = gold;
  g.stroke();
  round(g, 40, 40, S - 80, S - 80, 52);
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(255,244,194,.7)';
  g.stroke();
}
function gloss(g) {
  g.save();
  round(g, 22, 22, S - 44, S - 44, 64);
  g.clip();
  const sh = g.createLinearGradient(80, 30, 280, 220);
  sh.addColorStop(0, 'rgba(255,255,255,.55)');
  sh.addColorStop(0.35, 'rgba(255,255,255,0)');
  g.fillStyle = sh;
  g.beginPath();
  g.ellipse(170, 120, 180, 70, -0.5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
function finish(g) { rim(g); gloss(g); }

function seven(g) {
  frame(g);
  g.save();
  g.translate(70, 40);
  g.transform(1, 0, -0.12, 1, 0, 0);
  const grd = g.createLinearGradient(80, 40, 360, 420);
  grd.addColorStop(0, '#fff1b0');
  grd.addColorStop(0.35, '#ff2a3a');
  grd.addColorStop(0.7, '#b00018');
  grd.addColorStop(1, '#ffd56a');
  g.lineJoin = 'round';
  g.lineWidth = 22;
  g.strokeStyle = '#fff6d0';
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(70, 70); g.lineTo(360, 70); g.lineTo(360, 145);
  g.lineTo(230, 420); g.lineTo(145, 420); g.lineTo(270, 150); g.lineTo(70, 150);
  g.closePath();
  g.fill(); g.stroke();
  g.restore();
  finish(g);
}
function trophy(g) {
  frame(g);
  const cup = g.createLinearGradient(140, 80, 380, 360);
  cup.addColorStop(0, '#fff6c8');
  cup.addColorStop(0.4, '#e9c46a');
  cup.addColorStop(0.7, '#a87420');
  cup.addColorStop(1, '#ffe7a0');
  g.fillStyle = cup;
  g.strokeStyle = '#6b4508';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(170, 90); g.lineTo(342, 90); g.lineTo(328, 230);
  g.bezierCurveTo(310, 310, 270, 340, 256, 340);
  g.bezierCurveTo(242, 340, 202, 310, 184, 230);
  g.closePath();
  g.fill(); g.stroke();
  g.lineWidth = 16; g.strokeStyle = cup;
  g.beginPath(); g.moveTo(184, 120); g.bezierCurveTo(90, 120, 90, 230, 190, 250); g.stroke();
  g.beginPath(); g.moveTo(328, 120); g.bezierCurveTo(422, 120, 422, 230, 322, 250); g.stroke();
  g.fillStyle = cup;
  g.fillRect(236, 340, 40, 48);
  g.beginPath(); g.moveTo(160, 390); g.lineTo(352, 390); g.lineTo(372, 440); g.lineTo(140, 440); g.closePath();
  g.fill();
  g.fillStyle = '#fff6d0';
  g.beginPath();
  g.moveTo(256, 130); g.lineTo(272, 170); g.lineTo(316, 174); g.lineTo(284, 204);
  g.lineTo(294, 248); g.lineTo(256, 226); g.lineTo(218, 248); g.lineTo(228, 204);
  g.lineTo(196, 174); g.lineTo(240, 170); g.closePath();
  g.fill();
  finish(g);
}
function wheel(g) {
  frame(g);
  g.save();
  g.translate(256, 270);
  g.scale(1, 0.78);
  g.lineWidth = 28;
  g.strokeStyle = '#e9c46a';
  g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 18; g.strokeStyle = '#2a3148';
  g.beginPath(); g.arc(0, 0, 108, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#f6e7b0'; g.lineWidth = 14;
  g.beginPath();
  g.moveTo(0, -140); g.lineTo(0, -40);
  g.moveTo(0, 40); g.lineTo(0, 140);
  g.moveTo(-140, 0); g.lineTo(-40, 0);
  g.moveTo(40, 0); g.lineTo(140, 0);
  g.stroke();
  g.fillStyle = '#10141f';
  g.beginPath(); g.arc(0, 0, 36, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff1b8'; g.lineWidth = 6;
  g.stroke();
  g.restore();
  finish(g);
}
function helmet(g) {
  frame(g);
  g.save();
  g.translate(40, 30);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath(); g.ellipse(230, 390, 140, 28, 0, 0, Math.PI * 2); g.fill();
  const shell = g.createLinearGradient(80, 40, 360, 380);
  shell.addColorStop(0, '#6aa2ff');
  shell.addColorStop(0.45, '#1d4ed8');
  shell.addColorStop(1, '#0a1a4a');
  g.fillStyle = shell;
  g.strokeStyle = '#e9c46a';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(120, 300);
  g.bezierCurveTo(90, 220, 110, 80, 230, 60);
  g.bezierCurveTo(340, 42, 400, 120, 400, 210);
  g.lineTo(400, 280);
  g.bezierCurveTo(390, 340, 340, 370, 280, 378);
  g.lineTo(150, 390);
  g.bezierCurveTo(110, 386, 100, 340, 120, 300);
  g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = '#e10600';
  g.beginPath();
  g.moveTo(130, 250); g.bezierCurveTo(200, 240, 320, 236, 400, 228);
  g.lineTo(398, 268); g.bezierCurveTo(300, 278, 190, 282, 128, 290);
  g.closePath(); g.fill();
  const visor = g.createLinearGradient(180, 140, 380, 240);
  visor.addColorStop(0, '#1a0638');
  visor.addColorStop(0.5, '#4a2080');
  visor.addColorStop(1, '#d7f4ff');
  g.fillStyle = visor;
  g.beginPath();
  g.moveTo(210, 130); g.lineTo(390, 118);
  g.bezierCurveTo(410, 150, 400, 200, 370, 230);
  g.lineTo(230, 240);
  g.bezierCurveTo(190, 210, 190, 160, 210, 130);
  g.closePath();
  g.fill();
  g.strokeStyle = '#e9c46a'; g.lineWidth = 6; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(250, 150); g.lineTo(340, 142); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 10;
  g.beginPath(); g.moveTo(150, 110); g.bezierCurveTo(200, 70, 280, 62, 330, 80); g.stroke();
  g.restore();
  finish(g);
}
function flag(g) {
  frame(g);
  g.strokeStyle = '#e9c46a'; g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath(); g.moveTo(110, 70); g.lineTo(110, 430); g.stroke();
  g.fillStyle = '#e9c46a';
  g.beginPath(); g.arc(110, 70, 14, 0, Math.PI * 2); g.fill();
  const cloth = (yy) => 70 + Math.sin(yy * 0.04) * 16;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const y0 = 100 + row * 36;
      const x0 = 120 + col * 40 + cloth(y0) * 0.15;
      g.fillStyle = (row + col) % 2 ? '#111' : '#f4f4f4';
      g.fillRect(x0, y0 + Math.sin((x0) * 0.05) * 6, 40, 36);
    }
  }
  g.strokeStyle = '#e9c46a'; g.lineWidth = 6;
  g.strokeRect(124, 100, 320, 288);
  finish(g);
}
function tyre(g, band) {
  frame(g);
  g.save();
  g.translate(256, 270);
  g.rotate(-0.35);
  g.scale(1.15, 0.72);
  g.fillStyle = '#14161c';
  g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#3a3d46'; g.lineWidth = 10;
  g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = band; g.lineWidth = 22;
  g.beginPath(); g.arc(0, 0, 112, 0, Math.PI * 2); g.stroke();
  const rim = g.createLinearGradient(-80, -80, 80, 80);
  rim.addColorStop(0, '#f7f8fb'); rim.addColorStop(1, '#6d7380');
  g.fillStyle = rim;
  g.beginPath(); g.arc(0, 0, 78, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a2e36'; g.lineWidth = 8;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    g.beginPath();
    g.moveTo(Math.cos(a) * 22, Math.sin(a) * 22);
    g.lineTo(Math.cos(a) * 70, Math.sin(a) * 70);
    g.stroke();
  }
  g.fillStyle = '#111';
  g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 8;
  g.beginPath(); g.arc(-40, -50, 70, 0.8, 2.2); g.stroke();
  g.restore();
  finish(g);
}
function wild(g, king) {
  frame(g);
  if (king) g.drawImage(king, 70, 48, 372, 400);
  else {
    g.fillStyle = '#10245f';
    g.fillRect(120, 70, 270, 370);
  }
  g.font = '900 54px Georgia, serif';
  g.fillStyle = '#fff1b8';
  g.textAlign = 'center';
  g.fillText('WILD', 256, 470);
  finish(g);
}
function drs(g) {
  frame(g);
  g.save();
  g.translate(256, 250);
  const plate = g.createLinearGradient(-180, -40, 180, 40);
  plate.addColorStop(0, '#9aa3b5');
  plate.addColorStop(0.5, '#eef2f8');
  plate.addColorStop(1, '#5c6578');
  g.fillStyle = plate;
  g.strokeStyle = '#e9c46a';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-190, -70); g.lineTo(190, -110); g.lineTo(190, -50); g.lineTo(-190, -10); g.closePath();
  g.fill(); g.stroke();
  g.beginPath();
  g.moveTo(-200, 20); g.lineTo(200, -10); g.lineTo(200, 70); g.lineTo(-200, 100); g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = '#1a2030';
  g.fillRect(-210, -90, 18, 200);
  g.fillRect(192, -120, 18, 210);
  g.restore();
  g.font = '700 72px Oswald, Arial Narrow, sans-serif';
  g.fillStyle = '#2bff88';
  g.shadowColor = '#2bff88';
  g.shadowBlur = 18;
  g.textAlign = 'center';
  g.fillText('DRS', 256, 450);
  g.shadowBlur = 0;
  finish(g);
}
function p1(g) {
  frame(g);
  const plate = g.createLinearGradient(80, 80, 430, 420);
  plate.addColorStop(0, '#fff6c8');
  plate.addColorStop(0.4, '#e9c46a');
  plate.addColorStop(1, '#8a5410');
  round(g, 78, 100, 356, 280, 40);
  g.fillStyle = plate;
  g.fill();
  g.lineWidth = 12;
  g.strokeStyle = '#5c3a08';
  g.stroke();
  g.font = 'italic 700 150px Oswald, Arial Narrow, sans-serif';
  g.fillStyle = '#0a1a4a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('P1', 256, 248);
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(130, 150);
  g.lineTo(300, 140);
  g.stroke();
  finish(g);
}
function safety(g) {
  frame(g);
  g.save();
  g.translate(30, 40);
  g.fillStyle = '#ffb000';
  g.fillRect(180, 70, 50, 16);
  g.fillStyle = '#2bff88';
  g.fillRect(240, 70, 50, 16);
  const body = g.createLinearGradient(40, 120, 420, 300);
  body.addColorStop(0, '#f4f7fb');
  body.addColorStop(0.5, '#9aa3b2');
  body.addColorStop(1, '#3c4454');
  g.fillStyle = body;
  g.strokeStyle = '#e9c46a';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(40, 250);
  g.lineTo(90, 230);
  g.lineTo(160, 160);
  g.lineTo(280, 145);
  g.lineTo(360, 190);
  g.lineTo(430, 210);
  g.lineTo(440, 270);
  g.lineTo(40, 280);
  g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = '#0d1630';
  g.beginPath();
  g.moveTo(175, 165); g.lineTo(275, 152); g.lineTo(340, 195); g.lineTo(170, 205); g.closePath();
  g.fill();
  g.fillStyle = '#111';
  g.beginPath(); g.ellipse(130, 275, 42, 28, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(360, 270, 42, 28, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e9c46a';
  g.beginPath(); g.ellipse(130, 275, 16, 10, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(360, 270, 16, 10, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  finish(g);
}

const DRAW = {
  seven, trophy, wheel, helmet, flag,
  soft: (g) => tyre(g, '#ff2a2a'),
  medium: (g) => tyre(g, '#ffd400'),
  hard: (g) => tyre(g, '#f2f2f2'),
  wild, drs, sc: safety, p1,
};

export function p1Icon() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  p1(cv.getContext('2d'));
  return cv.toDataURL('image/png');
}

export async function buildSlotIcons(kingUrl) {
  let king = null;
  if (kingUrl) {
    king = await new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = kingUrl;
    });
  }
  const out = {};
  for (const [key, fn] of Object.entries(DRAW)) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d');
    if (key === 'wild') fn(g, king);
    else fn(g);
    out[key] = cv.toDataURL('image/png');
  }
  return out;
}
