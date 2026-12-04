import { VERSION } from './config.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { SaveStore } from './save.js';
import { UI } from './ui.js';

const select = id => document.getElementById(id);
select('version').textContent = 'v' + VERSION;
let storage;
try { storage = window.localStorage; } catch { storage = null; }
const game = new Game(new SaveStore(storage),new Renderer(select('world'),select('minimap')));
game.ui = new UI(game);
game.input = new Input(select('stick'),select('thumb'),{
  KeyE: () => game.interact(), Space: () => game.strike(),
  KeyI: () => { if (!game.ui.open) game.ui.inventory(); },
  KeyJ: () => { if (!game.ui.open) game.ui.quests(); },
  KeyM: () => { if (!game.ui.open) game.ui.map(); },
  Escape: () => game.ui.open ? game.ui.close() : game.ui.settings()
});
window.addEventListener('pagehide',() => game.save());
document.addEventListener('visibilitychange',() => {
  if (document.hidden) { game.input.reset(); game.save(); }
});
document.addEventListener('contextmenu',event => event.preventDefault());
requestAnimationFrame(time => game.loop(time));
