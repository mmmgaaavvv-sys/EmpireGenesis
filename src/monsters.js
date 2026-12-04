import { BALANCE as b } from './config.js';
import { distance } from './math.js';
import { harm } from './survival.js';

export class Monsters {
  active = new Map();

  update(run, world, dt) {
    const p = run.player;
    const safe = world.siteAt(p.x, p.y);
    for (const def of world.region(p.x, p.y, b.enemyLeash + 40)) {
      if (def.kind === 'monster' && !run.deadMonsters[def.id] && !this.active.has(def.id)) {
        this.active.set(def.id, { ...def, home: def, hp: b.enemyHealth, flash: 0,
          facing: -1, walk: 0, windup: 0, cooldown: 0, hits: 0, moving: false });
      }
    }
    for (const [id, enemy] of this.active) {
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.cooldown = Math.max(0, enemy.cooldown - dt);
      const gap = distance(p, enemy);
      if (gap > b.enemyLeash * 2) {
        this.active.delete(id);
        continue;
      }
      const hostile = !safe && p.protection <= 0 && gap < (enemy.chasing ? b.enemyLeash : b.enemyDetect) &&
        distance(enemy, enemy.home) < b.enemyLeash;
      enemy.chasing = hostile;
      enemy.moving = false;
      if (enemy.windup > 0) {
        enemy.windup -= dt;
        if (enemy.windup <= 0 && hostile && gap < b.enemyRange + 7) {
          const amount = b.enemyDamage * (p.equipment.armor ? b.armorModifier : 1);
          harm(p, amount, 'Дикий зверь', true);
          if (++enemy.hits % b.woundEvery === 0) p.wounds = Math.min(b.maxWounds, p.wounds + 1);
        }
        continue;
      }
      if (hostile && gap <= b.enemyRange) {
        if (enemy.cooldown <= 0) {
          enemy.cooldown = b.enemyCooldown;
          enemy.windup = b.enemyWindup;
        }
        continue;
      }
      const target = hostile ? p : enemy.home;
      const remaining = distance(target, enemy);
      if (remaining < 3) continue;
      const dx = (target.x - enemy.x) / remaining;
      const dy = (target.y - enemy.y) / remaining;
      const speed = dt * b.enemySpeed * (hostile ? 1 : .54);
      const nx = enemy.x + dx * speed;
      const ny = enemy.y + dy * speed;
      if (!world.siteAt(nx, ny)) {
        const before = { x: enemy.x, y: enemy.y };
        world.move(enemy, dx * speed, dy * speed, 8);
        enemy.moving = distance(before, enemy) > .05;
        if (enemy.moving) enemy.walk += dt * 11;
      }
      if (Math.abs(dx) > .1) enemy.facing = Math.sign(dx);
    }
  }
}
