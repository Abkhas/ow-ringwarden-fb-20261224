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

export function contractProgress() {
  return {
    done: CONTRACTS.filter((c) => c.done).length,
    total: CONTRACTS.length,
  };
}
