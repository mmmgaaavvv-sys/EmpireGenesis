import { BIOMES, KINGDOM_LABELS, START_LABELS, WORLD, BALANCE } from './config.js';
import { clamp, distance, hash, noise } from './math.js';

const { width, height, centers, shore, chunk, cell, crossingY, crossingHalfWidth } = WORLD;
const houses = [
  [-91,-63,'house'], [75,-85,'inn'], [-94,61,'house'], [91,56,'house'], [13,-120,'house']
];
const people = [
  [-27,-16,'elder','Староста'], [46,18,'merchant','Торговец'],
  [4,-58,'healer','Знахарка'], [-51,38,'innkeeper','Хозяин постоялого двора']
];

export class World {
  constructor(seed) {
    this.seed = seed;
    this.cache = new Map();
    this.sites = [];
    this.anchors = [];
    for (const [biome, center] of centers.entries()) {
      const x = center + Math.round(hash(seed, biome, 17) * 350 - 175);
      const y = crossingY + Math.round(hash(seed, biome, 18) * 250 - 125);
      const village = { id: 'v' + biome, index: biome, kind: 'village', name: START_LABELS[biome], x, y,
        radius: WORLD.villageRadius };
      const kingdom = { id: 'k' + biome, index: biome, kind: 'kingdom', name: KINGDOM_LABELS[biome],
        x: x + 440, y: y - 620, radius: WORLD.kingdomRadius };
      this.sites.push(village, kingdom);
      const start = { x: x - 86 + hash(seed, biome, 22) * 172, y: y + 265 + hash(seed, biome, 23) * 40 };
      this.anchors.push({ village, start });
    }
    this.fixed = this.sites.flatMap(site => this.siteObjects(site));
    for (const [biome, {start, village}] of this.anchors.entries()) {
      // Every origin has local supplies and a clearly marked route to safety.
      for (const [i, [dx, dy, kind, item]] of [
        [-41,-34,'forage','berries'], [44,-38,'spring','water'], [-61,37,'forage','herb'],
        [48,49,'forage','wood'], [-91,17,'forage','wood'], [95,23,'forage','wood'],
        [23,-84,'sign'], [0,-128,'forage','berries']
      ].entries()) this.fixed.push({ id: 'start-' + biome + '-' + i, x: start.x + dx, y: start.y + dy,
        kind, item, biome, site: village.id, fixed: true });
      this.fixed.push({ id: 'quest-' + biome, x: village.x + 287, y: village.y + 144,
        kind: 'monster', biome, fixed: true });
    }
  }

  siteObjects(site) {
    const { id, x, y, index, kind } = site;
    const extras = kind === 'kingdom' ? [
      [0,-125,'keep'],[-155,-114,'tower'],[155,-114,'tower'],[-155,43,'tower'],[155,43,'tower'],
      [-109,-136,'wall'],[-54,-141,'wall'],[52,-141,'wall'],[109,-136,'wall'],
      [-109,96,'wall'],[-58,96,'wall'],[59,96,'wall'],[110,96,'wall']
    ] : [];
    const buildings = [...houses.filter((_, i) => kind !== 'kingdom' || i !== 4), ...extras];
    return [
      ...buildings.map(([dx, dy, name], i) => ({ id: id + 'b' + i, x: x + dx, y: y + dy,
        kind: name, biome: index, solid: name === 'keep' ? 55 : name === 'tower' ? 19 : name === 'wall' ? 25 : 28 })),
      ...people.map(([dx, dy, role, name], i) => ({ id: id + 'n' + i, x: x + dx, y: y + dy,
        kind: 'npc', role, name, site: id, biome: index })),
      { id: id + '-well', x: x + 43, y: y + 69, kind: 'spring', item: 'water', fixed: true, biome: index },
      { id: id + '-sign', x: x + 12, y: y + 115, kind: 'sign', site: id, fixed: true, biome: index }
    ];
  }

