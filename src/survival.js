import { BALANCE } from './config.js';
import { clamp } from './math.js';
import { maxHealth } from './progression.js';

export function harm(player, amount, cause, feedback = false) {
  player.hp = Math.max(0, player.hp - amount);
  if (feedback) player.flash = .27;
  if (player.hp === 0 && !player.deathCause) player.deathCause = cause;
}

export function survive(player, dt, biome, safe) {
  const b = BALANCE;
  const skill = 1 / (1 + player.skills.survival * .14);
  const exertion = player.moving ? 1.12 : 1;
  player.hunger = Math.max(0, player.hunger - b.hungerPerSecond * skill * exertion * dt);
  player.thirst = Math.max(0, player.thirst - b.thirstPerSecond * skill * exertion * (biome.id === 'desert' && !safe ? b.heatThirst : 1) * dt);
  let target = safe ? b.startingTemperature : biome.target;
  if (!safe && player.equipment.armor === 'coat' && biome.id === 'winter') target += 1.8;
  if (player.moving && target < 37) target += .32;
  const warmthRate = b.temperatureRate * (safe ? 9 : 1);
  player.temperature += (target - player.temperature) * (1 - Math.exp(-warmthRate * dt));
  if (player.protection > 0) return;
  if (player.hunger === 0) harm(player, b.starvationDamage * dt, 'Голод');
  if (player.thirst === 0) harm(player, b.dehydrationDamage * dt, 'Обезвоживание');
  if (!safe && player.temperature < b.lowTemperature) harm(player, b.exposureDamage * dt, 'Переохлаждение');
  if (!safe && player.temperature > b.highTemperature) harm(player, b.exposureDamage * dt, 'Перегрев');
  if (player.wounds) harm(player, player.wounds * b.bleedDamage * dt, 'Кровопотеря');
  if (player.hp > 0 && !player.wounds && player.hunger > b.lowNeeds && player.thirst > b.lowNeeds &&
      (safe || player.temperature >= b.lowTemperature && player.temperature <= b.highTemperature)) {
    player.hp = clamp(player.hp + b.naturalHealing * (safe ? 2 : 1) * dt, 0, maxHealth(player));
  }
}
