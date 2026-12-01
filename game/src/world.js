// Emberwood — the world: one clearing in a pinewood, and everything that lives
// in it. Pure state and rules; no canvas, no sound. The renderer draws this,
// the screenshot stager builds it, and the loop steps it.
import {
  WORLD,
  DAY_LENGTH,
  DAY_END,
  DUSK_END,
  NIGHTS_TO_WIN,
  PLAYER,
  WOLF,
  FIRE,
  SHELTER,
  FENCE,
  HUNGER_DRAIN,
  COLD_DRAIN,
  FIRE_HEAL,
  STARVE_DRAIN,
  EAT_HUNGER,
  EAT_HEAL,
  daylight,
} from './config.js';
import { mulberry32, range, int } from './random.js';

export function isNight(state) {
  return state.time >= DUSK_END;
}

export function isDusk(state) {
  return state.time >= DAY_END && state.time < DUSK_END;
}

export function lightLevel(state) {
  return daylight(state.time);
}

export function createWorld(seed) {
  const state = {
    seed,
    time: 8, // morning of day 1
    day: 1,
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      dir: -Math.PI / 2,
      hp: PLAYER.maxHp,
      hunger: PLAYER.maxHunger,
      inv: { wood: 0, stone: 0, berry: 2 },
      swingTimer: 0,
      swingDir: -Math.PI / 2,
      gatherTimer: 0,
      hurtTimer: 0,
      moving: false,
    },
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [], // ground decoration: flowers, mushrooms, grass tufts
    buildings: [], // { kind: 'fire' | 'shelter' | 'fence', x, y, w, h, lit }
    wolves: [],
    particles: [],
    floaters: [],
    spawnTimer: 6,
    gathered: 0,
    built: 0,
    wolvesDown: 0,
    over: false,
    won: false,
    banner: null, // { text, sub, t }
    shake: 0,
    clock: 0, // total seconds played, for ambient animation
  };
  resetWorld(state);
  return state;
}

function farFromCentre(x, y, r) {
  const dx = x - WORLD.width / 2;
  const dy = y - WORLD.height / 2;
  return dx * dx + dy * dy > r * r;
}

function inPond(x, y) {
  const dx = (x - 430) / 190;
  const dy = (y - 330) / 125;
  return dx * dx + dy * dy < 1;
}

export function resetWorld(state) {
  const rng = mulberry32(state.seed);
  state.trees = [];
  state.rocks = [];
  state.bushes = [];
  for (let i = 0; i < 20; i += 1) {
    let x = 0;
    let y = 0;
    do {
      x = range(rng, 90, WORLD.width - 90);
      y = range(rng, 90, WORLD.height - 90);
    } while (!farFromCentre(x, y, 260) || inPond(x, y));
    state.trees.push({ x, y, hits: 3, maxHits: 3, sway: rng() * Math.PI * 2, size: range(rng, 0.85, 1.2) });
  }
  for (let i = 0; i < 10; i += 1) {
    let x = 0;
    let y = 0;
    do {
      x = range(rng, 90, WORLD.width - 90);
      y = range(rng, 90, WORLD.height - 90);
    } while (!farFromCentre(x, y, 200) || inPond(x, y));
    state.rocks.push({ x, y, hits: 2, maxHits: 2, size: range(rng, 0.8, 1.25) });
  }
  for (let i = 0; i < 10; i += 1) {
    let x = 0;
    let y = 0;
    do {
      x = range(rng, 90, WORLD.width - 90);
      y = range(rng, 90, WORLD.height - 90);
    } while (!farFromCentre(x, y, 180) || inPond(x, y));
    state.bushes.push({ x, y, berries: 2, size: range(rng, 0.85, 1.15) });
  }
  // Ground decoration: flowers, mushrooms and grass tufts. Purely visual —
  // no collision, no gathering — so they can grow close to the camp and
  // colour the clearing. Seeded, so the same seed always gives the same bed.
  state.flowers = [];
  const petals = ['#e06a7a', '#ffd23e', '#f2e6c8', '#c98ad6', '#ff9a3c'];
  for (let i = 0; i < 26; i += 1) {
    let x = 0;
    let y = 0;
    do {
      x = range(rng, 90, WORLD.width - 90);
      y = range(rng, 90, WORLD.height - 90);
    } while (inPond(x, y) || Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) < 120);
    const kind = i % 5 === 0 ? 'mushroom' : i % 3 === 0 ? 'tuft' : 'flower';
    state.flowers.push({ x, y, kind, color: petals[i % petals.length], size: range(rng, 0.8, 1.3), sway: rng() * Math.PI * 2 });
  }
  state.buildings = [];
  state.wolves = [];
  state.particles = [];
  state.floaters = [];
  state.time = 8;
  state.day = 1;
  state.spawnTimer = 6;
  state.gathered = 0;
  state.built = 0;
  state.wolvesDown = 0;
  state.over = false;
  state.won = false;
  state.banner = null;
  state.shake = 0;
  state.player.x = WORLD.width / 2;
  state.player.y = WORLD.height / 2;
  state.player.hp = PLAYER.maxHp;
  state.player.hunger = PLAYER.maxHunger;
  state.player.inv = { wood: 0, stone: 0, berry: 2 };
  state.player.swingTimer = 0;
  state.player.gatherTimer = 0;
  state.player.hurtTimer = 0;
}

