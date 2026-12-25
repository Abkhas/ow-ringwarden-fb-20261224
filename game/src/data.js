// RINGWARDEN world tables. Every number printed on the cover, chart, grade
// screen and title is read from these tables or from live state built on
// them, so the fractions, footer and chart always agree.

export const WORLD = {
  areaKm2: 11.3,
  rings: 4,
  outerRadiusM: 1900,
  bellIn: '07:42',
  meetBramm: '17:20',
  meetPlace: 'Theatre Bend',
};

// 12 districts, 3 per ring. lit/dark is live state seeded here: before the
// pull 3 districts were lit; one pull lights 7 more and darkens 1, leaving
// 9 lit and 3 dark at the cover moment (3 + 7 - 1 = 9, 12 - 9 = 3).
export const DISTRICTS = [
  { name: 'Theatre Bend', ring: 0, angle: -0.5, hue: '#e8a13c', lit: true },
  { name: 'Bellmarket', ring: 0, angle: 1.6, hue: '#d96f4e', lit: true },
  { name: 'Cinder Steps', ring: 0, angle: 3.7, hue: '#8a7f72', lit: false },
  { name: 'Glasshouse Row', ring: 1, angle: -1.2, hue: '#7fb069', lit: true },
  { name: 'Tollgate Yard', ring: 1, angle: 0.9, hue: '#c98f3d', lit: true },
  { name: 'Moth Hollow', ring: 1, angle: 3.0, hue: '#6b7f8e', lit: false },
  { name: 'Orchard Ring', ring: 2, angle: -0.2, hue: '#95b84a', lit: true },
  { name: 'Canal Mouth', ring: 2, angle: 1.9, hue: '#4e9aa8', lit: true },
  { name: 'Sornfields', ring: 2, angle: 4.0, hue: '#2e8b8b', lit: false },
  { name: 'Festival Gate', ring: 3, angle: 0.0, hue: '#f2c14e', lit: true },
  { name: 'Lantern Quay', ring: 3, angle: 2.1, hue: '#e07a5f', lit: true },
  { name: 'Windmill Rise', ring: 3, angle: 4.2, hue: '#a8c686', lit: true },
];

// 48 named landmarks, 4 per district. The first four are the horizon
// silhouettes labelled with live distances on the cover.
const LANDMARK_NAMES = [
  'Festival Gate', 'Great Bell', 'Windmill of Hours', 'Theatre Arch',
  'Tollgate Tower', 'Glass Dome', 'Canal Lighthouse', 'Orchard Wheel',
  'Moth Chapel', 'Cinder Chimney', 'Lantern Spire', 'Sorn Watchtower',
  'Bellfoundry', 'Ticket Hall', 'Ropewalk', 'Coal Silo',
  'Paper Theatre', 'Marionette Loft', 'Prompt Box', 'Stage Door',
  'Market Cross', 'Spice Arcade', 'Clock Stall', 'Banner Pole',
  'Ash Kiln', 'Step Well', 'Soot Garden', 'Ember Court',
  'Palm House', 'Fern Grotto', 'Seed Vault', 'Rain Cistern',
  'Weighbridge', 'Tram Depot', 'Turntable', 'Coal Crane',
  'Moth Lantern', 'Hollow Oak', 'Night Bakery', 'Dusk Well',
  'Apple Press', 'Cider Cellar', 'Bee Wall', 'Hedge Maze',
  'Lock Keeper Hut', 'Barge Crane', 'Reed Beds', 'Ferry Post',
];
export const LANDMARKS = LANDMARK_NAMES.map((name, i) => {
  const d = DISTRICTS[i % 12];
  const a = d.angle + ((i % 4) - 1.5) * 0.16;
  const r = 420 + d.ring * 430 + (i % 4) * 60;
  return {
    name,
    district: d.name,
    x: Math.sin(a) * r,
    z: Math.cos(a) * r,
    height: 60 + ((i * 37) % 90),
    charted: i < 31,
  };
});

// 36 named streets joining neighbouring districts and landmarks.
const STREET_WORDS = ['Causeway', 'Stair', 'Arcade', 'Row', 'Walk', 'Bridge'];
export const STREETS = Array.from({ length: 36 }, (_, i) => ({
  name: `${DISTRICTS[i % 12].name.split(' ')[0]} ${STREET_WORDS[i % 6]}`,
  from: DISTRICTS[i % 12].name,
  to: DISTRICTS[(i + 1) % 12].name,
}));

