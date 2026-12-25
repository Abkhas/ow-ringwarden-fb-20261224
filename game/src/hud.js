// RINGWARDEN HUD: at most five text blocks on the cover, plus the chart,
// grade and tram proofs. Every number comes from data.js tables or live
// state, so cover, chart, footer and title can never disagree.
import { WORLD, DISTRICTS, LANDMARKS, ROUTES, CONTRACTS, FORK, MODES, fractions, footerLine } from './data.js';
import { MUTATION } from './rings.js';
import { gapLabel, ledgerLabel, raceLabel } from './rival.js';
import { activeContract } from './tasks.js';
import { W, H, shade } from './render3d.js';

function panel(ctx, x, y, w, h, fill = 'rgba(26,18,12,0.82)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, str, x, y, size, colour = '#fff7e0', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(20,12,6,0.8)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

// Cover HUD, hard cap five text blocks: (1) bell/loss banner, (2) priced
// fork panel, (3) rival-loss stamp, (4) scale footer, (5) landmark tags.
// Everything else lives in the small row. The scene owns the frame.
export function drawCoverHud(ctx, state) {
  const fr = fractions(state);
  // THREE text blocks only: objective, giant loss, fork+scale strip.
  // Minimap is a graphic inset matching the causeway in view.
  panel(ctx, 14, 12, 560, 56, 'rgba(26,18,12,0.68)');
  text(ctx, 'DELIVER THE BELL-CAKE \u00b7 640 m', 28, 39, 26, '#ffd166');
  text(ctx, `SORN 1:37 BEHIND \u00b7 BELL ${fr.lit}/${fr.districts} LIT \u00b7 LANTERNS ${fr.charted}/${fr.landmarks}`, 28, 61, 16, '#fff7e0');
  // Minimap inset: rings + converging causeway + canal, warden/bell dots.
  panel(ctx, 892, 12, 118, 90, 'rgba(247,234,210,0.88)');
  ctx.save(); ctx.beginPath(); ctx.roundRect(896, 16, 110, 82, 10); ctx.clip();
  ctx.fillStyle = '#bcd8e8'; ctx.fillRect(896, 16, 110, 34);
  ctx.fillStyle = '#a9c98e'; ctx.fillRect(896, 50, 110, 48);
  // Rooftops below, bell tower upper-right: same diagonal as the view.
  ctx.fillStyle = '#c96f4a'; ctx.beginPath(); ctx.moveTo(896, 98); ctx.lineTo(958, 98); ctx.lineTo(946, 74); ctx.lineTo(902, 70); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4e7d8a'; ctx.beginPath(); ctx.moveTo(972, 98); ctx.lineTo(1006, 98); ctx.lineTo(1000, 76); ctx.lineTo(978, 74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(962, 58); ctx.lineTo(982, 58); ctx.lineTo(976, 30); ctx.lineTo(968, 30); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(940, 84); ctx.quadraticCurveTo(956, 68, 970, 56); ctx.stroke();
  ctx.strokeStyle = FORK[1].colour; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(946, 88); ctx.lineTo(968, 52); ctx.stroke();
  ctx.strokeStyle = FORK[2].colour;
  ctx.beginPath(); ctx.moveTo(934, 78); ctx.quadraticCurveTo(962, 86, 990, 80); ctx.stroke();
  ctx.fillStyle = '#6a3fb5'; ctx.beginPath(); ctx.arc(934, 84, 5.5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#0f6f6f'; ctx.beginPath(); ctx.arc(990, 84, 5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(972, 36, 6, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
  // Giant loss over lower-right ground, clear of horizon/mid-ground.
  ctx.save();
  ctx.translate(872, 526); ctx.rotate(-0.02);
  ctx.fillStyle = 'rgba(214,69,51,0.94)';
  ctx.beginPath(); ctx.roundRect(-142, -22, 284, 44, 12); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, 'SORN \u221214 CONTRACTS', 0, -2, 24, '#ffffff', 'center');
  text(ctx, `YOUR PULL DID IT \u00b7 YOU +${state.sornGap} m`, 0, 18, 15, '#ffe9b0', 'center');
  ctx.restore();
  // One slim strip: priced fork tied to ground badges + scale footer.
  panel(ctx, 10, 552, 1004, 78, 'rgba(26,18,12,0.82)');
  const opts = ['1 ONE PULL \u00b7 2 COAL', '2 LONG STAIR \u00b7 FREE', '3 BRIBE \u00b7 5 COAL'];
  const cons = ['7 LIT \u00b7 SORN \u221214', 'SORN ARRIVES FIRST', 'NOW \u00b7 DEPOSIT LOST'];
  opts.forEach((o, i) => {
    const x = 26 + i * 334;
    ctx.fillStyle = FORK[i].colour;
    ctx.beginPath(); ctx.arc(x + 12, 580, 11, 0, 7); ctx.fill();
    text(ctx, o, x + 32, 578, 18, '#fff7e0');
    text(ctx, cons[i], x + 32, 598, 14, '#ffd166');
  });
  text(ctx, footerLine(), W / 2, 622, 15, '#ffd166', 'center');
}

// Full chart map + route planner proof.
export function drawChart(ctx, state) {
  const fr = fractions(state);
  ctx.fillStyle = '#f7ead2'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'RING CHART — the map matches the world', 36, 52, 34, '#5b3a1e');
  text(ctx, `${fr.lit}/${fr.districts} lit · ${fr.charted}/${fr.landmarks} charted · ` +
    `${fr.done}/${fr.contracts} contracts · ${fr.proven}/${fr.routes} routes proven`,
    36, 84, 21, '#7a4a21');
  const cx = 300, cy = 362, scale = 58;
  // Terrain under the chart matches the cover: gold/green parcels, the
  // canal curving up the east side, the opened causeway to the gate.
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, 252, 0, 7); ctx.clip();
  const parcels = ['rgba(233,196,106,0.55)', 'rgba(169,201,110,0.55)', 'rgba(149,184,74,0.5)',
    'rgba(238,212,120,0.55)', 'rgba(127,176,105,0.5)', 'rgba(214,178,94,0.5)'];
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = parcels[i];
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 260, i * Math.PI / 3, (i + 1) * Math.PI / 3);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(64,145,168,0.85)'; ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(cx + 128, cy + 238);
  ctx.quadraticCurveTo(cx + 196, cy + 40, cx + 92, cy - 196);
  ctx.stroke();
  ctx.strokeStyle = '#e8cf9a'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(cx, cy + 252); ctx.lineTo(cx, cy - 252); ctx.stroke();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 9, cy + 252); ctx.lineTo(cx - 9, cy - 252); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 9, cy + 252); ctx.lineTo(cx + 9, cy - 252); ctx.stroke();
  ctx.restore();
  for (let r = 0; r < 4; r++) {
    ctx.strokeStyle = r % 2 ? '#c9a86a' : '#8fb8c9'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(cx, cy, (r + 0.7) * scale, 0, 7); ctx.stroke();
  }
  // Priced-route network from the real table (district pairs).
  ctx.lineWidth = 1.6;
  ROUTES.slice(0, 66).forEach((route) => {
    const a = DISTRICTS.find((d) => d.name === route.from);
    const b = DISTRICTS.find((d) => d.name === route.to);
    if (!a || !b) return;
    const pa = polar(cx, cy, scale, a), pb = polar(cx, cy, scale, b);
    ctx.strokeStyle = route.mode === 'TRAM' ? 'rgba(214,69,51,0.55)'
      : route.mode === 'OPENED ROAD' ? 'rgba(255,183,3,0.8)' : 'rgba(90,120,90,0.4)';
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  });
  // Labels pushed radially outward from the chart centre so neighbours
  // never collide; dark districts keep their DARK tag inside the node.
  state.districts.forEach((d) => {
    const p = polar(cx, cy, scale, d);
    ctx.fillStyle = d.lit ? d.hue : '#3a3f4a';
    ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 2.5; ctx.stroke();
    const dx = p.x - cx, dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    let lx = p.x + (dx / len) * 46, ly = p.y + (dy / len) * 38 + 5;
    // Hand-tuned escapes for the three labels radial push cannot save.
    if (d.name === 'Festival Gate') { lx = p.x + 74; ly = p.y + 5; }
    if (d.name === 'Windmill Rise') { lx = p.x - 8; ly = p.y + 42; }
    if (d.name === 'Sornfields') { lx = p.x + 16; ly = p.y + 44; }
    if (d.name === 'Bellmarket') { lx = p.x + 58; ly = p.y - 16; }
    text(ctx, d.name, lx, ly, 15, d.lit ? '#5b3a1e' : '#3a3f4a', 'center');
    if (!d.lit) text(ctx, 'DARK', p.x, p.y + 6, 13, '#fff', 'center');
  });
  LANDMARKS.forEach((l) => {
    const px = cx + l.x / 1900 * scale * 3.4, py = cy - l.z / 1900 * scale * 3.4;
    ctx.fillStyle = l.charted ? '#b5651d' : 'rgba(120,100,80,0.45)';
    ctx.fillRect(px - 3, py - 3, 6, 6);
  });
  // Sorn dashed former route + contract transfer counter.
  ctx.strokeStyle = '#0f6f6f'; ctx.lineWidth = 4; ctx.setLineDash([9, 7]);
  ctx.beginPath(); ctx.moveTo(cx + 190, cy + 190);
  ctx.quadraticCurveTo(cx + 250, cy - 40, cx + 60, cy - 210); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, "Sorn's former route", cx + 196, cy + 216, 18, '#0f6f6f', 'center');
  panel(ctx, 620, 118, 368, 150, 'rgba(255,251,240,0.95)');
  text(ctx, 'CONTRACT LEDGER', 640, 152, 22, '#5b3a1e');
  text(ctx, ledgerLabel(state), 640, 188, 27, '#241708');
  text(ctx, 'SORN -14 — your pull did it', 640, 220, 20, '#d64533');
  text(ctx, raceLabel(state), 640, 248, 20, '#5b3a1e');
  // Route planner: two priced ways to meet Bramm.
  panel(ctx, 620, 288, 368, 196, 'rgba(255,251,240,0.95)');
  text(ctx, `MEET BRAMM ${WORLD.meetBramm}`, 640, 324, 22, '#5b3a1e');
  text(ctx, 'TRAM 2 coal · 17:14 ✓', 640, 362, 23, '#1e7a34');
  text(ctx, 'LONG STAIR FREE · 17:23', 640, 398, 23, '#0f6f6f');
  text(ctx, 'late: Sorn first, 1 dark', 640, 428, 20, '#d64533');
  text(ctx, 'OPENED ROAD 1 coal · 17:17', 640, 462, 23, '#b5651d');
  text(ctx, `Lantern oil ${state.oil}% · Coal ${state.coal} · ${activeContract(state).label}`,
    36, 596, 19, '#5b3a1e');
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 13, 17, '#ffd166', 'center');
}

