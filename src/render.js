import { Camera } from './camera.js';
import { BALANCE, BIOMES, WORLD } from './config.js';
import { clamp, hash, lerp, noise } from './math.js';
import { Sprites, beast, person } from './sprites.js';

const chunk = WORLD.chunk;
const step = 3.2;
const rasterSize = Math.round(chunk / step);
const wet = t => t === 'sea' || t === 'freshwater';
const mixes = (a, b, t) => a.map((value, i) => lerp(value, b[i], t));

export class Renderer {
  constructor(canvas, minimap) {
    this.canvas = canvas;
    this.minimap = minimap;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.mapCtx = minimap.getContext('2d');
    this.camera = new Camera();
    this.sprites = new Sprites();
    this.surfaces = new Map();
    this.time = 0;
    this.mapTime = 0;
    this.pending = null;
    this.detail = true;
    this.effects = true;
    this.pixelBudget = 1.5;
    this.frameSample = { seconds:0, frames:0 };
    new ResizeObserver(() => this.resize()).observe(canvas);
  }
  resize() {
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    const limit = this.w < 500 ? 1.35 : 1.5;
    this.ratio = Math.min(devicePixelRatio || 1, this.detail ? Math.min(limit,this.pixelBudget) : 1.05);
    if (!this.w || !this.h) return;
    this.canvas.width = Math.round(this.w * this.ratio);
    this.canvas.height = Math.round(this.h * this.ratio);
    this.camera.zoom = this.w < 500 ? 1.10 : 1.18;
    this.vignette = null;
    this.needsFrame = true;
  }
  attach(world, player, settings) {
    this.world = world;
    this.camera.snap(player);
    this.surfaces.clear();
    this.mapTime = 0;
    this.lastMap = null;
    this.settings(settings);
  }
  settings(settings) {
    this.effects = settings.effects;
    if (this.detail !== settings.detail) {
      this.surfaces.clear();
      this.pixelBudget = 1.5;
      this.frameSample = { seconds:0, frames:0 };
    }
    this.detail = settings.detail;
    this.resize();
  }

  surface(cx, cy) {
    const key = cx + ',' + cy;
    if (this.surfaces.has(key)) {
      const surface = this.surfaces.get(key);
      this.surfaces.delete(key);
      this.surfaces.set(key, surface);
      return surface;
    }
    const world = this.world;
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = rasterSize;
    const c = sheet.getContext('2d');
    const image = c.createImageData(rasterSize, rasterSize);
    const waves = [];
    for (let row = 0; row < rasterSize; row++) {
      const y = cy * chunk + (row+.5) * step;
      for (let col = 0; col < rasterSize; col++) {
        const x = cx * chunk + (col+.5) * step;
        const biome = world.biomeAt(x);
        const kind = world.terrain(x, y);
        const terrainValue = noise(world.seed + 45, x / 93, y / 84) * .67 + noise(world.seed + 14, x / 32, y / 37) * .33;
        const grain = hash(world.seed + 21, Math.floor(x), Math.floor(y));
        let color = biome.ground;
        if (wet(kind)) {
          color = mixes(kind === 'sea' ? [27,63,68] : [28,87,84], [71,130,125], terrainValue * .65);
          if (row % 7 === 0 && col % 8 === 0 && grain > .64) waves.push({x, y, grain});
        } else if (kind === 'road' || kind === 'bank') {
          color = mixes(biome.ground, biome.road, kind === 'bank' ? .56 : .48 + terrainValue * .44);
        } else if (kind === 'bridge') {
          color = [140 - row % 3 * 13, 111 - row % 3 * 11, 77 - row % 3 * 9];
        } else if (kind === 'mountain') {
          color = mixes(biome.dark, [143,141,122], terrainValue);
        } else {
          color = terrainValue >= .5 ? mixes(biome.ground, biome.light, (terrainValue-.5)*1.36) :
            mixes(biome.ground, biome.dark, (.5-terrainValue)*1.42);
        }
        const p = (row * rasterSize + col) * 4;
        const fleck = (grain - .5) * (wet(kind) ? 8 : 21);
        for (let channel = 0; channel < 3; channel++) image.data[p + channel] = color[channel] + fleck;
        image.data[p+3] = 255;
      }
    }
    c.putImageData(image, 0, 0);
    const margin = 28;
    const ground = document.createElement('canvas');
    ground.width = chunk + margin * 2;
    ground.height = Math.round(chunk * this.camera.tilt) + margin * 2;
    const g = ground.getContext('2d');
    for (const object of world.chunkAt(cx,cy)) {
      if (object.kind === 'grass' && (this.detail || object.seed > .64)) {
        this.sprites.draw(g,object,this.detail,margin + object.x - cx*chunk,
          margin + (object.y - cy*chunk) * this.camera.tilt);
      }
    }
    const surface = { sheet, waves, ground, margin };
    this.surfaces.set(key, surface);
    if (this.surfaces.size > WORLD.surfaceCache) this.surfaces.delete(this.surfaces.keys().next().value);
    return surface;
  }

