// RINGWARDEN main loop: state, keyboard/mouse input, the priced fork, tram
// riding, chart and grade views. Screenshot states (?shot=cover|chart|tram|
// grade) freeze the same live state the player reaches in play, at 30-50%
// progress: 9 of 12 districts lit after the pull, Sorn down 14 contracts.
import { DISTRICTS } from './data.js';
import { W, H, buildCity, drawWorld } from './render3d.js';
import { drawCoverHud, drawChart, drawGrade, drawTramHud, drawMutationHud } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function newState() {
  return {
    districts: DISTRICTS.map((d) => ({ ...d })),
    player: { x: 16, z: -6 },
    cam: { x: -86, y: 58, z: -190, yaw: -0.16 },
    tramZ: 68,
    coal: 14,
    oil: 62,
    contractsYou: 45,
    contractsSorn: 13,
    sornGap: 180,
    raceW: 3,
    raceL: 1,
    mode: 'FOOT',
    view: 'world',
    pulled: true,
    horizonLabels: [],
    message: '',
  };
}

const state = newState();
const city = buildCity(state);
const keys = new Set();
let dragging = false, lastX = 0;

const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'chart') state.view = 'chart';
if (shot === 'grade') state.view = 'grade';
if (shot === 'tram') {
  state.mode = 'TRAM'; state.tramZ = 40;
  state.player = { x: -8, z: 52 };
}

addEventListener('keydown', (e) => {
  keys.add(e.key.toLowerCase());
  if (e.key === 'm' || e.key === 'M') state.view = state.view === 'chart' ? 'world' : 'chart';
  if (e.key === 'g' || e.key === 'G') state.view = state.view === 'grade' ? 'world' : 'grade';
  if (e.key === 'e' || e.key === 'E') boardOrTalk();
  if (['1', '2', '3'].includes(e.key)) chooseFork(Number(e.key));
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  state.cam.yaw = Math.max(-0.6, Math.min(0.6, state.cam.yaw + (e.clientX - lastX) * 0.002));
  lastX = e.clientX;
});

// E boards the tram (or steps off); near Bramm it opens his dialogue line.
function boardOrTalk() {
  if (state.mode === 'TRAM') {
    state.mode = 'FOOT';
    state.message = 'You step off at the ring bridge.';
  } else if (Math.abs(state.player.z - state.tramZ) < 90) {
    state.mode = 'TRAM';
    state.message = 'Bramm: "Theatre Bend, 640 m. Hold the rail, Warden."';
  } else {
    state.message = 'Bramm waves the tram in and rings the bell.';
  }
}

// The priced fork, applied for real: coal, districts, contracts and the
// Sorn gap all move, and a turned ring never turns back before the bell.
function chooseFork(n) {
  if (n === 1 && state.coal >= 2) {
    state.coal -= 2;
    let lit = 0;
    state.districts.forEach((d) => { if (!d.lit && lit < 7) { d.lit = true; lit++; } });
    const darkened = state.districts.find((d) => d.lit && d.name === 'Cinder Steps');
    if (darkened && lit > 0) darkened.lit = false;
    state.contractsYou += 14;
    state.contractsSorn = Math.max(0, state.contractsSorn - 14);
    state.sornGap += 180;
    state.message = 'ONE PULL: districts light, trams reroute, Sorn loses 14 contracts.';
  } else if (n === 2) {
    state.sornGap -= 240;
    const d = state.districts.find((x) => x.lit);
    if (d) d.lit = false;
    state.message = 'LONG STAIR: Sorn arrives first, a district goes dark.';
  } else if (n === 3 && state.coal >= 5) {
    state.coal -= 5;
    state.message = 'BRIBE: the tollgate opens now; Sorn keeps your deposit.';
  }
}

function step(dt) {
  const speed = state.mode === 'TRAM' ? 90 : 42;
  if (keys.has('w')) {
    if (state.mode === 'TRAM') state.tramZ += speed * dt;
    else state.player.z += speed * dt;
  }
  if (keys.has('s')) {
    if (state.mode === 'TRAM') state.tramZ -= speed * dt;
    else state.player.z -= speed * dt;
  }
  if (keys.has('a')) state.player.x -= speed * dt;
  if (keys.has('d')) state.player.x += speed * dt;
  state.player.x = Math.max(-420, Math.min(420, state.player.x));
  state.player.z = Math.max(-40, Math.min(940, state.player.z));
  state.tramZ = Math.max(-20, Math.min(860, state.tramZ));
  if (!shot) {
    // The camera rides behind the action, framing the distance.
    const focusZ = state.mode === 'TRAM' ? state.tramZ : state.player.z;
    state.cam.z += ((focusZ - 124) - state.cam.z) * Math.min(1, dt * 2);
    state.cam.x += ((state.player.x * 0.4 - 6) - state.cam.x) * Math.min(1, dt * 2);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  const t = shot ? 12.5 : now / 1000;
  if (state.view === 'chart') drawChart(ctx, state);
  else if (state.view === 'grade') drawGrade(ctx, state);
  else {
    drawWorld(ctx, state, city, t);
    if (shot === 'mutation') drawMutationHud(ctx, state);
    else if (state.mode === 'TRAM' && shot === 'tram') drawTramHud(ctx, state);
    else drawCoverHud(ctx, state);
    if (state.message) {
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(26,18,12,0.85)';
      const w = ctx.measureText(state.message).width + 36;
      ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 548, w, 36, 10); ctx.fill();
      ctx.fillStyle = '#fff7e0';
      ctx.fillText(state.message, W / 2, 573);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
