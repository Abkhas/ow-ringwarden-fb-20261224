// RINGWARDEN main loop: state, keyboard/mouse input, the priced fork, tram
// riding, chart and grade views. Screenshot states (?shot=cover|chart|tram|
// grade) freeze the same live state the player reaches in play, at 30-50%
// progress: 9 of 12 districts lit after the pull, Sorn down 14 contracts.
import { DISTRICTS, LANDMARKS } from './data.js';
import { applyFork } from './rings.js';
import { chartNearby } from './tasks.js';
import { W, H, buildCity } from './render3d.js';
import { drawHighWorld } from './highwarden.js';
import { drawCoverHud, drawChart, drawGrade, drawTraversalHud, drawMutationHud } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function newState() {
  return {
    districts: DISTRICTS.map((d) => ({ ...d })),
    player: { x: -18, z: 8 },
    // Chase camera offset to the canal side and low, so the tram shows
    // its front three-quarter, the Warden owns the foreground and the
    // horizon landmarks stay in frame over his shoulder.
    cam: { x: 14, y: 58, z: -272, yaw: 0.0 },
    tramZ: 30,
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
    bellSec: 462,
    arrivedBend: false,
    horizonLabels: [],
    message: '',
    lanterns: 31,
    crossing: 0,
  };
}

const state = newState();
const city = buildCity(state);
const keys = new Set();
let dragging = false, lastX = 0;

const shot = new URLSearchParams(location.search).get('shot');
// The foreground Warden hauls the tram in the world view; the mutation
// proof keeps its junction inset clear and the tram proof rides aboard.
state.hero = true;
if (shot === 'chart') state.view = 'chart';
if (shot === 'grade') state.view = 'grade';
if (shot === 'tram') { state.mode = 'ZIPLINE'; state.crossing = 3; }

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
  if (state.lanterns < 48 && state.mode === 'FOOT') {
    state.lanterns += 1;
    state.message = `Lantern lit on the roof — ${state.lanterns}/48 found.`;
    return;
  }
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

// The priced fork, applied for real in rings.js: coal, districts,
// contracts and the Sorn gap all move, permanently.
function chooseFork(n) {
  state.message = applyFork(state, n);
  state.crossing = n;
  state.mode = n === 1 ? 'BRIDGE' : n === 2 ? 'STAIR' : 'ZIPLINE';
}

function step(dt) {
  if (!shot && state.view === 'world') {
    // The festival bell counts down in play; at zero the day is graded.
    state.bellSec = Math.max(0, state.bellSec - dt);
    if (state.bellSec === 0) state.view = 'grade';
  }
  const speed = state.mode === 'TRAM' ? 90 : state.mode === 'ZIPLINE' ? 120 : 42;
  if (['BRIDGE', 'STAIR', 'ZIPLINE'].includes(state.mode)) {
    state.player.z += speed * dt;
    if (state.player.z > 640) { state.mode = 'FOOT'; state.message = 'Bell tower roof reached — deliver the bell-cake.'; }
  }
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
  if (!state.arrivedBend && state.tramZ >= 640) {
    // Driving the opened road home: Theatre Bend pays out, Sorn is beaten
    // to the bend his rerouted tram can no longer reach first.
    state.arrivedBend = true;
    state.coal += 4;
    state.contractsYou += 1;
    state.raceW += 1;
    state.message = 'THEATRE BEND — contract paid +4 coal. You beat Sorn to the bend.';
  }
  if (!shot) {
    const found = chartNearby(state, LANDMARKS);
    if (found) state.message = found;
  }
  if (state.mode === 'TRAM') {
    // The Warden rides the rear rail: player position tracks the tram.
    state.player.x = -42;
    state.player.z = state.tramZ + 8;
  }
  if (!shot) {
    // Chase camera offset to the canal side, so the tram rides lower-left
    // and the road, gate and rival stay in frame while driving.
    const focusZ = state.mode === 'TRAM' ? state.tramZ : state.player.z;
    state.cam.z += ((focusZ - 225) - state.cam.z) * Math.min(1, dt * 2);
    state.cam.x += ((state.player.x + 26) - state.cam.x) * Math.min(1, dt * 2);
    state.cam.y += (58 - state.cam.y) * Math.min(1, dt * 2);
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
    const variant = shot === 'mutation' ? 'mutation'
      : (shot === 'tram' || state.mode === 'ZIPLINE') ? 'zipline' : 'cover';
    drawHighWorld(ctx, state, t, variant);
    if (shot === 'mutation') drawMutationHud(ctx, state);
    else if (variant === 'zipline') drawTraversalHud(ctx, state);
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
