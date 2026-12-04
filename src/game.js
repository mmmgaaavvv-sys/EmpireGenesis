import { BALANCE as b, ITEMS } from './config.js';
import { World } from './world.js';
import { newRun, respawn } from './player.js';
import { experience, unlock } from './progression.js';
import { add } from './inventory.js';
import { survive } from './survival.js';
import { Monsters } from './monsters.js';
import { attack } from './combat.js';
import { distance } from './math.js';

export class Game {
  run = null;
  particles = [];
  context = null;
  dead = false;
  lastTime = 0;
  saveTime = 0;
  hudTime = 0;

  constructor(store, renderer) {
    this.store = store;
    this.renderer = renderer;
  }

  loop(now) {
    const dt = this.lastTime ? Math.min(.05,(now - this.lastTime) / 1000) : 0;
    this.lastTime = now;
    if (this.run && !document.hidden) {
      const paused = this.dead || this.ui.open;
      if (!paused) this.update(dt);
      if (!paused || !this.framePaused || this.renderer.needsFrame) {
        this.renderer.draw(this.run,this.monsters,paused ? 0 : dt,this.context,this.particles);
      }
      this.framePaused = paused;
    }
    requestAnimationFrame(time => this.loop(time));
  }

  start(mode, resume) {
    const saved = resume ? this.store.state[mode] : null;
    const seed = saved?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    this.world = new World(seed);
    this.run = saved || newRun(mode,this.world);
    this.monsters = new Monsters();
    this.input.reset();
    this.particles = [];
    this.context = null;
    this.dead = false;
    this.saveTime = this.hudTime = 0;
    this.ui.showGame();
    this.renderer.attach(this.world,this.run.player,this.store.state.settings);
    this.setContext();
    this.updateHud();
    if (this.run.player.hp <= 0) {
      this.dead = true;
      this.ui.death(this.run);
    }
    else {
      this.save();
      this.notify(resume ? 'Путь продолжается' : 'Найдите еду, воду и безопасное место');
    }
  }

  save() {
    if (!this.run || this.dead && this.run.mode === 'hardcore') return;
    const wasFailed = this.store.failed;
    if (!this.store.save(this.run) && !wasFailed) this.ui.notify('Браузер не записал сохранение');
  }

  notify(text) { if (text) this.ui.notify(text); }

  exit() {
    this.save();
    this.run = null;
    this.dead = false;
    this.input.reset();
    this.ui.showMenu();
  }

  setContext() {
    const {player:p, gathered, elapsed} = this.run;
    const options = this.world.region(p.x,p.y,b.reach);
    this.context = options
      .filter(o => ['npc','spring','forage','sign'].includes(o.kind) && elapsed >= (gathered[o.id] || 0))
      .map(o => ({ o, gap: distance(p,o) }))
      .filter(o => o.gap <= b.reach)
      .sort((a,b) => a.gap - b.gap)[0]?.o || null;
  }

  updateHud() {
    const {player:p} = this.run;
    const site = this.world.siteAt(p.x,p.y);
    const biome = this.world.biomeAt(p.x);
    const hint = this.run.elapsed < 65 && !site ? 'Поселение отмечено на мини-карте' : '';
    this.ui.update(this.run,site?.name || biome.label,this.context,hint);
  }

  update(dt) {
    const run = this.run;
    const p = run.player;
    const direction = this.input.vector();
    const before = {x:p.x,y:p.y};
    if (Math.hypot(direction.x,direction.y) > .10) {
      // Inverse tilt keeps diagonal touch motion aligned with the screen.
      const y = direction.y / this.renderer.camera.tilt;
      const norm = Math.max(1,Math.hypot(direction.x,y));
      this.world.move(p,direction.x * b.speed * dt / norm,y * b.speed * dt / norm);
      if (Math.abs(direction.x) > .08) p.facing = Math.sign(direction.x);
    }
    p.moving = distance(before,p) > .015;
    if (p.moving) p.walk += dt*14;
    for (const key of ['protection','cooldown','swing','flash']) p[key] = Math.max(0,p[key]-dt);
    run.elapsed += dt;
    const safe = this.world.siteAt(p.x,p.y);
    if (safe && p.visited !== safe.id) {
      p.visited = safe.id;
      unlock(run,'Под защитой очага');
      this.notify('Безопасное поселение · ' + safe.name);
      this.save();
    }
    survive(p,dt,this.world.biomeAt(p.x),!!safe);
    if (p.hp > 0) this.monsters.update(run,this.world,dt);
    if (p.hp <= 0) { this.die(); return; }
    for (const part of this.particles) part.life -= dt;
    this.particles = this.particles.filter(part => part.life > 0);
    this.hudTime += dt;
    if (this.hudTime > .10) {
      this.hudTime = 0;
      this.setContext();
      this.updateHud();
    }
    this.saveTime += dt;
    if (this.saveTime >= b.saveInterval) { this.saveTime = 0; this.save(); }
  }

  interact() {
    if (!this.run || this.dead || this.ui.open) return;
    this.setContext();
    const object = this.context;
    if (!object) { this.notify('Подойдите ближе к предмету или жителю'); return; }
    if (object.kind === 'npc') { this.ui.npc(object); return; }
    if (object.kind === 'sign') {
      const site = this.world.sites.find(place => place.id === object.site);
      this.notify('Указатель · ' + site.name + (this.run.player.y > site.y ? ' к северу' : ' рядом'));
      return;
    }
    const p = this.run.player;
    add(p,object.item);
    this.run.gathered[object.id] = this.run.elapsed + b.resourceRegrow;
    for (const id of Object.keys(this.run.gathered)) {
      if (this.run.gathered[id] < this.run.elapsed) delete this.run.gathered[id];
    }
    experience(this.run,b.nodeXp);
    this.notify('В сумке · ' + ITEMS[object.item].name);
    this.setContext();
    this.updateHud();
    this.save();
  }

  strike() {
    if (!this.run || this.dead || this.ui.open) return;
    const p = this.run.player;
    if (this.world.siteAt(p.x,p.y)) { this.notify('В поселении безопасно'); return; }
    const result = attack(this.run,this.monsters,false,enemy => this.world.clearStrike(p,enemy));
    if (result) {
      this.particles.push({x:result.target.x,y:result.target.y,text:'−' + result.amount,color:'#ffe0a0',life:.85});
      if (result.killed) { this.notify('Добыча · шкура, монеты и опыт'); this.save(); }
    }
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.context = null;
    this.run.deaths++;
    this.input.reset();
    let entry;
    if (this.run.mode === 'hardcore') entry = this.store.hardcoreDeath(this.run);
    else this.save();
    this.ui.death(this.run,entry);
  }

  revive() {
    respawn(this.run,this.world);
    this.dead = false;
    this.monsters = new Monsters();
    this.particles = [];
    this.renderer.camera.snap(this.run.player);
    this.ui.close(true);
    this.setContext();
    this.updateHud();
    this.save();
  }
}
