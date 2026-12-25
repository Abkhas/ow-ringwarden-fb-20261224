// RINGWARDEN painterly medium: broken-colour brushwork, impasto strokes
// and the giant Festival Bell landing — the rendering layer that turns
// flat shapes into a painted, traversable world. Every stroke is seeded
// so screenshots are deterministic and the played game matches them.

export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

// One loaded-brush stroke: tapered, slightly curved, colour varies along
// its length so no fill ever reads as flat vector.
export function brush(ctx, x, y, len, ang, wid, colours, rnd) {
  const seg = 3;
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg;
    const wob = Math.sin((t0 + rnd() * 0.2) * Math.PI) * wid * 0.35;
    ctx.strokeStyle = colours[(rnd() * colours.length) | 0];
    ctx.lineWidth = Math.max(1, wid * (1 - Math.abs(t0 - 0.4) * 0.9));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * len * t0, y + Math.sin(ang) * len * t0 + wob * 0.3);
    ctx.lineTo(x + Math.cos(ang) * len * t1, y + Math.sin(ang) * len * t1 - wob * 0.3);
    ctx.stroke();
  }
}

// Broken-colour wash over a horizontal band: hundreds of short strokes
// in neighbouring hues, denser and longer near the viewer.
export function wash(ctx, y0, y1, palettes, count, seed, W = 1024) {
  const rnd = seeded(seed);
  for (let i = 0; i < count; i++) {
    const y = y0 + rnd() * (y1 - y0);
    const depth = (y - y0) / Math.max(1, y1 - y0);
    const x = rnd() * W;
    const len = 14 + rnd() * (26 + depth * 54);
    const ang = (rnd() - 0.5) * 0.16 + (x < W / 2 ? 0.03 : -0.03);
    const pal = palettes[Math.min(palettes.length - 1, (depth * palettes.length) | 0)];
    ctx.globalAlpha = 0.10 + rnd() * 0.16;
    brush(ctx, x, y, len, ang, 2.5 + rnd() * (3 + depth * 5), pal, rnd);
  }
  ctx.globalAlpha = 1;
}

// Sky impasto: horizontal loaded strokes, warm near the sun, cool left.
export function paintSky(ctx, W = 1024) {
  wash(ctx, 0, 120, [
    ['#2a63a8', '#3574b8', '#4a8ac2', '#6aa5c8'],
    ['#4a8ac2', '#6fb0c4', '#93c4c0', '#b5d6b4'],
  ], 260, 4242, W);
  wash(ctx, 110, 330, [
    ['#93c4c0', '#b5d6b4', '#d8e6a8', '#f2dfa0'],
    ['#f2dfa0', '#ffd98a', '#ffc95e', '#f7b95c'],
  ], 300, 777, W);
  // Polish9 real distance: two hazy ridge lines and a far district
  // silhouette band stacked at the horizon, each paler than the last,
  // so the world visibly recedes instead of ending at the causeway.
  const ridge = (baseY, amp, colour, seed, alpha) => {
    const r = seeded(seed);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-20, 336);
    for (let x = -20; x <= W + 20; x += 46) {
      ctx.lineTo(x, baseY - Math.abs(Math.sin(x * 0.011 + seed)) * amp - r() * amp * 0.5);
    }
    ctx.lineTo(W + 20, 336);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  };
  ridge(318, 34, '#7fa8b8', 31, 0.55);
  ridge(330, 22, '#6f9a8a', 47, 0.7);
  // Far rooftops + spires melting into haze either side of the gate.
  const fr = seeded(1234);
  ctx.fillStyle = 'rgba(96,130,140,0.75)';
  for (let i = 0; i < 46; i++) {
    const x = fr() * W;
    if (x > 430 && x < 620) continue;
    const w = 12 + fr() * 30, h = 10 + fr() * 30;
    ctx.fillRect(x, 334 - h, w, h);
    ctx.beginPath();
    ctx.moveTo(x - 2, 334 - h); ctx.lineTo(x + w / 2, 334 - h - 7 - fr() * 9);
    ctx.lineTo(x + w + 2, 334 - h); ctx.closePath(); ctx.fill();
  }
  // Horizon haze band the causeway disappears into.
  const haze = ctx.createLinearGradient(0, 296, 0, 348);
  haze.addColorStop(0, 'rgba(242,223,160,0)');
  haze.addColorStop(1, 'rgba(242,223,160,0.42)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 296, W, 52);
  // Sun glow painted in radiating warm strokes, not a flat disc edge.
  const rnd = seeded(99);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, r = 34 + rnd() * 90;
    ctx.globalAlpha = 0.10 + rnd() * 0.14;
    brush(ctx, 918 + Math.cos(a) * r, 62 + Math.sin(a) * r * 0.72,
      16 + rnd() * 30, a + Math.PI / 2, 3 + rnd() * 4,
      ['#ffe9a3', '#ffd166', '#fff3c4'], rnd);
  }
  ctx.globalAlpha = 1;
}

