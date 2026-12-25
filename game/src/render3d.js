// RINGWARDEN 3D renderer: a painter-sorted software projection of the ring
// city onto a 1024x640 canvas. The camera rides behind the tram on the
// opened road so the road, lit districts and Sorn's dashed former route
// stream to the Festival Gate on the horizon in one frame.
import { DISTRICTS, LANDMARKS, FORK } from './data.js';

export const W = 1024, H = 640;

export function makeCamera(state) {
  return {
    x: state.cam.x, y: state.cam.y, z: state.cam.z,
    yaw: state.cam.yaw || 0, f: 640, cx: W / 2, cy: 296,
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

// One building: three shaded faces, lit windows when its district is lit.
function building(ctx, cam, b) {
  const { x, z, w, d, h, colour, lit } = b;
  const c = [
    project(cam, x - w / 2, 0, z - d / 2), project(cam, x + w / 2, 0, z - d / 2),
    project(cam, x + w / 2, 0, z + d / 2), project(cam, x - w / 2, 0, z + d / 2),
    project(cam, x - w / 2, h, z - d / 2), project(cam, x + w / 2, h, z - d / 2),
    project(cam, x + w / 2, h, z + d / 2), project(cam, x - w / 2, h, z + d / 2),
  ];
  if (c.some((p) => !p)) return;
  poly(ctx, [c[1], c[2], c[6], c[5]], shade(colour, lit ? 0.82 : 0.62));
  poly(ctx, [c[0], c[1], c[5], c[4]], shade(colour, lit ? 1.02 : 0.72));
  poly(ctx, [c[4], c[5], c[6], c[7]], shade(colour, lit ? 1.2 : 0.88));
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
  state.districts.forEach((d, di) => {
    const side = di % 2 === 0 ? -1 : 1;
    for (let i = 0; i < 26; i++) {
      const z = 190 + rnd() * 900;
      const spread = 170 + rnd() * 460 + d.ring * 60;
      const x = side * spread + (rnd() - 0.5) * 90;
      if (Math.abs(x) < 150) continue;
      boxes.push({
        x, z, w: 26 + rnd() * 44, d: 26 + rnd() * 40,
        h: 22 + rnd() * (d.ring === 0 ? 74 : 56),
        colour: d.hue, lit: d.lit,
      });
    }
  });
  // Hinterland orchards and canal houses beyond the rings.
  for (let i = 0; i < 60; i++) {
    const z = 500 + rnd() * 900;
    const x = (rnd() - 0.5) * 2200;
    if (Math.abs(x) < 120) continue;
    boxes.push({ x, z, w: 30 + rnd() * 50, d: 30, h: 18 + rnd() * 40, colour: '#a8c686', lit: true });
  }
  return boxes.sort((a, b) => b.z - a.z);
}

function figure(ctx, cam, x, z, height, cloak, skin, opts = {}) {
  const base = project(cam, x, 0, z);
  const top = project(cam, x, height, z);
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
  return { x: base.x, y: top.y, hpx, baseY: base.y };
}

// A tram: long body, roof, lit windows, wheels, pantograph, dust at speed.
function tram(ctx, cam, x, z, colour, label) {
  const L = 120, Wd = 34, Ht = 42;
  const c = [
    project(cam, x - Wd / 2, 6, z), project(cam, x + Wd / 2, 6, z),
    project(cam, x + Wd / 2, 6, z + L), project(cam, x - Wd / 2, 6, z + L),
    project(cam, x - Wd / 2, Ht, z), project(cam, x + Wd / 2, Ht, z),
    project(cam, x + Wd / 2, Ht, z + L), project(cam, x - Wd / 2, Ht, z + L),
  ];
  if (c.some((p) => !p)) return null;
  // dust
  ctx.fillStyle = 'rgba(240,220,180,0.32)';
  for (let i = 0; i < 7; i++) {
    const p = project(cam, x + (i - 3) * 7, 3 + i * 2, z - 12 - i * 11);
    if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, 5 + i * 3, 0, 7); ctx.fill(); }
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
  // wheels + pantograph
  ctx.fillStyle = '#2b2118';
  [0.15, 0.85].forEach((t) => {
    const p = lerpP(c[0], c[3], t);
    ctx.beginPath(); ctx.arc(p.x, p.y + 4, Math.min(11, Math.max(4, 13 * c[0].k)), 0, 7); ctx.fill();
  });
  ctx.strokeStyle = '#333'; ctx.lineWidth = 2.5;
  const roof = lerpP(c[4], c[7], 0.5);
  ctx.beginPath();
  ctx.moveTo(roof.x - 16, roof.y); ctx.lineTo(roof.x, roof.y - 26); ctx.lineTo(roof.x + 16, roof.y);
  ctx.stroke();
  if (label) {
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,20,10,0.75)';
    const mid = lerpP(c[4], c[7], 0.45);
    ctx.fillText(label, mid.x + 2, mid.y - 34);
    ctx.fillStyle = '#fff7e0';
    ctx.fillText(label, mid.x, mid.y - 36);
  }
  return c;
}

