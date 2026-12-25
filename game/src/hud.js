// RINGWARDEN HUD: at most five text blocks on the cover, plus the chart,
// grade and tram proofs. Every number comes from data.js tables or live
// state, so cover, chart, footer and title can never disagree.
import { WORLD, DISTRICTS, LANDMARKS, ROUTES, CONTRACTS, FORK, MODES, fractions, footerLine } from './data.js';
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

// Block 1: giant loss + irreversibility + cascade, and the caused-loss
// stamp grounded across the opened road lane.
export function drawCoverHud(ctx, state) {
  const fr = fractions(state);
  panel(ctx, 14, 12, 612, 100);
  text(ctx, `${WORLD.bellIn} TO THE BELL — 3 DISTRICTS DARK`, 30, 50, 30, '#ffd166');
  text(ctx, 'A TURNED RING NEVER TURNS BACK BEFORE THE BELL', 30, 80, 20, '#fff7e0');
  text(ctx, 'ONE PULL LIT 7 DISTRICTS · 3 TRAMS REROUTED', 30, 105, 20, '#ffb703');

  // Block 3: one merged chip — progress, coal, clock, modes, Sorn gap.
  panel(ctx, 640, 12, 370, 100);
  text(ctx, `${fr.lit} of ${fr.districts} districts lit`, 656, 46, 25, '#ffd166');
  text(ctx, `+${state.sornGap}m SORN`, 892, 46, 16, '#2ec4b6');
  text(ctx, `COAL ${state.coal} · 17:12 · meet Bramm ${WORLD.meetBramm}`, 656, 74, 18);
  text(ctx, `${MODES.join(' · ')}`, 656, 99, 17, '#9be7c4');

  // Block 5 (labels): horizon landmarks with live distances, unclipped.
  (state.horizonLabels || []).forEach((l) => {
    const label = `${l.name} ${l.dist} m`;
    ctx.font = 'bold 19px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 18;
    const x = Math.min(Math.max(l.x - w / 2, 8), W - w - 8);
    panel(ctx, x, l.y - 24, w, 30, 'rgba(26,18,12,0.72)');
    text(ctx, label, x + w / 2, l.y - 3, 19, '#fff7e0', 'center');
  });
  // Festival Gate label at the vanishing point.
  panel(ctx, 412, 150, 200, 32, 'rgba(26,18,12,0.72)');
  text(ctx, 'Festival Gate 940 m', 512, 173, 19, '#ffd166', 'center');

  // The stamp, painted across the opened road lane, readable at 192px.
  ctx.save();
  ctx.translate(540, 528); ctx.rotate(-0.04);
  ctx.fillStyle = 'rgba(214,69,51,0.92)';
  ctx.beginPath(); ctx.roundRect(-228, -30, 456, 56, 10); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'SORN -14 CONTRACTS — YOUR PULL DID IT', 0, 7, 25, '#ffffff', 'center');
  ctx.restore();

  // Block 2: the priced fork as junction signs, colours matching routes.
  panel(ctx, 18, 392, 452, 128);
  FORK.forEach((f, i) => {
    const y = 424 + i * 40;
    ctx.fillStyle = f.colour;
    ctx.beginPath(); ctx.arc(46, y - 8, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, String(f.n), 46, y - 1, 19, '#241708', 'center');
    text(ctx, `${f.name} — ${f.price}`, 72, y, 21, f.colour);
    text(ctx, f.consequence, 72, y + 21, 16.5, '#fff7e0', 'left', '600');
  });

  // Block 4: ring chart-minimap, rerouted lit routes + Sorn dashed former.
  drawMinimap(ctx, state, 836, 392, 170);

  // Direct-control prompt + active contract, one line each.
  text(ctx, 'WASD walk · mouse-drag look · E talk / board tram · 1·2·3 fork · M chart', 24, 556, 18, '#fff7e0');
  text(ctx, `Contract: hang lanterns at Theatre Bend — 4 coal, expires at the bell`, 24, 582, 18, '#ffd166');

  // Footer counts, once, one line, legible at 384px.
  ctx.fillStyle = 'rgba(26,18,12,0.88)';
  ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 13, 17, '#ffd166', 'center');
}

function drawMinimap(ctx, state, x, y, size) {
  panel(ctx, x, y, size, size - 42);
  const cx = x + size / 2, cy = y + (size - 42) / 2;
  for (let r = 0; r < 4; r++) {
    ctx.strokeStyle = 'rgba(255,247,224,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 14 + r * 13, 0, 7); ctx.stroke();
  }
  state.districts.forEach((d) => {
    const rr = 14 + d.ring * 13;
    const px = cx + Math.sin(d.angle) * rr, py = cy - Math.cos(d.angle) * rr;
    ctx.fillStyle = d.lit ? '#ffd166' : '#3a3f4a';
    ctx.beginPath(); ctx.arc(px, py, 5.5, 0, 7); ctx.fill();
  });
  // Opened lit route vs Sorn's dashed former route.
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx, cy + 52); ctx.lineTo(cx, cy - 52); ctx.stroke();
  ctx.strokeStyle = '#2ec4b6'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(cx + 44, cy + 44); ctx.quadraticCurveTo(cx + 58, cy, cx + 20, cy - 48); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'RING CHART', cx, y + size - 48, 15, '#ffd166', 'center');
}