// ---- queries the renderer and the stager use ----

export function nearestResource(state) {
  const p = state.player;
  let best = null;
  let bestD = PLAYER.reach;
  const consider = (list, kind) => {
    for (const r of list) {
      if (kind === 'tree' && r.hits <= 0) continue;
      if (kind === 'rock' && r.hits <= 0) continue;
      if (kind === 'bush' && r.berries <= 0) continue;
      const d = Math.hypot(r.x - p.x, r.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = { kind, ref: r, dist: d };
      }
    }
  };
  consider(state.trees, 'tree');
  consider(state.rocks, 'rock');
  consider(state.bushes, 'bush');
  return best;
}

export function nearFire(state, x, y) {
  for (const b of state.buildings) {
    if (b.kind !== 'fire') continue;
    if (Math.hypot(b.x - x, b.y - y) < FIRE.lightRadius * 0.8) return true;
  }
  return false;
}

export function inShelter(state, x, y) {
  for (const b of state.buildings) {
    if (b.kind !== 'shelter') continue;
    if (Math.abs(x - b.x) < SHELTER.width / 2 && Math.abs(y - b.y) < SHELTER.height / 2) return true;
  }
  return false;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return Math.abs(ax - bx) * 2 < aw + bw && Math.abs(ay - by) * 2 < ah + bh;
}

function solidAt(state, x, y, r) {
  // Fences and shelters are solid rectangles; trees and rocks are solid circles.
  for (const b of state.buildings) {
    if (b.kind === 'fire') continue;
    const w = b.kind === 'fence' ? FENCE.width : SHELTER.width;
    const h = b.kind === 'fence' ? FENCE.height : SHELTER.height;
    if (Math.abs(x - b.x) < w / 2 + r && Math.abs(y - b.y) < h / 2 + r) return b;
  }
  for (const t of state.trees) {
    if (t.hits > 0 && Math.hypot(t.x - x, t.y - y) < 16 * t.size + r) return t;
  }
  for (const r0 of state.rocks) {
    if (r0.hits > 0 && Math.hypot(r0.x - x, r0.y - y) < 20 * r0.size + r) return r0;
  }
  return null;
}

function moveWithCollision(state, body, dx, dy, radius) {
  const nx = body.x + dx;
  if (!solidAt(state, nx, body.y, radius) && nx > 40 && nx < WORLD.width - 40) body.x = nx;
  const ny = body.y + dy;
  if (!solidAt(state, body.x, ny, radius) && ny > 40 && ny < WORLD.height - 40) body.y = ny;
}

// ---- actions ----

export function canAfford(state, cost) {
  return state.player.inv.wood >= (cost.wood || 0) && state.player.inv.stone >= (cost.stone || 0);
}

export function buildCost(kind) {
  if (kind === 'fire') return FIRE.cost;
  if (kind === 'shelter') return SHELTER.cost;
  return FENCE.cost;
}