  biomeIndex(x) { return clamp(Math.floor(x / 3600), 0, 2); }
  biomeAt(x) { return BIOMES[this.biomeIndex(x)]; }
  siteAt(x, y) { return this.sites.find(site => (site.x - x) ** 2 + (site.y - y) ** 2 < site.radius ** 2); }
  crossing(x) {
    const local = (x / 3600) % 1;
    return crossingY + Math.sin(local * 2 * Math.PI) ** 2 * 81 * Math.sin(x / 310 + this.seed % 17);
  }
  riverY(x, i) {
    const local = x - centers[i];
    return 2800 + Math.sin(local / 285 + this.seed % 20) * 116 + Math.sin(local / 119) * 29;
  }

  roadDistance(x, y, index, mid) {
    const { start, village } = this.anchors[index];
    const kingdom = this.sites[index * 2 + 1];
    const kingdomRoad = Math.hypot(x - kingdom.x, y - clamp(y, kingdom.y, mid));
    const villageRoad = Math.hypot(x - village.x, y - clamp(y, Math.min(mid, village.y), Math.max(mid, village.y)));
    return Math.min(Math.abs(y - mid), kingdomRoad, villageRoad,
      Math.hypot(x - village.x, y - clamp(y, village.y, start.y + 150)));
  }

  // Analytic terrain is shared by movement, generation, the minimap and rendering.
  terrain(x, y) {
    const i = this.biomeIndex(x);
    const center = centers[i];
    const coastX = 1617 - Math.abs(x - center) + 102 * Math.sin(y / 228 + i) + 41 * Math.sin(y / 74);
    const coastY = Math.min(y, height - y) - shore + 81 * Math.sin(x / 192) + 46 * Math.cos(x / 95);
    const coast = Math.min(coastX, coastY);
    const { start, village } = this.anchors[i];
    const kingdom = this.sites[i * 2 + 1];
    const villageDist = Math.hypot(x - village.x, y - village.y);
    const kingdomDist = Math.hypot(x - kingdom.x, y - kingdom.y);
    const startDist = Math.hypot(x - start.x, y - start.y);
    const questDist = Math.hypot(x - village.x - 287, y - village.y - 144);
    const mid = this.crossing(x);
    const spine = Math.abs(y - mid);
    const route = this.roadDistance(x, y, i, mid);
    const river = Math.abs(y - this.riverY(x, i));
    const lake = Math.hypot((x - (center + 665)) / 233, (y - (this.riverY(center + 665, i) + 66)) / 154)
      + .095 * Math.sin(x / 39) * Math.cos(y / 34);
    const ridge = noise(this.seed + 91, x / 233, y / 217) * .72 +
      noise(this.seed + 31, x / 91, y / 79) * .28;
    const protectedGround = villageDist < 232 || kingdomDist < 252 || startDist < 163 || questDist < 68;
    if (coast < 0) {
      return spine <= crossingHalfWidth && x > centers[0] && x < centers[2] ? 'bridge' : 'sea';
    }
    if ((river < WORLD.riverHalfWidth || lake < 1) && !protectedGround) {
      return Math.abs(x - village.x) < 24 ? 'bridge' : 'freshwater';
    }
    if (route < WORLD.roadHalfWidth || (Math.abs(x - village.x) < 11 && Math.abs(y - this.riverY(x, i)) < 100)) return 'road';
    if (!protectedGround && ridge > .79) return 'mountain';
    if (coast < 18 || (river < 32 || lake < 1.07) && !protectedGround) return 'bank';
    return 'land';
  }

  open(x, y, radius = BALANCE.radius) {
    if (x < radius || y < radius || x > width - radius || y > height - radius) return false;
    const terrain = this.terrain(x, y);
    return terrain !== 'sea' && terrain !== 'freshwater' && terrain !== 'mountain';
  }

