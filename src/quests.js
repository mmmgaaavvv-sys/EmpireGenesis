import { BALANCE as b } from './config.js';
import { add, count, take } from './inventory.js';
import { experience, unlock } from './progression.js';

export function offers(world, siteId) {
  const site = world.sites.find(place => place.id === siteId);
  const destination = site.kind === 'village' ? 'k' + site.index : 'v' + site.index;
  return [
    { type: 'gather', title: 'Тепло для очага', detail: 'Принесите старосте ' + b.gatherCount + ' связки хвороста.', home: siteId },
    { type: 'hunt', title: 'Зверь у тропы', detail: 'Одолейте дикого зверя к юго-востоку от деревни и вернитесь к старосте.',
      home: siteId, target: 'quest-' + site.index },
    { type: 'delivery', title: 'Письмо через перевал', detail: 'Передайте письмо старосте поселения «' +
      world.sites.find(place => place.id === destination).name + '».', home: siteId, destination }
  ].map(q => ({ ...q, id: siteId + '-' + q.type }));
}
export function accept(run, quest) {
  if (run.quests[quest.id]) return false;
  run.quests[quest.id] = { ...quest, done: false };
  if (quest.type === 'delivery') add(run.player, 'letter');
  return true;
}
export function ready(run, quest, at) {
  if (quest.done) return false;
  if (quest.type === 'delivery') return !quest.lost && at === quest.destination && count(run.player, 'letter') > 0;
  if (at !== quest.home) return false;
  if (quest.type === 'gather') return count(run.player, 'wood') >= b.gatherCount;
  return !!run.killsById[quest.target];
}
export function finish(run, id, at) {
  const q = run.quests[id];
  if (!q || !ready(run, q, at)) return false;
  if (q.type === 'gather') take(run.player, 'wood', b.gatherCount);
  if (q.type === 'delivery') take(run.player, 'letter');
  q.done = true;
  run.player.coins += b.questCoins;
  experience(run, b.questXp);
  unlock(run, 'Слово сдержано');
  return true;
}
export function recoverLetter(run, id, site) {
  const quest = run.quests[id];
  if (!quest?.lost || quest.home !== site) return false;
  quest.lost = false;
  add(run.player, 'letter');
  return true;
}
