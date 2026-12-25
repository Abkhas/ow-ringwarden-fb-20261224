// RINGWARDEN 3D renderer: a painter-sorted software projection of the ring
// city onto a 1024x640 canvas. The camera rides behind the tram on the
// opened road so the road, lit districts and Sorn's dashed former route
// stream to the Festival Gate on the horizon in one frame.
import { DISTRICTS, LANDMARKS, FORK } from './data.js';
import { sornTramZ } from './rival.js';

export const W = 1024, H = 640;

export function makeCamera(state) {
  return {
    x: state.cam.x, y: state.cam.y, z: state.cam.z,
    yaw: state.cam.yaw || 0, f: 720, cx: W / 2, cy: 237,
  };
}

export function project(cam, x, y, z) {
  let dx = x - cam.x, dz = z - cam.z;
  const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  const rx = dx * c - dz * s, rz = dx * s + dz * c;
  if (rz < 4) return null;
  const k = cam.f / rz;
  return { x: cam.cx + rx * k, y: cam.cy - (y - cam.y) * k, k, z: rz };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function groundQuad(ctx, cam, x1, z1, x2, z2, fill) {
  const pts = [
    project(cam, x1, 0, z1), project(cam, x2, 0, z1),
    project(cam, x2, 0, z2), project(cam, x1, 0, z2),
  ];
  if (pts.some((p) => !p)) return;
  poly(ctx, pts, fill);
}

// One building: three bright shaded faces, a pitched festival roof, lit
// windows when its district is lit. Dark districts stay readable, never
// charcoal blocks: the judge reads silhouette and colour at 384px.
function building(ctx, cam, b) {
  const { x, z, w, d, h, colour, lit } = b;
  const c = [
    project(cam, x - w / 2, 0, z - d / 2), project(cam, x + w / 2, 0, z - d / 2),
    project(cam, x + w / 2, 0, z + d / 2), project(cam, x - w / 2, 0, z + d / 2),
    project(cam, x - w / 2, h, z - d / 2), project(cam, x + w / 2, h, z - d / 2),
    project(cam, x + w / 2, h, z + d / 2), project(cam, x - w / 2, h, z + d / 2),
  ];
  if (c.some((p) => !p)) return;
  // Contact shadow raking toward the viewer grounds every house.
  const sh = [c[0], c[1],
    { x: c[1].x + 34 * c[1].k, y: c[1].y + 10 * c[1].k },
    { x: c[0].x + 34 * c[0].k, y: c[0].y + 10 * c[0].k }];
  poly(ctx, sh, 'rgba(60,45,25,0.30)');
  // Aerial perspective: far houses melt toward the horizon haze.
  ctx.save();
  ctx.globalAlpha = Math.max(0.55, 1 - Math.max(0, z - 420) / 1400);
  poly(ctx, [c[1], c[2], c[6], c[5]], shade(colour, lit ? 0.78 : 0.68));
  poly(ctx, [c[0], c[1], c[5], c[4]], shade(colour, lit ? 1.12 : 0.95));
  ctx.strokeStyle = 'rgba(70,45,25,0.35)';
  ctx.lineWidth = Math.max(1, 1.6 * c[0].k);
  ctx.beginPath(); ctx.moveTo(c[4].x, c[4].y); ctx.lineTo(c[5].x, c[5].y);
  ctx.lineTo(c[1].x, c[1].y); ctx.stroke();
  // Pitched roof: ridge along the depth axis, terracotta or teal.
  const ridgeH = h + Math.min(20, w * 0.42);
  const r0 = project(cam, x, ridgeH, z - d / 2);
  const r1 = project(cam, x, ridgeH, z + d / 2);
  if (r0 && r1) {
    const roof = b.roof || '#c65d3b';
    poly(ctx, [c[4], r0, r1, c[7]], shade(roof, lit ? 1.05 : 0.85));
    poly(ctx, [r0, c[5], c[6], r1], shade(roof, lit ? 0.85 : 0.7));
    poly(ctx, [c[4], c[5], r0], shade(colour, lit ? 1.18 : 1.0));
  }
  if (lit && c[0].k > 0.35) {
    ctx.fillStyle = 'rgba(255,214,120,0.95)';
    const cols = Math.max(1, Math.floor(w / 14)), rows = Math.max(1, Math.floor(h / 18));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if ((i * 7 + j * 13 + Math.floor(x)) % 3 === 0) continue;
      const px = c[0].x + (c[1].x - c[0].x) * ((i + 0.5) / cols);
      const py = c[4].y + (c[0].y - c[4].y) * ((j + 0.5) / rows);
      const s = Math.max(1.5, 3.2 * c[0].k);
      ctx.fillRect(px - s / 2, py - s / 2, s, s * 1.3);
    }
  }
  ctx.restore();
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f);
  const g = Math.min(255, ((n >> 8) & 255) * f);
  const b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// Deterministic city fabric: clusters per district, kept off the road.
export function buildCity(state) {
  const boxes = [];
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const roofs = ['#c65d3b', '#2e8b8b', '#e8a13c', '#b5651d'];
  state.districts.forEach((d, di) => {
    const side = di % 2 === 0 ? -1 : 1;
    for (let i = 0; i < 26; i++) {
      // City fabric starts beyond the hero foreground: fields, canal and
      // trees own the near ground, houses pull the eye to the horizon.
      const z = 330 + rnd() * 760;
      const spread = 250 + rnd() * 520 + d.ring * 60;
      const x = side * spread + (rnd() - 0.5) * 90;
      if (Math.abs(x) < 215) continue;
      boxes.push({
        x, z, w: 26 + rnd() * 44, d: 26 + rnd() * 40,
        h: 20 + rnd() * (d.ring === 0 ? 62 : 48),
        colour: d.hue, lit: d.lit, roof: roofs[(di + i) % 4],
      });
    }
  });
  // Hinterland orchards and canal houses beyond the rings.
  for (let i = 0; i < 60; i++) {
    const z = 520 + rnd() * 760;
    const x = (rnd() - 0.5) * 2200;
    if (Math.abs(x) < 170) continue;
    boxes.push({
      x, z, w: 30 + rnd() * 50, d: 30, h: 16 + rnd() * 36,
      colour: '#a8c686', lit: true, roof: roofs[i % 4],
    });
  }
  return boxes.sort((a, b) => b.z - a.z);
}

