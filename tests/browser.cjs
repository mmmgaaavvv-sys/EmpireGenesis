const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');

const base = process.env.GAME_URL || 'http://127.0.0.1:3000/';
const saveKey = 'empire-genesis:v1';

async function main() {
  const isWebKit = process.env.GAME_BROWSER === 'webkit';
  const browser = await (isWebKit ? webkit : chromium).launch(isWebKit ? {} : {
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox','--disable-dev-shm-usage']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ ...devices['iPhone 13'], viewport: { width:390,height:844 }, deviceScaleFactor:2, defaultTimeout:8000 });
    page.setDefaultTimeout(8000);
    await page.addInitScript(key => {
      const fixture = sessionStorage.getItem('test-checkpoint');
      if (fixture) {
        localStorage.setItem(key,fixture);
        sessionStorage.removeItem('test-checkpoint');
      }
    },saveKey);
    page.on('pageerror',error => errors.push(error.message));
    page.on('response',response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
    const btn = name => page.getByRole('button',{name,exact:true});
    const tap = name => btn(name).tap();
    const waitPanel = async title => { await page.getByRole('heading',{name:title,exact:true}).waitFor(); };
    const value = async () => page.evaluate(key => JSON.parse(localStorage.getItem(key)),saveKey);
    const checkpoint = async (mode, stage) => {
      await page.evaluate(async ({key,mode,stage}) => {
        const { World } = await import('/src/world.js');
        const { newRun } = await import('/src/player.js');
        const { BALANCE } = await import('/src/config.js');
        const state = JSON.parse(localStorage.getItem(key));
        if (!state[mode]) state[mode] = newRun(mode,new World(828299),1);
        const run = state[mode];
        const world = new World(run.seed);
        const p = run.player;
        const index = world.biomeIndex(run.origin.x);
        const npc = (role, place = 'v'+index) => world.fixed.find(o => o.role === role && o.site === place);
        const move = o => { p.x=o.x; p.y=o.y; };
        if (stage === 'elder') { move(npc('elder')); p.inventory.wood=3; }
        if (stage === 'delivery') move(npc('elder','k'+index));
        if (stage === 'merchant') move(npc('merchant'));
        if (stage === 'healer') { move(npc('healer')); p.wounds=2; p.hp=38; p.coins=Math.max(p.coins,10); }
        if (stage === 'innkeeper') { move(npc('innkeeper')); p.hunger=20; }
        if (stage === 'hunt') {
          const o = world.fixed.find(e => e.id === 'quest-'+index);
          // The quest monster spawns on clear terrain next to its approach.
          move({ x:o.x-25,y:o.y });
          p.equipment.weapon = 'sword';
          p.inventory.sword = 1;
          p.protection = 0;
        }
        if (stage === 'bridge') move({x:3598,y:world.crossing(3598)});
        if (stage === 'death') {
          move(run.origin); p.protection=0; p.thirst=0; p.hp=.09;
          p.inventory.wood=3; p.inventory.berries=2;
          p.hunger=BALANCE.startingNeed;
        }
        sessionStorage.setItem('test-checkpoint',JSON.stringify(state));
      },{key:saveKey,mode,stage});
      await page.reload();
      if (mode === 'hardcore') { await tap('Хардкор'); await tap('Продолжить хардкор'); }
      else await tap('Продолжить');
    };
    await page.goto(base);
    assert.equal(await btn('Продолжить').isDisabled(),true);
    if (process.env.GAME_SCREENSHOTS) await page.screenshot({path:process.env.GAME_SCREENSHOTS+'/menu.png'});
    await tap('Новая игра');
    await page.locator('#world').waitFor({state:'visible'});
    const initial = (await value()).normal;
    assert.deepEqual(initial.player.inventory,{});
    if (process.env.GAME_SCREENSHOTS) await page.screenshot({path:process.env.GAME_SCREENSHOTS+'/field.png'});
    await tap('Взаимодействие');
    await tap('Взаимодействие');
    assert.equal((await value()).normal.player.inventory.berries,1);
    assert.equal((await value()).normal.player.inventory.water,1);
    await tap('Инвентарь');
    await waitPanel('Сумка и навыки');
    await page.locator('.row').filter({hasText:'Лесные ягоды'}).getByRole('button',{name:'Использовать'}).tap();
    assert.equal((await value()).normal.player.inventory.berries,undefined);
    await tap('Закрыть');
    await tap('Открыть карту мира');
    await waitPanel('Карта мира');
    await tap('Закрыть');

    if (!isWebKit) {
      const client = await page.context().newCDPSession(page);
      const stick = await page.locator('#stick').boundingBox();
      const x = Math.round(stick.x+stick.width*.5);
      const y = Math.round(stick.y+stick.height*.18);
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await page.waitForTimeout(480);
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await tap('Настройки');
      await tap('Сохранить и выйти в меню');
      const moved = (await value()).normal;
      assert(moved.player.y < initial.player.y-27,'touch joystick moves the player north');
      await tap('Новая игра');
      await waitPanel('Начать заново?');
      await tap('Отмена');
      assert.equal((await value()).normal.seed,initial.seed);
    }

    await checkpoint('normal','elder');
    await tap('Взаимодействие');
    await waitPanel('Староста');
    const gather = page.locator('.row').filter({hasText:'Тепло для очага'});
    await gather.getByRole('button',{name:'Принять'}).tap();
    await gather.getByRole('button',{name:'Награда'}).tap();
    await page.locator('.row').filter({hasText:'Письмо через перевал'}).getByRole('button',{name:'Принять'}).tap();
    await page.locator('.row').filter({hasText:'Зверь у тропы'}).getByRole('button',{name:'Принять'}).tap();
    await checkpoint('normal','delivery');
    await tap('Взаимодействие');
    await tap('Передать');
    let run = (await value()).normal;
    assert.equal(run.player.coins,28);
    assert.equal(run.player.level,2);
    assert.equal(run.player.inventory.letter,undefined);
    await checkpoint('normal','merchant');
    await tap('Взаимодействие');
    await tap('Торговать');
    await page.locator('.row').filter({hasText:'Железный меч'}).getByRole('button',{name:'Купить'}).tap();
    assert.equal((await value()).normal.player.inventory.sword,1);
    await page.locator('.row').filter({hasText:'Железный меч'}).getByRole('button',{name:'Продать'}).tap();
    assert.equal((await value()).normal.player.inventory.sword,undefined);
    await checkpoint('normal','healer');
    await tap('Взаимодействие');
    await tap('Лечиться · 6 монет');
    assert.equal((await value()).normal.player.wounds,0);
    await checkpoint('normal','innkeeper');
    await tap('Взаимодействие');
    await tap('Отдохнуть · 4 монет');
    assert((await value()).normal.player.hunger > 40);

    await checkpoint('normal','hunt');
    await page.waitForTimeout(120);
    for (let i=0; i<4 && !(await value()).normal.monstersKilled; i++) {
      await tap('Атака');
      await page.waitForTimeout(550);
    }
    assert.equal((await value()).normal.monstersKilled,1);
    await checkpoint('normal','bridge');
    await page.locator('#world').click({position:{x:188,y:325}});
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(510);
    await page.keyboard.up('ArrowRight');
    await tap('Настройки');
    await tap('Сохранить и выйти в меню');
    assert((await value()).normal.player.x > 3620);

    await checkpoint('normal','death');
    await waitPanel('Вы погибли');
    const once = (await value()).normal.deaths;
    await page.reload();
    await tap('Продолжить');
    await waitPanel('Вы погибли');
    assert.equal((await value()).normal.deaths,once);
    await tap('Возродиться');
    run = (await value()).normal;
    assert.equal(run.player.inventory.wood,undefined);
    assert.equal(run.player.inventory.berries,2);
    assert.equal(run.player.level,2);

    await tap('Настройки');
    await tap('Сохранить и выйти в меню');
    await tap('Хардкор');
    await tap('Хранилище наследия');
    assert.equal(await page.locator('.legacy .item-icon').count(),10);
    await tap('Назад');
    await tap('Новый забег');
    assert((await value()).hardcore);
    await checkpoint('hardcore','death');
    await waitPanel('Забег окончен');
    let state = await value();
    assert.equal(state.hardcore,null);
    assert.equal(state.history[0].reason,'Обезвоживание');
    assert.equal(state.normal.seed,initial.seed);
    await tap('В главное меню');
    await tap('Статистика');
    assert.match(await page.locator('#panel-body').innerText(),/Обезвоживание/);
    await tap('Закрыть');
    await tap('Хардкор');
    await tap('Новый забег');
    state = await value();
    assert(state.hardcore);
    assert.equal(state.history.length,1);

    const metrics = await page.evaluate(async () => {
      const frames = [];
      let previous = performance.now();
      for(let i=0;i<90;i++) await new Promise(resolve=>requestAnimationFrame(t=>{
        frames.push(t-previous); previous=t; resolve();
      }));
      const sorted = frames.slice(2).sort((a,b)=>a-b);
      return {width:innerWidth, height:innerHeight, scroll:document.documentElement.scrollWidth,
        framesPerSecond: Math.round(1000/(sorted.reduce((a,b)=>a+b,0)/sorted.length)),
        p95ms: Math.round(sorted[Math.floor(sorted.length*.95)]) };
    });
    assert.equal(metrics.width,metrics.scroll);
    assert(metrics.framesPerSecond >= 25,JSON.stringify(metrics));
    for (const size of [{width:320,height:568},{width:430,height:932}]) {
      await page.setViewportSize(size);
      const stick = await page.locator('#stick').boundingBox();
      const attack = await btn('Атака').boundingBox();
      assert(stick.x >= 0 && stick.y+stick.height <= size.height);
      assert(attack.x+attack.width <= size.width && attack.y+attack.height <= size.height);
    }
    assert.deepEqual(errors,[]);
    console.log((isWebKit ? 'WebKit' : 'Chromium') + ' mobile scenario passed.',metrics);
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
