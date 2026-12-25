// RINGWARDEN HIGH WARDEN: the vertical bell-tower city. Camera high
// behind/above the Warden: rooftops, bridges, stair towers and ziplines
// are the traversable world, the city sprawls to a horizon below, the
// toll-tram crosses far beneath. Painterly medium from paint.js.
import { seeded, brush, wash, paintFinish } from './paint.js';
import { DISTRICTS, LANDMARKS, fractions } from './data.js';

export const W = 1024, H = 640;
const rnd0 = seeded(777001);

function poly(ctx, pts, fill, stroke, lw = 3) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function label(ctx, s, x, y, size = 17, align = 'center') {
  ctx.font = `bold ${size}px system-ui, sans-serif`; ctx.textAlign = align;
  const w = ctx.measureText(s).width + 22;
  const bx = align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = 'rgba(26,18,12,0.78)';
  ctx.beginPath(); ctx.roundRect(bx, y - size - 7, w, size + 15, 9); ctx.fill();
  ctx.fillStyle = '#fff7e0'; ctx.fillText(s, align === 'center' ? x : x + 11, y);
}
function badge(ctx, n, x, y, colour) {
  ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#241708'; ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(String(n), x, y + 11);
}

// One roof block: lit top plane, dark wall plane, tile strokes, windows.
function roofBlock(ctx, x, y, w, h, hue, lit, seed) {
  const d = Math.min(46, w * 0.22);
  poly(ctx, [[x, y], [x + w, y], [x + w - d, y - h * 0.42], [x + d, y - h * 0.42]], hue, 'rgba(52,32,10,0.55)', 2.5);
  poly(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lit ? '#8a5a3a' : '#4a4250', 'rgba(52,32,10,0.5)', 2.5);
  poly(ctx, [[x + w, y], [x + w - d, y - h * 0.42], [x + w - d, y + h - h * 0.42], [x + w, y + h]], 'rgba(60,36,16,0.55)');
  const rnd = seeded(seed);
  for (let i = 0; i < w / 9; i++) {
    ctx.globalAlpha = 0.14 + rnd() * 0.16;
    brush(ctx, x + rnd() * w, y - rnd() * h * 0.4, 14 + rnd() * 24, 0, 2.5 + rnd() * 3,
      ['#ffffff', '#3d2c14', hue], rnd);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < Math.floor(w / 34); i++) for (let j = 0; j < Math.floor(h / 34); j++) {
    ctx.fillStyle = lit && (i + j) % 3 ? '#ffd166' : 'rgba(30,24,34,0.8)';
    ctx.fillRect(x + 12 + i * 34, y + 14 + j * 34, 13, 17);
  }
}

function distantCity(ctx, state) {
  // Horizon y~205: hazed districts sprawl below on both sides.
  const grad = ctx.createLinearGradient(0, 150, 0, 430);
  grad.addColorStop(0, '#cfe3c8'); grad.addColorStop(0.45, '#a9c98e'); grad.addColorStop(1, '#7d9b5e');
  ctx.fillStyle = grad; ctx.fillRect(0, 190, W, 360);
  const rnd = seeded(424242);
  for (let layer = 0; layer < 3; layer++) {
    const yBase = 235 + layer * 62, alpha = 0.26 + layer * 0.22;
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * W + (rnd() - 0.5) * 26;
      const w = 34 + rnd() * (44 + layer * 30), h = 26 + rnd() * (40 + layer * 34);
      const d = state.districts[i % 12];
      ctx.globalAlpha = alpha;
      roofBlock(ctx, x, yBase + rnd() * 18, w, h, d.hue, d.lit, 9000 + layer * 100 + i);
    }
  }
  ctx.globalAlpha = 1;
  wash(ctx, 200, 430, [['#ffffff', '#f2dfa0'], ['#a9bd6e', '#e3cd8a']], 260, 60606);
  // Canal ribbon far below, catching light.
  ctx.strokeStyle = 'rgba(78,154,168,0.85)'; ctx.lineWidth = 20; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, 468); ctx.quadraticCurveTo(360, 408, 620, 452);
  ctx.quadraticCurveTo(850, 492, 1050, 438); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,247,224,0.65)'; ctx.lineWidth = 4; ctx.setLineDash([18, 16]);
  ctx.beginPath(); ctx.moveTo(-20, 462); ctx.quadraticCurveTo(360, 402, 620, 446);
  ctx.quadraticCurveTo(850, 486, 1050, 432); ctx.stroke(); ctx.setLineDash([]);
}