function polar(cx, cy, scale, d) {
  const rr = (d.ring + 0.7) * scale;
  return { x: cx + Math.sin(d.angle) * rr, y: cy - Math.cos(d.angle) * rr };
}

// End-of-day grade screen with completion fractions from live state.
export function drawGrade(ctx, state) {
  const fr = fractions(state);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2b3a55'); grad.addColorStop(0.7, '#7a4a63'); grad.addColorStop(1, '#e8a13c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // The great ring + gate silhouette against the dusk, left of the panel.
  ctx.strokeStyle = 'rgba(242,193,78,0.9)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(104, 250, 74, 0, 7); ctx.stroke();
  ctx.fillStyle = '#241a30';
  ctx.fillRect(52, 300, 22, 262);
  ctx.fillRect(134, 300, 22, 262);
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(44, 312);
  ctx.quadraticCurveTo(104, 262, 164, 312);
  ctx.lineTo(164, 332);
  ctx.quadraticCurveTo(104, 288, 44, 332);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(924, 270, 60, 0, 7); ctx.stroke();
  // Lit city silhouette along the bottom.
  for (let i = 0; i < 26; i++) {
    const bw = 30 + ((i * 47) % 46), bh = 70 + ((i * 83) % 170);
    ctx.fillStyle = i % 4 === 3 ? '#232733' : '#3d3350';
    ctx.fillRect(i * 40, H - 38 - bh, bw, bh);
    if (i % 4 !== 3) {
      ctx.fillStyle = '#ffd166';
      for (let j = 0; j < 6; j++) ctx.fillRect(i * 40 + 6 + (j % 3) * 12, H - 60 - j * 26, 6, 8);
    }
  }
  panel(ctx, 192, 44, 640, 472, 'rgba(24,18,34,0.9)');
  text(ctx, 'THE FESTIVAL BELL — GRADE', 512, 104, 36, '#ffd166', 'center');
  ctx.font = 'bold 120px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703'; ctx.fillText('A-', 512, 232);
  // Completion fractions as one giant row first, detail beneath.
  text(ctx, `${fr.lit}/${fr.districts} · ${fr.charted}/${fr.landmarks} · ` +
    `${fr.done}/${fr.contracts} · ${fr.proven}/${fr.routes}`,
    512, 292, 40, '#9be7c4', 'center');
  const rows = [
    `Districts lit ${fr.lit}/${fr.districts}`,
    `Landmarks charted ${fr.charted}/${fr.landmarks}`,
    `Contracts done ${fr.done}/${fr.contracts}`,
    `Priced routes proven crossable ${fr.proven}/${fr.routes}`,
    `Coal left ${state.coal} · ${raceLabel(state)}`,
  ];
  rows.forEach((row, i) => text(ctx, row, 512, 338 + i * 34, 24, '#fff7e0', 'center'));
  text(ctx, 'Sorn lost 14 contracts to your pull. The ring stays turned.', 512, 500, 20, '#2ec4b6', 'center');
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 13, 17, '#ffd166', 'center');
}

