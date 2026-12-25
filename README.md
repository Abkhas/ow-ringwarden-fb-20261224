# RINGWARDEN

[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![make.fun rank](https://make.fun/badge/best-open-world-game-20261224-0000/Abkhas/ow-ringwarden-fb-20261224/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![make.fun reward](https://make.fun/badge/best-open-world-game-20261224-0000/Abkhas/ow-ringwarden-fb-20261224/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

A painterly vertical open-world browser game: a climbable bell-tower city
on 4 rotating rings, rooftops and ziplines above a sprawling horizon,
and a timed bell-cake delivery to race there before Sorn.
You are the Warden. One pull on the winch turns a ring, lights 7 districts,
reroutes 3 trams and takes 14 contracts off Sorn, the rival warden racing
you for Theatre Bend — and a turned ring never turns back before the bell.

Cross 11.3 km² on foot over rooftops, by toll-bridge, long stair,
zipline and the tram far below: 12 districts,
48 landmarks, 36 streets, 240 priced routes, 72 festival contracts.
Every fork prices its consequences — time, distance, which districts go
dark, and whether Sorn arrives first — before you commit.

## Play

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No network, no build step.

- WASD + mouse-drag look — walk the rings
- E — light a rooftop lantern / board the tram below
- 1 / 2 / 3 — priced crossings: toll-bridge, long stair, bribe zipline
- M — ring chart and route planner; G — end-of-day grade

## Layout

- `game/src/data.js` — district, landmark, street, route and contract tables
- `game/src/rings.js` — ring turns: the priced fork applied to live state
- `game/src/rival.js` — Sorn's gap, ledger and tram position
- `game/src/tasks.js` — the active festival contract and its progress
- `game/src/render3d.js` — the 3D world renderer
- `game/src/paint.js` — painterly brushwork and broken colour
- `game/src/highwarden.js` — vertical rooftop city, crossings, rival race
- `game/src/hud.js` — cover HUD, fork signs, chart, grade screen
- `game/src/main.js` — state, input and the game loop
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)

MIT licensed; see LICENSE.
