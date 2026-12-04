import { BALANCE } from './config.js';
export const maxHealth = p => BALANCE.maxHealth + p.skills.endurance * 10;
export const xpNeeded = p => BALANCE.firstLevelXp + (p.level - 1) * BALANCE.levelStep;
export function experience(run, value) {
  const p = run.player;
  p.xp += value;
  while (p.xp >= xpNeeded(p)) {
    p.xp -= xpNeeded(p);
    p.level++;
    p.points++;
    if (p.level === 2) unlock(run, 'Первые шаги');
  }
}
export function unlock(run, name) {
  if (!run.achievements.includes(name)) run.achievements.push(name);
}
export function train(player, skill) {
  if (!(skill in player.skills) || player.points < 1) return false;
  player.points--;
  player.skills[skill]++;
  return true;
}