function lerpP(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: a.k }; }

export function drawWorld(ctx, state, city, t) {
  const cam = makeCamera(state);
  // Sky: golden hour, bright at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, 340);
  sky.addColorStop(0, '#7ec8e3'); sky.addColorStop(0.55, '#cdeac0');
  sky.addColorStop(0.85, '#ffe3a3'); sky.addColorStop(1, '#ffd166');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 340);
  // Sun + layered ridges.
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(820, 92, 44, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,196,0.35)';
  ctx.beginPath(); ctx.arc(820, 92, 74, 0, 7); ctx.fill();
  ridge(ctx, 252, '#9db8a4', 26, 3);
  ridge(ctx, 282, '#7fa383', 20, 7);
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
  const gnd = ctx.createLinearGradient(0, 296, 0, H);
  gnd.addColorStop(0, '#c9d68f'); gnd.addColorStop(0.4, '#a9bd6e'); gnd.addColorStop(1, '#7d9b4e');
  ctx.fillStyle = gnd; ctx.fillRect(0, 296, W, H - 296);
  [180, 430, 700, 1010].forEach((z, i) => {
    groundQuad(ctx, cam, -1600, z, 1600, z + 46, i % 2 ? 'rgba(232,201,140,0.55)' : 'rgba(120,160,190,0.4)');
  });

  // The three priced routes drawn on the terrain, fork colours, converging
  // on the Festival Gate; route 1 is the opened lit road itself.
  drawRoute(ctx, cam, [[-46, -40], [-30, 260], [-14, 620], [0, 980]], FORK[0].colour, 26, false);
  drawRoute(ctx, cam, [[330, -30], [300, 300], [170, 640], [26, 980]], FORK[1].colour, 13, true);
  drawRoute(ctx, cam, [[-380, -20], [-330, 320], [-180, 660], [-26, 980]], FORK[2].colour, 13, true);
  // Sorn's dashed former route, dying in the sun at the right edge.
  drawRoute(ctx, cam, [[210, 60], [330, 380], [470, 720], [620, 980]], 'rgba(20,120,120,0.75)', 10, true);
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
  groundQuad(ctx, cam, 66, -40, 92, 980, 'rgba(78,154,168,0.85)');
  groundQuad(ctx, cam, 72, -40, 78, 980, 'rgba(190,235,240,0.7)');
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
  // Orchard trees in the hinterland.
  for (let i = 0; i < 42; i++) {
    const x = (i % 2 ? 1 : -1) * (150 + (i * 67) % 520);
    const z = 160 + (i * 89) % 820;
    const base = project(cam, x, 0, z);
    const top = project(cam, x, 30, z);
    if (!base || !top) continue;
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(1.5, 4 * base.k);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = i % 3 ? '#6fae4e' : '#95b84a';
    ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(4, 26 * base.k), 0, 7); ctx.fill();
  }

  // City fabric, far to near.
  city.forEach((b) => building(ctx, cam, b));
  // Horizon landmark silhouettes.
  drawLandmarkSilhouettes(ctx, cam, state);
  // Festival Gate arch at the vanishing point.
  drawGate(ctx, cam, t);

  // Citizen column streaming on the opened road, size-graded.
  for (let i = 0; i < 16; i++) {
    const z = 30 + i * 52 + Math.sin(t * 1.4 + i) * 3;
    const x = 26 + Math.sin(i * 2.3) * 10;
    figure(ctx, cam, x, z, 17, ['#c96f4a', '#7fb069', '#4e9aa8', '#e8a13c'][i % 4], '#e8b88a');
  }
  // Sorn's crew defecting across to the opened road.
  for (let i = 0; i < 6; i++) {
    figure(ctx, cam, 150 - i * 22, 190 + i * 34, 17, '#2e8b8b', '#d9a066');
  }
  // Sorn's teal tram on his parallel route, racing the same gate.
  tram(ctx, cam, 128, 300 + Math.sin(t * 0.7) * 6, '#178582', 'SORN');
  // Our tram, large in the foreground, Bramm driving it toward the gate.
  const ourTram = tram(ctx, cam, -30, state.tramZ, '#d64533', 'BRAMM · THEATRE BEND 640 m');
  const bramm = figure(ctx, cam, -30, state.tramZ + 8, 21, '#8c4a2f', '#f0c297', { armUp: true });
  // Sorn himself, big beside his dropped teal flag.
  const sorn = figure(ctx, cam, 118, 128, 23, '#0f6f6f', '#d9a066', { armUp: true });
  drawDroppedFlag(ctx, cam, 96, 112);
  // The Warden large in the foreground at the winch he just pulled.
  const warden = figure(ctx, cam, state.player.x, state.player.z, 24, '#5b3a8c', '#f0c297', { staff: true });
  drawWinch(ctx, cam, state.player.x + 16, state.player.z + 4, t);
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

