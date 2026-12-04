import { BALANCE, BIOMES, ITEMS, SKILLS } from './config.js';
import { count, use } from './inventory.js';
import { buy, sell, sellPrice, service, STOCK } from './economy.js';
import { GREETING } from './npcs.js';
import { accept, finish, offers, ready, recoverLetter } from './quests.js';
import { maxHealth, train, xpNeeded } from './progression.js';
import { itemIcon } from './sprites.js';

const select = id => document.getElementById(id);
const icons = { berries:'♣', bread:'◒', water:'♦', herb:'❧', bandage:'✚', wood:'╱', hide:'◇', sword:'⚔', coat:'▤', letter:'✉' };

function node(tag, label = '', className = '') {
  const el = document.createElement(tag);
  el.textContent = label;
  el.className = className;
  return el;
}
function button(label, act, options = {}) {
  const el = node('button', label, options.primary ? 'button main-button' : 'button');
  el.disabled = !!options.disabled;
  el.addEventListener('click',act);
  return el;
}
function actions(...buttons) {
  const box = node('div','','panel-actions');
  box.append(...buttons);
  return box;
}
function row(title, detail = '', action = null, icon = '') {
  const item = node('div','','row');
  const main = node('div','','item');
  const name = node('div');
  if (icon in icons) {
    const frame = node('span','','item-icon');
    const canvas = node('canvas');
    canvas.width = canvas.height = 32;
    canvas.setAttribute('aria-hidden','true');
    itemIcon(canvas.getContext('2d'),icon);
    frame.append(canvas);
    main.append(frame);
  } else if (icon) main.append(node('span',icon,'item-icon'));
  name.append(node('strong',title));
  if (detail) name.append(node('small',detail));
  main.append(name);
  item.append(main);
  if (action) item.append(action);
  return item;
}
function duration(seconds) {
  const minutes = Math.floor(seconds/60);
  return minutes + ' мин ' + Math.floor(seconds%60) + ' с';
}
export function interactionLabel(object) {
  if (!object) return '';
  if (object.kind === 'npc') return 'Поговорить · ' + object.name;
  if (object.kind === 'spring') return 'Набрать воду';
  if (object.kind === 'sign') return 'Прочитать указатель';
  return 'Собрать · ' + ITEMS[object.item].name;
}