  measureFrame(dt) {
    if (!dt || !this.detail || this.ratio <= 1) return;
    const sample = this.frameSample;
    sample.seconds += dt;
    if (++sample.frames < 40) return;
    if (sample.seconds / sample.frames > .0315) {
      this.pixelBudget = Math.max(1, this.ratio - .17);
      this.resize();
    }
    sample.seconds = sample.frames = 0;
  }

  draw(run, monsters, dt, context, particles) {
    if (!this.world || !this.w || !this.h) return;
    this.measureFrame(dt);
    this.time += dt;
    this.needsFrame = false;
    const player = run.player;
    const c = this.ctx;
    const {w,h,camera} = this;
    camera.follow(player, dt);
    const z = camera.zoom;
    const vertical = z * camera.tilt;
    const rx = w / (z * 2);
    const ry = h / (vertical * 2);
    const project = (x,y) => camera.project(x,y,w,h);
    c.setTransform(this.ratio,0,0,this.ratio,0,0);
    c.fillStyle = '#24515a';
    c.fillRect(0,0,w,h);
    const left = Math.floor((camera.x - rx) / chunk);
    const right = Math.floor((camera.x + rx) / chunk);
    const top = Math.floor((camera.y - ry) / chunk);
    const bottom = Math.floor((camera.y + ry * 1.12) / chunk);
    const waves = [];
    const ground = [];
    for (let cy = top; cy <= bottom; cy++) {
      for (let cx = left; cx <= right; cx++) {
        const surface = this.surface(cx,cy);
        const [sx,sy] = project(cx * chunk,cy * chunk);
        c.drawImage(surface.sheet, sx, sy, chunk*z+.5, chunk*vertical+.5);
        if (this.effects) waves.push(...surface.waves);
        ground.push({surface,sx,sy});
      }
    }
    for (const {surface,sx,sy} of ground) {
      const margin = surface.margin * z;
      c.drawImage(surface.ground,sx-margin,sy-margin,surface.ground.width*z,surface.ground.height*z);
    }
    c.lineWidth = 1;
    for (const wave of waves) {
      const [x,y] = project(wave.x,wave.y);
      const phase = (Math.sin(this.time * 1.7 + wave.grain * 25) + 1) / 2;
      c.strokeStyle = 'rgba(202,235,221,' + (.08 + phase*.25) + ')';
      c.beginPath(); c.moveTo(x-phase*3,y); c.quadraticCurveTo(x+3,y-1.3,x+5+phase*6,y); c.stroke();
    }
    const list = this.world.region(camera.x,camera.y,rx+125,ry+196)
      .filter(o => o.kind !== 'monster' && o.kind !== 'grass' && (!(o.id in run.gathered) || run.elapsed >= run.gathered[o.id]));
    list.push(...monsters.active.values(), { ...player, kind: 'player' });
    list.sort((a,b) => a.y - b.y);
    const markers = [];
    for (const object of list) {
      const [x,y] = project(object.x,object.y);
      if (x < -120 || x > w+120 || y < -30 || y > h+205) continue;
      const dynamic = ['player','npc','monster'].includes(object.kind);
      c.setTransform(this.ratio*z,0,0,this.ratio*z,this.ratio*x,this.ratio*y);
      if (object.id === context?.id && context) {
        c.beginPath(); c.ellipse(0,2,18,7,0,0,Math.PI*2);
        c.strokeStyle = '#e3cf83bf'; c.lineWidth = 1.3; c.stroke();
      }
      if (object.kind === 'player') person(c,object);
      else if (object.kind === 'npc') person(c,{ facing: player.x < object.x ? -1 : 1 },object.role);
      else if (object.kind === 'monster') beast(c,object);
      else if (!dynamic) this.sprites.draw(c,object,this.detail,0,0);
      if (object.kind === 'npc' || object.kind === 'monster') markers.push({object,x,y});
    }
    c.setTransform(this.ratio,0,0,this.ratio,0,0);
    for (const {object,x,y} of markers) {
      if (object.kind === 'monster' && (object.chasing || object.hp < BALANCE.enemyHealth)) {
        c.fillStyle = '#201918'; c.fillRect(x-18,y-41,36,5);
        c.fillStyle = object.windup > 0 ? '#e6a46b' : '#b65447';
        c.fillRect(x-17,y-40,34*clamp(object.hp/BALANCE.enemyHealth,0,1),3);
      }
      if (object.kind === 'npc' && object.role === 'elder') {
        c.fillStyle = '#eac584';
        c.beginPath(); c.moveTo(x,y-62); c.lineTo(x+4,y-57); c.lineTo(x,y-52); c.lineTo(x-4,y-57); c.fill();
      }
    }
    if (player.swing > 0) {
      const [x,y] = project(player.x,player.y);
      c.strokeStyle = 'rgba(255,230,169,' + Math.min(1, player.swing * 5) + ')';
      c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(x+player.facing*13,y-18,27,15,-.17,
        player.facing > 0 ? -1.3 : 1.55, player.facing > 0 ? 1.4 : 4.3);
      c.stroke();
    }
    for (const part of particles) {
      const [x,y] = project(part.x,part.y);
      c.textAlign = 'center'; c.font = 'bold 14px system-ui';
      c.fillStyle = part.color;
      c.fillText(part.text,x,y-27-(1-part.life)*34);
    }
    if (!this.vignette) {
      this.vignette = c.createRadialGradient(w*.5,h*.46,w*.16,w*.5,h*.53,Math.max(w,h)*.68);
      this.vignette.addColorStop(0,'#151e1500');
      this.vignette.addColorStop(.7,'#0e201c1b');
      this.vignette.addColorStop(1,'#0a171889');
    }
    c.fillStyle = this.vignette; c.fillRect(0,0,w,h);
    if (player.flash > 0) { c.fillStyle = 'rgba(150,46,29,' + player.flash * .63 + ')'; c.fillRect(0,0,w,h); }
    if (this.effects) this.air(c,player);
    this.mapTime -= dt;
    if (this.mapTime <= 0) {
      this.mapTime = .25;
      if (!this.lastMap || Math.hypot(this.lastMap.x-player.x,this.lastMap.y-player.y) >= 12) {
        this.drawMap(this.mapCtx,player,false);
        this.lastMap = { x:player.x, y:player.y };
      }
    }
  }

