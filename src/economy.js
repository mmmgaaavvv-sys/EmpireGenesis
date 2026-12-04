import { BALANCE, ITEMS } from './config.js';
import { add, take } from './inventory.js';
import { maxHealth } from './progression.js';

export const STOCK = ['bread', 'water', 'bandage', 'sword', 'coat'];
export function buy(p, id) {
  const item = ITEMS[id];
  if (!STOCK.includes(id) || p.coins < item.price) return false;
  p.coins -= item.price;
  add(p, id);
  return true;
}
export function sellPrice(id) { return Math.floor((ITEMS[id]?.price || 0) / 2); }
export function sell(p, id) {
  const value = sellPrice(id);
  if (!value || !take(p, id)) return false;
  if (!p.inventory[id] && p.equipment[ITEMS[id].type] === id) p.equipment[ITEMS[id].type] = null;
  p.coins += value;
  return true;
}
export function service(p, kind) {
  const heal = kind === 'heal';
  const price = heal ? BALANCE.healingCost : BALANCE.restCost;
  if (p.coins < price) return false;
  p.coins -= price;
  p.hp = maxHealth(p);
  p.temperature = BALANCE.startingTemperature;
  if (heal) p.wounds = 0;
  else {
    p.hunger = Math.min(100, p.hunger + 24);
    p.thirst = Math.min(100, p.thirst + 28);
  }
  return true;
}