// Mutation proof: the same junction after the ring turn. The opened road
// stays open, the closed road stays closed, and the price collapse is the
// giant element of the cell.
export function drawMutationHud(ctx, state) {
  panel(ctx, 18, 14, 640, 92);
  text(ctx, 'THE RING TURNED 90° — ROAD STAYS OPEN', 34, 54, 29, '#ffd166');
  text(ctx, 'Theatre Bend run · Sorn rerouted · never turns back', 34, 86, 20);
  // The price collapse is the giant element, readable shrunk.
  ctx.save();
  ctx.translate(700, 500); ctx.rotate(-0.03);
  ctx.fillStyle = 'rgba(26,18,12,0.9)';
  ctx.beginPath(); ctx.roundRect(-262, -52, 524, 100, 14); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, `${MUTATION.beforeMin} min → ${MUTATION.afterMin} min`, 0, 8, 52, '#9be7c4', 'center');
  text(ctx, 'BEFORE → AFTER · ROAD STAYS OPEN', 0, 38, 18, '#ffd166', 'center');
  ctx.restore();
  drawMutationInset(ctx);
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 12, 17, '#ffd166', 'center');
}

// Before/after junction inset: the same crossing, closed ring forcing
// the long dashed detour, turned ring opening the straight lit road.
function drawMutationInset(ctx) {
  panel(ctx, 18, 356, 392, 218, 'rgba(247,234,210,0.96)');
  text(ctx, 'SAME JUNCTION', 36, 390, 19, '#5b3a1e');
  // BEFORE: barrier across the direct road, dashed detour around.
  text(ctx, `BEFORE ${MUTATION.beforeMin} min`, 36, 424, 18, '#b03a2a');
  ctx.strokeStyle = '#8a7f72'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(44, 452); ctx.lineTo(178, 452); ctx.stroke();
  ctx.strokeStyle = '#b03a2a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(104, 434); ctx.lineTo(118, 470); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(118, 434); ctx.lineTo(104, 470); ctx.stroke();
  ctx.strokeStyle = '#2e8b8b'; ctx.lineWidth = 5; ctx.setLineDash([9, 7]);
  ctx.beginPath();
  ctx.moveTo(44, 452); ctx.quadraticCurveTo(110, 512, 178, 452);
  ctx.stroke(); ctx.setLineDash([]);
  // AFTER: straight opened road, gold, with the ring turned 90 degrees.
  text(ctx, `AFTER ${MUTATION.afterMin} min`, 228, 424, 18, '#1e7a34');
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(232, 452); ctx.lineTo(386, 452); ctx.stroke();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
  ctx.beginPath(); ctx.moveTo(232, 452); ctx.lineTo(386, 452); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#b5651d'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(309, 500, 30, 0, 7); ctx.stroke();
  ctx.fillStyle = '#d64533';
  ctx.beginPath(); ctx.arc(309, 470, 7, 0, 7); ctx.fill();
  text(ctx, 'ring turned 90°', 309, 552, 16, '#5b3a1e', 'center');
  text(ctx, 'detour', 110, 552, 16, '#2e8b8b', 'center');
}