function landmark(ctx, kind, x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (kind === 'windmill') {
    poly(ctx, [[-16, 0], [16, 0], [9, -120], [-9, -120]], '#e8dcc0', 'rgba(52,32,10,0.6)');
    ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = t * 0.25 + i * Math.PI / 2 + 0.5;
      ctx.beginPath(); ctx.moveTo(0, -118);
      ctx.lineTo(Math.cos(a) * 62, -118 + Math.sin(a) * 62); ctx.stroke();
    }
    ctx.fillStyle = '#b5651d'; ctx.beginPath(); ctx.arc(0, -118, 9, 0, 7); ctx.fill();
  } else if (kind === 'arch') {
    ctx.fillStyle = '#c98f3d';
    ctx.fillRect(-52, -96, 20, 96); ctx.fillRect(32, -96, 20, 96);
    ctx.beginPath(); ctx.arc(0, -96, 52, Math.PI, 0); ctx.lineTo(52, -78);
    ctx.arc(0, -96, 32, 0, Math.PI, true); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(52,32,10,0.6)'; ctx.lineWidth = 3; ctx.stroke();
  } else { // great bell silhouette, distant
    poly(ctx, [[-34, 0], [34, 0], [22, -86], [-22, -86]], '#a86f2c', 'rgba(52,32,10,0.65)');
    ctx.fillStyle = '#6e451c'; ctx.fillRect(-42, -8, 84, 10);
    ctx.strokeStyle = '#7a4e1e'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, -96, 14, 0, 7); ctx.stroke();
  }
  ctx.restore();
}

function giantBellTower(ctx, t, variant) {
  const cx = variant === 'mutation' ? 700 : 712;
  // Tower shaft rising from mid roofs to the bell platform.
  poly(ctx, [[cx - 92, 470], [cx + 92, 470], [cx + 62, 300], [cx - 62, 300]], '#9a6a44', 'rgba(52,32,10,0.55)');
  poly(ctx, [[cx + 20, 470], [cx + 92, 470], [cx + 62, 300], [cx + 14, 300]], 'rgba(60,36,16,0.4)');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
    ctx.fillStyle = (i + j) % 3 ? '#ffd166' : '#3a3f4a';
    ctx.fillRect(cx - 58 + i * 42, 330 + j * 36, 18, 24);
  }
  // Platform + posts + ring gate behind bell.
  poly(ctx, [[cx - 128, 306], [cx + 128, 306], [cx + 92, 268], [cx - 92, 268]], '#e8a13c', 'rgba(52,32,10,0.65)', 3);
  ctx.strokeStyle = 'rgba(242,193,78,0.95)'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(cx, 168, 104, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(122,78,30,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, 168, 104, 0, 7); ctx.stroke();
  // Bell body ~250px: flared bronze, broken colour, lit segments 9/12.
  const sway = Math.sin(t * 0.7) * 3, topY = 62, botY = 292, halfW = 96;
  const profile = (u) => halfW * (0.38 + 0.36 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.58) + 0.42 * Math.pow(u, 5));
  const body = new Path2D();
  body.moveTo(cx - profile(0) + sway, topY);
  for (let i = 1; i <= 14; i++) { const u = i / 14; body.lineTo(cx - profile(u) + sway, topY + (botY - topY) * u); }
  body.quadraticCurveTo(cx + sway, botY + 22, cx + profile(1) + sway, botY);
  for (let i = 13; i >= 0; i--) { const u = i / 14; body.lineTo(cx + profile(u) + sway, topY + (botY - topY) * u); }
  body.quadraticCurveTo(cx + sway, topY - 24, cx - profile(0) + sway, topY);
  const grad = ctx.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
  grad.addColorStop(0, '#6e451c'); grad.addColorStop(0.3, '#c98f3a');
  grad.addColorStop(0.55, '#f7d774'); grad.addColorStop(0.78, '#b5772e'); grad.addColorStop(1, '#6e451c');
  ctx.fillStyle = grad; ctx.fill(body);
  ctx.save(); ctx.clip(body);
  const rnd = seeded(5150);
  for (let i = 0; i < 380; i++) {
    const u = rnd(), y = topY + (botY - topY) * u;
    ctx.globalAlpha = 0.08 + rnd() * 0.15;
    brush(ctx, cx + sway + (rnd() * 2 - 1) * profile(u), y, 16 + rnd() * 36,
      (rnd() - 0.5) * 0.22, 3 + rnd() * 5, ['#f7d774', '#c98f3a', '#8a5a24', '#ffe9a3'], rnd);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,240,190,0.32)'; ctx.fillRect(cx + 34 + sway, topY - 10, 34, botY - topY + 20);
  ctx.fillStyle = 'rgba(60,36,10,0.32)'; ctx.fillRect(cx - halfW + sway, topY - 10, 44, botY - topY + 20);
  ctx.restore();
  ctx.strokeStyle = 'rgba(52,32,10,0.9)'; ctx.lineWidth = 5; ctx.stroke(body);
  ctx.strokeStyle = '#7a4e1e'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(cx + sway, topY - 16, 21, 0, 7); ctx.stroke();
  // 12 bell segments: 9 lit gold, 3 dark — fractions in the world.
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * (0.08 + i * 0.076);
    const x = cx + sway + Math.cos(a) * -halfW * 0.92, y = botY - 26 - Math.sin(a) * 8;
    ctx.fillStyle = i < 9 ? '#ffe9a3' : '#3a3f4a';
    ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(52,32,10,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,56,18,0.75)'; ctx.lineWidth = 5;
  [0.25, 0.48, 0.7].forEach((u) => { const y = topY + (botY - topY) * u, hw = profile(u);
    ctx.beginPath(); ctx.moveTo(cx - hw + sway, y);
    ctx.quadraticCurveTo(cx + sway, y + 13, cx + hw + sway, y); ctx.stroke(); });
  ctx.strokeStyle = '#f7d774'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(cx - profile(0.97) + sway, botY - 6);
  ctx.quadraticCurveTo(cx + sway, botY + 20, cx + profile(0.97) + sway, botY - 6); ctx.stroke();
  ctx.fillStyle = 'rgba(40,24,8,0.88)';
  ctx.beginPath(); ctx.ellipse(cx + sway, botY + 8, halfW * 0.8, 15, 0, 0, 7); ctx.fill();
}

