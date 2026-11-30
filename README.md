# Emberwood — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/luckilyonetoo-spec/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/luckilyonetoo-spec/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original 2D survival game for the make.fun bounty "Make the best survival game"
(best-survival-game-20261130-2200). It plays offline in a desktop browser from
static files, with keyboard and mouse, and it is entirely hand-made: no
library, no copied art, no network request.

## The game

You are the last soul in Emberwood, a pine clearing at the edge of the wild.
By day you gather wood, stone and berries; before dark you build a campfire,
a shelter and fences. When night falls the wolves come out of the treeline —
the firelight is the only safe ground, and the cold bites anyone caught away
from it. Live through 3 nights and the dawn is yours.

- **Gather** — chop pines for wood, mine rocks for stone, pick berries for food.
- **Build** — campfire (3 wood, 2 stone) holds the wolves at bay and heals;
  shelter (5 wood) keeps you warm; fences (2 wood) block the wolves.
- **Survive** — health, hunger and cold all matter; eat berries, stay near the
  fire, and drive wolves off with the axe.
- **Day and night** — a 2-minute day: morning, golden dusk, then a dark night
  lit only by your fire and lantern, with drifting leaves by day and fireflies
  by night.

## Controls

WASD / Arrows — move · E — gather · Space / Click — chop & fight · 1 — campfire ·
2 — shelter · 3 — fence · Q — eat a berry · P — pause

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

`?shot=day|night|craft|dawn` stages a screenshot scene; `?seed=N` re-seeds the
world. The hand-in program is `main.ts` (Node 22): it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`.

## Structure

- `game/index.html` — the page and canvas
- `game/src/config.js` — every tuning number
- `game/src/world.js` — the world: state, gathering, building, wolves, day/night
- `game/src/render.js` — all art, lighting and the HUD, drawn on canvas
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — the loop, camera and screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sound effects (WebAudio, no audio files)
- `game/src/random.js` — the seeded random source
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
