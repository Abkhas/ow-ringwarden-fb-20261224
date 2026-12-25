// RINGWARDEN contracts: the 72 festival tasks from data.js, surfaced as
// the active contract the player is carrying and the completion count the
// grade screen prints. All expire at the Festival Bell.
import { CONTRACTS } from './data.js';

export function activeContract(state) {
  const done = CONTRACTS.filter((c) => c.done).length;
  const next = CONTRACTS[done % CONTRACTS.length];
  return {
    ...next,
    label: `Contract: ${next.kind} at ${next.to} — ${next.reward} coal, expires at the bell`,
  };
}

// Discovery: walking or driving within sight of an uncharted landmark
// charts it, so noticing the world is rewarded with completion.
export function chartNearby(state, landmarks) {
  for (const lm of landmarks) {
    if (lm.charted) continue;
    const d = Math.hypot(lm.x - state.player.x, lm.z - state.player.z);
    if (d < 260) {
      lm.charted = true;
      return `Charted ${lm.name} — ${landmarks.filter((l) => l.charted).length}/${landmarks.length} landmarks.`;
    }
  }
  return '';
}

export function contractProgress() {
  return {
    done: CONTRACTS.filter((c) => c.done).length,
    total: CONTRACTS.length,
  };
}
