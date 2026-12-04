import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world.js';
import { BALANCE as b, CONTINENTS, WORLD } from '../src/config.js';
import { newRun, respawn } from '../src/player.js';
import { add, use } from '../src/inventory.js';
import { harm, survive } from '../src/survival.js';
import { attack } from '../src/combat.js';
import { Monsters } from '../src/monsters.js';
import { accept, finish, offers, recoverLetter } from '../src/quests.js';
import { buy, sell, service } from '../src/economy.js';
import { train, maxHealth } from '../src/progression.js';
import { SaveStore } from '../src/save.js';
import { distance } from '../src/math.js';

test('seed reproduces objects and positions after cache eviction', () => {
  const a = new World(392578);
  const b = new World(392578);
  const center = a.spawn(1);
  assert.deepEqual(center,b.spawn(1));
  const objects = a.region(center.x,center.y,128);
  for (let i = 0; i < 80; i++) a.chunkAt(i % 36,Math.floor(i / 36));
  assert.deepEqual(a.region(center.x,center.y,128),objects);
  assert.deepEqual(b.region(center.x,center.y,128),objects);
  assert.notDeepEqual(new World(392579).spawn(1),center);
  assert.deepEqual(CONTINENTS,['winter','green','desert',null]);
});

test('72 origins have a supply of food, water, herbs and wood in walkable reach', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const world = new World(seed * 211033421 >>> 0);
    for (let zone = 0; zone < 3; zone++) {
      const run = newRun('normal',world,zone);
      const { player:p } = run;
      assert.equal(world.biomeIndex(p.x),zone);
      assert.equal(world.canMove(p.x,p.y),true);
      assert.deepEqual(p.inventory,{});
      const near = world.region(p.x,p.y,116).filter(o => o.fixed && o.item);
      for (const id of ['berries','water','herb','wood']) {
        assert(near.some(o => o.item === id && world.canMove(o.x,o.y,4)), id + ' is reachable');
      }
      survive(p,120,world.biomeAt(p.x),false);
      assert.equal(p.hp,100);
      assert(p.thirst > 62);
    }
  }
});

test('land, shores, rivers, mountains and buildings share collision rules', () => {
  const world = new World(27);
  const village = world.sites[2];
  const wall = world.fixed.find(o => o.kind === 'wall');
  assert(!world.canMove(wall.x,wall.y));
  assert(!world.canMove(1,10));
  const riverX = WORLD.centers[1]+260;
  assert.equal(world.terrain(riverX,world.riverY(riverX,1)),'freshwater');
  assert(!world.canMove(riverX,world.riverY(riverX,1)));
  const field = world.fixed.find(o => o.site === village.id && o.kind === 'npc');
  assert(world.canMove(field.x,field.y));
  let foundMountain = false;
  for (let y = 3200; y < 3600 && !foundMountain; y+=14) {
    for (let x = 400; x < 3000; x+=14) if (world.terrain(x,y) === 'mountain') {
      assert(!world.canMove(x,y));
      foundMountain = true;
      break;
    }
  }
  assert(foundMountain);
});

test('overland route crosses every climate and both sea channels near the road center', () => {
  for (const seed of [99,98,172,20303,4294967295]) {
    const world = new World(seed);
    for (let x = 3100; x <= 4100; x+=10) assert(world.canMove(x,world.crossing(x)), 'western route seed '+seed+' x '+x);
    for (let x = 6700; x <= 7700; x+=10) assert(world.canMove(x,world.crossing(x)), 'eastern route seed '+seed+' x '+x);
    assert.equal(world.terrain(3600,world.crossing(3600)),'bridge');
    assert.equal(world.terrain(7200,world.crossing(7200)),'bridge');
    assert.equal(world.terrain(7200,world.crossing(7200)+27),'sea');
  }
});

test('needs, exposure, wounds, medicine and death', () => {
  const world = new World(18);
  const run = newRun('normal',world,0);
  const p = run.player;
  p.protection = 0;
  p.temperature = 35;
  p.wounds = 1;
  survive(p,10,world.biomeAt(p.x),false);
  assert(p.hp < 92);
  p.hunger = 45;
  p.thirst = 45;
  for (const id of ['berries','water','herb']) { add(p,id); assert(use(p,id)); }
  assert.equal(p.hunger,67);
  assert.equal(p.thirst,79);
  assert.equal(p.wounds,0);
  harm(p,100,'Зверь');
  assert.equal(p.hp,0);
  assert.equal(p.deathCause,'Зверь');
});

test('enemy detects, pursues, attacks, can be escaped and yields loot on death', () => {
  const world = new World(9531);
  const run = newRun('normal',world,1);
  const target = world.fixed.find(o => o.id === 'quest-1');
  const p = run.player;
  Object.assign(p,{x:target.x-90,y:target.y,protection:0});
  const mobs = new Monsters();
  mobs.update(run,world,.1);
  const monster = mobs.active.get(target.id);
  assert(monster.chasing);
  assert(distance(p,monster) < 90);
  Object.assign(p,{x:monster.x-18,y:monster.y});
  for (let i = 0; i < 46; i++) mobs.update(run,world,.05);
  assert(p.hp < 90);
  assert(p.wounds > 0);
  Object.assign(p,world.spawn(1));
  mobs.update(run,world,.1);
  assert.equal(monster.chasing,false);
  Object.assign(p,{x:monster.x-18,y:monster.y});
  let final;
  for (let i = 0; i<4; i++) { p.cooldown = 0; final = attack(run,mobs,false); }
  assert(final.killed);
  assert(!mobs.active.has(target.id));
  assert.equal(p.inventory.hide,1);
  assert.equal(run.killsById[target.id],true);
  assert.equal(run.monstersKilled,1);
});

