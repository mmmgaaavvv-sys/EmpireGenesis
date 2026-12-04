import { BALANCE as b } from './config.js';
import { distance } from './math.js';
import { add } from './inventory.js';
import { experience, unlock } from './progression.js';

export function attack(run, monsters, safe, clear = () => true) {
  const p = run.player;
  if (p.cooldown > 0 || safe) return null;
  p.cooldown = b.strikeCooldown;
  p.swing = .25;
  const target = [...monsters.active.values()]
    .map(enemy => ({ enemy, gap: distance(p, enemy) }))
    .filter(entry => entry.gap < b.strikeRange && clear(entry.enemy))
    .sort((a, b) => a.gap - b.gap)[0]?.enemy;
  if (!target) return null;
  p.protection = 0;
  p.facing = target.x < p.x ? -1 : 1;
  const amount = (p.equipment.weapon ? b.swordDamage : b.bareDamage) + p.skills.combat * 3;
  target.hp -= amount;
  target.flash = .24;
  target.chasing = true;
  if (target.hp > 0) return { target, amount };
  run.deadMonsters[target.id] = true;
  run.killsById[target.id] = true;
  monsters.active.delete(target.id);
  run.monstersKilled++;
  p.coins += b.lootCoins;
  add(p, 'hide');
  experience(run, b.killXp);
  unlock(run, 'Первая охота');
  return { target, amount, killed: true };
}
