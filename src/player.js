import { BALANCE } from './config.js';
import { dropOnDeath } from './inventory.js';
import { maxHealth } from './progression.js';

function restore(player, protection) {
  Object.assign(player, { hp: maxHealth(player), hunger: BALANCE.startingNeed,
    thirst: BALANCE.startingNeed, temperature: BALANCE.startingTemperature, wounds: 0,
    protection, cooldown: 0, flash: 0, swing: 0, walk: 0, moving: false, deathCause: '' });
}
export function newRun(mode, world, index) {
  const origin = world.spawn(index);
  const player = {
    ...origin, coins: 0, level: 1, xp: 0, points: 0, inventory: {},
    equipment: {weapon: null, armor: null}, skills: {combat: 0, survival: 0, endurance: 0},
    facing: 1, visited: null
  };
  restore(player, BALANCE.spawnProtection);
  return { mode, seed: world.seed, origin, player, elapsed: 0, monstersKilled: 0, deaths: 0,
    achievements: [], quests: {}, gathered: {}, deadMonsters: {}, killsById: {} };
}
export function respawn(run, world) {
  const p = run.player;
  const site = world.sites.find(place => place.id === p.visited);
  const point = site ? { x: site.x, y: site.y + 36 } : run.origin;
  dropOnDeath(p);
  for (const quest of Object.values(run.quests)) {
    if (quest.type === 'delivery' && !quest.done) quest.lost = true;
  }
  Object.assign(p, point);
  restore(p, BALANCE.respawnProtection);
}