export class UI {
  constructor(game) {
    this.game = game;
    this.menu = select('menu');
    this.gameplay = select('game');
    this.overlay = select('overlay');
    this.panel = select('panel');
    this.body = select('panel-body');
    this.heading = select('panel-title');
    this.closeButton = select('panel-close');
    this.context = select('context');
    this.toastBox = select('toast');
    this.interactButton = document.querySelector('[data-action=interact]');
    this.continueButton = document.querySelector('[data-action=continue]');
    this.hud = new Map(['level','coins','health-value','hunger-value','thirst-value','temperature','wounds','region']
      .map(id => [id,select(id)]));
    this.meters = new Map(['health','hunger','thirst'].map(id => [id,select(id)]));
    const actions = {
      new: () => this.confirmNew('normal'), continue: () => game.start('normal',true),
      hardcore: () => this.hardcore(), settings: () => this.settings(), stats: () => this.stats(),
      inventory: () => this.inventory(), quests: () => this.quests(), map: () => this.map(),
      interact: () => game.interact(), attack: () => game.strike(), close: () => this.close()
    };
    document.addEventListener('click',event => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action) actions[action]?.();
    });
    window.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || !this.open) return;
      const buttons = [...this.panel.querySelectorAll('button:not([disabled]):not([hidden])')];
      if (!buttons.length) return;
      if (event.shiftKey && (document.activeElement === buttons[0] || document.activeElement === this.panel)) {
        event.preventDefault(); buttons.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === buttons.at(-1)) {
        event.preventDefault(); buttons[0].focus();
      }
    });
    this.showMenu();
  }

  get open() { return !this.overlay.hidden; }
  showMenu() {
    this.gameplay.hidden = true;
    this.menu.hidden = false;
    this.continueButton.disabled = !this.game.store.state.normal;
    this.close(true);
  }
  showGame() {
    this.menu.hidden = true;
    this.gameplay.hidden = false;
    this.close(true);
  }
  show(title, children, locked = false) {
    const wasOpen = this.open;
    const buttonHadFocus = this.panel.contains(document.activeElement);
    if (!wasOpen) this.previousFocus = document.activeElement;
    this.heading.textContent = title;
    this.body.replaceChildren(...children);
    this.body.scrollTop = 0;
    this.closeButton.hidden = locked;
    this.overlay.hidden = false;
    this.menu.inert = this.gameplay.inert = true;
    this.game.input?.reset();
    if (!wasOpen || buttonHadFocus && !this.panel.contains(document.activeElement)) this.panel.focus();
  }
  close(force = false) {
    if (!force && this.open && this.closeButton.hidden) return;
    const restore = this.open;
    this.overlay.hidden = true;
    this.menu.inert = this.gameplay.inert = false;
    if (restore && !force && this.previousFocus?.isConnected) this.previousFocus.focus();
  }
  notify(message) {
    this.toastBox.textContent = message;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toastBox.textContent = ''; }, 3200);
  }

  confirmNew(mode) {
    const start = () => this.game.start(mode,false);
    if (!this.game.store.state[mode]) { start(); return; }
    this.show('Начать заново?', [
      node('p','Существующее сохранение этого режима будет заменено.'),
      actions(button('Заменить и начать',start,{primary:true}),
        button('Отмена',() => mode === 'hardcore' ? this.hardcore() : this.close()))
    ]);
  }
  hardcore() {
    const active = this.game.store.state.hardcore;
    this.show('Хардкор', [
      node('p','Одна жизнь. После гибели сохранятся статистика забега и хранилище наследия.'),
      actions(...(active ? [button('Продолжить хардкор',() => this.game.start('hardcore',true),{primary:true})] : []),
        button('Новый забег',() => this.confirmNew('hardcore'),{primary:!active}),
        button('Хранилище наследия',() => this.legacy()))
    ]);
  }
  legacy() {
    const box = node('div','','legacy');
    for (const [index, item] of this.game.store.state.legacy.entries()) {
      const slot = node('div', item ? ITEMS[item]?.name || item : '·','item-icon');
      slot.setAttribute('aria-label','Слот ' + (index+1) + (item ? ', ' + item : ', пусто'));
      box.append(slot);
    }
    this.show('Хранилище наследия', [
      node('p','Редкие награды хардкора хранятся здесь между забегами.'),
      box, node('p','Источники редких наград появятся в следующих версиях.','muted'),
      actions(button('Назад',() => this.game.run ? this.settings() : this.hardcore()))
    ]);
  }
  settings() {
    const settings = this.game.store.state.settings;
    const toggle = key => {
      settings[key] = !settings[key];
      this.game.store.flush();
      this.game.renderer.settings(settings);
      this.settings();
    };
    const children = [
      row('Эффекты','Частицы в воздухе и движение воды',button(settings.effects ? 'Вкл.' : 'Выкл.',() => toggle('effects'))),
      row('Детализация','Плотность травы и чёткость изображения',button(settings.detail ? 'Высокая' : 'Низкая',() => toggle('detail'))),
      node('h3','Управление'),
      node('p','На телефоне используйте джойстик и кнопки. На клавиатуре — WASD или стрелки, E для действия, пробел для атаки, I для сумки.','muted')
    ];
    if (this.game.store.failed) children.push(node('p','Браузер ограничивает доступ к сохранениям.'));
    if (this.game.run) {
      if (this.game.run.mode === 'hardcore') children.push(actions(button('Хранилище наследия',() => this.legacy())));
      children.push(actions(button('Сохранить и выйти в меню',() => this.game.exit())));
    }
    this.show('Настройки',children);
  }
  stats() {
    const { history, hardcore } = this.game.store.state;
    const children = [];
    if (hardcore) children.push(row('Текущий забег','Уровень ' + hardcore.player.level + ' · ' + duration(hardcore.elapsed) +
      ' · Побед ' + hardcore.monstersKilled + ' · В пути'));
    children.push(node('h3','Завершённые забеги'));
    if (!history.length) children.push(node('p','Завершённых забегов пока нет.'));
    for (const [index, entry] of history.entries()) children.push(
      row(entry.status + ' · ' + entry.reason,
        duration(entry.elapsed) + ' · Уровень ' + entry.level + ' · Побед ' + entry.kills +
        (entry.achievements.length ? ' · ' + entry.achievements.join(', ') : ''), null, '#' + (history.length-index)));
    this.show('Статистика хардкора',children);
  }

  inventory() {
    const run = this.game.run;
    if (!run) return;
    const p = run.player;
    const children = [node('p','Уровень ' + p.level + ' · Опыт ' + p.xp + '/' + xpNeeded(p) + ' · Монеты ' + p.coins)];
    if (!Object.keys(p.inventory).length) children.push(node('p','В сумке пока пусто. Еду, воду и травы можно собрать в мире.','muted'));
    for (const [id, quantity] of Object.entries(p.inventory)) {
      const item = ITEMS[id];
      const equipped = p.equipment[item.type] === id;
      const equipment = ['armor','weapon'].includes(item.type);
      const canUse = equipment || ['food','water','medicine'].includes(item.type);
      const description = equipment ? (equipped ? 'Экипировано' : 'Снаряжение') :
        [item.hunger && '+'+item.hunger+' сытости', item.thirst && '+'+item.thirst+' воды',
          item.heal && '+'+item.heal+' здоровья', item.wounds && 'Раны: −'+item.wounds].filter(Boolean).join(' · ');
      children.push(row(item.name + ' ×' + quantity,description,canUse ?
        button(equipment ? (equipped ? 'Снять' : 'Надеть') : 'Использовать',() => {
          this.game.notify(use(p,id));
          this.game.save();
          this.inventory();
        }) : null,id));
    }
    children.push(node('h3','Навыки · очков ' + p.points));
    for (const [id, skill] of Object.entries(SKILLS)) {
      children.push(row(skill.name + ' · ' + p.skills[id],skill.detail,button('Повысить',() => {
        if (train(p,id)) { this.game.save(); this.inventory(); }
      },{disabled:!p.points})));
    }
    this.show('Сумка и навыки',children);
  }
  quests() {
    const run = this.game.run;
    if (!run) return;
    const children = [];
    const list = Object.values(run.quests);
    if (!list.length) children.push(node('p','Староста поселения предложит работу. Найдите ближайшие дома на карте.'));
    for (const quest of list) {
      let status = quest.done ? 'Выполнено' : 'В работе';
      if (!quest.done && quest.type === 'gather') status = Math.min(count(run.player,'wood'),BALANCE.gatherCount) + '/' + BALANCE.gatherCount + ' хвороста';
      if (!quest.done && quest.type === 'hunt' && run.killsById[quest.target]) status = 'Зверь побеждён · вернитесь за наградой';
      if (quest.lost) status = 'Письмо утеряно · попросите копию у отправителя';
      children.push(row(quest.title, status + ' · ' + quest.detail));
    }
    this.show('Журнал заданий',children);
  }
  map() {
    if (!this.game.run) return;
    const map = node('canvas','','world-map');
    map.width = 420;
    map.height = 181;
    this.game.renderer.drawMap(map.getContext('2d'),this.game.run.player,true);
    this.show('Карта мира', [map, node('p',BIOMES.map(b => b.label).join(' · '),'muted'),
      node('p','Светлая точка отмечает вас. Дома обозначают безопасные поселения. Земли соединяет дорога с мостами.','muted')]);
  }

  npc(object, trade = false) {
    const { run, world } = this.game;
    const p = run.player;
    const site = world.sites.find(place => place.id === object.site);
    const children = [node('p',site.name,'muted'), node('p',GREETING[object.role])];
    const refresh = (message, inTrade = trade) => {
      this.game.save();
      this.npc(object,inTrade);
      if (message) this.body.prepend(node('p',message,'positive'));
    };
    if (object.role === 'elder') {
      const pending = Object.values(run.quests).filter(q => q.destination === site.id && ready(run,q,site.id));
      for (const quest of pending) children.push(row(quest.title,'Письмо готово к передаче',button('Передать',() => {
        if (finish(run,quest.id,site.id)) refresh('Получено: ' + BALANCE.questCoins + ' монет и опыт.');
      })));
      for (const quest of offers(world,site.id)) {
        const active = run.quests[quest.id];
        if (!active) children.push(row(quest.title,quest.detail,button('Принять',() => { accept(run,quest); refresh(); })));
        else if (active.done) children.push(row(quest.title,'Выполнено'));
        else if (active.lost) children.push(row(quest.title,'Письмо потеряно',button('Взять копию',() => {
          if (recoverLetter(run,quest.id,site.id)) refresh('Получена копия письма.');
        })));
        else if (ready(run,active,site.id)) children.push(row(quest.title,'Цель выполнена',button('Награда',() => {
          if (finish(run,quest.id,site.id)) refresh('Получено: ' + BALANCE.questCoins + ' монет и опыт.');
        })));
        else children.push(row(quest.title,'В журнале заданий'));
      }
    }
    if (object.role === 'merchant') {
      if (!trade) children.push(actions(button('Торговать',() => this.npc(object,true),{primary:true})));
      else {
        children.push(node('h3','Купить · монет ' + p.coins));
        for (const id of STOCK) children.push(row(ITEMS[id].name,'Цена ' + ITEMS[id].price,button('Купить',() => {
          if (buy(p,id)) refresh('Куплено: ' + ITEMS[id].name);
        },{disabled:p.coins < ITEMS[id].price}),id));
        children.push(node('h3','Продать'));
        const sold = Object.keys(p.inventory).filter(sellPrice);
        if (!sold.length) children.push(node('p','Подходящих товаров в сумке нет.','muted'));
        for (const id of sold) children.push(row(ITEMS[id].name,'В сумке ' + p.inventory[id] + ' · Цена ' + sellPrice(id),
          button('Продать',() => { if (sell(p,id)) refresh('Продано: ' + ITEMS[id].name); }),id));
      }
    }
    if (object.role === 'healer' || object.role === 'innkeeper') {
      const kind = object.role === 'healer' ? 'heal' : 'rest';
      const cost = kind === 'heal' ? BALANCE.healingCost : BALANCE.restCost;
      children.push(actions(button((kind === 'heal' ? 'Лечиться' : 'Отдохнуть') + ' · ' + cost + ' монет',() => {
        if (service(p,kind)) refresh(kind === 'heal' ? 'Раны вылечены, здоровье восстановлено.' : 'Вы отдохнули и согрелись.');
      },{disabled:p.coins < cost,primary:true})));
      children.push(node('p','Монет в кошельке: ' + p.coins,'muted'));
    }
    this.show(object.name,children);
  }

  death(run, entry) {
    const hardcore = run.mode === 'hardcore';
    const safe = this.game.world.sites.find(s => s.id === run.player.visited)?.name || 'Первая стоянка';
    this.show(hardcore ? 'Забег окончен' : 'Вы погибли', [
      node('p', 'Причина гибели — ' + run.player.deathCause.toLowerCase() + '.'),
      hardcore ? row(entry.status, duration(entry.elapsed) + ' · Уровень ' + entry.level + ' · Побед ' + entry.kills) :
        node('p','Место возрождения — «' + safe + '». Еда, вода, лекарства и навыки останутся с вами.'),
      actions(button(hardcore ? 'Новый забег' : 'Возродиться',() => hardcore ? this.game.start('hardcore',false) : this.game.revive(),{primary:true}),
        button('В главное меню',() => this.game.exit()))
    ],true);
  }

  update(run, place, context, hint) {
    const p = run.player;
    const values = {
      level:'Уровень ' + p.level, coins:'◈ ' + p.coins, 'health-value':Math.ceil(p.hp),
      'hunger-value':Math.ceil(p.hunger), 'thirst-value':Math.ceil(p.thirst),
      temperature:p.temperature.toFixed(1).replace('.',',') + ' °C',
      wounds:p.wounds ? 'Раны: '+p.wounds : 'Без ран', region:place
    };
    for (const [key,value] of Object.entries(values)) {
      const el = this.hud.get(key);
      if (el.textContent !== String(value)) el.textContent = value;
    }
    this.meters.get('health').max = maxHealth(p);
    this.meters.get('health').value = p.hp;
    this.meters.get('hunger').value = p.hunger;
    this.meters.get('thirst').value = p.thirst;
    this.hud.get('temperature').classList.toggle('warning',p.temperature < BALANCE.lowTemperature || p.temperature > BALANCE.highTemperature);
    this.hud.get('wounds').classList.toggle('warning',!!p.wounds);
    const label = context ? interactionLabel(context) : hint || '';
    if (this.context.textContent !== label) this.context.textContent = label;
    this.interactButton.classList.toggle('ready',!!context);
  }
}