export function tryBuild(state, kind, x, y) {
  const cost = buildCost(kind);
  if (!canAfford(state, cost)) return { ok: false, reason: 'need' };
  const w = kind === 'fence' ? FENCE.width : kind === 'shelter' ? SHELTER.width : 60;
  const h = kind === 'fence' ? FENCE.height : kind === 'shelter' ? SHELTER.height : 60;
  if (x < 60 || x > WORLD.width - 60 || y < 60 || y > WORLD.height - 60) return { ok: false, reason: 'edge' };
  for (const b of state.buildings) {
    const bw = b.kind === 'fence' ? FENCE.width : b.kind === 'shelter' ? SHELTER.width : 60;
    const bh = b.kind === 'fence' ? FENCE.height : b.kind === 'shelter' ? SHELTER.height : 60;
    if (rectsOverlap(x, y, w, h, b.x, b.y, bw, bh)) return { ok: false, reason: 'room' };
  }
  if (solidAt(state, x, y, 10)) return { ok: false, reason: 'room' };
  state.player.inv.wood -= cost.wood || 0;
  state.player.inv.stone -= cost.stone || 0;
  state.buildings.push({ kind, x, y, w, h, lit: kind === 'fire' });
  state.built += 1;
  return { ok: true };
}

export function eatBerry(state) {
  const p = state.player;
  if (p.inv.berry <= 0) return false;
  if (p.hunger >= PLAYER.maxHunger && p.hp >= PLAYER.maxHp) return false;
  p.inv.berry -= 1;
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + EAT_HUNGER);
  p.hp = Math.min(PLAYER.maxHp, p.hp + EAT_HEAL);
  return true;
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, life: 1.4, maxLife: 1.4, color });
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = range(Math.random, speed * 0.4, speed);
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: range(Math.random, 0.4, 0.8), maxLife: 0.8, size: range(Math.random, 2, 4.5), color, kind: 'chip' });
  }
}

function gatherHit(state, audio) {
  const target = nearestResource(state);
  if (!target) return false;
  const p = state.player;
  if (target.kind === 'tree') {
    target.ref.hits -= 1;
    p.inv.wood += 1;
    state.gathered += 1;
    addFloater(state, target.ref.x, target.ref.y - 40, '+1 Wood', '#e8c268');
    burst(state, target.ref.x, target.ref.y - 10, '#a9803e', 8, 90);
    if (target.ref.hits <= 0) addFloater(state, target.ref.x, target.ref.y - 64, 'Tree down', '#e8c268');
  } else if (target.kind === 'rock') {
    target.ref.hits -= 1;
    p.inv.stone += 1;
    state.gathered += 1;
    addFloater(state, target.ref.x, target.ref.y - 40, '+1 Stone', '#c9cdd6');
    burst(state, target.ref.x, target.ref.y - 10, '#9aa0ad', 8, 90);
    if (target.ref.hits <= 0) addFloater(state, target.ref.x, target.ref.y - 64, 'Rock cleared', '#c9cdd6');
  } else {
    target.ref.berries -= 1;
    p.inv.berry += 1;
    state.gathered += 1;
    addFloater(state, target.ref.x, target.ref.y - 36, '+1 Berry', '#e06a7a');
    burst(state, target.ref.x, target.ref.y - 10, '#e06a7a', 6, 70);
  }
  if (audio) audio.chop();
  return true;
}

function swingAxe(state, angle, audio) {
  const p = state.player;
  if (p.swingTimer > 0) return;
  p.swingTimer = PLAYER.swingTime;
  p.swingDir = angle;
  // Hit wolves in an arc in front.
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > PLAYER.swingRange + WOLF.radius) continue;
    const a = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.2) continue;
    w.hp -= PLAYER.swingDamage;
    const ka = Math.atan2(w.y - p.y, w.x - p.x);
    w.x += Math.cos(ka) * 26;
    w.y += Math.sin(ka) * 26;
    burst(state, w.x, w.y, '#c94f4f', 7, 110);
    if (w.hp <= 0) {
      state.wolvesDown += 1;
      addFloater(state, w.x, w.y - 30, 'Wolf driven off', '#e8c268');
      if (audio) audio.wolfDown();
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
  // And chop the resource in reach, if there is one.
  if (nearestResource(state)) gatherHit(state, audio);
  else if (audio) audio.chop();
}