function tramBelow(ctx, t, x0 = 470, y = 500, s = 1) {
  const x = x0 + Math.sin(t * 0.5) * 8;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(30,20,10,0.35)';
  ctx.beginPath(); ctx.ellipse(80, 52, 96, 12, 0, 0, 7); ctx.fill();
  // Rails converging under the roofs.
  ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-260, 58); ctx.lineTo(360, 40); ctx.stroke();
  ctx.strokeStyle = '#d9c48f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-260, 53); ctx.lineTo(360, 35); ctx.stroke();
  // Two carriages, front three-quarter, motion streaks.
  [[0, '#d64533'], [118, '#2e8b8b']].forEach(([dx, col], ci) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(dx, -34, 108, 66, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(52,32,10,0.7)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#f7ead2'; ctx.fillRect(dx + 8, -26, 92, 24);
    ctx.fillStyle = '#2b3a55';
    for (let i = 0; i < 3; i++) ctx.fillRect(dx + 14 + i * 30, -22, 20, 17);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(dx + 100, 16, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#241708';
    [24, 82].forEach((wx) => { ctx.beginPath(); ctx.arc(dx + wx, 38, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#d9c48f'; ctx.beginPath(); ctx.arc(dx + wx, 38, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#241708'; });
    if (ci === 0) { ctx.fillStyle = '#5b3a6e'; ctx.beginPath(); ctx.arc(dx + 54, -44, 11, 0, 7); ctx.fill(); }
  });
  ctx.strokeStyle = 'rgba(255,247,224,0.7)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  [-18, 2, 20].forEach((dy) => { ctx.beginPath(); ctx.moveTo(-86, dy); ctx.lineTo(-22, dy - 3); ctx.stroke(); });
  ctx.restore();
}

// Runner figure: cloak, scarf, bell-cake crate, mid-leap limbs.
function runner(ctx, x, y, s, opts = {}) {
  const { cloak = '#5b3a9e', scarf = '#e07a5f', skin = '#f2c49b', cake = true, flip = 1, phase = 0, scarfLen = 1 } = opts;
  ctx.save(); ctx.translate(x, y); ctx.scale(s * flip, s);
  ctx.fillStyle = 'rgba(30,20,10,0.35)';
  ctx.beginPath(); ctx.ellipse(4, 6, 62, 13, 0, 0, 7); ctx.fill();
  const sw = Math.sin(phase) * 10;
  // Legs mid-stride, boots.
  ctx.strokeStyle = '#2e2a4a'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -74); ctx.lineTo(38 + sw, -38); ctx.lineTo(58 + sw, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -74); ctx.lineTo(-34 - sw, -44); ctx.lineTo(-58 - sw, -16); ctx.stroke();
  ctx.fillStyle = '#241708';
  ctx.beginPath(); ctx.ellipse(64 + sw, -4, 17, 8, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-64 - sw, -16, 17, 8, 0.4, 0, 7); ctx.fill();
  // Cloak body leaning into the run.
  poly(ctx, [[-30, -138], [26, -146], [40, -66], [-6, -52], [-44, -84]], cloak, 'rgba(30,18,40,0.75)', 4);
  const rnd = seeded(3131);
  for (let i = 0; i < 46; i++) {
    ctx.globalAlpha = 0.12 + rnd() * 0.16;
    brush(ctx, -34 + rnd() * 66, -140 + rnd() * 82, 14 + rnd() * 24, 0.5, 3 + rnd() * 4,
      ['#ffffff', cloak, '#2e1a52'], rnd);
  }
  ctx.globalAlpha = 1;
  // Arms: front reaching, back holding rope.
  ctx.strokeStyle = cloak; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(14, -128); ctx.lineTo(58, -104 + sw * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -126); ctx.lineTo(-52, -96 - sw * 0.5); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(62, -102 + sw * 0.5, 10, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(-56, -94 - sw * 0.5, 10, 0, 7); ctx.fill();
  // Bell-cake crate strapped on the back: white box, red ribbon, gold bell.
  if (cake) {
    ctx.save(); ctx.translate(-40, -118); ctx.rotate(-0.12);
    ctx.fillStyle = '#fff7e0'; ctx.beginPath(); ctx.roundRect(-30, -26, 58, 52, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,56,18,0.8)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#d64533'; ctx.fillRect(-5, -26, 10, 52); ctx.fillRect(-30, -5, 58, 10);
    ctx.fillStyle = '#f2c14e';
    poly(ctx, [[-13, -30], [13, -30], [8, -48], [-8, -48]], '#f2c14e', 'rgba(90,56,18,0.8)', 2.5);
    ctx.restore();
  }
  // Head, hair, scarf streaming behind.
  ctx.strokeStyle = scarf; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-2, -146);
  ctx.quadraticCurveTo(-58 * scarfLen, -166 + sw, -104 * scarfLen, -150 + sw * 1.4); ctx.stroke();
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-2, -140);
  ctx.quadraticCurveTo(-50 * scarfLen, -132 - sw, -92 * scarfLen, -116 - sw); ctx.stroke();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(10, -162, 21, 0, 7); ctx.fill();
  ctx.fillStyle = '#3d2c14';
  ctx.beginPath(); ctx.arc(4, -170, 20, Math.PI * 0.85, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-12, -184, 42, 9);
  ctx.fillStyle = '#241708'; ctx.beginPath(); ctx.arc(20, -162, 3.2, 0, 7); ctx.fill();
  ctx.restore();
}

function crossings(ctx, t, variant) {
  // 1 gold toll-bridge: thick arched span from Warden roof to bell tower.
  ctx.strokeStyle = '#8a5a24'; ctx.lineWidth = 30; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(408, 478); ctx.quadraticCurveTo(540, 414, 668, 448); ctx.stroke();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 20;
  ctx.beginPath(); ctx.moveTo(408, 472); ctx.quadraticCurveTo(540, 408, 668, 442); ctx.stroke();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 4; ctx.setLineDash([16, 13]);
  ctx.beginPath(); ctx.moveTo(408, 472); ctx.quadraticCurveTo(540, 408, 668, 442); ctx.stroke(); ctx.setLineDash([]);
  // Bridge posts + toll lanterns.
  [452, 540, 624].forEach((x, i) => {
    const y = 452 - Math.sin((x - 408) / 260 * Math.PI) * 34;
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 44); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y - 52, 10, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,56,18,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
  });
  badge(ctx, 1, 496, 424, '#ffb703');
  // 2 teal long-stair tower climbing behind bridge to high roof.
  for (let i = 0; i < 11; i++) {
    const x = 470 + i * 14, y = 502 - i * 18;
    ctx.fillStyle = i % 2 ? '#2ec4b6' : '#25a99b';
    ctx.fillRect(x, y, 40, 15);
    ctx.strokeStyle = 'rgba(10,60,56,0.65)'; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, 40, 15);
  }
  ctx.strokeStyle = '#0f6f6f'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(470, 494); ctx.lineTo(648, 306); ctx.stroke();
  badge(ctx, 2, 572, 356, '#2ec4b6');
  // 3 violet bribe zipline: mast on Warden roof, sagging line to Sorn roof.
  ctx.strokeStyle = '#5b3a6e'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(392, 486); ctx.lineTo(392, 372); ctx.stroke();
  ctx.strokeStyle = '#8e6cc8'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(392, 376); ctx.quadraticCurveTo(640, 452, 884, 404); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,247,224,0.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(392, 372); ctx.quadraticCurveTo(640, 448, 884, 400); ctx.stroke();
  badge(ctx, 3, 712, 452, '#cdb4db');
  if (variant === 'mutation') {
    // Rotating bridge re-aiming: ghost of old angle + arc of turn.
    ctx.strokeStyle = 'rgba(255,247,224,0.55)'; ctx.lineWidth = 5; ctx.setLineDash([12, 10]);
    ctx.beginPath(); ctx.arc(540, 470, 150, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    poly(ctx, [[408, 330], [438, 352], [402, 360]], '#ffd166');
  }
}

