// RINGWARDEN ring turns: the priced fork applied to live state. One pull
// is the cascade — districts light, trams reroute, Sorn loses contracts —
// and a turned ring never turns back before the bell, so every choice is
// permanent for the rest of the day.
import { FORK } from './data.js';

export function forkOption(n) {
  return FORK.find((f) => f.n === n) || null;
}

// Applies fork option n to state, returns the message to show the player.
// Coal, district light, contract counts and the rival gap all move here,
// in one place, so cover, chart and grade can never disagree.
export function applyFork(state, n) {
  const option = forkOption(n);
  if (!option) return '';
  if (n === 1) {
    if (state.coal < 2) return 'ONE PULL needs 2 coal — run a contract first.';
    state.coal -= 2;
    let lit = 0;
    state.districts.forEach((d) => {
      if (!d.lit && lit < 7) { d.lit = true; lit++; }
    });
    // The cascade has a price: the ring's shadow darkens Cinder Steps.
    const darkened = state.districts.find((d) => d.lit && d.name === 'Cinder Steps');
    if (darkened && lit > 0) darkened.lit = false;
    state.contractsYou += 14;
    state.contractsSorn = Math.max(0, state.contractsSorn - 14);
    state.sornGap += 180;
    state.pulled = true;
    return 'ONE PULL: districts light, trams reroute, Sorn loses 14 contracts.';
  }
  if (n === 2) {
    state.sornGap -= 240;
    const d = state.districts.find((x) => x.lit);
    if (d) d.lit = false;
    return 'LONG STAIR: Sorn arrives first, a district goes dark.';
  }
  if (state.coal < 5) return 'BRIBE needs 5 coal — the gatekeeper shakes his head.';
  state.coal -= 5;
  return 'BRIBE: the tollgate opens now; Sorn keeps your deposit.';
}

// Minutes for the Theatre Bend run before and after the ring turn: the
// mutation the small row proves, read from one place.
export const MUTATION = { beforeMin: 13, afterMin: 4, place: 'Theatre Bend' };