function spawnWolf(state) {
  const p = state.player;
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 12; tries += 1) {
    const edge = int(Math.random, 0, 3);
    if (edge === 0) { x = range(Math.random, 60, WORLD.width - 60); y = 70; }
    if (edge === 1) { x = range(Math.random, 60, WORLD.width - 60); y = WORLD.height - 70; }
    if (edge === 2) { x = 70; y = range(Math.random, 60, WORLD.height - 60); }
    if (edge === 3) { x = WORLD.width - 70; y = range(Math.random, 60, WORLD.height - 60); }
    if (Math.hypot(x - p.x, y - p.y) > 550) break;
  }
  state.wolves.push({ x, y, hp: WOLF.hp, attackTimer: 0, pace: Math.random() * Math.PI * 2 });
}

function dawn(state, audio) {
  state.day += 1;
  state.time -= DAY_LENGTH;
  // The night is over: wolves flee, bushes grow a berry back.
  state.wolves = [];
  for (const b of state.bushes) b.berries = Math.min(2, b.berries + 1);
  if (state.day > NIGHTS_TO_WIN) {
    state.won = true;
    state.banner = { text: 'You survived the Long Night', sub: 'Dawn breaks over Emberwood', t: 5 };
    if (audio) audio.win();
  } else {
    state.banner = { text: `Night ${state.day - 1} survived`, sub: `${NIGHTS_TO_WIN - (state.day - 1)} to go`, t: 4 };
    if (audio) audio.win();
  }
}

// ---- the step ----

