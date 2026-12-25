// RINGWARDEN rival: Sorn, the toll-tram driver racing the same ring to
// the Festival Vault. His gap, contract count and race record are live
// state; every surface that prints them reads them through here.

export function gapLabel(state) {
  const gap = state.sornGap;
  if (gap > 0) return `YOU +${gap} m AHEAD OF SORN`;
  if (gap < 0) return `SORN ${-gap} m AHEAD OF YOU`;
  return 'DEAD LEVEL WITH SORN';
}

export function ledgerLabel(state) {
  return `You ${state.contractsYou} · Sorn ${state.contractsSorn}`;
}

export function raceLabel(state) {
  return `Race vs Sorn: ${state.raceW}W-${state.raceL}L`;
}

// Sorn's tram position on his parallel route: he advances while the
// player idles on foot and falls back after a ring pull reroutes him.
export function sornTramZ(state, t) {
  const base = state.pulled ? 196 : 300;
  return base + Math.sin(t * 0.7) * 6;
}