// Ground impasto: strokes flow toward the vanishing point so the terrain
// itself carries perspective, gold/green/teal broken colour.
export function paintGround(ctx, W = 1024, H = 640) {
  wash(ctx, 300, 460, [
    ['#c9d68f', '#b5c97e', '#a9bd6e', '#d8df9a'],
    ['#a9bd6e', '#93b25e', '#c2c978', '#e3cd8a'],
  ], 420, 31337, W);
  wash(ctx, 400, H, [
    ['#93b25e', '#7d9b4e', '#a9bd6e', '#c9b96a'],
    ['#6f8f45', '#7d9b4e', '#5f7f3a', '#9aa855'],
  ], 520, 2718, W);
  // Converging furrow strokes either side of the causeway.
  const rnd = seeded(1618);
  for (let i = 0; i < 240; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 300 + rnd() * 320;
    const spread = 70 + (y - 300) * 1.15;
    const x = 512 + side * (spread + rnd() * 330);
    if (x < -20 || x > W + 20) continue;
    ctx.globalAlpha = 0.12 + rnd() * 0.16;
    brush(ctx, x, y, 18 + rnd() * 42, Math.atan2(252 - y, 512 - x),
      2.5 + rnd() * 4.5, ['#5f7f3a', '#86b84a', '#e3cd8a', '#4e7d3a'], rnd);
  }
  ctx.globalAlpha = 1;
}

