import { ITEMS } from './config.js';
import { clamp } from './math.js';
import { maxHealth } from './progression.js';

export function count(player, id) { return player.inventory[id] || 0; }
export function add(player, id, amount = 1) {
  player.inventory[id] = count(player, id) + amount;
  if (!player.inventory[id]) delete player.inventory[id];
}
export function take(player, id, amount = 1) {
  if (count(player, id) < amount) return false;
  add(player, id, -amount);
  return true;
}
export function use(player, id) {
  const item = ITEMS[id];
  if (!item || !count(player, id)) return '';
  if (item.type === 'armor' || item.type === 'weapon') {
    const equipped = player.equipment[item.type];
    player.equipment[item.type] = equipped === id ? null : id;
    return equipped === id ? 'Снято' : 'Экипировано';
  }
  if (!item.hunger && !item.thirst && !item.heal) return '';
  take(player, id);
  player.hunger = clamp(player.hunger + (item.hunger || 0), 0, 100);
  player.thirst = clamp(player.thirst + (item.thirst || 0), 0, 100);
  player.hp = clamp(player.hp + (item.heal || 0), 0, maxHealth(player));
  player.wounds = Math.max(0, player.wounds - (item.wounds || 0));
  if (item.temper && player.temperature > 37.2) player.temperature = Math.max(37.2, player.temperature - .35);
  return item.hunger ? 'Сытость восстановлена' : item.thirst ? 'Жажда утолена' : 'Раны обработаны';
}
export function dropOnDeath(player) {
  for (const id of Object.keys(player.inventory)) {
    if (['weapon', 'armor', 'resource', 'goods'].includes(ITEMS[id]?.type)) delete player.inventory[id];
  }
  player.equipment = { weapon: null, armor: null };
}
