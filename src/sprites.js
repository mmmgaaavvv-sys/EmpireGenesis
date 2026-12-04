import { hash } from './math.js';

const treeTones = [
  ['#193e3c','#245650','#337063','#66918a','#b4c9ca'],
  ['#203d2c','#36532a','#507137','#77934c','#a2a766'],
  ['#273f2f','#416043','#648150','#86965e','#b1a56a']
];

function shape(c, color, points, outline) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const p of points.slice(1)) c.lineTo(...p);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  if (outline) { c.strokeStyle = outline; c.lineWidth = 1; c.stroke(); }
}
function oval(c, color, x, y, rx, ry, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
  c.fill();
}
function line(c, color, width, ...points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const p of points.slice(1)) c.lineTo(...p);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}
function box(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function shade(c, size, spread = 1) {
  oval(c, '#0c201d24', size * .33, 1, size * 1.3, size * .33 * spread, -.13);
  oval(c, '#0e211e32', size * .18, 2, size, size * .23 * spread, -.09);
  oval(c, '#13241c30', 0, 1, size * .58, size * .13 * spread);
}

function tree(c, biome, variant) {
  const colors = treeTones[biome];
  const height = 69 + variant * 5;
  shade(c, 27, 1.25);
  shape(c, '#4a3426', [[-7,2],[-4,-10],[-3,-height+12],[4,-height+11],[5,-16],[8,0],[17,5],[7,5],[2,2],[-4,6]]);
  line(c, '#917248', 2.4, [-1,-3],[-1,-22],[0,-37]);
  if (biome === 2) {
    shape(c, '#706045', [[-8,4],[-3,-12],[1,-48],[9,-62],[14,-60],[7,-39],[6,-8],[11,2]]);
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const x = Math.cos(a) * (28 + i % 3 * 5);
      const y = -55 + Math.sin(a) * 16;
      c.beginPath(); c.moveTo(7,-56); c.quadraticCurveTo(x * .72, -81 + i % 3 * 4, x + 7, y + 11);
      c.quadraticCurveTo(x * .83, y - 4, 7,-58);
      c.fillStyle = colors[1 + i % 3]; c.fill();
      line(c, '#a5a16b', 1, [7,-56],[x * .64 + 7,y - 7],[x + 7,y + 8]);
    }
    return;
  }
  if (biome === 0 || variant % 2 === 0) {
    for (let i = 3; i >= 0; i--) {
      const y = -height + i * 13;
      const w = 11 + i * 5 + variant;
      shape(c, colors[0], [[0,y-12],[-w*.51,y+6],[-w-3,y+18],[-w*.69,y+17],[-w*.51,y+21],[0,y+17],[w*.38,y+21],[w+5,y+17],[w*.55,y+9]]);
      shape(c, colors[2], [[0,y-12],[-w*.54,y+6],[-w-2,y+16],[-w*.59,y+14],[-w*.32,y+17],[1,y+8]]);
      shape(c, colors[1], [[0,y-12],[w*.55,y+9],[w+3,y+16],[w*.54,y+13],[w*.29,y+17],[0,y+12]]);
      shape(c, biome === 0 ? colors[4] : colors[3], [[0,y-11],[-w*.47,y+4],[-w*.65,y+9],[-w*.21,y+5],[-w*.16,y+9],[2,y+1],[w*.39,y+7]]);
      line(c, '#d0cf951c', 1.2, [-w*.53,y+12],[-w*.22,y+8],[-3,y+7]);
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const px = (hash(77, variant, i) - .5) * 46;
      const py = -32 - hash(79, variant, i) * 35;
      const size = 13 + hash(80, i, variant) * 11;
      const points = Array.from({length: 11}, (_, j) => {
        const angle = j * Math.PI * 2 / 11;
        const r = size * (.76 + hash(33, i, j) * .26);
        return [px + Math.cos(angle) * r, py + Math.sin(angle) * r * .77];
      });
      shape(c, colors[i % 4], points);
      line(c, '#b4bc744a', 1, [px-size*.51,py-1],[px-size*.22,py-size*.37],[px+size*.12,py-size*.48]);
    }
  }
}
function rock(c, biome, large, variant) {
  const s = large ? 2.2 + variant * .17 : .68 + variant * .11;
  c.save(); c.scale(s, s);
  shade(c, large ? 24 : 15, 1.2);
  if (large) {
    shape(c, '#465052', [[-33,5],[-31,-13],[-22,-21],[-11,-10],[-3,1],[16,7],[1,12]]);
    shape(c, '#6e7670', [[-31,-13],[-22,-21],[-16,-15],[-22,-12],[-24,2],[-33,5]]);
  }
  shape(c, biome === 2 ? '#7a503d' : '#465650',
    [[-22,3],[-20,-12],[-9,-18],[8,-22],[19,-13],[24,-2],[16,6],[4,9]]);
  shape(c, biome === 2 ? '#b6805d' : '#8c9489', [[-20,-12],[-9,-18],[8,-22],[19,-13],[8,-8],[-3,-7],[-11,-3]]);
  shape(c, biome === 2 ? '#a56a50' : '#687971', [[-22,3],[-20,-12],[-11,-3],[-3,-7],[-4,5],[4,9]]);
  shape(c, '#242f2c76', [[8,-8],[19,-13],[24,-2],[16,6],[13,-1],[7,0]]);
  shape(c, biome === 0 ? '#d9e5df' : biome === 2 ? '#d2a372' : '#a1a291',
    [[-18,-13],[-9,-18],[8,-22],[16,-16],[8,-16],[3,-12],[-2,-15],[-8,-11],[-14,-12]]);
  line(c, '#cfbd936d', .8, [-14,-3],[-9,-6],[-3,-7],[4,-10]);
  line(c, '#2c3636a5', .9, [-2,4],[3,1],[5,-5]);
  c.restore();
}
function grass(c, biome, variant) {
  const colors = treeTones[biome];
  for (let i = 0; i < 15; i++) {
    const x = (hash(62, variant, i) - .5) * 39;
    const y = (hash(64, i, variant) - .5) * 19;
    const h = 2 + hash(67, i, variant) * 8;
    shape(c, colors[1 + i % 4], [[x,y],[x-2,y-h*.5],[x-2,y-h],[x+1,y-h*.60],[x+3,y-h*.95],[x+2,y]]);
    if (i % 5 === variant % 5) oval(c, biome === 0 ? '#eff4ed' : variant % 2 ? '#c6a66c' : '#9e889e', x+2,y-h,1,.85);
  }
}
function windowFrame(c, x, y) {
  box(c, '#674d35', x-1,y-1,10,12);
  box(c, '#322f29', x,y,8,10);
  box(c, '#e3ad62', x+1,y+1,6,8);
  line(c, '#68472e', 1, [x+4,y],[x+4,y+9]);
  line(c, '#68472e', 1, [x,y+4],[x+8,y+4]);
  box(c, '#b29a6d', x-1,y+10,10,2);
}
function building(c, biome, kind, variant) {
  const tower = kind === 'tower';
  const keep = kind === 'keep';
  const inn = kind === 'inn';
  const size = keep ? 1.66 : inn ? 1.16 : tower ? .85 : 1;
  const roof = biome === 0 ? ['#49616b','#324b59','#9ab6bc'] :
    biome === 2 ? ['#aa5c3c','#733f34','#ce8960'] : ['#a46541','#713f30','#ce9664'];
  c.save();
  c.scale(size, size);
  shade(c, 43, 2.1);
  const wall = keep || tower ? '#9d9b8b' : '#c2a47b';
  const wallDark = keep || tower ? '#636b64' : '#826b50';
  shape(c, wall, [[-37,-40],[14,-45],[15,-2],[-37,8]]);
  shape(c, wallDark, [[14,-45],[38,-57],[39,-16],[15,-2]]);
  shape(c, '#5c5849', [[-37,3],[15,-7],[39,-22],[39,-16],[15,0],[-37,9]]);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 5; i++) {
      const x = -34 + i * 9 + j % 2 * 4;
      const y = -34 + j * 8 - i * 1.5;
      line(c, '#604c3d52', .65, [x,y],[x+6,y-1]);
    }
  }
  line(c, '#574537', 3, [-35,4],[-35,-39]);
  line(c, '#65513b', 3, [13,-5],[13,-44]);
  line(c, '#72553a', 2, [-33,-14],[13,-22],[37,-36]);
  if (!tower) {
    windowFrame(c,-29,-30); windowFrame(c,1,-34);
  } else windowFrame(c,-21,-35);
  shape(c, '#4a372b', [[-19,5],[-19,-17],[-16,-22],[-8,-24],[-4,-20],[-4,2]]);
  shape(c, '#7c563a', [[-17,4],[-17,-17],[-14,-20],[-8,-21],[-6,-18],[-6,2]]);
  line(c, '#553b2c', 1, [-12,2],[-12,-19]);
  oval(c, '#d5ac5c', -8, -8, 1.3, 1.3);
  shape(c, roof[0], [[-43,-38],[-22,-71],[31,-79],[16,-44]]);
  shape(c, roof[1], [[31,-79],[44,-55],[16,-44]]);
  shape(c, roof[2], [[-23,-72],[31,-80],[31,-76],[-22,-68]]);
  for (let j = 0; j < 6; j++) {
    const t = j / 6;
    const left = -23 - 18 * t;
    const top = -69 + 30 * t;
    line(c, '#3e2b2a88', 1.15, [left,top],[left+55,top-9]);
    for (let i = 0; i < 7; i++) {
      const sx = left + 2 + i * 7.3 + (j % 2) * 2;
      line(c, '#e1b38b52', .7, [sx,top-i*1.18],[sx-2,top-i*1.18+4]);
    }
  }
  if (biome === 0) shape(c, '#c9ddd8af', [[-21,-69],[-5,-75],[28,-78],[22,-72],[9,-70],[-2,-66],[-10,-68],[-16,-62],[-31,-55]]);
  if (keep || tower) {
    line(c, '#503e32', 2, [10,-72],[10,-110]);
    shape(c, '#c79750', [[11,-110],[33,-104],[14,-100]]);
  } else {
    shape(c, '#735749', [[19,-66],[19,-84],[28,-87],[28,-69]]);
    shape(c, '#392f29', [[18,-85],[26,-89],[32,-86],[24,-82]]);
  }
  if (inn) {
    line(c, '#523821', 1.5, [25,-39],[44,-36],[44,-27]);
    shape(c, '#b98b51', [[35,-29],[48,-30],[48,-18],[35,-17]], '#543825');
    line(c, '#513626', 1.6, [39,-26],[41,-22],[45,-25]);
  }
  c.restore();
}
function wall(c, biome) {
  shade(c,34,1.3);
  shape(c,'#797b6c',[[-32,-20],[23,-25],[23,1],[-32,7]]);
  shape(c,'#515a52',[[23,-25],[31,-32],[31,-6],[23,1]]);
  for (let j = 0; j < 4; j++) {
    const top = -23+j*6;
    for (let i = 0; i < 7; i++) {
      const x = -31+i*8+(j%2)*3;
      const y = top-i*.72;
      shape(c,['#929382','#777d70','#888979'][(i+j)%3],[[x,y],[x+7.5,y-1],[x+7.5,y+4],[x,y+5]]);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -32+i*12;
    const y = -28-i*.95;
    shape(c,biome===0?'#c2d1cc':'#a5a18b',[[x,y],[x+8,y-1],[x+13,y-6],[x+4,y-5]]);
    shape(c,'#828574',[[x,y],[x+8,y-1],[x+8,y+6],[x,y+7]]);
  }
}
function resource(c, object) {
  shade(c, 15);
  if (object.kind === 'spring') {
    oval(c, '#30443a', 0, -2, 17, 10);
    oval(c, '#827b68', -1, -4, 17, 9);
    oval(c, '#4a6662', -1, -5, 13, 6);
    oval(c, '#639493', -2, -7, 11, 4);
    line(c, '#b0d8cc', 1, [-8,-7],[-3,-8],[2,-8]);
    for (let i = 0; i < 5; i++) {
      const x = -14 + i * 7;
      oval(c, i % 2 ? '#777965' : '#9c9783', x, 1 + Math.sin(i) * 2, 4, 2.8);
    }
  } else if (object.kind === 'sign') {
    line(c, '#503d27', 4, [0,2],[0,-27]);
    line(c, '#bb915d', 1, [-1,1],[-1,-24]);
    shape(c, '#a8834e', [[-13,-25],[6,-24],[15,-19],[9,-14],[-13,-15]], '#473622');
    line(c, '#e1b778', .8, [-11,-22],[7,-21],[11,-19]);
  } else if (object.item === 'wood') {
    for (let i = 0; i < 5; i++) {
      line(c, '#533a26', 4, [-15+i*4,1-i],[9+i,-7-i%2*5]);
      line(c, '#af8154', 1.35, [-15+i*4,0-i],[9+i,-8-i%2*5]);
      oval(c,'#b68e5d',-14+i*4,1-i,1.8,1.15);
    }
  } else {
    const isHerb = object.item === 'herb';
    for (let i = 0; i < 6; i++) {
      const x = i * 5 - 12;
      const y = -12 - Math.sin(i / 5 * Math.PI) * 7;
      line(c, '#42502f', 1.4, [0,2],[x*.45,y*.55],[x,y]);
      oval(c, i%2 ? '#728d46' : '#839653', x-2, y+4, 4.3, 2.1, .55);
      oval(c, i%2 ? '#486738' : '#658a48', x+2, y+1, 4.8, 2.4, -.4);
      oval(c, isHerb ? '#d5bce3' : '#a34546',x,y,2.25,2.35);
      oval(c, isHerb ? '#f2e1e8' : '#e9896e',x-.6,y-.8,.65,.7);
    }
  }
}

// Environmental sprites are baked on demand and shared across all chunks.
export class Sprites {
  cache = new Map();
  draw(c, object, detail, x, y, scale = 1) {
    const variant = Math.floor((object.seed ?? .64) * 16) % (detail ? 4 : 2);
    const key = [object.kind, object.biome, object.item, variant].join(',');
    if (!this.cache.has(key)) {
      const bounds = {
        tree: [60,112,123,131], grass: [26,28,54,46], rock: [24,31,59,46],
        mountain: [89,80,200,122], house: [57,91,126,112], inn: [65,106,144,136],
        keep: [92,184,206,218], tower: [53,96,111,118], wall: [48,45,101,66]
      };
      const [left,top,width,height] = bounds[object.kind] || [27,33,61,52];
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.translate(left,top);
      if (object.kind === 'tree') tree(ctx,object.biome,variant);
      else if (object.kind === 'grass') grass(ctx,object.biome,variant);
      else if (object.kind === 'rock' || object.kind === 'mountain') rock(ctx,object.biome,object.kind === 'mountain',variant);
      else if (object.kind === 'wall') wall(ctx,object.biome);
      else if (['house','inn','keep','tower'].includes(object.kind)) building(ctx,object.biome,object.kind,variant);
      else resource(ctx,object);
      this.cache.set(key,{canvas,left,top});
    }
    const sprite = this.cache.get(key);
    c.drawImage(sprite.canvas,x - sprite.left * scale,y - sprite.top * scale,
      sprite.canvas.width * scale,sprite.canvas.height * scale);
  }
}

const outfits = {
  elder: ['#546c55','#8fa475','#c6b49a'], merchant: ['#8f633a','#bf8a50','#47352b'],
  healer: ['#466e70','#78a3a0','#78503a'], innkeeper: ['#733f42','#9c5d5b','#5b3a2a'],
  player: ['#b88d68','#d3ad86','#493227'], armored: ['#675a41','#ac9062','#493227']
};
export function person(c, actor, role = 'player') {
  const isPlayer = role === 'player';
  const clothed = !isPlayer || !!actor.equipment?.armor;
  const [base, highlight, hair] = outfits[clothed && isPlayer ? 'armored' : role];
  const facing = actor.facing || 1;
  const stride = actor.moving ? Math.sin(actor.walk) * 4 : 0;
  const bob = actor.moving ? -Math.abs(Math.sin(actor.walk)) * 1.7 : 0;
  shade(c, 14);
  c.save();
  c.scale(facing, 1);
  c.translate(0,bob);
  if (actor.flash > 0) { c.shadowColor = '#ff774b'; c.shadowBlur = 8; }
  const legColor = clothed ? '#383a32' : '#a57959';
  const footColor = clothed ? '#3e3027' : '#b38a65';
  line(c, '#302b24', 5.8, [-4,-14],[-5-stride*.4,-7],[-5-stride,0]);
  line(c, legColor, 4.1, [-4,-13],[-5-stride*.4,-7],[-5-stride,-1]);
  line(c, '#302b24', 5.8, [3,-13],[4+stride*.6,-7],[4+stride,0]);
  line(c, legColor, 4.1, [3,-13],[4+stride*.6,-7],[4+stride,-1]);
  line(c, footColor, 3, [4+stride,0],[7+stride,0]);
  line(c, footColor, 3, [-5-stride,0],[-2-stride,0]);
  line(c, '#704f39', 4.9, [-6,-27],[-10+stride*.8,-20],[-9+stride,-14]);
  shape(c, base, [[-8,-28],[-5,-33],[4,-33],[8,-28],[7,-14],[4,-11],[-6,-12],[-8,-19]], '#544635');
  shape(c, highlight, [[-6,-28],[-3,-32],[4,-30],[5,-22],[1,-18],[-4,-20]]);
  if (!clothed) {
    line(c, '#c39b63', 1, [-6,-16],[7,-16]);
    shape(c,'#51463b',[[-5,-16],[6,-16],[3,-10],[-3,-10]]);
    line(c,'#936946',.9,[-2,-22],[2,-22]);
  } else {
    line(c, '#302c24', 2, [-6,-18],[7,-17]);
    line(c, '#cfb071', 1, [-1,-17],[2,-17]);
    line(c, '#cfad715b', 1, [-3,-29],[5,-25],[4,-18]);
  }
  const punch = actor.swing ? 11 * Math.sin(actor.swing / .25 * Math.PI) : 0;
  line(c, '#634632', 5.8, [6,-28],[9-stride*.3+punch*.45,-22],[8-stride+punch,-15-punch*.52]);
  line(c, highlight, 3.1, [6,-27],[9-stride*.3+punch*.45,-22],[8-stride+punch,-16-punch*.52]);
  if (actor.equipment?.weapon) {
    line(c, '#b0bfbb', 2.4, [8+punch,-16-punch*.52],[11+punch*1.8,-32-punch*.48]);
    line(c, '#ad8950', 1.8, [5+punch,-20-punch*.52],[12+punch,-19-punch*.52]);
  }
  oval(c, '#694a35', 0,-35,6.7,7.4);
  oval(c, '#c89b75', 1,-35,5.1,6.1);
  shape(c, hair, [[-6,-35],[-6,-41],[-1,-44],[4,-43],[7,-40],[4,-38],[0,-39],[-2,-33],[-4,-32]]);
  line(c, '#b18a665e', 1.2, [-4,-41],[-1,-43],[3,-42]);
  oval(c, '#352c22', 4,-35.7,.8,.7);
  oval(c, '#deb088', 6,-33,1.25,1.4);
  c.restore();
}
export function beast(c, actor) {
  const step = actor.moving ? Math.sin(actor.walk) * 5 : 0;
  const color = ['#8b9a96','#675958','#a97851'][actor.biome];
  const flash = actor.flash > 0;
  shade(c, 20);
  c.save();
  c.scale(actor.facing || 1,1);
  if (actor.windup > 0) c.translate(-2,1);
  for (let i = 0; i < 4; i++) {
    const x = [-13, 8, -10, 12][i];
    const motion = step * (i % 2 ? -1 : 1) * (i < 2 ? 1 : -.7);
    line(c, i < 2 ? '#363733' : '#514840', 4, [x,-10],[x+motion*.45,-5],[x+motion,0]);
    line(c, '#32332d', 1.7, [x+motion-1,0],[x+motion+2,0]);
  }
  shape(c, flash ? '#d59a7c' : color, [[-23,-13],[-16,-18],[-5,-20],[6,-18],[15,-24],[18,-19],[19,-13],[13,-7],[1,-7],[-8,-9],[-16,-7]], '#423831');
  shape(c, '#c5a88780', [[-20,-14],[-13,-18],[-3,-19],[7,-18],[13,-22],[9,-13],[-1,-12],[-11,-15]]);
  shape(c, flash ? '#edac84' : color, [[12,-21],[15,-29],[19,-24],[23,-25],[25,-21],[31,-17],[29,-12],[22,-13],[17,-11],[13,-14]], '#493832');
  shape(c, '#483e39', [[-21,-12],[-27,-13],[-33,-9],[-29,-16],[-24,-18],[-18,-15]]);
  oval(c, '#302824', 29,-16,2.7,1.8);
  oval(c, actor.windup > 0 ? '#ff7a56' : '#dfae60', 22,-20,1.4,1.15);
  c.restore();
}

// Item art uses the same earth tones and highlights as the world sprites.
export function itemIcon(c, id) {
  c.translate(16,16);
  shade(c,8);
  if (id === 'berries') resource(c,{kind:'forage',item:id});
  else if (id === 'herb' || id === 'wood') {
    c.scale(.73,.73); resource(c,{kind:'forage',item:id});
  } else if (id === 'water') {
    shape(c,'#7d6546',[[-4,-9],[3,-9],[3,-5],[7,-1],[8,7],[4,10],[-4,10],[-8,5],[-7,-2],[-4,-5]],'#463a2c');
    shape(c,'#739b9c',[[-6,0],[-3,-4],[3,-4],[6,0],[7,7],[4,9],[-4,8],[-6,5]],'#475b56');
    line(c,'#b4d4c9',1,[-4,1],[-3,-1],[-1,-1]);
    box(c,'#bd9464',-4,-10,7,3);
  } else if (id === 'bread') {
    oval(c,'#775035',0,1,10,7,-.3);
    oval(c,'#b7854e',-1,-1,10,6,-.32);
    for (let i = 0; i<3; i++) line(c,'#e0aa67',1.3,[-5+i*4,-4-i*.4],[-3+i*4,0-i*.5]);
  } else if (id === 'sword') {
    shape(c,'#d1ded7',[[10,-11],[7,-3],[-3,7],[-6,4],[3,-6]],'#56645d');
    line(c,'#849991',1,[-4,5],[8,-8]);
    line(c,'#d3a660',2,[-8,2],[-2,8]);
    line(c,'#976943',2,[-5,6],[-9,10]);
  } else if (id === 'coat') {
    shape(c,'#a47d51',[[-4,-9],[-11,-6],[-10,0],[-6,0],[-6,9],[6,9],[6,0],[10,0],[11,-6],[4,-9],[0,-6]],'#5a432f');
    line(c,'#d4a36c',1,[0,-6],[0,7]);
    for (let i = 0; i<3; i++) line(c,'#694e36',.8,[-5,-4+i*4],[5,-4+i*4]);
  } else if (id === 'letter') {
    shape(c,'#dcc397',[[-10,-6],[9,-9],[10,6],[-9,9]],'#846744');
    line(c,'#b49664',1,[-9,-6],[0,1],[9,-8]);
    oval(c,'#9e5547',0,1,2.5,2.1);
  } else if (id === 'hide') {
    shape(c,'#b68960',[[-10,-9],[-3,-7],[3,-8],[9,-11],[7,-4],[10,3],[5,5],[5,10],[0,7],[-7,9],[-6,4],[-10,0],[-7,-5]],'#694b35');
    line(c,'#dbb48b',1,[-6,-5],[-4,1],[-5,5]);
  } else {
    shape(c,'#c9c0a7',[[-10,-1],[6,-8],[11,0],[-6,8]],'#786d54');
    line(c,'#e8dfc4',1,[-7,1],[8,-5]);
    line(c,'#a39a81',1,[-5,5],[10,-1]);
    oval(c,'#944a43',2,0,2,1.2);
  }
}