function foregroundRoofs(ctx, state, t) {
  // Warden roof plane lower-left, big trapezoid with tile rows + lanterns.
  poly(ctx, [[-30, 560], [470, 560], [420, 452], [60, 430]], '#c96f4a', 'rgba(52,32,10,0.65)', 3);
  poly(ctx, [[-30, 560], [470, 560], [470, 640], [-30, 640]], '#7a4a34');
  const rnd = seeded(2468);
  for (let row = 0; row < 5; row++) {
    const y = 452 + row * 24;
    ctx.strokeStyle = 'rgba(90,44,20,0.55)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(30 - row * 14, y); ctx.lineTo(428 + row * 8, y + 8); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      ctx.globalAlpha = 0.12 + rnd() * 0.18;
      brush(ctx, 20 + rnd() * 420, y + rnd() * 16, 20 + rnd() * 34, 0, 3 + rnd() * 4,
        ['#e8a13c', '#a8522f', '#f2c49b'], rnd);
    }
  }
  ctx.globalAlpha = 1;
  // Sorn roof plane right, parallel lane.
  poly(ctx, [[790, 512], [1054, 500], [1010, 404], [830, 398]], '#4e7d8a', 'rgba(20,44,52,0.7)', 3);
  poly(ctx, [[790, 512], [1054, 500], [1054, 640], [790, 640]], '#37565f');
  for (let row = 0; row < 4; row++) {
    ctx.strokeStyle = 'rgba(20,44,52,0.6)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(822 - row * 8, 416 + row * 26); ctx.lineTo(1006 + row * 10, 410 + row * 24); ctx.stroke();
  }
  // Rooftop lanterns: lit gold / unlit dark, discovery counter in HUD.
  const fr = fractions(state);
  for (let i = 0; i < 18; i++) {
    const x = 36 + i * 24 + (i % 3) * 7, y = 438 + (i % 4) * 9 - Math.sin(t * 2 + i) * 2;
    ctx.strokeStyle = 'rgba(52,32,10,0.7)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x, y - 8); ctx.stroke();
    ctx.fillStyle = i < Math.round(fr.charted / fr.landmarks * 18) ? '#ffd166' : '#3a3f4a';
    ctx.beginPath(); ctx.ellipse(x, y, 8, 11, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,56,18,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Bunting foreground cropped by frame edge (depth layer 1).
  ctx.strokeStyle = 'rgba(52,32,10,0.75)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-10, 372); ctx.quadraticCurveTo(180, 424, 392, 386); ctx.stroke();
  for (let i = 0; i < 11; i++) {
    const u = i / 10, x = -4 + u * 392, y = 374 + Math.sin(u * Math.PI) * 34;
    ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6', '#e07a5f'][i % 4];
    poly(ctx, [[x - 13, y], [x + 13, y], [x + Math.sin(t * 3 + i) * 5, y + 34]], ctx.fillStyle);
  }
}

export function drawHighWorld(ctx, state, t, variant = 'cover') {
  // Sky + sun.
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#3574b8'); sky.addColorStop(0.55, '#7fb8c9'); sky.addColorStop(1, '#f2dfa0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const rnd = seeded(99);
  for (let i = 0; i < 110; i++) {
    const a = rnd() * Math.PI * 2, r = 30 + rnd() * 100;
    ctx.globalAlpha = 0.10 + rnd() * 0.14;
    brush(ctx, 918 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.7, 16 + rnd() * 30,
      a + Math.PI / 2, 3 + rnd() * 4, ['#ffe9a3', '#ffd166', '#fff3c4'], rnd);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe9a3'; ctx.beginPath(); ctx.arc(918, 64, 34, 0, 7); ctx.fill();
  // Clouds as painted strokes.
  [[150, 92], [420, 64], [610, 112]].forEach(([x, y], ci) => {
    const cr = seeded(700 + ci);
    for (let i = 0; i < 42; i++) {
      ctx.globalAlpha = 0.16 + cr() * 0.2;
      brush(ctx, x + (cr() - 0.5) * 190, y + (cr() - 0.5) * 30, 26 + cr() * 44, 0,
        5 + cr() * 7, ['#ffffff', '#eaf4f0', '#ffe9c9'], cr);
    }
  });
  ctx.globalAlpha = 1;
  distantCity(ctx, state);
  // Receding labelled landmarks.
  landmark(ctx, 'bell', 118, 300, 0.95, t);
  label(ctx, 'Great Bell · 1000 m', 118, 196, 17);
  landmark(ctx, 'arch', 392, 322, 0.9, t);
  label(ctx, 'Theatre Arch · 640 m', 392, 214, 17);
  landmark(ctx, 'windmill', 946, 330, 1.0, t);
  label(ctx, 'Windmill · 1268 m', 922, 188, 17);
  // Mid roofs flanking the bell tower.
  roofBlock(ctx, 120, 402, 210, 92, '#e8a13c', true, 111);
  roofBlock(ctx, 300, 428, 180, 80, '#7fb069', true, 222);
  roofBlock(ctx, 812, 420, 190, 84, '#d96f4e', true, 333);
  giantBellTower(ctx, t, variant);
  
  foregroundRoofs(ctx, state, t);
  tramBelow(ctx, t, variant === 'zipline' ? 380 : 414, 492, 0.94);
  crossings(ctx, t, variant);
  // Sorn body racing parallel roof, -14 attached to him.
  runner(ctx, 902, 492, 0.82, { cloak: '#0f6f6f', scarf: '#d64533', cake: false, phase: t * 6 + 2, scarfLen: 0.55 });
  ctx.fillStyle = '#d64533';
  ctx.beginPath(); ctx.roundRect(884, 296, 86, 40, 10); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 27px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('−14', 927, 325);
  ctx.strokeStyle = 'rgba(255,247,224,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(920, 336); ctx.lineTo(908, 372); ctx.stroke();
  if (variant === 'zipline') {
    // Warden mid-zipline over the districts, pulley + harness.
    const zx = 600, zy = 392;
    ctx.strokeStyle = '#3d2c14'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(zx, zy - 66); ctx.lineTo(zx - 6, zy - 118); ctx.stroke();
    ctx.fillStyle = '#241708'; ctx.beginPath(); ctx.arc(zx - 6, zy - 122, 13, 0, 7); ctx.fill();
    runner(ctx, zx, zy + 58, 1.02, { phase: t * 7 });
    // Speed streaks + lanterns below.
    ctx.strokeStyle = 'rgba(255,247,224,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    [-70, -34, 6].forEach((dy) => { ctx.beginPath(); ctx.moveTo(zx - 190, zy + dy); ctx.lineTo(zx - 96, zy + dy - 8); ctx.stroke(); });
  } else if (variant === 'mutation') {
    runner(ctx, 300, 512, 1.06, { phase: 1.2 });
  } else {
    // Cover Warden: large, lower-left-of-centre, mid-leap off roof edge.
    const bob = Math.sin(t * 5) * 5;
    runner(ctx, 318, 540 + bob, 1.18, { phase: t * 6 });
    // Dust at take-off.
    const dr = seeded(808);
    for (let i = 0; i < 30; i++) {
      ctx.globalAlpha = 0.16 + dr() * 0.22;
      brush(ctx, 220 + dr() * 150, 528 + dr() * 22, 14 + dr() * 28, 0, 4 + dr() * 6,
        ['#e8d9b0', '#d9c48f', '#fff3d0'], dr);
    }
    ctx.globalAlpha = 1;
  }
  paintFinish(ctx, W, H);
}