  chunkAt(cx, cy) {
    const key = cx + ',' + cy;
    if (this.cache.has(key)) {
      const objects = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, objects);
      return objects;
    }
    const objects = this.fixed.filter(o => Math.floor(o.x / chunk) === cx && Math.floor(o.y / chunk) === cy);
    const seed = this.seed;
    for (let i = 0; i < WORLD.featuresPerChunk; i++) {
      const gx = cx * (chunk / cell) + i % (chunk / cell);
      const gy = cy * (chunk / cell) + Math.floor(i / (chunk / cell));
      const x = (gx + .12 + hash(seed + 31, gx, gy) * .76) * cell;
      const y = (gy + .12 + hash(seed + 37, gx, gy) * .76) * cell;
      const t = this.terrain(x, y);
      const biome = this.biomeIndex(x);
      const value = hash(seed + 12, gx, gy);
      const forest = noise(seed + 4, x / 244, y / 191);
      if (t === 'mountain' && value > .24) {
        objects.push({ id: key + 'm' + i, x, y, kind: 'mountain', seed: value, biome });
        continue;
      }
      if (t !== 'land' || this.siteAt(x, y) || this.fixed.some(o => distance(o, {x,y}) < (o.kind === 'monster' ? 57 : (o.solid || 21) + 8))) continue;
      const nearStart = distance(this.anchors[biome].start, {x,y}) < 133;
      const grove = Math.max(.04,(forest-.24) * 1.06);
      const roadside = this.roadDistance(x, y, biome, this.crossing(x)) < WORLD.roadClearance;
      const kind = roadside ? 'grass' : !nearStart && value < grove * (biome === 2 ? .42 : .92) ? 'tree' :
        value > .9 ? 'rock' : 'grass';
      objects.push({ id: key + 'o' + i, x, y, kind, seed: value, biome, solid: kind === 'tree' ? 8 : kind === 'rock' ? 10 : 0 });
    }
    for (let i = 0; i < WORLD.resourcesPerChunk; i++) {
      const x = (cx + hash(seed + 80, cx * 13 + i, cy)) * chunk;
      const y = (cy + hash(seed + 81, cx * 13 + i, cy)) * chunk;
      const biome = this.biomeIndex(x);
      if (this.terrain(x, y) !== 'land' || this.siteAt(x, y) || distance(this.anchors[biome].start, {x,y}) < 130 ||
        objects.some(o => distance(o, {x,y}) < (o.solid || 8) + 13)) continue;
      const item = ['berries','water','herb','wood'][i % 4];
      const kind = i === 8 ? 'monster' : item === 'water' ? 'spring' : 'forage';
      if (kind === 'monster' && this.sites.some(site => distance(site, {x,y}) < site.radius + 88)) continue;
      objects.push({ id: key + 'r' + i, x, y, kind, item, biome });
    }
    this.cache.set(key, objects);
    if (this.cache.size > WORLD.cache) this.cache.delete(this.cache.keys().next().value);
    return objects;
  }

  region(x, y, rx, ry = rx) {
    const objects = [];
    for (let cy = Math.max(0, Math.floor((y - ry) / chunk)); cy <= Math.min(Math.ceil(height / chunk) - 1, Math.floor((y + ry) / chunk)); cy++) {
      for (let cx = Math.max(0, Math.floor((x - rx) / chunk)); cx <= Math.min(Math.ceil(width / chunk) - 1, Math.floor((x + rx) / chunk)); cx++) {
        for (const object of this.chunkAt(cx, cy)) {
          if (Math.abs(object.x - x) <= rx && Math.abs(object.y - y) <= ry) objects.push(object);
        }
      }
    }
    return objects;
  }

  canMove(x, y, radius = BALANCE.radius) {
    if (![[-radius,0],[radius,0],[0,-radius],[0,radius],[0,0]].every(([dx,dy]) => this.open(x + dx, y + dy, radius))) return false;
    return !this.region(x, y, 78).some(o => o.solid && distance(o, {x,y}) < o.solid + radius);
  }

  clearStrike(from, to) {
    const span = distance(from,to);
    for (let length = 9; length < span - 6; length += 9) {
      const x = from.x + (to.x - from.x) * length / span;
      const y = from.y + (to.y - from.y) * length / span;
      if (!this.canMove(x,y,2)) return false;
    }
    return true;
  }

  move(actor, dx, dy, radius) {
    if (this.canMove(actor.x + dx, actor.y, radius)) actor.x += dx;
    if (this.canMove(actor.x, actor.y + dy, radius)) actor.y += dy;
  }

  spawn(index = Math.floor(hash(this.seed, 2, 99) * 3)) {
    const origin = this.anchors[index].start;
    for (let i = 0; i < 28; i++) {
      const angle = i * 2.39996;
      const point = { x: origin.x + Math.cos(angle) * i * 3, y: origin.y + Math.sin(angle) * i * 3 };
      if (this.canMove(point.x, point.y)) return point;
    }
    throw new Error('Не удалось найти безопасную точку появления');
  }
}
