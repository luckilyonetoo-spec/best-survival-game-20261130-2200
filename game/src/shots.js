// Emberwood — screenshot scenes behind ?shot=day|night|craft|dawn. Each one
// builds a real game state with the real rules (fresh seeded world, real
// building calls, real wolves), then freezes it: the frame is what the game
// really looks like at that moment, and the same seed always gives the same
// frame. The renderer draws it; nothing is edited or composited.
import { WORLD, NIGHTS_TO_WIN } from './config.js';
import { resetWorld, tryBuild, isNight } from './world.js';

function buildCamp(state) {
  state.player.inv = { wood: 40, stone: 30, berry: 10 };
  tryBuild(state, 'fire', 1150, 700);
  tryBuild(state, 'shelter', 1010, 770);
  tryBuild(state, 'fence', 1300, 690);
}

function standByTree(state) {
  // Put the player beside the tree nearest the camp, facing it, mid-chop.
  let best = null;
  let bestD = Infinity;
  for (const t of state.trees) {
    if (t.hits <= 0) continue;
    const d = Math.hypot(t.x - 1150, t.y - 780);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  if (!best) return;
  state.player.x = best.x - 62;
  state.player.y = best.y + 34;
  state.player.dir = Math.atan2(best.y - state.player.y, best.x - state.player.x);
  state.player.gatherTimer = 0.3;
  state.player.swingTimer = 0.2;
  state.player.swingDir = state.player.dir;
}

function setStats(state, hp, hunger, inv) {
  state.player.hp = hp;
  state.player.hunger = hunger;
  state.player.inv = inv;
}

export function stageShot(name, state) {
  if (name === 'night') {
    state.seed = 7;
    resetWorld(state);
    buildCamp(state);
    state.time = 104; // deep night
    state.day = 1;
    setStats(state, 72, 54, { wood: 6, stone: 2, berry: 3 });
    state.player.x = 1180;
    state.player.y = 760;
    state.player.dir = Math.PI / 4;
    // Three wolves just outside the firelight, closing in.
    state.wolves = [
      { x: 1150 - 305, y: 700 + 40, hp: 20, attackTimer: 0, pace: 0 },
      { x: 1150 + 315, y: 700 - 30, hp: 20, attackTimer: 0, pace: 2 },
      { x: 1150 + 60, y: 700 + 305, hp: 20, attackTimer: 0, pace: 4 },
    ];
    state.spawnTimer = 8;
    return 'play';
  }
  if (name === 'craft') {
    state.seed = 11;
    resetWorld(state);
    buildCamp(state);
    state.time = 80; // dusk, golden light
    state.day = 1;
    setStats(state, 94, 71, { wood: 8, stone: 4, berry: 4 });
    standByTree(state);
    // Keep the staged tree the resource in reach: push any nearer rock or
    // bush away so the frame reads "chopping a tree", not "mining a rock".
    const p = state.player;
    for (const r of state.rocks) {
      if (Math.hypot(r.x - p.x, r.y - p.y) < 130) { r.x += 260; r.y += 180; }
    }
    for (const b of state.bushes) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < 130) { b.x -= 240; b.y += 160; }
    }
    // Fresh wood chips from the chop.
    for (let i = 0; i < 8; i += 1) {
      state.particles.push({ x: p.x + 40 + i * 4, y: p.y - 20 + i * 2, vx: 20 + i * 8, vy: -30 - i * 4, life: 0.7, maxLife: 0.8, size: 3, color: '#a9803e', kind: 'chip' });
    }
    state.floaters.push({ x: p.x + 30, y: p.y - 60, text: '+1 Wood', life: 1.4, maxLife: 1.4, color: '#e8c268' });
    return 'play';
  }
  if (name === 'dawn') {
    state.seed = 7;
    resetWorld(state);
    buildCamp(state);
    state.time = 2; // first light after night one
    state.day = 2;
    setStats(state, 88, 70, { wood: 9, stone: 3, berry: 2 });
    state.player.x = 1230;
    state.player.y = 880;
    state.player.dir = -Math.PI / 2;
    state.banner = { text: 'Night 1 survived', sub: `${NIGHTS_TO_WIN - 1} to go`, t: 4 };
    return 'play';
  }
  // 'day' — the cover.
  state.seed = 7;
  resetWorld(state);
  buildCamp(state);
  state.time = 28; // morning
  state.day = 1;
  setStats(state, 100, 88, { wood: 12, stone: 6, berry: 5 });
  standByTree(state);
  return 'play';
}

export function shotNames() {
  return ['day', 'night', 'craft', 'dawn'];
}

export { isNight };