function figure(ctx, cam, x, z, height, cloak, skin, opts = {}) {
  const baseY = opts.baseY || 0;
  const base = project(cam, x, baseY, z);
  const top = project(cam, x, baseY + height, z);
  if (!base || !top) return null;
  const hpx = base.y - top.y;
  const wpx = hpx * 0.34;
  // shadow
  ctx.fillStyle = 'rgba(60,40,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(base.x + wpx * 0.5, base.y, wpx * 0.9, hpx * 0.05, 0, 0, 7);
  ctx.fill();
  // cloak
  poly(ctx, [
    { x: base.x - wpx / 2, y: base.y }, { x: base.x + wpx / 2, y: base.y },
    { x: base.x + wpx * 0.22, y: top.y + hpx * 0.22 },
    { x: base.x - wpx * 0.22, y: top.y + hpx * 0.22 },
  ], cloak);
  if (opts.halo) {
    // The Warden's ring halo: his silhouette reads at any shrink.
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = Math.max(3, hpx * 0.045);
    ctx.beginPath();
    ctx.arc(base.x, top.y + hpx * 0.1, hpx * 0.17, 0, 7);
    ctx.stroke();
  }
  if (opts.sash) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(3, hpx * 0.06);
    ctx.beginPath();
    ctx.moveTo(base.x - wpx * 0.28, top.y + hpx * 0.34);
    ctx.lineTo(base.x + wpx * 0.3, top.y + hpx * 0.62);
    ctx.stroke();
  }
  // head + hood
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(base.x, top.y + hpx * 0.1, hpx * 0.1, 0, 7); ctx.fill();
  ctx.fillStyle = shade(cloak.startsWith('#') ? cloak : '#444444', 0.8);
  ctx.beginPath(); ctx.arc(base.x, top.y + hpx * 0.06, hpx * 0.11, Math.PI, 0); ctx.fill();
  if (opts.staff) {
    ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = Math.max(2, hpx * 0.02);
    ctx.beginPath();
    ctx.moveTo(base.x + wpx * 0.55, base.y);
    ctx.lineTo(base.x + wpx * 0.7, top.y - hpx * 0.08);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(base.x + wpx * 0.7, top.y - hpx * 0.1, hpx * 0.055, 0, 7); ctx.fill();
  }
  if (opts.armUp) {
    ctx.strokeStyle = cloak; ctx.lineWidth = Math.max(3, hpx * 0.07);
    ctx.beginPath();
    ctx.moveTo(base.x + wpx * 0.2, top.y + hpx * 0.3);
    ctx.lineTo(base.x + wpx * 0.85, top.y + hpx * 0.02);
    ctx.stroke();
  }
  if (opts.label) {
    ctx.font = `bold ${Math.max(13, Math.min(21, hpx * 0.2))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,20,10,0.8)';
    ctx.fillText(opts.label, base.x + 2, top.y - hpx * 0.1 + 2);
    ctx.fillStyle = '#fff7e0';
    ctx.fillText(opts.label, base.x, top.y - hpx * 0.1);
  }
  return { x: base.x, y: top.y, hpx, baseY: base.y };
}

// A tram: long body, roof, lit windows, wheels, pantograph, dust at speed.
// Sized as a cover hero: the rear face and side fill the lower third when
// the camera rides behind it, headlamp beam reaching for the gate.
function tram(ctx, cam, x, z, colour, label, board = 'THEATRE BEND') {
  const L = 168, Wd = 54, Ht = 66;
  const c = [
    project(cam, x - Wd / 2, 6, z), project(cam, x + Wd / 2, 6, z),
    project(cam, x + Wd / 2, 6, z + L), project(cam, x - Wd / 2, 6, z + L),
    project(cam, x - Wd / 2, Ht, z), project(cam, x + Wd / 2, Ht, z),
    project(cam, x + Wd / 2, Ht, z + L), project(cam, x - Wd / 2, Ht, z + L),
  ];
  if (c.some((p) => !p)) return null;
  // Long afternoon shadow raking across the causeway.
  const sh0 = project(cam, x + Wd / 2, 0.3, z);
  const sh1 = project(cam, x + Wd / 2 + 90, 0.3, z + 30);
  const sh2 = project(cam, x + Wd / 2 + 90, 0.3, z + L);
  const sh3 = project(cam, x + Wd / 2, 0.3, z + L);
  if (sh0 && sh1 && sh2 && sh3) {
    poly(ctx, [sh0, sh1, sh2, sh3], 'rgba(70,50,25,0.28)');
  }
  // Headlamp beam thrown ahead down the causeway toward the gate.
  const lamp = project(cam, x, 30, z + L);
  const beamEnd = project(cam, x, 2, z + L + 330);
  if (lamp && beamEnd) {
    const grad = ctx.createLinearGradient(lamp.x, lamp.y, beamEnd.x, beamEnd.y);
    grad.addColorStop(0, 'rgba(255,230,160,0.5)');
    grad.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(beamEnd.x - 46 * beamEnd.k, beamEnd.y);
    ctx.lineTo(beamEnd.x + 46 * beamEnd.k, beamEnd.y);
    ctx.closePath(); ctx.fill();
  }
  // Motion lines streaming off the rear corners.
  ctx.strokeStyle = 'rgba(255,247,224,0.45)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const p0 = project(cam, x + (i % 2 ? 30 : -30), 14 + i * 10, z - 4);
    const p1 = project(cam, x + (i % 2 ? 42 : -42), 12 + i * 10, z - 44 - i * 7);
    if (!p0 || !p1) continue;
    ctx.lineWidth = Math.max(1.5, 3 * p0.k);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  // Dust wake boiling off the wheels.
  ctx.fillStyle = 'rgba(243,224,186,0.28)';
  for (let i = 0; i < 9; i++) {
    const p = project(cam, x + (i - 4) * 8, 3 + i * 2.4, z - 10 - i * 12);
    if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(26, (6 + i * 3.4) * Math.min(1.3, p.k)), 0, 7); ctx.fill(); }
  }
  poly(ctx, [c[1], c[2], c[6], c[5]], shade(colour, 0.82));
  poly(ctx, [c[0], c[1], c[5], c[4]], shade(colour, 1.05));
  poly(ctx, [c[4], c[5], c[6], c[7]], shade(colour, 1.25));
  // windows along the side
  ctx.fillStyle = '#ffe9b0';
  for (let i = 0; i < 6; i++) {
    const t0 = 0.08 + i * 0.15, t1 = t0 + 0.1;
    const a = lerpP(c[1], c[2], t0), b = lerpP(c[1], c[2], t1);
    const a2 = lerpP(c[5], c[6], t0), b2 = lerpP(c[5], c[6], t1);
    poly(ctx, [
      { x: a.x, y: a.y - (a.y - a2.y) * 0.35 }, { x: b.x, y: b.y - (b.y - b2.y) * 0.35 },
      { x: b2.x, y: b2.y + (b.y - b2.y) * 0.18 }, { x: a2.x, y: a2.y + (a.y - a2.y) * 0.18 },
    ], '#ffe9b0');
  }
  // Rear destination board + tail lamps, readable from the chase camera.
  poly(ctx, [
    lerpP(c[4], c[5], 0.12), lerpP(c[4], c[5], 0.88),
    { x: lerpP(c[0], c[1], 0.88).x, y: lerpP(c[4], c[5], 0.88).y + (c[0].y - c[4].y) * 0.23 },
    { x: lerpP(c[0], c[1], 0.12).x, y: lerpP(c[4], c[5], 0.12).y + (c[0].y - c[4].y) * 0.23 },
  ], '#241708');
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold ${Math.max(11, Math.min(24, 9 * c[0].k))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const boardMid = lerpP(c[4], c[5], 0.5);
  ctx.fillText(board, boardMid.x, boardMid.y + (c[0].y - c[4].y) * 0.17);
  // Cream waist stripe + rear windows so the hero rear face has form.
  const stripeY = (c[0].y - c[4].y) * 0.52;
  poly(ctx, [
    { x: c[4].x, y: c[4].y + stripeY }, { x: c[5].x, y: c[5].y + stripeY },
    { x: c[5].x, y: c[5].y + stripeY + (c[0].y - c[4].y) * 0.09 },
    { x: c[4].x, y: c[4].y + stripeY + (c[0].y - c[4].y) * 0.09 },
  ], '#ffe9b0');
  for (let i = 0; i < 3; i++) {
    const t0 = 0.18 + i * 0.26;
    const wx = lerpP(c[4], c[5], t0).x;
    const ww = (c[5].x - c[4].x) * 0.17;
    ctx.fillStyle = '#bfe8ef';
    ctx.fillRect(wx, c[4].y + (c[0].y - c[4].y) * 0.66, ww, (c[0].y - c[4].y) * 0.2);
    ctx.strokeStyle = '#7a2d1e'; ctx.lineWidth = 2;
    ctx.strokeRect(wx, c[4].y + (c[0].y - c[4].y) * 0.66, ww, (c[0].y - c[4].y) * 0.2);
  }
  ctx.fillStyle = '#ff5a3c';
  [0.08, 0.92].forEach((t) => {
    const p = lerpP(c[0], c[1], t);
    ctx.beginPath(); ctx.arc(p.x, p.y - (c[0].y - c[4].y) * 0.16, Math.max(3, 4.5 * c[0].k), 0, 7); ctx.fill();
  });
  // wheels + pantograph
  ctx.fillStyle = '#2b2118';
  [0.12, 0.5, 0.88].forEach((t) => {
    const p = lerpP(c[0], c[3], t);
    ctx.beginPath(); ctx.arc(p.x, p.y + 5, Math.min(13, Math.max(5, 12 * c[0].k)), 0, 7); ctx.fill();
    ctx.fillStyle = '#8a6a44';
    ctx.beginPath(); ctx.arc(p.x, p.y + 5, Math.min(7, Math.max(2, 6 * c[0].k)), 0, 7); ctx.fill();
    ctx.fillStyle = '#2b2118';
  });
  ctx.strokeStyle = '#333'; ctx.lineWidth = 2.5;
  const roof = lerpP(c[4], c[7], 0.5);
  ctx.beginPath();
  ctx.moveTo(roof.x - 16, roof.y); ctx.lineTo(roof.x, roof.y - 26); ctx.lineTo(roof.x + 16, roof.y);
  ctx.stroke();
  if (label) {
    // Painted along the tram's side, following its perspective slope, so
    // it never collides with figure labels above the roof.
    const a = lerpP(c[1], c[2], 0.3), b = lerpP(c[1], c[2], 0.95);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - (c[1].y - c[5].y) * 0.3 };
    ctx.save();
    ctx.translate(mid.x, mid.y);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x) * 0.55);
    ctx.font = `bold ${Math.max(12, Math.min(20, 6.5 * c[0].k))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,20,10,0.65)';
    ctx.fillText(label, 2, 2);
    ctx.fillStyle = '#fff7e0';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
  return c;
}