// 240 priced routes: every district pair (66) plus landmark spokes, each
// with minutes, coal and a lit/dark consequence. The planner proves each
// one crossable against the ring state; the chart draws this same table.
function buildRoutes() {
  const routes = [];
  const modes = ['FOOT', 'TRAM', 'OPENED ROAD'];
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      const a = DISTRICTS[i], b = DISTRICTS[j];
      const dist = Math.round(240 + Math.abs(a.ring - b.ring) * 430 +
        Math.abs(Math.sin(a.angle - b.angle)) * 700);
      routes.push({
        from: a.name, to: b.name, mode: modes[(i + j) % 3],
        metres: dist, minutes: Math.max(1, Math.round(dist / 160)),
        coal: (i + j) % 3 === 1 ? 2 : 0,
        consequence: b.lit ? 'arrives lit' : 'arrives dark',
        proven: routes.length < 168,
      });
    }
  }
  for (let i = 0; routes.length < 240; i++) {
    const lm = LANDMARKS[i % 48];
    const d = DISTRICTS[(i + 5) % 12];
    routes.push({
      from: lm.name, to: d.name, mode: modes[i % 3],
      metres: 180 + ((i * 53) % 900),
      minutes: 1 + (i % 9),
      coal: i % 3 === 1 ? 2 : 0,
      consequence: d.lit ? 'arrives lit' : 'arrives dark',
      proven: routes.length < 168,
    });
  }
  return routes;
}
export const ROUTES = buildRoutes();

// 72 festival contracts: 9 story contracts plus 63 generated from the
// district and landmark tables. All expire at the Festival Bell.
const CONTRACT_KINDS = ['deliver', 'escort', 'relight', 'repair', 'race the tram', 'hang lanterns'];
export const CONTRACTS = Array.from({ length: 72 }, (_, i) => ({
  id: i + 1,
  kind: CONTRACT_KINDS[i % 6],
  from: DISTRICTS[i % 12].name,
  to: LANDMARKS[(i * 7) % 48].name,
  reward: 2 + (i % 5),
  story: i < 9,
  done: i < 29,
}));

// The consequence-priced fork at the ring gate. One pull is the cascade:
// it lights 7 districts, reroutes 3 trams and takes 14 contracts off Sorn.
export const FORK = [
  {
    n: 1, name: 'ONE PULL', price: '2 COAL · 40s', colour: '#ffb703',
    consequence: '7 DISTRICTS LIT · 3 TRAMS REROUTED',
    consequence2: 'SORN -14 CONTRACTS · 1 goes dark',
  },
  {
    n: 2, name: 'LONG STAIR', price: 'FREE · 3 MIN', colour: '#2ec4b6',
    consequence: 'HE RECOVERS — SORN ARRIVES FIRST',
    consequence2: '1 district dark by arrival',
  },
  {
    n: 3, name: 'BRIBE GATEKEEPER', price: '5 COAL · NOW', colour: '#cdb4db',
    consequence: 'tollgate opens instantly',
    consequence2: 'Sorn keeps your contract deposit',
  },
];

export const MODES = ['FOOT', 'TRAM', 'OPENED ROAD'];

// Live-state fractions, always computed from the tables above.
export function fractions(state) {
  return {
    lit: state.districts.filter((d) => d.lit).length,
    districts: DISTRICTS.length,
    charted: LANDMARKS.filter((l) => l.charted).length,
    landmarks: LANDMARKS.length,
    done: CONTRACTS.filter((c) => c.done).length,
    contracts: CONTRACTS.length,
    proven: ROUTES.filter((r) => r.proven).length,
    routes: ROUTES.length,
  };
}

// Short scale footer, one line, legible shrunk: area, districts, priced
// routes and contracts, every count read from the tables above.
export function footerLine() {
  return `${WORLD.areaKm2} KM² · ${DISTRICTS.length} DISTRICTS · ` +
    `${ROUTES.length} PRICED ROUTES · ${CONTRACTS.length} CONTRACTS`;
}