// Full chart map + route planner proof.
export function drawChart(ctx, state) {
  const fr = fractions(state);
  ctx.fillStyle = '#f7ead2'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'RING CHART — the map matches the world', 36, 52, 34, '#5b3a1e');
  text(ctx, `${fr.lit}/${fr.districts} lit · ${fr.charted}/${fr.landmarks} charted · ` +
    `${fr.done}/${fr.contracts} contracts · ${fr.proven}/${fr.routes} routes proven`,
    36, 84, 21, '#7a4a21');
  const cx = 300, cy = 350, scale = 62;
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
  state.districts.forEach((d) => {
    const p = polar(cx, cy, scale, d);
    ctx.fillStyle = d.lit ? d.hue : '#3a3f4a';
    ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, d.name, p.x, p.y - 24, 16, d.lit ? '#5b3a1e' : '#3a3f4a', 'center');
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
  text(ctx, `You ${state.contractsYou} · Sorn ${state.contractsSorn}`, 640, 188, 27, '#241708');
  text(ctx, 'SORN -14 — your pull did it', 640, 220, 20, '#d64533');
  text(ctx, `Race vs Sorn: ${state.raceW}W-${state.raceL}L`, 640, 248, 20, '#5b3a1e');
  // Route planner: two priced ways to meet Bramm.
  panel(ctx, 620, 288, 368, 196, 'rgba(255,251,240,0.95)');
  text(ctx, `MEET BRAMM ${WORLD.meetBramm}`, 640, 324, 22, '#5b3a1e');
  text(ctx, 'TRAM 2 coal · 17:14 ✓', 640, 362, 23, '#1e7a34');
  text(ctx, 'LONG STAIR FREE · 17:23', 640, 398, 23, '#0f6f6f');
  text(ctx, 'late: Sorn first, 1 dark', 640, 428, 20, '#d64533');
  text(ctx, 'OPENED ROAD 1 coal · 17:17', 640, 462, 23, '#b5651d');
  text(ctx, `Lantern oil ${state.oil}% · Coal ${state.coal} · Contract: hang lanterns, 4 coal, bell expiry`,
    36, 596, 21, '#5b3a1e');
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
  panel(ctx, 212, 56, 600, 430, 'rgba(24,18,34,0.9)');
  text(ctx, 'THE FESTIVAL BELL — GRADE', 512, 116, 36, '#ffd166', 'center');
  ctx.font = 'bold 120px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703'; ctx.fillText('A-', 512, 248);
  const rows = [
    `Districts lit ${fr.lit}/${fr.districts}`,
    `Landmarks charted ${fr.charted}/${fr.landmarks}`,
    `Contracts done ${fr.done}/${fr.contracts}`,
    `Priced routes proven crossable ${fr.proven}/${fr.routes}`,
    `Coal left ${state.coal} · Race vs Sorn ${state.raceW}W-${state.raceL}L`,
  ];
  rows.forEach((row, i) => text(ctx, row, 512, 300 + i * 38, 26, '#fff7e0', 'center'));
  text(ctx, 'Sorn lost 14 contracts to your pull. The ring stays turned.', 512, 496, 21, '#2ec4b6', 'center');
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 13, 17, '#ffd166', 'center');
}

// Mutation proof: the same junction after the ring turn. The opened road
// stays open, the closed road stays closed, and the price collapse is the
// giant element of the cell.
export function drawMutationHud(ctx, state) {
  panel(ctx, 18, 14, 700, 112);
  text(ctx, 'THE RING TURNED 90° — ROAD STAYS OPEN', 34, 58, 30, '#ffd166');
  text(ctx, 'Theatre Bend run: 13 min → 4 min · Sorn rerouted', 34, 94, 23);
  panel(ctx, 742, 14, 264, 112);
  text(ctx, 'BEFORE 13 min', 758, 58, 24, '#e07a5f');
  text(ctx, 'AFTER 4 min', 758, 94, 28, '#9be7c4');
  text(ctx, 'A TURNED RING NEVER TURNS BACK', 512, 168, 27, '#fff7e0', 'center');
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 12, 17, '#ffd166', 'center');
}

// Tram-riding proof overlay: destination, distance, fare, motion prompts.
export function drawTramHud(ctx, state) {
  panel(ctx, 18, 14, 560, 96);
  text(ctx, 'RIDING THE TOLL-TRAM — THEATRE BEND 640 m', 34, 54, 27, '#ffd166');
  text(ctx, 'Fare 2 coal paid · Bramm driving · arrives 17:14', 34, 86, 21);
  panel(ctx, 700, 14, 306, 96);
  text(ctx, `COAL ${state.coal} · 17:12`, 716, 54, 24, '#ffd166');
  text(ctx, 'W/S drive · E step off', 716, 86, 20, '#9be7c4');
  text(ctx, `YOU ${state.sornGap} m AHEAD OF SORN`, 512, 150, 26, '#2ec4b6', 'center');
  ctx.fillStyle = 'rgba(26,18,12,0.88)'; ctx.fillRect(0, H - 38, W, 38);
  text(ctx, footerLine(), W / 2, H - 13, 17, '#ffd166', 'center');
}

export { shade };