test('quest types pay once, shops transact and skills can improve', () => {
  const world = new World(72);
  const run = newRun('normal',world,1);
  const p = run.player;
  const [gather, hunt, delivery] = offers(world,'v1');
  for (const quest of [gather,hunt,delivery]) assert(accept(run,quest));
  assert(!finish(run,gather.id,'v1'));
  add(p,'wood',b.gatherCount);
  assert(finish(run,gather.id,'v1'));
  assert(!finish(run,gather.id,'v1'));
  run.killsById[hunt.target] = true;
  assert(finish(run,hunt.id,'v1'));
  assert(!finish(run,delivery.id,'v1'));
  assert(finish(run,delivery.id,'k1'));
  assert.equal(p.coins,3*b.questCoins);
  assert(train(p,'endurance'));
  assert.equal(maxHealth(p),110);
  assert(buy(p,'sword'));
  assert(use(p,'sword'));
  assert(sell(p,'sword'));
  assert.equal(p.equipment.weapon,null);
  p.hp = 30; p.wounds = 3;
  assert(service(p,'heal'));
  assert.equal(p.hp,110);
  assert.equal(p.wounds,0);
  assert(service(p,'rest'));
});

test('normal death preserves consumables, level and skills and restores checkpoint', () => {
  const world = new World(2);
  const run = newRun('normal',world,0);
  const p = run.player;
  const quest = offers(world,'v0')[2];
  accept(run,quest);
  for (const id of ['berries','water','herb','coat','sword','wood','hide']) add(p,id);
  p.level = 3;
  p.skills.combat++;
  p.coins = 7;
  p.visited = 'v0';
  harm(p,100,'Голод');
  respawn(run,world);
  assert.deepEqual(p.inventory,{berries:1,water:1,herb:1});
  assert.equal(p.level,3);
  assert.equal(p.coins,7);
  assert.equal(p.skills.combat,1);
  assert.equal(world.siteAt(p.x,p.y).id,'v0');
  assert(world.canMove(p.x,p.y));
  assert(recoverLetter(run,quest.id,'v0'));
  assert.equal(p.inventory.letter,1);
  p.visited = null;
  respawn(run,world);
  assert.deepEqual({x:p.x,y:p.y},run.origin);
});

test('local storage preserves independent modes, hardcore statistics and ten legacy slots', () => {
  const data = new Map();
  const backend = {getItem:key => data.get(key)??null,setItem:(key,v)=>data.set(key,v)};
  const world = new World(2);
  const normal = newRun('normal',world,0);
  const hardcore = newRun('hardcore',world,2);
  const store = new SaveStore(backend);
  store.save(normal);
  store.save(hardcore);
  assert.equal(store.state.legacy.filter(Boolean).length,0);
  assert(store.setLegacy(9,'test-item'));
  assert(!store.setLegacy(10,'test-item'));
  hardcore.elapsed = 122;
  hardcore.monstersKilled = 2;
  hardcore.player.level = 2;
  hardcore.achievements.push('Первая охота');
  harm(hardcore.player,100,'Перегрев');
  store.hardcoreDeath(hardcore);
  const restored = new SaveStore(backend);
  assert.deepEqual(restored.state.normal,normal);
  assert.equal(restored.state.hardcore,null);
  assert.equal(restored.state.legacy.length,10);
  assert.equal(restored.state.legacy[9],'test-item');
  assert.deepEqual(restored.state.history[0],{elapsed:122,level:2,kills:2,reason:'Перегрев',status:'Погиб',achievements:['Первая охота']});
});

test('starting areas and quest destinations are connected on all three lands', () => {
  function reachable(world, from, to) {
    const step = 19;
    const minX = Math.min(from.x,to.x)-230;
    const maxX = Math.max(from.x,to.x)+230;
    const minY = Math.min(from.y,to.y)-180;
    const maxY = Math.max(from.y,to.y)+180;
    const queue = [[0,0]];
    const seen = new Set(['0,0']);
    for (let i=0; i<queue.length; i++) {
      const [ix,iy] = queue[i];
      const x = from.x+ix*step;
      const y = from.y+iy*step;
      if (Math.hypot(x-to.x,y-to.y)<45) return true;
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const key = (ix+dx)+','+(iy+dy);
        const mx = x+dx*step;
        const my = y+dy*step;
        if (mx<minX || mx>maxX || my<minY || my>maxY || seen.has(key)) continue;
        seen.add(key);
        if (world.canMove(mx,my) && world.canMove((mx+x)/2,(my+y)/2)) queue.push([ix+dx,iy+dy]);
      }
    }
    return false;
  }
  for (let i=0; i<15; i++) {
    const seed = (i*87432943+229) >>> 0;
    const world = new World(seed);
    for (let zone=0; zone<3; zone++) {
      const village = world.sites[zone*2];
      const kingdom = world.sites[zone*2+1];
      assert(reachable(world,world.spawn(zone),village),'spawn → village, seed '+seed+', zone '+zone);
      assert(reachable(world,village,kingdom),'village → kingdom, seed '+seed+', zone '+zone);
    }
  }
});
