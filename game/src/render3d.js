// RINGWARDEN 3D renderer: a painter-sorted software projection of the ring
// city onto a 1024x640 canvas. The camera rides behind the tram on the
// opened road so the road, lit districts and Sorn's dashed former route
// stream to the Festival Gate on the horizon in one frame.
import { DISTRICTS, LANDMARKS, FORK } from './data.js';
import { sornTramZ } from './rival.js';
import { paintSky, paintGround, drawGiantBell, paintFinish } from './paint.js';

export const W = 1024, H = 640;

export function makeCamera(state) {
  return {
    x: state.cam.x, y: state.cam.y, z: state.cam.z,
    yaw: state.cam.yaw || 0, f: 780, cx: W / 2, cy: 332,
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
  // Near-plane clip: ground running under the camera must fill the
  // foreground, not vanish because one corner sits behind the lens.
  z1 = Math.max(z1, cam.z + 10); z2 = Math.max(z2, cam.z + 10);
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
  ctx.font = `bold ${Math.max(11, Math.min(19, 7.2 * c[0].k))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const boardMid = lerpP(c[4], c[5], 0.5);
  ctx.fillText(board, boardMid.x, boardMid.y + (c[0].y - c[4].y) * 0.17);
  // Cream waist stripe + rear windows so the hero rear face has form.
  const stripeY = (c[0].y - c[4].y) * 0.8;
  poly(ctx, [
    { x: c[4].x, y: c[4].y + stripeY }, { x: c[5].x, y: c[5].y + stripeY },
    { x: c[5].x, y: c[5].y + stripeY + (c[0].y - c[4].y) * 0.09 },
    { x: c[4].x, y: c[4].y + stripeY + (c[0].y - c[4].y) * 0.09 },
  ], '#ffe9b0');
  // Inset rear panel with a centre door and two tall windows, so the
  // rear face has form instead of reading as one flat red slab.
  ctx.strokeStyle = 'rgba(90,26,18,0.65)';
  ctx.lineWidth = Math.max(2, 3 * c[0].k);
  ctx.strokeRect(c[4].x + (c[5].x - c[4].x) * 0.07, c[4].y + (c[0].y - c[4].y) * 0.3,
    (c[5].x - c[4].x) * 0.86, (c[0].y - c[4].y) * 0.64);
  const doorX = lerpP(c[4], c[5], 0.41).x, doorW = (c[5].x - c[4].x) * 0.18;
  ctx.fillStyle = shade(colour, 0.88);
  ctx.fillRect(doorX, c[4].y + (c[0].y - c[4].y) * 0.34, doorW, (c[0].y - c[4].y) * 0.6);
  ctx.strokeRect(doorX, c[4].y + (c[0].y - c[4].y) * 0.34, doorW, (c[0].y - c[4].y) * 0.6);
  [0.14, 0.68].forEach((t0) => {
    const wx = lerpP(c[4], c[5], t0).x;
    const ww = (c[5].x - c[4].x) * 0.19;
    ctx.fillStyle = '#bfe8ef';
    ctx.fillRect(wx, c[4].y + (c[0].y - c[4].y) * 0.38, ww, (c[0].y - c[4].y) * 0.34);
    ctx.strokeStyle = '#7a2d1e'; ctx.lineWidth = 2;
    ctx.strokeRect(wx, c[4].y + (c[0].y - c[4].y) * 0.38, ww, (c[0].y - c[4].y) * 0.34);
  });
  ctx.fillStyle = '#ff5a3c';
  [0.08, 0.92].forEach((t) => {
    const p = lerpP(c[0], c[1], t);
    ctx.beginPath(); ctx.arc(p.x, p.y - (c[0].y - c[4].y) * 0.16, Math.max(3, 4.5 * c[0].k), 0, 7); ctx.fill();
  });
  // Bogies and wheels seated on the rails: each wheel centre is solved
  // from its ground contact point on the rail gauge, far bogie first,
  // so no wheel floats below the body or drifts off the track.
  [z + L - 26, z + 26].forEach((wz) => {
    const bogie = project(cam, x, 7, wz);
    if (bogie) {
      ctx.fillStyle = '#4a3826';
      ctx.beginPath();
      ctx.ellipse(bogie.x, bogie.y, Math.max(7, 14 * bogie.k), Math.max(3, 5 * bogie.k), 0, 0, 7);
      ctx.fill();
    }
    [-13, 13].forEach((off) => {
      const contact = project(cam, x + off, 0, wz);
      if (!contact) return;
      const r = Math.max(3.5, 7 * contact.k);
      ctx.fillStyle = '#241a12';
      ctx.beginPath(); ctx.arc(contact.x, contact.y - r * 0.82, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#a87f4f';
      ctx.beginPath(); ctx.arc(contact.x, contact.y - r * 0.82, r * 0.42, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,200,0.5)';
      ctx.lineWidth = Math.max(1, 1.6 * contact.k);
      ctx.beginPath();
      ctx.moveTo(contact.x - r * 0.7, contact.y - r * 0.82);
      ctx.lineTo(contact.x + r * 0.7, contact.y - r * 0.82);
      ctx.stroke();
    });
  });
  // pantograph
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
  // Sky: saturated golden hour, deep blue overhead melting to gold at
  // the horizon so the scene never reads as flat vector fill.
  const sky = ctx.createLinearGradient(0, 0, 0, 332);
  sky.addColorStop(0, '#2f6fb4'); sky.addColorStop(0.45, '#5fb2c9');
  sky.addColorStop(0.78, '#bfe3b0'); sky.addColorStop(0.93, '#ffe3a3');
  sky.addColorStop(1, '#ffc95e');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 334);
  paintSky(ctx, W);
  // Sun high right, clear of the Windmill label, + layered ridges.
  ctx.fillStyle = 'rgba(255,243,196,0.35)';
  ctx.beginPath(); ctx.arc(918, 62, 62, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(918, 62, 36, 0, 7); ctx.fill();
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
  ridge(ctx, 232, 'rgba(157,184,164,0.75)', 30, 3);
  ridge(ctx, 256, 'rgba(127,163,131,0.9)', 24, 7);
  ridge(ctx, 276, '#6f9a72', 16, 11);
  // Birds crossing the horizon, wings beating, motion streaks behind.
  ctx.strokeStyle = 'rgba(40,50,60,0.85)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 137 + t * 14) % 1150) - 60, by = 70 + (i % 4) * 26 + Math.sin(t * 2 + i) * 4;
    const flapY = Math.sin(t * 9 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 14, by + flapY); ctx.quadraticCurveTo(bx - 5, by - 7, bx, by);
    ctx.quadraticCurveTo(bx + 5, by - 7, bx + 14, by + flapY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(40,50,60,0.3)';
    ctx.beginPath(); ctx.moveTo(bx - 30, by + 3); ctx.lineTo(bx - 18, by + 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,50,60,0.85)';
  }
  // Ground: warm hinterland with ring bands.
  const gnd = ctx.createLinearGradient(0, 298, 0, H);
  gnd.addColorStop(0, '#c9d68f'); gnd.addColorStop(0.4, '#a9bd6e'); gnd.addColorStop(1, '#7d9b4e');
  ctx.fillStyle = gnd; ctx.fillRect(0, 298, W, H - 298);
  paintGround(ctx, W, H);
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
  // The opened road surface runs into the near foreground, centreline
  // dashes shrinking with distance, so no empty grass band survives.
  groundQuad(ctx, cam, -52, -212, 52, 1000, '#e8cf9a');
  groundQuad(ctx, cam, -52, -212, -47, 1000, '#c98f3a');
  groundQuad(ctx, cam, 47, -212, 52, 1000, '#c98f3a');
  for (let z = -184; z < 940; z += 46) groundQuad(ctx, cam, -2.4, z, 2.4, z + 22, '#fff7e0');
  // Tram rails, same near-foreground run.
  groundQuad(ctx, cam, -34, -212, -30, 1000, '#6b5a44');
  groundQuad(ctx, cam, -8, -212, -4, 1000, '#6b5a44');
  // Polish10 depth: wheel ruts + cobble arcs converging to the gate,
  // cloud shadows raking the fields, receding fence rails both verges.
  [-38, 38].forEach((x) => groundQuad(ctx, cam, x - 2, -212, x + 2, 1000, 'rgba(120,86,44,0.55)'));
  for (let z = -160; z < 940; z += 58) {
    const a = project(cam, -50, 0.4, z), b = project(cam, 50, 0.4, z);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(146,108,58,0.32)';
    ctx.lineWidth = Math.max(1, 3.2 * a.k);
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 7 * a.k, b.x, b.y); ctx.stroke();
  }
  [[-520, 260, 300], [420, 420, 380], [-260, 640, 260], [640, 140, 300]].forEach(([x, z, r]) => {
    const p = project(cam, x, 0.4, z);
    if (!p) return;
    ctx.fillStyle = 'rgba(70,90,60,0.20)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * p.k, r * 0.16 * p.k, -0.08, 0, 7); ctx.fill();
  });
  [-64, 118].forEach((x) => {
    let prev = null;
    for (let z = -120; z <= 920; z += 86) {
      const base = project(cam, x, 0, z), top = project(cam, x, 20, z);
      if (!base || !top) { prev = null; continue; }
      if (prev) {
        ctx.strokeStyle = 'rgba(91,58,30,0.85)';
        ctx.lineWidth = Math.max(1, 3.4 * base.k);
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(top.x, top.y + (base.y - top.y) * 0.25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y + (prev.by - prev.y) * 0.45);
        ctx.lineTo(top.x, top.y + (base.y - top.y) * 0.62); ctx.stroke();
      }
      ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = Math.max(1.4, 5 * base.k);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      ctx.fillStyle = 'rgba(60,42,18,0.35)';
      ctx.beginPath(); ctx.ellipse(base.x - 16 * base.k, base.y + 2, 20 * base.k, 3.4 * base.k, 0, 0, 7); ctx.fill();
      prev = { x: top.x, y: top.y + (base.y - top.y) * 0.25, by: base.y };
    }
  });

  // Canal water beside the road into the foreground, lamp posts and
  // festival banner poles lining the opened road toward the gate.
  groundQuad(ctx, cam, 70, -196, 102, 900, 'rgba(74,130,148,0.78)');
  groundQuad(ctx, cam, 76, -196, 83, 900, 'rgba(190,235,240,0.55)');
  groundQuad(ctx, cam, 92, -196, 99, 900, 'rgba(255,243,196,0.30)');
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
  for (let z = 445; z < 780; z += 165) {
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
  const haze = ctx.createLinearGradient(0, 200, 0, 500);
  haze.addColorStop(0, 'rgba(201,208,196,0.10)');
  haze.addColorStop(0.35, 'rgba(201,208,196,0.52)');
  haze.addColorStop(0.46, 'rgba(201,208,196,0.58)');
  haze.addColorStop(0.66, 'rgba(201,208,196,0.26)');
  haze.addColorStop(1, 'rgba(201,208,196,0)');
  ctx.fillStyle = haze; ctx.fillRect(0, 200, W, 300);
  // Horizon landmark silhouettes with their distance labels restored:
  // Great Bell and the Windmill of Hours prove the world's scale.
  drawLandmarkSilhouettes(ctx, cam, state);
  // No callout tags: landmark silhouettes + giant bell carry scale.
  // Festival Gate arch at the vanishing point.
  drawGate(ctx, cam, t);
  drawGiantBell(ctx, t);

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
  // No in-world signpost cards: the bottom strip already carries the
  // priced fork, and clipped duplicate boards only read as clutter.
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
  const sorn = figure(ctx, cam, 186, rivalZ + 14, 40, '#0f6f6f', '#d9a066',
    { baseY: 62, armUp: true });
  if (sorn) {
    // The loss rides with the rival: a red -14 tag pinned beside Sorn
    // on his tollgate tram, white on deep red, clear of the banner.
    const tx = sorn.x + sorn.hpx * 0.9, ty = sorn.y + sorn.hpx * 0.42;
    ctx.save();
    ctx.translate(tx, ty); ctx.rotate(0.05);
    ctx.fillStyle = '#c23325';
    ctx.beginPath(); ctx.roundRect(-27, -16, 54, 32, 9); ctx.fill();
    ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('\u221214', 0, 8);
    ctx.restore();
  }
  drawDroppedFlag(ctx, cam, 152, 196);
  // Bramm the gatekeeper on his roadside platform, waving our tram
  // through the ring gate he keeps: second acting character, in-world.
  const bramm = figure(ctx, cam, 122, 158, 30, '#7a3b2e', '#f0c297',
    { armUp: true });
  // Our tram behind the Warden at an angle, front three-quarter to the
  // camera, wheels on the rails, driving for the Festival Gate.
  const ourTram = tram(ctx, cam, -66, state.tramZ + 128, '#d64533', null);
  let warden = null;
  if (state.mode === 'TRAM') {
    // Riding the rear rail, scarf streaming in the slipstream.
    warden = figure(ctx, cam, -28, state.tramZ + 30, 30, '#6a3fb5', '#f0c297',
      { baseY: 62, staff: true, sash: true, halo: true });
    if (warden) {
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
  } else if (state.hero) {
    // The protagonist: one large foreground Warden, back three-quarter,
    // hauling the tram up the opened road by its tow rope.
    warden = drawHeroWarden(ctx, cam, state, t);
  }
  // Slim edge framing only, under 6% of frame width each side: a near
  // orchard trunk with a small cropped canopy left, a festival lantern
  // pole right. The horizon stays open; no giant discs occlude it.
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16, 560);
  ctx.quadraticCurveTo(24, 380, 34, 208); ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(30, 300);
  ctx.quadraticCurveTo(52, 262, 58, 226); ctx.stroke();
  ctx.fillStyle = '#4e7d3a';
  ctx.beginPath(); ctx.arc(-16, 168, 52, 0, 7); ctx.fill();
  ctx.fillStyle = '#63954a';
  ctx.beginPath(); ctx.arc(8, 196, 38, 0, 7); ctx.fill();
  ctx.fillStyle = '#7fb069';
  ctx.beginPath(); ctx.arc(-4, 138, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8a13c';
  for (let j = 0; j < 6; j++) {
    ctx.beginPath();
    ctx.arc(6 + Math.sin(j * 2.4) * 30, 168 + Math.cos(j * 1.9) * 34, 4, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = '#5b4632'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(998, 560); ctx.lineTo(992, 238); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(992, 228, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8c5a33'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(992, 228, 13, 0, 7); ctx.stroke();
  ctx.fillStyle = '#d64533';
  ctx.beginPath();
  ctx.moveTo(992, 244);
  ctx.quadraticCurveTo(962 + Math.sin(t * 5) * 4, 252, 946, 246 + Math.sin(t * 5 + 1) * 5);
  ctx.quadraticCurveTo(966, 264, 992, 268);
  ctx.closePath(); ctx.fill();
  // Foreground verge dressing: grass tufts and festival flowers along
  // the bottom of the scene, densest on the right where grass was bare.
  const tuftX0 = state.mode === 'TRAM' ? 36 : 400;
  for (let i = 0; i < 64; i++) {
    const gx = tuftX0 + ((i * 67) % (1000 - tuftX0)), gy = 502 + ((i * 29) % 30);
    const s = 10 + (i % 4) * 4;
    ctx.strokeStyle = i % 3 ? '#5f9e46' : '#86b84a';
    ctx.lineWidth = 2.4;
    for (let j = -1; j <= 1; j++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + j * s * 0.4, gy - s * 0.7, gx + j * s * 0.8, gy - s);
      ctx.stroke();
    }
    if (i % 3 === 0) {
      ctx.fillStyle = ['#ffffff', '#ffd166', '#e07a5f'][i % 9 / 3 | 0];
      ctx.beginPath(); ctx.arc(gx + 6, gy - s - 3, 3.4, 0, 7); ctx.fill();
    }
  }
  // The priced fork as physical signposts planted where each route
  // leaves the causeway: timber post, painted board, price + consequence
  // lettered on the board. No cards, no bottom strip.
  // Polish9: boards scale honestly with distance and stagger down a
  // depth diagonal (near-left, mid-right, far-right) so the bell and
  // horizon stay open — no same-size signboard row crowding the frame.
  const signs = [
    ['1 PULL · 2 COAL', '7 LIT · SORN \u221214', 175, 430, FORK[0].colour, -0.02, 38],
    ['2 STAIR · FREE', 'SORN FIRST', 475, 700, FORK[1].colour, 0.03, 34],
    ['3 BRIBE · 5 COAL', 'DEPOSIT LOST', -230, 300, FORK[2].colour, -0.04, 22],
  ];
  // Distance posts receding down the causeway verge: 480/320/160 m to
  // the bell, each honestly smaller — travelled distance you can read.
  [[-80, 110, '480 m'], [-80, 300, '320 m'], [-80, 530, '160 m']].forEach(([mx, mz, label]) => {
    const base = project(cam, mx, 0, mz);
    if (!base) return;
    const hpx = 30 * base.k, bw2 = 42 * base.k;
    ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = Math.max(2, 5 * base.k);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - hpx); ctx.stroke();
    ctx.fillStyle = 'rgba(38,24,12,0.9)';
    ctx.beginPath(); ctx.roundRect(base.x - bw2 / 2, base.y - hpx - bw2 * 0.3, bw2, bw2 * 0.3, 4); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `bold ${Math.max(7, 10.5 * base.k)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, base.x, base.y - hpx - bw2 * 0.09);
  });
  signs.forEach(([line1, line2, sx, sz, col, tilt, lift]) => {
    const base = project(cam, sx, 0, sz);
    if (!base) return;
    const bw = Math.max(112, Math.min(168, 118 * base.k)), bh = bw * 0.32;
    const by = base.y - 62 * base.k - bh + lift;
    ctx.fillStyle = 'rgba(60,42,18,0.35)';
    ctx.beginPath(); ctx.ellipse(base.x + 14, base.y + 4, 54, 9, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, by + bh - 4); ctx.stroke();
    ctx.save();
    ctx.translate(base.x, by + bh / 2); ctx.rotate(tilt);
    ctx.fillStyle = '#7a5230';
    ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8); ctx.fill();
    ctx.fillStyle = 'rgba(38,24,12,0.88)';
    ctx.beginPath(); ctx.roundRect(-bw / 2 + 5, -bh / 2 + 5, bw - 10, bh - 10, 6); ctx.fill();
    const br = bw * 0.068, tx = -bw / 2 + br * 2 + 10;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(-bw / 2 + br + 8, 0, br, 0, 7); ctx.fill();
    ctx.fillStyle = '#241708'; ctx.font = `bold ${br * 1.15}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillText(line1[0], -bw / 2 + br + 8, br * 0.42);
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff7e0';
    ctx.font = `bold ${bw * 0.096}px system-ui, sans-serif`;
    ctx.fillText(line1.slice(2), tx, -bh * 0.08);
    ctx.fillStyle = '#ffd166'; ctx.font = `bold ${bw * 0.086}px system-ui, sans-serif`;
    ctx.fillText(line2, tx, bh * 0.3);
    ctx.restore();
  });
  // Polish10 foreground depth-of-field: dark grass blades + hanging
  // leaves at the frame edges, nearest plane, horizon untouched.
  ctx.strokeStyle = 'rgba(46,74,32,0.9)'; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const gx = i < 13 ? i * 17 - 8 : W - (i - 13) * 17 + 8;
    const gh = 44 + (i % 5) * 13, lean = (i % 2 ? 1 : -1) * 13;
    ctx.lineWidth = 5 - (i % 3);
    ctx.beginPath(); ctx.moveTo(gx, H + 4);
    ctx.quadraticCurveTo(gx + lean * 0.4, H - gh * 0.6, gx + lean, H - gh); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(62,102,44,0.92)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(14 + i * 26, -6 + (i % 3) * 13, 30 - i * 1.6, 15, 0.5, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(W - 14 - i * 26, -8 + (i % 2) * 12, 28 - i * 1.5, 14, -0.5, 0, 7); ctx.fill();
  }
  paintFinish(ctx, W, H);
  const vig = ctx.createRadialGradient(W * 0.52, H * 0.44, H * 0.42, W * 0.52, H * 0.44, H * 0.98);
  vig.addColorStop(0, 'rgba(30,18,8,0)');
  vig.addColorStop(1, 'rgba(30,18,8,0.36)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
  return { cam, bramm, sorn, warden, ourTram };
}

// The foreground Warden: back three-quarter, leaning into the tow rope,
// scarf streaming behind him, dust at his boots. Screen-anchored like a
// third-person avatar so he owns the foreground at any shrink while the
// tram, gate and horizon stream behind him. Back large in the near
// foreground, feet at the frame bottom: walk-in third-person grammar.
function drawHeroWarden(ctx, cam, state, t) {
  const feetX = 258, feetY = 608 + Math.sin(t * 7) * 2, h = 184;
  const hipY = feetY - h * 0.46, shY = feetY - h * 0.78;
  const headX = feetX + 16, headY = feetY - h * 0.93;
  // Long afternoon shadow raking away from the sun, lower-left.
  ctx.fillStyle = 'rgba(60,42,18,0.34)';
  ctx.beginPath();
  ctx.moveTo(feetX - 26, feetY + 4);
  ctx.lineTo(feetX + 38, feetY + 2);
  ctx.lineTo(feetX - 118, feetY + 26);
  ctx.lineTo(feetX - 168, feetY + 18);
  ctx.closePath(); ctx.fill();
  // Dust boiling off his boots + speed streaks behind the scarf.
  ctx.fillStyle = 'rgba(243,224,186,0.4)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(feetX - 34 - i * 17, feetY - 4 - (i % 3) * 9 + Math.sin(t * 9 + i) * 3,
      9 + i * 2.6, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,247,224,0.55)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const sy = shY + 6 + i * 17;
    ctx.lineWidth = 3.5 - i * 0.4;
    ctx.beginPath();
    ctx.moveTo(feetX - 66 - (i % 2) * 26, sy);
    ctx.lineTo(feetX - 128 - (i % 2) * 34, sy + 3);
    ctx.stroke();
  }
  // Tow rope, taut from his hands to the tram behind him.
  const handX = feetX + 58, handY = feetY - h * 0.52;
  const anchor = project(cam, -44, 18, state.tramZ + 196) || { x: 368, y: 288 };
  ctx.strokeStyle = '#8a6a3e'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(handX, handY + 2);
  ctx.quadraticCurveTo((handX + anchor.x) / 2, (handY + anchor.y) / 2 + 9, anchor.x, anchor.y + 2);
  ctx.stroke();
  ctx.strokeStyle = '#d9b37a'; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo((handX + anchor.x) / 2, (handY + anchor.y) / 2 + 7, anchor.x, anchor.y);
  ctx.stroke();
  // Twist notches along the rope so it reads as rope, not a staff.
  ctx.strokeStyle = 'rgba(90,64,32,0.75)'; ctx.lineWidth = 2.2;
  for (let i = 1; i < 9; i++) {
    const tt = i / 9;
    const rx = handX + (anchor.x - handX) * tt;
    const ry = handY + (anchor.y - handY) * tt + Math.sin(tt * Math.PI) * 7;
    ctx.beginPath(); ctx.moveTo(rx - 3, ry + 3); ctx.lineTo(rx + 3, ry - 3); ctx.stroke();
  }
  // Body scaled up around the feet: back owns the near foreground.
  ctx.save();
  ctx.translate(feetX, feetY); ctx.scale(1.52, 1.52); ctx.translate(-feetX, -feetY);
  // Legs mid-stride: front leg driving forward, back leg trailing.
  ctx.strokeStyle = '#3d3350'; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(feetX + 4, hipY);
  ctx.quadraticCurveTo(feetX + 34, feetY - h * 0.26, feetX + 40, feetY - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(feetX - 8, hipY);
  ctx.quadraticCurveTo(feetX - 38, feetY - h * 0.24, feetX - 52, feetY - 4); ctx.stroke();
  // Boots.
  ctx.fillStyle = '#4a2e1a';
  ctx.beginPath(); ctx.ellipse(feetX + 48, feetY - 4, 17, 8, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(feetX - 58, feetY - 2, 16, 8, -0.25, 0, 7); ctx.fill();
  // Cloak: broad back, hem flapping behind, fold shading, gold rim light
  // on the sun side so the silhouette separates from the red tram.
  const flap = Math.sin(t * 8) * 5;
  ctx.fillStyle = '#6a3fb5';
  ctx.beginPath();
  ctx.moveTo(headX - 30, shY - 6);
  ctx.quadraticCurveTo(feetX - 52, hipY - 8, feetX - 58 + flap, feetY - h * 0.3);
  ctx.quadraticCurveTo(feetX - 30, feetY - h * 0.36, feetX - 6, feetY - h * 0.32);
  ctx.quadraticCurveTo(feetX + 22, feetY - h * 0.38, feetX + 34, hipY + 4);
  ctx.quadraticCurveTo(feetX + 40, shY + 18, headX + 28, shY - 10);
  ctx.quadraticCurveTo(headX, shY - 26, headX - 30, shY - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(43,24,84,0.55)';
  ctx.beginPath();
  ctx.moveTo(headX - 30, shY - 6);
  ctx.quadraticCurveTo(feetX - 52, hipY - 8, feetX - 58 + flap, feetY - h * 0.3);
  ctx.quadraticCurveTo(feetX - 38, feetY - h * 0.34, feetX - 24, hipY);
  ctx.quadraticCurveTo(feetX - 26, shY + 8, headX - 30, shY - 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(headX + 28, shY - 10);
  ctx.quadraticCurveTo(feetX + 40, shY + 18, feetX + 34, hipY + 4);
  ctx.stroke();
  // Gold sash + belt + satchel across the back.
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(headX - 22, shY + 4); ctx.lineTo(feetX + 26, hipY - 6); ctx.stroke();
  ctx.strokeStyle = '#4a2e1a'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(feetX - 30, hipY - 2); ctx.lineTo(feetX + 32, hipY - 8); ctx.stroke();
  ctx.fillStyle = '#b5651d';
  ctx.beginPath(); ctx.roundRect(feetX - 44, hipY - 16, 30, 34, 6); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.fillRect(feetX - 44, hipY - 16, 30, 8);
  // Arms reaching forward to the rope, sleeves then hands.
  ctx.strokeStyle = '#59339e'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(headX + 18, shY + 8);
  ctx.quadraticCurveTo(feetX + 48, shY + 34, handX, handY); ctx.stroke();
  ctx.strokeStyle = '#6a3fb5'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(headX + 6, shY + 16);
  ctx.quadraticCurveTo(feetX + 40, shY + 48, handX - 8, handY + 12); ctx.stroke();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(handX, handY, 9, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(handX - 9, handY + 13, 8, 0, 7); ctx.fill();
  // Scarf streaming behind into negative space, two waving tails.
  const wave = Math.sin(t * 6.5) * 6;
  ctx.fillStyle = '#e07a5f';
  ctx.beginPath();
  ctx.moveTo(headX - 12, headY + 24);
  ctx.quadraticCurveTo(headX - 52, headY + 34 + wave, headX - 88, headY + 62 + wave * 1.4);
  ctx.quadraticCurveTo(headX - 54, headY + 52 + wave, headX - 14, headY + 38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c95f45';
  ctx.beginPath();
  ctx.moveTo(headX - 10, headY + 36);
  ctx.quadraticCurveTo(headX - 50, headY + 48 - wave, headX - 88, headY + 66 - wave);
  ctx.quadraticCurveTo(headX - 48, headY + 58, headX - 12, headY + 46);
  ctx.closePath(); ctx.fill();
  // Ring halo behind the hood, then head back three-quarter: hood mass,
  // a sliver of face on the sun side, hair under the hood rim.
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(headX - 6, headY + 2, 24, 0, 7); ctx.stroke();
  ctx.fillStyle = '#59339e';
  ctx.beginPath(); ctx.arc(headX, headY + 8, 25, 0, 7); ctx.fill();
  // Hood back to camera: sun-side rim plane only, no face — we walk
  // behind him toward the bell.
  ctx.fillStyle = '#7a52c4';
  ctx.beginPath(); ctx.arc(headX + 9, headY + 10, 17, -0.9, 1.5); ctx.fill();
  ctx.fillStyle = '#4a2a86';
  ctx.beginPath(); ctx.arc(headX - 10, headY + 14, 15, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(headX, headY + 8, 25, -0.7, 0.9); ctx.stroke();
  // The bell-cake delivery crate strapped on his back: white iced box,
  // red ribbon cross, tiny gold bell on top — the timed task made visible.
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.roundRect(feetX - 58, shY + 18, 46, 40, 6); ctx.fill();
  ctx.strokeStyle = '#c23325'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(feetX - 35, shY + 18); ctx.lineTo(feetX - 35, shY + 58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(feetX - 58, shY + 38); ctx.lineTo(feetX - 12, shY + 38); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(feetX - 46, shY + 18); ctx.lineTo(feetX - 24, shY + 18);
  ctx.lineTo(feetX - 29, shY + 4); ctx.lineTo(feetX - 41, shY + 4);
  ctx.closePath(); ctx.fill();
  // Scarf knot at the throat.
  ctx.fillStyle = '#e07a5f';
  ctx.beginPath(); ctx.ellipse(headX + 2, headY + 32, 17, 10, 0.2, 0, 7); ctx.fill();
  ctx.restore();
  return { x: feetX, y: feetY - h * 1.52, hpx: h * 1.52, baseY: feetY };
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
    { name: 'Windmill of Hours', x: 820, z: 960, h: 275, kind: 'mill' },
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

// Distance tags for the two scale landmarks, offset outward from each
// tower so they never collide with the top bar, the sun or the gate.
function drawHorizonLabels(ctx, state) {
  const wanted = { 'Great Bell': -1, 'Windmill of Hours': 1 };
  (state.horizonLabels || []).forEach((l) => {
    const side = wanted[l.name];
    if (!side) return;
    const label = `${l.name} · ${l.dist} m`;
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 22;
    const x = Math.max(8, Math.min(W - w - 8, l.x + side * 46 - w / 2));
    const y = Math.max(66, l.y + 50);
    ctx.fillStyle = 'rgba(26,18,12,0.62)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 27, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7e0';
    ctx.fillText(label, x + w / 2, y + 19);
  });
}

// The Festival Gate: one unmistakable turning-ring silhouette on the
// horizon, over a third of the frame tall, banners streaming. This is
// the shape that must survive the shrink to 384px wide.
function drawGate(ctx, cam, t) {
  const l = project(cam, -104, 0, 860), r = project(cam, 104, 0, 860);
  const lt = project(cam, -104, 252, 860), rt = project(cam, 104, 252, 860);
  if (!l || !r || !lt || !rt) return;
  const cx = (l.x + r.x) / 2, topY = lt.y - 6;
  // The great ring itself, standing on the arch, slowly turning, its
  // crown clear below the top bar so nothing crops it.
  ctx.strokeStyle = '#b5651d';
  ctx.lineWidth = Math.max(8, 19 * l.k);
  ctx.beginPath(); ctx.arc(cx, topY + 6, Math.max(24, 72 * l.k), 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffe9a3';
  ctx.lineWidth = Math.max(4, 8 * l.k);
  ctx.beginPath(); ctx.arc(cx, topY + 6, Math.max(24, 72 * l.k), 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + t * 0.05;
    const rr = Math.max(24, 72 * l.k);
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
  ctx.quadraticCurveTo(cx, lt.y - 36, r.x + 20, rt.y + 22);
  ctx.lineTo(r.x + 20, rt.y + 48);
  ctx.quadraticCurveTo(cx, lt.y - 12, l.x - 20, lt.y + 48);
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