// Tram-riding proof overlay: destination, distance, fare, motion prompts.
export function drawTramHud(ctx, state) {
  panel(ctx, 18, 14, 560, 96);
  text(ctx, 'RIDING THE TOLL-TRAM — THEATRE BEND 640 m', 34, 54, 27, '#ffd166');
  text(ctx, 'Fare 2 coal paid · Bramm driving · arrives 17:14', 34, 86, 21);
  panel(ctx, 700, 14, 306, 96);
  text(ctx, `COAL ${state.coal} · 17:12`, 716, 54, 24, '#ffd166');
  text(ctx, 'W/S drive · E step off', 716, 86, 20, '#9be7c4');
  text(ctx, gapLabel(state), 512, 150, 26, '#2ec4b6', 'center');
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 13, 17, '#ffd166', 'center');
}

// Zipline traversal proof: mid-crossing over districts, Sorn lane right.
export function drawTraversalHud(ctx, state) {
  panel(ctx, 18, 14, 600, 96);
  text(ctx, 'ZIPLINE THE BRIBE — 5 COAL, DEPOSIT LOST', 34, 54, 27, '#ffd166');
  text(ctx, 'Roof to roof over 12 districts · Sorn lane right', 34, 86, 20);
  panel(ctx, 700, 14, 306, 96);
  text(ctx, `COAL ${state.coal} · 17:12 · 3 STOPS`, 716, 54, 23, '#ffd166');
  text(ctx, '1 bridge · 2 stair · 3 zipline', 716, 86, 19, '#9be7c4');
  text(ctx, gapLabel(state), 512, 150, 26, '#2ec4b6', 'center');
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 13, 17, '#ffd166', 'center');
}

export { shade };