function drawRoute(ctx, cam, pts, colour, widthM, dashed) {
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
  // Numbered ground badge where the route leaves the fork.
  const badge = sp[1] || sp[0];
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.arc(badge.x, badge.y - 6, Math.min(15, Math.max(6, 22 * badge.k)), 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 3; ctx.stroke();
}

function drawLandmarkSilhouettes(ctx, cam, state) {
  const spots = [
    { name: 'Great Bell', x: -430, z: 1050, h: 230, kind: 'bell' },
    { name: 'Windmill of Hours', x: 470, z: 1080, h: 210, kind: 'mill' },
    { name: 'Theatre Arch', x: -240, z: 980, h: 150, kind: 'arch' },
    { name: 'Glass Dome', x: 285, z: 990, h: 130, kind: 'dome' },
  ];
  state.horizonLabels = [];
  spots.forEach((s) => {
    const base = project(cam, s.x, 0, s.z);
    const top = project(cam, s.x, s.h, s.z);
    if (!base || !top) return;
    const wpx = Math.max(14, 90 * base.k);
    ctx.fillStyle = '#7a5c3e';
    ctx.fillRect(base.x - wpx / 2, top.y, wpx, base.y - top.y);
    ctx.fillStyle = '#a9744f';
    ctx.fillRect(base.x - wpx / 2, top.y, wpx * 0.45, base.y - top.y);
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

function drawGate(ctx, cam, t) {
  const l = project(cam, -58, 0, 985), r = project(cam, 58, 0, 985);
  const lt = project(cam, -58, 150, 985), rt = project(cam, 58, 150, 985);
  if (!l || !r || !lt || !rt) return;
  ctx.fillStyle = '#b5651d';
  ctx.fillRect(l.x - 9, lt.y, 18, l.y - lt.y);
  ctx.fillRect(r.x - 9, rt.y, 18, r.y - rt.y);
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(l.x - 14, lt.y + 16);
  ctx.quadraticCurveTo((l.x + r.x) / 2, lt.y - 44, r.x + 14, rt.y + 16);
  ctx.lineTo(r.x + 14, rt.y + 34);
  ctx.quadraticCurveTo((l.x + r.x) / 2, lt.y - 22, l.x - 14, lt.y + 34);
  ctx.closePath(); ctx.fill();
  // Festival banners on the arch, moving in the wind.
  for (let i = 0; i < 7; i++) {
    const bx = l.x + (r.x - l.x) * (i / 6);
    const sway = Math.sin(t * 3 + i) * 4;
    ctx.fillStyle = ['#d64533', '#ffb703', '#2ec4b6', '#e07a5f'][i % 4];
    ctx.beginPath();
    ctx.moveTo(bx - 8, lt.y + 26); ctx.lineTo(bx + 8, lt.y + 26);
    ctx.lineTo(bx + sway, lt.y + 52); ctx.closePath(); ctx.fill();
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
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SORN', top.x + 44, top.y + 54);
}

function drawWinch(ctx, cam, x, z, t) {
  const base = project(cam, x, 0, z);
  const top = project(cam, x, 26, z);
  if (!base || !top) return;
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(base.x - 26, base.y); ctx.lineTo(top.x, top.y);
  ctx.lineTo(base.x + 26, base.y);
  ctx.moveTo(top.x, top.y); ctx.lineTo(top.x + 44, top.y + 18);
  ctx.stroke();
  ctx.strokeStyle = '#333'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(top.x, top.y + 8, 17, 0, 7); ctx.stroke();
  // The winch line runs from the drum up the road to the ring it turned.
  const far = project(cam, -30, 30, 620);
  if (far) {
    ctx.strokeStyle = 'rgba(40,30,20,0.85)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(top.x, top.y + 8); ctx.lineTo(far.x, far.y); ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('ONE PULL', top.x, top.y - 16);
}