  air(c,player) {
    const winter = this.world.biomeAt(player.x).id === 'winter';
    c.fillStyle = winter ? '#e7f5ee83' : '#eed29974';
    for (let i = 0; i < (winter ? 35 : 16); i++) {
      const x = (hash(3,i,8)*this.w + this.time*(winter ? 10 : 6)) % this.w;
      const y = (hash(9,i,2)*this.h + this.time*(winter ? 12 : 3)) % this.h;
      c.beginPath(); c.arc(x,y,.5+hash(14,i,3)*1.15,0,Math.PI*2); c.fill();
    }
  }

  drawMap(c, player, overview) {
    const {width: w,height: h} = c.canvas;
    const sx = overview ? w / WORLD.width : w / 900;
    const sy = overview ? h / WORLD.height : h / 900;
    const minX = overview ? 0 : player.x - 450;
    const minY = overview ? 0 : player.y - 450;
    const stepSize = 3;
    for (let y = 0; y < h; y += stepSize) {
      for (let x = 0; x < w; x += stepSize) {
        const wx = minX+x/sx;
        const wy = minY+y/sy;
        const kind = this.world.terrain(wx,wy);
        c.fillStyle = wet(kind) ? '#244a50' : kind === 'bridge' || kind === 'road' ? '#bca478' :
          kind === 'mountain' ? '#525c54' : BIOMES[this.world.biomeIndex(wx)].map;
        c.fillRect(x,y,stepSize,stepSize);
      }
    }
    for (const site of this.world.sites) {
      const x = (site.x-minX)*sx;
      const y = (site.y-minY)*sy;
      c.fillStyle = '#f2d497'; c.strokeStyle = '#2e2d25'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x,y-4); c.lineTo(x+5,y+1); c.lineTo(x+4,y+5); c.lineTo(x-4,y+5); c.lineTo(x-5,y+1); c.closePath();
      c.fill(); c.stroke();
      if (overview) {
        c.fillStyle = '#ede0b9'; c.font = 'bold 10px system-ui'; c.textAlign = 'center';
        c.strokeStyle = '#252f2b'; c.lineWidth = 2.4;
        const text = site.name.replace('Королевство ','');
        c.strokeText(text,x,y+(site.kind === 'kingdom' ? -9 : 17));
        c.fillText(text,x,y+(site.kind === 'kingdom' ? -9 : 17));
      }
    }
    const markX = (player.x-minX)*sx;
    const markY = (player.y-minY)*sy;
    c.fillStyle = '#f6e8c0'; c.strokeStyle = '#403022'; c.lineWidth = 1.4;
    c.beginPath(); c.arc(markX,markY,4,0,Math.PI*2); c.fill(); c.stroke();
  }
}
