// Emberwood — tuning constants. One place for every number the game balances on.
export const WORLD = { width: 2400, height: 1600 };
export const VIEW_HEIGHT = 720;
export const DAY_LENGTH = 120; // seconds in one full day
export const DAY_END = 75; // day ends, dusk begins
export const DUSK_END = 90; // dusk ends, night begins
export const NIGHTS_TO_WIN = 3;

export const PLAYER = {
  speed: 205,
  radius: 16,
  maxHp: 100,
  maxHunger: 100,
  reach: 95, // how close a resource must be to gather it
  gatherTime: 0.55, // seconds per chop/mine/pick
  swingTime: 0.45, // axe swing cooldown
  swingRange: 88,
  swingDamage: 10,
};

export const WOLF = {
  speed: 118,
  radius: 15,
  hp: 20,
  damage: 8,
  attackCooldown: 0.9,
  spawnInterval: 12, // seconds between night spawns
};

export const FIRE = { lightRadius: 275, cost: { wood: 3, stone: 2 } };
export const SHELTER = { cost: { wood: 5, stone: 0 }, width: 116, height: 86 };
export const FENCE = { cost: { wood: 2, stone: 0 }, width: 100, height: 18 };

export const HUNGER_DRAIN = 100 / 300; // hunger per second
export const COLD_DRAIN = 1.5; // hp/s at night away from fire or shelter
export const FIRE_HEAL = 2.5; // hp/s near a fire or inside a shelter
export const STARVE_DRAIN = 2; // hp/s at zero hunger
export const EAT_HUNGER = 25;
export const EAT_HEAL = 5;

// A day's light level, 1 at noon, 0.22 at midnight, from the clock.
export function daylight(time) {
  if (time < DAY_END) return 1;
  if (time < DUSK_END) return 1 - ((time - DAY_END) / (DUSK_END - DAY_END)) * 0.78;
  return 0.22;
}

export function phaseName(time) {
  if (time < DAY_END) return 'Day';
  if (time < DUSK_END) return 'Dusk';
  return 'Night';
}