// The giant Festival Bell landing at Theatre Bend: 2-3x protagonist
// height, bronze broken colour, crane ropes, impact dust ring and a
// cast shadow raking across the foreground. It is the landmark the
// timed delivery races to — a 3D event in the world, not an icon.
export function drawGiantBell(ctx, t) {
  // Polish12 real distance: the bell sits FAR at the road's vanishing
  // point, a landmark you travel toward — not a close foreground cone
  // blocking the horizon. Ground and route ribbons carry the depth.
  const cx = 512, topY = 196, botY = 324, halfW = 47;
  const sway = Math.sin(t * 0.7) * 3;
  // Cast shadow across the causeway toward lower-left.
  ctx.fillStyle = 'rgba(52,36,16,0.30)';
  ctx.beginPath();
  ctx.moveTo(cx - halfW, botY);
  ctx.lineTo(cx + halfW, botY);
  ctx.lineTo(cx - 120, botY + 74);
  ctx.lineTo(cx - 190, botY + 60);
  ctx.closePath(); ctx.fill();
  // Crane ropes from off-frame top, taut, with a timber spreader bar.
  ctx.strokeStyle = 'rgba(74,52,33,0.75)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  [[cx - 86, -10, cx - 20, topY + 8], [cx + 98, -10, cx + 20, topY + 8],
   [cx + 6, -10, cx + sway, topY - 6]].forEach(([x0, y0, x1, y1]) => {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 + sway, y1); ctx.stroke();
  });
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(cx - 34 + sway, topY - 2); ctx.lineTo(cx + 34 + sway, topY - 2); ctx.stroke();
  // Bell body: flared profile, painted in vertical bronze strokes.
  const profile = (u) => halfW * (0.34 + 0.42 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62) + 0.42 * Math.pow(u, 4));
  const body = new Path2D();
  body.moveTo(cx - profile(0) + sway, topY);
  for (let i = 1; i <= 12; i++) {
    const u = i / 12;
    body.lineTo(cx - profile(u) + sway, topY + (botY - topY) * u);
  }
  body.quadraticCurveTo(cx + sway, botY + 20, cx + profile(1) + sway, botY);
  for (let i = 11; i >= 0; i--) {
    const u = i / 12;
    body.lineTo(cx + profile(u) + sway, topY + (botY - topY) * u);
  }
  body.quadraticCurveTo(cx + sway, topY - 22, cx - profile(0) + sway, topY);
  const grad = ctx.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
  grad.addColorStop(0, '#6e451c'); grad.addColorStop(0.28, '#a86f2c');
  grad.addColorStop(0.52, '#f2c14e'); grad.addColorStop(0.74, '#b5772e');
  grad.addColorStop(1, '#6e451c');
  ctx.fillStyle = grad; ctx.fill(body);
  ctx.save(); ctx.clip(body);
  const rnd = seeded(5150);
  for (let i = 0; i < 340; i++) {
    const u = rnd(), y = topY + (botY - topY) * u;
    const x = cx + sway + (rnd() * 2 - 1) * profile(u);
    ctx.globalAlpha = 0.08 + rnd() * 0.14;
    brush(ctx, x, y, 16 + rnd() * 34, (rnd() - 0.5) * 0.22,
      3 + rnd() * 5, ['#f7d774', '#c98f3a', '#8a5a24', '#ffe9a3', '#a86f2c'], rnd);
  }
  ctx.globalAlpha = 1;
  // Rim light on the sun side + deep shade opposite: three value planes.
  ctx.fillStyle = 'rgba(255,240,190,0.35)';
  ctx.fillRect(cx + halfW * 0.42 + sway, topY - 10, halfW * 0.3, botY - topY + 20);
  ctx.fillStyle = 'rgba(60,36,10,0.34)';
  ctx.fillRect(cx - halfW + sway, topY - 10, halfW * 0.42, botY - topY + 20);
  ctx.restore();
  // Dark painted contour + thick gold lip: silhouette survives 192px.
  ctx.strokeStyle = 'rgba(52,32,10,0.85)'; ctx.lineWidth = 5; ctx.stroke(body);
  ctx.strokeStyle = '#f7d774'; ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx - profile(0.97) + sway, topY + (botY - topY) * 0.97);
  ctx.quadraticCurveTo(cx + sway, botY + 18, cx + profile(0.97) + sway, topY + (botY - topY) * 0.97);
  ctx.stroke();
  // Crown loop + inscription band + clapper shadow inside the mouth.
  ctx.strokeStyle = '#7a4e1e'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(cx + sway, topY - 14, 20, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,56,18,0.8)'; ctx.lineWidth = 5;
  [0.3, 0.62].forEach((u) => {
    const y = topY + (botY - topY) * u, hw = profile(u);
    ctx.beginPath();
    ctx.moveTo(cx - hw + sway, y);
    ctx.quadraticCurveTo(cx + sway, y + 14, cx + hw + sway, y);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(40,24,8,0.85)';
  ctx.beginPath(); ctx.ellipse(cx + sway, botY + 6, halfW * 0.82, 15, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5b3a16';
  ctx.beginPath(); ctx.arc(cx + sway + 10, botY + 12, 13, 0, 7); ctx.fill();
  // Impact dust ring + debris where the bell is settling onto its plinth.
  const drnd = seeded(808);
  for (let i = 0; i < 46; i++) {
    const a = drnd() * Math.PI, r = 60 + drnd() * 130;
    const x = cx + Math.cos(a) * r, y = botY + 16 + Math.sin(a) * r * 0.24;
    ctx.globalAlpha = 0.16 + drnd() * 0.24;
    brush(ctx, x, y, 14 + drnd() * 30, (drnd() - 0.5) * 0.4, 4 + drnd() * 7,
      ['#e8d9b0', '#d9c48f', '#fff3d0'], drnd);
  }
  ctx.globalAlpha = 1;
  // Timber plinth the bell lands on, festival bunting tied to it.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(cx - 62, botY + 14, 124, 12);
  ctx.fillStyle = '#5f3f24';
  ctx.fillRect(cx - 62, botY + 23, 124, 5);
  for (let i = 0; i < 7; i++) {
    const bx = cx - 54 + i * 18;
    ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6', '#e07a5f'][i % 4];
    ctx.beginPath();
    ctx.moveTo(bx - 9, botY + 30); ctx.lineTo(bx + 9, botY + 30);
    ctx.lineTo(bx + Math.sin(t * 3 + i) * 4, botY + 54);
    ctx.closePath(); ctx.fill();
  }
}

// Final painterly pass over the scene (never over HUD text): canvas
// weave, dry-brush scumble and warm glaze unify every shape into paint.
export function paintFinish(ctx, W = 1024, H = 640) {
  const rnd = seeded(20261225);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * W, y = rnd() * H;
    ctx.globalAlpha = 0.035 + rnd() * 0.06;
    brush(ctx, x, y, 6 + rnd() * 18, (rnd() - 0.5) * 0.5, 1.6 + rnd() * 2.6,
      y < 252 ? ['#ffffff', '#ffe9a3', '#7fb2c9'] : ['#fff3d0', '#5f7f3a', '#3d2c14'], rnd);
  }
  ctx.globalAlpha = 1;
  const glaze = ctx.createLinearGradient(0, 0, W, H);
  glaze.addColorStop(0, 'rgba(255,190,90,0.10)');
  glaze.addColorStop(0.55, 'rgba(255,190,90,0)');
  glaze.addColorStop(1, 'rgba(40,70,90,0.10)');
  ctx.fillStyle = glaze; ctx.fillRect(0, 0, W, H);
}