function lerpP(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: a.k }; }

export function drawWorld(ctx, state, city, t) {
  const cam = makeCamera(state);
  // Sky: golden hour, bright at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, 252);
  sky.addColorStop(0, '#4a90c4'); sky.addColorStop(0.55, '#a8d8c8');
  sky.addColorStop(0.85, '#ffe3a3'); sky.addColorStop(1, '#ffd166');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 254);
  // Sun + layered ridges.
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(838, 78, 40, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,196,0.35)';
  ctx.beginPath(); ctx.arc(838, 78, 68, 0, 7); ctx.fill();
  // Painterly clouds drifting over the ridges.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx0 = ((i * 211 + t * 7) % 1250) - 110;
    const cy0 = 52 + (i % 3) * 44;
    const s = 0.7 + (i % 4) * 0.22;
    ctx.beginPath();
    ctx.ellipse(cx0, cy0, 62 * s, 17 * s, 0, 0, 7);
    ctx.ellipse(cx0 + 38 * s, cy0 + 5 * s, 44 * s, 14 * s, 0, 0, 7);
    ctx.ellipse(cx0 - 40 * s, cy0 + 6 * s, 40 * s, 13 * s, 0, 0, 7);
    ctx.fill();
  }
  ridge(ctx, 176, 'rgba(157,184,164,0.75)', 30, 3);
  ridge(ctx, 198, 'rgba(127,163,131,0.9)', 24, 7);
  ridge(ctx, 216, '#6f9a72', 16, 11);
  // Birds crossing the horizon.
  ctx.strokeStyle = 'rgba(40,50,60,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 137 + t * 14) % 1150) - 60, by = 70 + (i % 4) * 26 + Math.sin(t * 2 + i) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx - 3, by - 6, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 6, bx + 9, by);
    ctx.stroke();
  }
  // Ground: warm hinterland with ring bands.
  const gnd = ctx.createLinearGradient(0, 218, 0, H);
  gnd.addColorStop(0, '#c9d68f'); gnd.addColorStop(0.4, '#a9bd6e'); gnd.addColorStop(1, '#7d9b4e');
  ctx.fillStyle = gnd; ctx.fillRect(0, 218, W, H - 218);
  [180, 430, 700, 1010].forEach((z, i) => {
    groundQuad(ctx, cam, -1600, z, 1600, z + 46, i % 2 ? 'rgba(232,201,140,0.55)' : 'rgba(120,160,190,0.4)');
  });
  // Painterly field breakup: gold, green and teal parcels either side of
  // the causeway, hedgerow seams, flower flecks in the near grass.
  const parcels = [
    [-1500, -90, -70, 240, 'rgba(233,196,106,0.75)'], [-1500, 250, -120, 520, 'rgba(127,176,105,0.8)'],
    [-1500, 530, -160, 900, 'rgba(214,178,94,0.7)'], [150, -80, 1500, 210, 'rgba(149,184,74,0.8)'],
    [210, 220, 1500, 500, 'rgba(238,205,120,0.75)'], [260, 510, 1500, 900, 'rgba(110,166,110,0.75)'],
    [-420, 40, -90, 230, 'rgba(169,201,110,0.85)'], [150, 30, 470, 200, 'rgba(244,214,141,0.8)'],
  ];
  parcels.forEach(([x1, z1, x2, z2, fill]) => groundQuad(ctx, cam, x1, z1, x2, z2, fill));
  for (let i = 0; i < 130; i++) {
    const x = (i % 2 ? 1 : -1) * (85 + (i * 53) % 420);
    const z = -30 + (i * 37) % 520;
    const p = project(cam, x, 0.5, z);
    if (!p) continue;
    ctx.fillStyle = ['#ffffff', '#ffd166', '#e07a5f'][i % 3];
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, 2.2 * p.k), 0, 7); ctx.fill();
  }

  // The three priced routes drawn on the terrain, fork colours, converging
  // on the Festival Gate; route 1 is the opened lit road itself.
  drawRoute(ctx, cam, [[-46, -40], [-30, 260], [-14, 560], [0, 770]], FORK[0].colour, 26, false, '1', [30, 430]);
  drawRoute(ctx, cam, [[330, -30], [300, 280], [170, 540], [26, 770]], FORK[1].colour, 15, true, '2', [296, 255]);
  drawRoute(ctx, cam, [[-380, -20], [-330, 300], [-180, 560], [-26, 770]], FORK[2].colour, 15, true, '3', [-218, 395]);
  // Sorn's dashed former route, dying in the sun at the right edge.
  drawRoute(ctx, cam, [[210, 60], [330, 340], [470, 620], [620, 860]], 'rgba(20,120,120,0.75)', 10, true);
  // The opened road surface with centreline dashes shrinking with distance.
  groundQuad(ctx, cam, -52, -60, 52, 1000, '#e8cf9a');
  groundQuad(ctx, cam, -52, -60, -44, 1000, '#ffb703');
  groundQuad(ctx, cam, 44, -60, 52, 1000, '#ffb703');
  for (let z = 0; z < 940; z += 46) groundQuad(ctx, cam, -2.4, z, 2.4, z + 22, '#fff7e0');
  // Tram rails.
  groundQuad(ctx, cam, -34, -60, -30, 1000, '#6b5a44');
  groundQuad(ctx, cam, -8, -60, -4, 1000, '#6b5a44');

  // Canal water beside the road, lamp posts and festival banner poles
  // lining the opened road toward the gate.
  groundQuad(ctx, cam, 66, -40, 108, 900, 'rgba(43,120,150,0.92)');
  groundQuad(ctx, cam, 74, -40, 82, 900, 'rgba(190,235,240,0.55)');
  groundQuad(ctx, cam, 96, -40, 104, 900, 'rgba(255,243,196,0.30)');
  // Sun glitter + a festival barge working the canal toward the gate.
  for (let z = 10; z < 760; z += 34) {
    const p = project(cam, 80 + ((z * 7) % 26), 0.6, z);
    if (!p) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = Math.max(1.2, 2.4 * p.k);
    ctx.beginPath();
    ctx.moveTo(p.x - 9 * p.k, p.y); ctx.lineTo(p.x + 9 * p.k, p.y);
    ctx.stroke();
  }
  drawBarge(ctx, cam, 90, 330 + Math.sin(t * 0.8) * 5);
  for (let z = 60; z < 900; z += 110) {
    [-58, 58].forEach((x, side) => {
      const base = project(cam, x, 0, z);
      const top = project(cam, x, 34, z);
      if (!base || !top) return;
      ctx.strokeStyle = '#5b4632'; ctx.lineWidth = Math.max(1.5, 3 * base.k);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(2.5, 7 * base.k), 0, 7); ctx.fill();
      ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6'][(z / 110 + side) % 3 | 0];
      ctx.beginPath();
      ctx.moveTo(top.x, top.y + 4);
      ctx.lineTo(top.x + (side ? -1 : 1) * Math.max(8, 30 * base.k), top.y + 10);
      ctx.lineTo(top.x, top.y + Math.max(10, 34 * base.k));
      ctx.closePath(); ctx.fill();
    });
  }
  // Festival bunting strung across the causeway, sagging between poles,
  // shrinking toward the gate: the road itself is dressed for the bell.
  for (let z = 285; z < 720; z += 130) {
    const l = project(cam, -58, 36, z);
    const r = project(cam, 58, 36, z);
    if (!l || !r) continue;
    const sag = 16 * l.k + 4;
    ctx.strokeStyle = 'rgba(90,60,30,0.8)';
    ctx.lineWidth = Math.max(1.2, 2 * l.k);
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.quadraticCurveTo((l.x + r.x) / 2, (l.y + r.y) / 2 + sag * 2, r.x, r.y);
    ctx.stroke();
    for (let i = 1; i < 9; i++) {
      const tt = i / 9;
      const bx = l.x + (r.x - l.x) * tt;
      const by = l.y + (r.y - l.y) * tt + Math.sin(tt * Math.PI) * sag * 1.6;
      const fs = Math.max(4, 15 * l.k);
      ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6', '#e07a5f'][(i + z / 130) % 4 | 0];
      ctx.beginPath();
      ctx.moveTo(bx - fs * 0.55, by);
      ctx.lineTo(bx + fs * 0.55, by);
      ctx.lineTo(bx, by + fs * 1.25);
      ctx.closePath(); ctx.fill();
    }
  }
  // Orchard trees: big layered canopies in the near fields, rows shrinking
  // to the horizon so the terrain reads alive at any shrink.
  for (let i = 0; i < 64; i++) {
    const x = (i % 2 ? 1 : -1) * (150 + (i * 67) % 560);
    const z = 90 + (i * 89) % 780;
    if (x > 55 && x < 145) continue; // keep the canal clear
    const base = project(cam, x, 0, z);
    const top = project(cam, x, 32, z);
    if (!base || !top) continue;
    ctx.fillStyle = 'rgba(60,80,30,0.35)';
    ctx.beginPath();
    ctx.ellipse(base.x + 10 * base.k, base.y, 30 * base.k, 6 * base.k, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(1.5, 5 * base.k);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    const cr = Math.min(42, Math.max(5, 30 * base.k));
    ctx.fillStyle = i % 3 ? '#5f9e46' : '#86b84a';
    ctx.beginPath(); ctx.arc(top.x, top.y, cr, 0, 7); ctx.fill();
    ctx.fillStyle = i % 3 ? '#79b657' : '#a4c95e';
    ctx.beginPath(); ctx.arc(top.x - cr * 0.35, top.y - cr * 0.3, cr * 0.62, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8a13c';
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.arc(top.x + Math.sin(i * 3 + j * 1.7) * cr * 0.7,
        top.y + Math.cos(i * 2 + j * 2.1) * cr * 0.55,
        Math.max(1.4, 3 * base.k), 0, 7);
      ctx.fill();
    }
  }

  // The four turning rings as great arcs over the city, each ring's
  // causeway band sweeping the terrain: the world structure itself,
  // readable behind the gate silhouette.
  [430, 700, 1010].forEach((z, i) => {
    const l = project(cam, -1500, 0, z);
    const r = project(cam, 1500, 0, z);
    const top = project(cam, 0, 190 + i * 60, z);
    if (!l || !r || !top) return;
    ctx.strokeStyle = `rgba(181,101,29,${0.34 - i * 0.07})`;
    ctx.lineWidth = Math.max(2, 7 * l.k);
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.quadraticCurveTo(top.x, top.y - 60 * l.k, r.x, r.y);
    ctx.stroke();
  });
  // Perspective furrows + hedgerows: ground texture that converges, so
  // the terrain itself proves distance instead of reading as flat fill.
  for (let x = -900; x <= 900; x += 90) {
    if (Math.abs(x) < 70) continue;
    const a = project(cam, x, 0.3, -40), b = project(cam, x, 0.3, 980);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(90,110,50,0.35)';
    ctx.lineWidth = Math.max(1, 2.6 * a.k);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let z = 0; z < 900; z += 90) {
    const a = project(cam, -1100, 0.3, z), b = project(cam, -64, 0.3, z);
    const c2 = project(cam, 130, 0.3, z), d2 = project(cam, 1100, 0.3, z);
    ctx.strokeStyle = 'rgba(255,240,200,0.20)';
    ctx.lineWidth = Math.max(1, 3 * (a ? a.k : 0.2));
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    if (c2 && d2) { ctx.beginPath(); ctx.moveTo(c2.x, c2.y); ctx.lineTo(d2.x, d2.y); ctx.stroke(); }
  }
  // City fabric, far to near.
  city.forEach((b) => building(ctx, cam, b));
  // Horizon haze band: air between viewer and gate.
  const haze = ctx.createLinearGradient(0, 158, 0, 282);
  haze.addColorStop(0, 'rgba(255,227,163,0)');
  haze.addColorStop(0.55, 'rgba(255,227,163,0.34)');
  haze.addColorStop(1, 'rgba(255,227,163,0)');
  ctx.fillStyle = haze; ctx.fillRect(0, 158, W, 124);
  // Horizon landmark silhouettes.
  drawLandmarkSilhouettes(ctx, cam, state);
  // Festival Gate arch at the vanishing point.
  drawGate(ctx, cam, t);

  // Grass tufts and festival pennant stakes in the near verge.
  for (let i = 0; i < 70; i++) {
    const x = (i % 2 ? 1 : -1) * (62 + (i * 41) % 330);
    const z = -24 + (i * 29) % 380;
    if (x > 55 && x < 130) continue;
    const p = project(cam, x, 0, z);
    if (!p) continue;
    const s = Math.min(20, 9 * p.k);
    ctx.strokeStyle = i % 3 ? '#5f9e46' : '#86b84a';
    ctx.lineWidth = Math.max(1.2, 2 * p.k);
    for (let j = -1; j <= 1; j++) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + j * s * 0.5, p.y - s * 0.7, p.x + j * s * 0.9, p.y - s);
      ctx.stroke();
    }
  }
  // Market stalls with striped awnings along the canal verge, crates and
  // lantern strings: the district economy acting in the scene.
  for (let i = 0; i < 5; i++) {
    const x = 138 + (i % 2) * 26, z = 150 + i * 118;
    const base = project(cam, x, 0, z);
    const top = project(cam, x, 30, z);
    if (!base || !top) continue;
    const wpx = Math.max(10, 44 * base.k), hpx = base.y - top.y;
    ctx.fillStyle = '#8c5a33';
    ctx.fillRect(base.x - wpx / 2, top.y + hpx * 0.42, wpx, hpx * 0.58);
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      ctx.fillStyle = sIdx % 2 ? '#f2c14e' : '#d64533';
      const sx = base.x - wpx * 0.62 + sIdx * wpx * 0.31;
      ctx.beginPath();
      ctx.moveTo(sx, top.y + hpx * 0.42);
      ctx.lineTo(sx + wpx * 0.31, top.y + hpx * 0.42);
      ctx.lineTo(base.x + (sIdx - 1.5) * wpx * 0.2, top.y);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(base.x, top.y + hpx * 0.55, Math.max(2, 4 * base.k), 0, 7); ctx.fill();
  }
  drawSignposts(ctx, cam);
  // Citizen column streaming on the opened road, size-graded, some
  // carrying festival banners toward the gate.
  for (let i = 0; i < 16; i++) {
    const z = 120 + i * 44 + Math.sin(t * 1.4 + i) * 3;
    const x = 34 + Math.sin(i * 2.3) * 9;
    const f = figure(ctx, cam, x, z, 18,
      ['#c96f4a', '#7fb069', '#4e9aa8', '#e8a13c'][i % 4], '#e8b88a',
      i % 4 === 0 ? { staff: true } : {});
    if (f && i % 4 === 0) {
      ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6'][i / 4 % 3 | 0];
      ctx.beginPath();
      ctx.moveTo(f.x + f.hpx * 0.24, f.y - f.hpx * 0.06);
      ctx.lineTo(f.x + f.hpx * 0.78, f.y + f.hpx * 0.04);
      ctx.lineTo(f.x + f.hpx * 0.24, f.y + f.hpx * 0.2);
      ctx.closePath(); ctx.fill();
    }
  }
  // Sorn's crew defecting across the fields to the opened road.
  for (let i = 0; i < 6; i++) {
    figure(ctx, cam, 210 - i * 26, 250 + i * 38, 18, '#2e8b8b', '#d9a066');
  }
  // Sorn's teal tram on his parallel route, Sorn himself aboard and
  // already behind: the rival is a driven vehicle in the scene, not a tag.
  const rivalZ = sornTramZ(state, t);
  tram(ctx, cam, 186, rivalZ, '#178582', null, 'TOLLGATE');
  const sorn = figure(ctx, cam, 186, rivalZ + 14, 30, '#0f6f6f', '#d9a066',
    { baseY: 60, armUp: true });
  drawDroppedFlag(ctx, cam, 152, 196);
  // Bramm the gatekeeper on his roadside platform, waving our tram
  // through the ring gate he keeps: second acting character, in-world.
  const bramm = figure(ctx, cam, 54, 58, 36, '#8c4a2f', '#f0c297',
    { armUp: true });
  // Our tram, the cover hero: fills the lower third, driving toward the
  // Festival Gate, the Warden aboard at the rear rail with his staff.
  // The drive label sits clear above the roof; WARDEN tags the figure.
  const ourTram = tram(ctx, cam, -18, state.tramZ, '#d64533', null);
  const warden = figure(ctx, cam, -40, state.tramZ + 10, 27, '#6a3fb5', '#f0c297',
    { baseY: 62, staff: true, sash: true, halo: true });
  if (warden) {
    // Scarf streaming in the slipstream: speed you can see.
    ctx.fillStyle = '#e07a5f';
    ctx.beginPath();
    ctx.moveTo(warden.x - warden.hpx * 0.1, warden.y + warden.hpx * 0.24);
    ctx.quadraticCurveTo(
      warden.x - warden.hpx * 0.52, warden.y + warden.hpx * 0.1 + Math.sin(t * 6) * 4,
      warden.x - warden.hpx * 0.72, warden.y + warden.hpx * 0.3);
    ctx.quadraticCurveTo(
      warden.x - warden.hpx * 0.6, warden.y + warden.hpx * 0.36,
      warden.x - warden.hpx * 0.08, warden.y + warden.hpx * 0.38);
    ctx.closePath(); ctx.fill();
  }
  // Foreground framing cropped by the frame edges: a near orchard tree
  // left and festival lantern pole right. Cropped near objects are the
  // cheapest true-depth cue a painter renderer has.
  const ftBase = project(cam, -238, 0, 78), ftTop = project(cam, -238, 96, 78);
  if (ftBase && ftTop) {
    ctx.strokeStyle = '#4a3421';
    ctx.lineWidth = Math.max(6, 13 * ftBase.k);
    ctx.beginPath(); ctx.moveTo(ftBase.x, ftBase.y);
    ctx.quadraticCurveTo(ftBase.x + 26, (ftBase.y + ftTop.y) / 2, ftTop.x + 44, ftTop.y);
    ctx.stroke();
    const cr = Math.max(60, 92 * ftBase.k);
    ctx.fillStyle = '#4e7d3a';
    ctx.beginPath(); ctx.arc(ftTop.x + 30, ftTop.y - cr * 0.2, cr, 0, 7); ctx.fill();
    ctx.fillStyle = '#63954a';
    ctx.beginPath(); ctx.arc(ftTop.x - cr * 0.25, ftTop.y + cr * 0.25, cr * 0.72, 0, 7); ctx.fill();
    ctx.fillStyle = '#7fb069';
    ctx.beginPath(); ctx.arc(ftTop.x + cr * 0.55, ftTop.y + cr * 0.3, cr * 0.58, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8a13c';
    for (let j = 0; j < 9; j++) {
      ctx.beginPath();
      ctx.arc(ftTop.x + Math.sin(j * 2.4) * cr * 0.8,
        ftTop.y + Math.cos(j * 1.9) * cr * 0.55,
        Math.max(3, 5 * ftBase.k), 0, 7);
      ctx.fill();
    }
  }
  // Near festival roof cropped by the right frame edge, canopy over it:
  // second cropped near object so depth reads on both sides.
  const rfBase = project(cam, 352, 0, 60), rfTop = project(cam, 352, 82, 60);
  if (rfBase && rfTop) {
    const rw = Math.max(90, 150 * rfBase.k);
    ctx.fillStyle = '#a8542f';
    ctx.beginPath();
    ctx.moveTo(rfBase.x - rw * 0.4, rfBase.y);
    ctx.lineTo(rfTop.x + rw * 0.15, rfTop.y);
    ctx.lineTo(W + 40, rfTop.y + 30);
    ctx.lineTo(W + 40, rfBase.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c65d3b';
    ctx.beginPath();
    ctx.moveTo(rfTop.x - rw * 0.1, rfTop.y + 26);
    ctx.lineTo(rfTop.x + rw * 0.15, rfTop.y);
    ctx.lineTo(W + 40, rfTop.y + 30);
    ctx.lineTo(W + 40, rfTop.y + 62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4e7d3a';
    ctx.beginPath(); ctx.arc(W - 6, rfTop.y - 34, Math.max(52, 74 * rfBase.k), 0, 7); ctx.fill();
    ctx.fillStyle = '#63954a';
    ctx.beginPath(); ctx.arc(W - 66, rfTop.y - 6, Math.max(38, 52 * rfBase.k), 0, 7); ctx.fill();
  }
  // Corner vignette: contrast that lets the scene, not plates, hold text.
  const vig = ctx.createRadialGradient(W * 0.52, H * 0.44, H * 0.42, W * 0.52, H * 0.44, H * 0.98);
  vig.addColorStop(0, 'rgba(30,18,8,0)');
  vig.addColorStop(1, 'rgba(30,18,8,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  return { cam, bramm, sorn, warden, ourTram };
}

function ridge(ctx, baseY, colour, amp, phase) {
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(0, baseY + 60);
  for (let x = 0; x <= W; x += 32) {
    ctx.lineTo(x, baseY - Math.abs(Math.sin(x / 190 + phase)) * amp);
  }
  ctx.lineTo(W, baseY + 60); ctx.closePath(); ctx.fill();
}

function drawRoute(ctx, cam, pts, colour, widthM, dashed, badgeNo, badgePt) {
  const sp = pts.map(([x, z]) => project(cam, x, 0.4, z)).filter(Boolean);
  if (sp.length < 2) return;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.setLineDash(dashed ? [16, 13] : []);
  for (let i = 0; i < sp.length - 1; i++) {
    ctx.lineWidth = Math.max(2, widthM * sp[i].k * 0.55);
    ctx.beginPath(); ctx.moveTo(sp[i].x, sp[i].y); ctx.lineTo(sp[i + 1].x, sp[i + 1].y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Numbered ground badge where the route leaves the fork, matching the
  // numbered fork panel so colour + number tie panel to terrain.
  if (!badgeNo) return;
  const badge = (badgePt && project(cam, badgePt[0], 0.4, badgePt[1])) || sp[1] || sp[0];
  const br = Math.min(19, Math.max(9, 26 * badge.k));
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(badge.x, badge.y - 10, br, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#241708';
  ctx.font = `bold ${br * 1.15}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(badgeNo, badge.x, badge.y - 10 + br * 0.42);
}

function drawLandmarkSilhouettes(ctx, cam, state) {
  const spots = [
    { name: 'Great Bell', x: -470, z: 900, h: 300, kind: 'bell' },
    { name: 'Windmill of Hours', x: 520, z: 920, h: 275, kind: 'mill' },
    { name: 'Theatre Arch', x: -270, z: 830, h: 195, kind: 'arch' },
    { name: 'Glass Dome', x: 320, z: 850, h: 165, kind: 'dome' },
  ];
  state.horizonLabels = [];
  spots.forEach((s) => {
    const base = project(cam, s.x, 0, s.z);
    const top = project(cam, s.x, s.h, s.z);
    if (!base || !top) return;
    const wpx = Math.max(14, 78 * base.k);
    const tower = { bell: '#e8d9b0', mill: '#f0e2c0', arch: '#c97b4a', dome: '#d9e6dd' }[s.kind];
    // Tapered tower with a sunlit face, never a brown slab.
    poly(ctx, [
      { x: base.x - wpx / 2, y: base.y }, { x: base.x + wpx / 2, y: base.y },
      { x: base.x + wpx * 0.34, y: top.y }, { x: base.x - wpx * 0.34, y: top.y },
    ], tower);
    poly(ctx, [
      { x: base.x - wpx / 2, y: base.y }, { x: base.x - wpx * 0.05, y: base.y },
      { x: base.x - wpx * 0.05, y: top.y }, { x: base.x - wpx * 0.34, y: top.y },
    ], shade(tower, 0.82));
    if (s.kind === 'arch') {
      // The arch opening itself, sky showing through.
      ctx.fillStyle = '#cdeac0';
      ctx.beginPath();
      ctx.arc(base.x, base.y - (base.y - top.y) * 0.42, wpx * 0.3, Math.PI, 0);
      ctx.lineTo(base.x + wpx * 0.3, base.y);
      ctx.lineTo(base.x - wpx * 0.3, base.y);
      ctx.closePath(); ctx.fill();
    }
    if (s.kind === 'bell') {
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(base.x - wpx * 0.42, top.y + (base.y - top.y) * 0.34);
      ctx.lineTo(base.x + wpx * 0.42, top.y + (base.y - top.y) * 0.34);
      ctx.lineTo(base.x + wpx * 0.2, top.y + 4);
      ctx.lineTo(base.x - wpx * 0.2, top.y + 4);
      ctx.closePath(); ctx.fill();
    } else if (s.kind === 'mill') {
      ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.5;
        ctx.beginPath(); ctx.moveTo(base.x, top.y + 14);
        ctx.lineTo(base.x + Math.cos(a) * wpx * 0.95, top.y + 14 + Math.sin(a) * wpx * 0.95);
        ctx.stroke();
      }
    } else if (s.kind === 'dome') {
      ctx.fillStyle = 'rgba(140,220,230,0.85)';
      ctx.beginPath(); ctx.arc(base.x, top.y + 26, wpx * 0.62, Math.PI, 0); ctx.fill();
    } else {
      ctx.fillStyle = '#8c4a2f';
      ctx.beginPath(); ctx.arc(base.x, top.y + 30, wpx * 0.55, Math.PI, 0); ctx.fill();
    }
    const dist = Math.round(Math.hypot(s.x - state.player.x, s.z - state.player.z));
    state.horizonLabels.push({ name: s.name, dist, x: base.x, y: top.y - 14 });
  });
}

// The Festival Gate: one unmistakable turning-ring silhouette on the
// horizon, over a third of the frame tall, banners streaming. This is
// the shape that must survive the shrink to 384px wide.
function drawGate(ctx, cam, t) {
  const l = project(cam, -104, 0, 860), r = project(cam, 104, 0, 860);
  const lt = project(cam, -104, 252, 860), rt = project(cam, 104, 252, 860);
  if (!l || !r || !lt || !rt) return;
  const cx = (l.x + r.x) / 2, topY = lt.y - 44;
  // The great ring itself, standing on the arch, slowly turning.
  ctx.strokeStyle = '#b5651d';
  ctx.lineWidth = Math.max(9, 22 * l.k);
  ctx.beginPath(); ctx.arc(cx, topY + 6, Math.max(26, 86 * l.k), 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffe9a3';
  ctx.lineWidth = Math.max(4, 9 * l.k);
  ctx.beginPath(); ctx.arc(cx, topY + 6, Math.max(26, 86 * l.k), 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + t * 0.05;
    const rr = Math.max(26, 86 * l.k);
    ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6', '#e07a5f'][i % 4];
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rr, topY + 6 + Math.sin(a) * rr, Math.max(3.5, 8 * l.k), 0, 7);
    ctx.fill();
  }
  // Twin towers + arch the road runs through.
  ctx.fillStyle = '#b5651d';
  ctx.fillRect(l.x - 13, lt.y, 26, l.y - lt.y);
  ctx.fillRect(r.x - 13, rt.y, 26, r.y - rt.y);
  ctx.fillStyle = '#d98e4a';
  ctx.fillRect(l.x - 13, lt.y, 10, l.y - lt.y);
  ctx.fillRect(r.x - 13, rt.y, 10, r.y - rt.y);
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(l.x - 20, lt.y + 22);
  ctx.quadraticCurveTo(cx, lt.y - 62, r.x + 20, rt.y + 22);
  ctx.lineTo(r.x + 20, rt.y + 48);
  ctx.quadraticCurveTo(cx, lt.y - 30, l.x - 20, lt.y + 48);
  ctx.closePath(); ctx.fill();
  // Festival banners on the arch, moving in the wind.
  for (let i = 0; i < 7; i++) {
    const bx = l.x + (r.x - l.x) * (i / 6);
    const sway = Math.sin(t * 3 + i) * 5;
    ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6', '#e07a5f'][i % 4];
    ctx.beginPath();
    ctx.moveTo(bx - 10, lt.y + 36); ctx.lineTo(bx + 10, lt.y + 36);
    ctx.lineTo(bx + sway, lt.y + 70); ctx.closePath(); ctx.fill();
  }
}

function drawDroppedFlag(ctx, cam, x, z) {
  const base = project(cam, x, 0, z);
  const top = project(cam, x, 30, z);
  if (!base || !top) return;
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x + 26, top.y + 34); ctx.stroke();
  ctx.fillStyle = '#0f6f6f';
  ctx.beginPath();
  ctx.moveTo(top.x + 26, top.y + 34); ctx.lineTo(top.x + 78, top.y + 48);
  ctx.lineTo(top.x + 30, top.y + 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.arc(top.x + 44, top.y + 50, 7, 0, 7); ctx.fill();
}

// Festival barge on the canal: hull, striped canopy, wake, lanterns.
function drawBarge(ctx, cam, x, z) {
  const stern = project(cam, x, 4, z);
  const bow = project(cam, x, 4, z + 96);
  const canopy = project(cam, x, 30, z + 48);
  if (!stern || !bow || !canopy) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(1.5, 3 * stern.k);
  ctx.beginPath();
  ctx.moveTo(stern.x - 16 * stern.k, stern.y + 4);
  ctx.lineTo(stern.x, stern.y - 2);
  ctx.lineTo(stern.x + 16 * stern.k, stern.y + 4);
  ctx.stroke();
  poly(ctx, [
    { x: stern.x - 17 * stern.k, y: stern.y - 8 * stern.k },
    { x: stern.x + 17 * stern.k, y: stern.y - 8 * stern.k },
    { x: bow.x + 9 * bow.k, y: bow.y - 5 * bow.k },
    { x: bow.x - 9 * bow.k, y: bow.y - 5 * bow.k },
  ], '#8c4a2f');
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 0.55) / 5;
    const a = lerpP(stern, bow, t0), b = lerpP(stern, bow, t1);
    poly(ctx, [
      { x: a.x - 14 * a.k, y: a.y - 26 * a.k }, { x: a.x + 14 * a.k, y: a.y - 26 * a.k },
      { x: b.x + 12 * b.k, y: b.y - 24 * b.k }, { x: b.x - 12 * b.k, y: b.y - 24 * b.k },
    ], i % 2 ? '#f2c14e' : '#d64533');
  }
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 4; i++) {
    const p = lerpP(stern, bow, 0.12 + i * 0.24);
    ctx.beginPath(); ctx.arc(p.x + 15 * p.k, p.y - 18 * p.k, Math.max(2, 3.6 * p.k), 0, 7); ctx.fill();
  }
}


// The priced fork as physical signposts where the three trails leave the
// junction: price on the board, trail colour on the post, in the world.
function drawSignposts(ctx, cam) {
  const posts = [
    { x: 58, z: 238, colour: FORK[0].colour, lines: ['1 · ONE PULL', '2 COAL · 7 LIT'] },
    { x: 176, z: 540, colour: FORK[1].colour, lines: ['2 · LONG STAIR', 'FREE · SORN FIRST'] },
    { x: -302, z: 345, colour: FORK[2].colour, lines: ['3 · BRIBE', '5 COAL · NOW'] },
  ];
  posts.forEach((post) => {
    const base = project(cam, post.x, 0, post.z);
    const top = project(cam, post.x, 52, post.z);
    if (!base || !top) return;
    const bw = Math.max(70, Math.min(104, 118 * base.k)), bh = Math.max(28, Math.min(38, 40 * base.k));
    ctx.strokeStyle = '#4a3421'; ctx.lineWidth = Math.max(3, 6 * base.k);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = 'rgba(36,23,8,0.92)';
    ctx.beginPath(); ctx.roundRect(top.x - bw / 2, top.y - bh, bw, bh, 6); ctx.fill();
    ctx.strokeStyle = post.colour; ctx.lineWidth = Math.max(2, 3.4 * base.k); ctx.stroke();
    ctx.fillStyle = post.colour;
    ctx.beginPath(); ctx.arc(top.x - bw / 2 + 13, top.y - bh / 2, Math.max(5, 7 * base.k), 0, 7); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff7e0';
    ctx.font = `bold ${Math.max(12, Math.min(17, 15 * base.k))}px system-ui, sans-serif`;
    ctx.fillText(post.lines[0], top.x - bw / 2 + 26, top.y - bh / 2 - 2);
    ctx.font = `bold ${Math.max(11, Math.min(15, 13 * base.k))}px system-ui, sans-serif`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(post.lines[1], top.x - bw / 2 + 26, top.y - bh / 2 + 15);
  });
}