export function stepWorld(state, input, dt, audio) {
  const p = state.player;
  if (state.over || state.won) return;
  state.clock += dt;

  // Clock.
  state.time += dt;
  if (state.time >= DAY_LENGTH) dawn(state, audio);
  if (state.won) return;

  // Hunger always drains; starvation hurts.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= STARVE_DRAIN * dt;

  // Cold at night away from warmth; warmth heals.
  const night = isNight(state);
  const warm = nearFire(state, p.x, p.y) || inShelter(state, p.x, p.y);
  if (night && !warm) p.hp -= COLD_DRAIN * dt;
  else if (warm) p.hp = Math.min(PLAYER.maxHp, p.hp + FIRE_HEAL * dt);

  // Movement.
  const mx = input.mx || 0;
  const my = input.my || 0;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.dir = Math.atan2(my, mx);
    moveWithCollision(state, p, mx * PLAYER.speed * dt, my * PLAYER.speed * dt, PLAYER.radius);
  }
  if (p.swingTimer > 0) p.swingTimer -= dt;
  if (p.gatherTimer > 0) p.gatherTimer -= dt;
  if (p.hurtTimer > 0) p.hurtTimer -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

  // Gather with E (or a click on a resource in reach).
  if (input.gather && p.gatherTimer <= 0) {
    const target = nearestResource(state);
    if (target) {
      p.gatherTimer = PLAYER.gatherTime;
      gatherHit(state, audio);
    }
  }
  // Swing with Space or a click.
  if (input.swing) {
    let angle = p.dir;
    if (input.swingX !== undefined && input.swingY !== undefined) {
      angle = Math.atan2(input.swingY - p.y, input.swingX - p.x);
    }
    swingAxe(state, angle, audio);
  }
  // Eat with Q.
  if (input.eat) {
    if (eatBerry(state)) {
      if (audio) audio.eat();
      addFloater(state, p.x, p.y - 34, '+25 Hunger', '#e06a7a');
    }
  }
  // Build with 1 / 2 / 3.
  if (input.build) {
    const bx = p.x + Math.cos(p.dir) * 72;
    const by = p.y + Math.sin(p.dir) * 72;
    const result = tryBuild(state, input.build, bx, by);
    if (result.ok) {
      if (audio) audio.craft();
      addFloater(state, bx, by - 30, input.build === 'fire' ? 'Campfire built' : input.build === 'shelter' ? 'Shelter built' : 'Fence built', '#e8c268');
      burst(state, bx, by, '#e8c268', 10, 80);
    } else if (audio) {
      audio.denied();
      addFloater(state, p.x, p.y - 34, result.reason === 'need' ? 'Not enough materials' : 'No room here', '#d96a5a');
    }
  }

  // Wolves: spawn at night, hunt, fear the firelight.
  if (night) {
    state.spawnTimer -= dt;
    const cap = 1 + state.day;
    if (state.spawnTimer <= 0 && state.wolves.length < cap) {
      spawnWolf(state);
      state.spawnTimer = WOLF.spawnInterval;
      if (audio) audio.growl();
    }
  }
  for (const w of state.wolves) {
    if (w.attackTimer > 0) w.attackTimer -= dt;
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    // Firelight holds them: pace around the nearest fire instead of closing in.
    let held = false;
    for (const b of state.buildings) {
      if (b.kind !== 'fire') continue;
      const fd = Math.hypot(b.x - w.x, b.y - w.y);
      if (fd < FIRE.lightRadius) {
        held = true;
        w.pace += dt * 0.8;
        const tx = b.x + Math.cos(w.pace) * (FIRE.lightRadius + 12);
        const ty = b.y + Math.sin(w.pace) * (FIRE.lightRadius + 12);
        const a = Math.atan2(ty - w.y, tx - w.x);
        moveWithCollision(state, w, Math.cos(a) * WOLF.speed * 0.7 * dt, Math.sin(a) * WOLF.speed * 0.7 * dt, WOLF.radius);
        break;
      }
    }
    if (!held) {
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      moveWithCollision(state, w, Math.cos(a) * WOLF.speed * dt, Math.sin(a) * WOLF.speed * dt, WOLF.radius);
    }
    if (d < 44 && w.attackTimer <= 0) {
      w.attackTimer = WOLF.attackCooldown;
      p.hp -= WOLF.damage;
      p.hurtTimer = 0.5;
      state.shake = 0.6;
      const ka = Math.atan2(p.y - w.y, p.x - w.x);
      moveWithCollision(state, p, Math.cos(ka) * 30, Math.sin(ka) * 30, PLAYER.radius);
      if (audio) audio.hurt();
      addFloater(state, p.x, p.y - 34, `-${WOLF.damage}`, '#d96a5a');
    }
  }

  // Ambient particles: leaves by day, fireflies by night, sparks at the fire.
  if (Math.random() < dt * 6) {
    const cx = p.x;
    const cy = p.y;
    if (!night) {
      state.particles.push({ x: cx + range(Math.random, -500, 500), y: cy + range(Math.random, -350, 350), vx: range(Math.random, -14, -4), vy: range(Math.random, 8, 22), life: range(Math.random, 2, 4), maxLife: 4, size: range(Math.random, 2, 4), color: '#d9b36a', kind: 'leaf' });
    } else if (Math.random() < 0.6) {
      state.particles.push({ x: cx + range(Math.random, -450, 450), y: cy + range(Math.random, -300, 300), vx: range(Math.random, -8, 8), vy: range(Math.random, -6, 6), life: range(Math.random, 1.5, 3), maxLife: 3, size: range(Math.random, 1.5, 3), color: '#ffe9a0', kind: 'fly' });
    }
  }
  for (const b of state.buildings) {
    if (b.kind === 'fire' && Math.random() < dt * 22) {
      state.particles.push({ x: b.x + range(Math.random, -10, 10), y: b.y - 6, vx: range(Math.random, -6, 6), vy: range(Math.random, -55, -30), life: range(Math.random, 0.4, 0.9), maxLife: 0.9, size: range(Math.random, 1.5, 3.5), color: '#ffb347', kind: 'spark' });
    }
  }
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.y -= 26 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }

  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    if (audio) audio.lose();
  }
}

export function finalScore(state) {
  return (state.day - 1) * 100 + state.gathered * 2 + state.built * 15 + state.wolvesDown * 25 + Math.floor(state.clock / 10);
}
