const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const legacySource=fs.readFileSync(path.join(__dirname,'../gogatki/modules/depo-plus.js'),'utf8');
const source = fs.readFileSync(path.join(__dirname, '../gogatki/modules/stos-plus.js'), 'utf8');
const dockSource = fs.readFileSync(path.join(__dirname, '../gogatki/dock.js'), 'utf8');
const item = (id, name, x, y = 0, extra = {}) => ({ id, loc: 'd', cl: 9, tpl: id, name, x, y, stat: 'rarity=unique;lvl=100', ...extra });
let checks = 0;
async function fixture(browser, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  page.setDefaultTimeout(6000);
  const errors = [], external = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('request', r => external.push(r.url()));
  await page.setContent('<style>.depo{width:200px;height:80px}</style><div class="depo" id="depo"></div>');
  await page.evaluate(({ options, source, dockSource, legacySource }) => {
    window.unsafeWindow = window; window.saved = {'stos-plus:global:v1':{automatic:options.stos===true,toast:false},...options.saved};
    window.GM_getValue = (k, d) => saved[k] ?? d; window.GM_setValue = (k, v) => saved[k] = structuredClone(v);
    window.test = { items: structuredClone(options.items || {}), requests: [], active: 0, live: 0, maxLive: 0, options };
    const timeout = window.setTimeout.bind(window);
    window.setTimeout = (f, delay, ...args) => timeout(f, delay === 150 ? 2 : delay === 10000 && options.fastTimeout ? 100 : delay, ...args);
    const width = options.width || 4, height = options.height || 3;
    test.ranges = options.ranges || [{ xStart: 0, xEnd: width, yStart: 0, yEnd: height }, { xStart: width, xEnd: width * 2, yStart: 0, yEnd: height }];
    const table = () => {
      const out = {};
      for (const i of Object.values(test.items).filter(i => i.loc === 'd')) { (out[i.x] ||= {})[i.y] ||= {}; out[i.x][i.y][i.id] = { itemData: i }; }
      if (options.hiddenItem) (out[0] ||= {})[0] = { 99999: { itemData: { id: 99999 } } };
      return out;
    };
    test.depot = { getVisible: () => test.active, getDepoOpenTabs: () => ({ getSlotsDataToFindFirstFreeSlot: token => test.ranges[token] }), getDepoItemTable: table };
    const setAmount=(it,n)=>({...it,stat:it.stat.replace(/((?:^|;)(?:amount|ammo)=)\d+/g,(_,p)=>p+n)});
    const amount=it=>Number(/(?:^|;)(?:amount|ammo)=(\d+)/.exec(it?.stat||'')?.[1]||1);
    const native = function(packet, extra) {
      test.parserThis = this; test.parserExtra = extra;
      if (typeof packet === 'string') packet = JSON.parse(packet);
      for (const [id, patch] of Object.entries(packet.item || {})) {
        if (patch.del) delete test.items[id]; else test.items[id] = { ...test.items[id], ...patch, id: Number(id) };
      }
      if (options.mutate) delete packet.item;
      return 42;
    };
    window.Engine = { hero: { d: { id: 100 } }, map: {}, items: { fetchLocationItems: loc => Object.values(test.items).filter(i => i.loc === loc).map(d => options.wrapped ? { d } : d), getItemById: id => test.items[id] && { d: test.items[id] } }, communication: { parseJSON: native }, depo: test.depot, lock: { check: () => !!test.battle } };
    if(options.merge) Engine.heroEquipment={getFreeSlots:()=>options.freeSlots??10};
    if(options.menus) Engine.interface={showPopupMenu:function(...args){test.menuThis=this;test.menuArgs=args;if(test.throwMenu)throw Error('Native menu error');return 42;}};
    if (options.noGeometry) delete Engine.depo.getDepoOpenTabs;
    if (options.si) { window.hero = { id: 100 }; window.g = { item: test.items, depo: { vis: true } }; window.parseInput = native; window.Engine = undefined; }
    test.parse = packet => Engine ? Engine.communication.parseJSON(packet) : parseInput(packet);
    window._g = (q, cb) => {
      test.requests.push(q); test.live++; test.maxLive = Math.max(test.maxLive, test.live);
      if (options.noResponse) return;
      const respond = () => {
        test.live--;
        if (options.reject) { test.parse({ e: 'error', w: 'Nie można przesunąć przedmiotu.' }); return; }
        if(options.merge && q.startsWith('depo&get=')){
          const id=Number(q.split('=')[1]);let x=0;while(Object.values(test.items).some(i=>i.loc==='g'&&i.x===x&&i.y===0))x++;
          test.parse({item:{[id]:{loc:'g',x,y:0}}});return;
        }
        if(options.merge && q.startsWith('depo&put=')){
          const p=new URLSearchParams(q),id=Number(p.get('put')),x=Number(p.get('x')),y=Number(p.get('y'));
          if(Object.values(test.items).some(i=>i.loc==='d'&&i.x===x&&i.y===y))throw Error('Put onto occupied field');
          test.parse({item:{[id]:{loc:'d',x,y}}});return;
        }
        if(options.merge && q.startsWith('moveitem&')){
          const p=new URLSearchParams(q),a=test.items[p.get('id')],b=Object.values(test.items).find(i=>i.loc==='g'&&i.id!==a.id&&i.x===Number(p.get('x'))&&i.y===Number(p.get('y')));
          if(!b)throw Error('Missing merge target');const n=Math.min(amount(a),Number(/(?:^|;)capacity=(\d+)/.exec(b.stat)[1])-amount(b));
          test.parse({item:{[b.id]:setAmount(b,amount(b)+n),[a.id]:amount(a)===n?{del:1}:setAmount(a,amount(a)-n)}});return;
        }
        if (!/^depo&move=\d+&x=\d+&y=\d+$/.test(q)) throw Error('Unexpected game operation: ' + q);
        const params = new URLSearchParams(q), id = Number(params.get('move')), x = Number(params.get('x')), y = Number(params.get('y'));
        assertMove(id, x, y);
        test.parse({ item: { [id]: { x, y, loc: 'd' } }, e: 'ok' }); cb?.({ e: 'ok' });
      };
      if (options.delay) timeout(respond, options.delay); else respond();
    };
    function assertMove(id, x, y) {
      if (!test.items[id] || test.items[id].loc !== 'd') throw Error('Invalid source');
      if (!test.ranges.some(r => x >= r.xStart && x < r.xEnd && y >= r.yStart && y < r.yEnd)) throw Error('Out of bounds');
      if (Object.values(test.items).some(i => i.loc === 'd' && Number(i.x) === x && Number(i.y) === y)) throw Error('Occupied destination');
    }
    test.installLegacy=()=>new Function('GogatkiRuntime','unsafeWindow','GM_getValue','GM_setValue',legacySource)({register:d=>d.start()},window,GM_getValue,GM_setValue);
    if(options.legacy)test.installLegacy();
    new Function('GogatkiRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', source)({ register: d => d.start() }, window, GM_getValue, GM_setValue);
    if (options.dock) new Function('GogatkiDockRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', dockSource)({ register: d => window.__gogatkiTileDock = d.create() }, window, GM_getValue, GM_setValue);
  }, { source, options, dockSource, legacySource });
  const host = page.locator('#gogatki-depo-plus');
  if (options.dock) await page.locator('#gogatki-tile-dock .gogatki-dock-toggle').click(); else if(await page.locator('#gogatki-stos-plus .panel').evaluate(e=>e.classList.contains('collapsed')))await page.locator('#gogatki-stos-plus').getByRole('button',{name:'Stos+ — rozwiń lub zwiń'}).click();
  await page.locator('#gogatki-stos-plus').getByRole('tab',{name:'Depozyt',exact:true}).click();
  await host.locator('.organizer > summary').click();
  await page.waitForFunction(()=>!!window.__gogatkiDepoPlus.host.shadowRoot.querySelector('.organizer-info').textContent);
  const finished = async () => { await page.waitForFunction(() => window.__gogatkiDepoPlus.host.shadowRoot.querySelector('.stop').hidden); };
  const sort = async (mode = 'name') => { await host.locator('.sort-by').selectOption(mode); await host.locator('.sort-tab').click(); await finished(); };
  const move = async (id, col, row) => { await host.locator('.move-item').selectOption(String(id)); await host.locator('.move-column').fill(String(col)); await host.locator('.move-row').fill(String(row)); await host.locator('.move-item-button').click(); await finished(); };
  return { page, host, sort, move, finished, async done() { assert.deepEqual(errors, []); assert.deepEqual(external, []); assert.ok(await page.evaluate(() => test.maxLive <= 1)); await page.close(); } };
}
module.exports={fixture,item};
if(require.main===module)(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'], headless: true });
  try {
    {
      const f = await fixture(browser, { items: { 1: item(1, 'Zbroja', 3, 2), 2: item(2, 'Amulet', 1, 0), 3: item(3, 'Torba poza depo', 0, 0, { loc: 'g' }), 4: item(4, 'Inna zakładka', 4, 2) }, dock: true });
      assert.deepEqual(await f.page.evaluate(() => test.requests), []);
      assert.equal(await f.page.locator('#gogatki-stos-plus .panel').evaluate(e => e.getBoundingClientRect().width), 242);
      await f.sort();
      assert.deepEqual(await f.page.evaluate(() => [test.items[2].x, test.items[2].y, test.items[1].x, test.items[1].y, test.items[4].x, test.items[4].y]), [0, 0, 1, 0, 4, 2]);
      assert.match(await f.host.locator('.operation').textContent(), /posortowana/);
      const count = await f.page.evaluate(() => test.requests.length); await f.sort(); assert.equal(await f.page.evaluate(() => test.requests.length), count);
      assert.equal(await f.host.locator('main').evaluate(e => e.scrollWidth > e.clientWidth), false);
      checks += 6; await f.done();
    }
    for (const mode of ['type', 'level', 'rarity']) {
      const f = await fixture(browser, { items: { 1: item(1, 'A', 1, 0, { cl: 16, stat: 'rarity=heroic;lvl=30' }), 2: item(2, 'B', 0, 0, { cl: 9, stat: 'rarity=legendary;lvl=50' }) } });
      await f.sort(mode); assert.deepEqual(await f.page.evaluate(() => [test.items[2].x, test.items[1].x]), [0, 1]);
      assert.equal(await f.page.evaluate(() => saved['depo-plus:global:v1'].sortBy), mode); checks += 2; await f.done();
    }
    {
      const f = await fixture(browser, { items: { 1: item(1, 'B', 0), 2: item(2, 'A', 1) }, delay: 30, mutate: true, wrapped: true });
      await f.sort();
      assert.deepEqual(await f.page.evaluate(() => [test.items[1].x, test.items[2].x, test.requests.length]), [1, 0, 3]);
      checks++; await f.done();
    }
    {
      const f = await fixture(browser, { items: { 1: item(1, 'A', 0), 2: item(2, 'B', 1) } });
      await f.move(1, 4, 3); assert.deepEqual(await f.page.evaluate(() => [test.items[1].x, test.items[1].y]), [3, 2]);
      await f.move(1, 2, 1); assert.deepEqual(await f.page.evaluate(() => [test.items[1].x, test.items[1].y, test.items[2].x, test.items[2].y]), [1, 0, 3, 2]);
      checks += 2; await f.done();
    }
    {
      const f = await fixture(browser, { items: { 1: item(1, 'Z', 0), 2: item(2, 'A', 1), 3: item(3, 'Stały', 4) } });
      await f.page.evaluate(() => test.active = 1); await f.page.waitForTimeout(1100);
      await f.page.evaluate(() => test.active = 0); await f.page.waitForTimeout(1100);
      await f.move(3, 3, 1); assert.deepEqual(await f.page.evaluate(() => [test.items[3].x, test.items[3].y]), [2, 0]);
      checks++; await f.done();
    }
    {
      const full = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, item(i + 1, String(12 - i).padStart(2, '0'), i % 4, Math.floor(i / 4))]));
      const f = await fixture(browser, { items: { ...full, 20: item(20, 'Poza', 4) } });
      await f.sort(); assert.deepEqual(await f.page.evaluate(() => test.requests), []); assert.match(await f.host.locator('.operation').textContent(), /wolne pole/);
      await f.page.evaluate(() => test.active = 1); await f.page.waitForTimeout(1100); await f.page.evaluate(() => test.active = 0); await f.page.waitForTimeout(1100);
      await f.sort();
      assert.deepEqual(await f.page.evaluate(() => Array.from({ length: 12 }, (_, i) => Object.values(test.items).find(t => t.x === i % 4 && t.y === Math.floor(i / 4)).name)), Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')));
      assert.deepEqual(await f.page.evaluate(() => [test.items[20].x, test.items[20].y]), [4, 0]);
      checks += 4; await f.done();
    }
    for (const options of [
      { width: 14, height: 8, items: { 1: item(1, 'A', 0) }, col: 14, row: 8, target: [13, 7] },
      { ranges: [{ xStart: 20, xEnd: 24, yStart: 5, yEnd: 8 }], items: { 1: item(1, 'A', 21, 6) }, col: 1, row: 1, target: [20, 5] }
    ]) {
      const f = await fixture(browser, options); await f.move(1, options.col, options.row);
      assert.deepEqual(await f.page.evaluate(() => [test.items[1].x, test.items[1].y]), options.target);
      checks++; await f.done();
    }
    {
      const f = await fixture(browser, { items: { 1: item(1, 'A', 1) } });
      for (const value of ['0', '1.5', '5']) { await f.host.locator('.move-column').fill(value); await f.host.locator('.move-item-button').click(); }
      assert.deepEqual(await f.page.evaluate(() => test.requests), []);
      await f.page.evaluate(() => document.getElementById('depo').classList.add('depo-clan'));
      await f.page.waitForTimeout(1100); assert.equal(await f.host.locator('.sort-tab').isDisabled(), true);
      checks += 2; await f.done();
    }
    // Dense grids, holes, cycles and ties: check the resulting order and preserve every ID/stat.
    for (let seed = 1; seed <= 12; seed++) {
      let rand = seed; const random = () => (rand = (rand * 16807) % 2147483647) / 2147483647;
      const positions = Array.from({ length: 12 }, (_, i) => i).sort(() => random() - .5), count = 3 + seed % 9;
      const items = Object.fromEntries(Array.from({ length: count }, (_, i) => [i + 1, item(i + 1, 'Przedmiot ' + ((seed * 7 + i * 3) % 20), positions[i] % 4, Math.floor(positions[i] / 4), { stat: 'amount=5;capacity=100;permbound' })]));
      const f = await fixture(browser, { items }); await f.sort();
      const actual = await f.page.evaluate(() => Object.values(test.items).sort((a, b) => a.y - b.y || a.x - b.x));
      const compare = new Intl.Collator('pl', { numeric: true, sensitivity: 'base' }).compare;
      assert.deepEqual(actual.map(i => i.name), Object.values(items).map(i => i.name).sort(compare));
      assert.deepEqual(actual.map(i => i.id).sort((a, b) => a - b), Object.values(items).map(i => i.id));
      assert.ok(actual.every((it, i) => it.x === i % 4 && it.y === Math.floor(i / 4) && it.stat === 'amount=5;capacity=100;permbound'));
      checks += 3; await f.done();
    }
    for (const options of [{ reject: true }, { noResponse: true, fastTimeout: true }]) {
      const f = await fixture(browser, { ...options, items: { 1: item(1, 'B', 0), 2: item(2, 'A', 1) } });
      await f.sort(); await f.page.waitForTimeout(150);
      assert.equal(await f.page.evaluate(() => test.requests.length), 1); assert.match(await f.host.locator('.operation').textContent(), /Nie można|Brak potwierdzenia/);
      // A deliberately unanswered request remains in flight at the simulated transport layer.
      if (options.noResponse) await f.page.evaluate(() => test.live = 0);
      checks += 2; await f.done();
    }
    for (const options of [{ noGeometry: true }, { si: true }, { hiddenItem: true }, { items: { 1: item(1, 'A', 0), 2: item(2, 'B', 0) } }]) {
      const f = await fixture(browser, { items: { 1: item(1, 'A', 1) }, ...options });
      if (await f.host.locator('.sort-tab').isEnabled()) await f.sort();
      assert.deepEqual(await f.page.evaluate(() => test.requests), []); checks++; await f.done();
    }
    for (const action of ['stop', 'tab', 'close', 'battle', 'character', 'change', 'engine', 'pagehide']) {
      const f = await fixture(browser, { items: { 1: item(1, 'B', 0), 2: item(2, 'A', 1) }, delay: 250 });
      await f.host.locator('.sort-by').selectOption('name'); await f.host.locator('.sort-tab').click();
      if (action === 'stop') await f.host.locator('.stop').click();
      else await f.page.evaluate(action => {
        if (action === 'tab') test.active = 1;
        if (action === 'close') document.querySelector('.depo').hidden = true;
        if (action === 'battle') test.battle = true;
        if (action === 'character') Engine.hero.d.id = 101;
        if (action === 'engine') Engine = { ...Engine };
        if (action === 'change') test.items[9] = { id: 9, loc: 'd', name: 'Zmiana', x: 3, y: 2 };
        if (action === 'pagehide') dispatchEvent(new Event('pagehide'));
      }, action);
      await f.page.waitForTimeout(500); assert.equal(await f.page.evaluate(() => test.requests.length), 1);
      checks++; await f.done();
    }
    {
      const f = await fixture(browser, { items: { 1: item(1, 'B', 0), 2: item(2, 'A', 1) }, delay: 100, dock: true });
      await f.host.locator('.sort-by').selectOption('name'); await f.host.locator('.sort-tab').click(); await f.page.locator('#gogatki-tile-dock .gogatki-dock-toggle').click();
      await f.finished(); assert.deepEqual(await f.page.evaluate(() => [test.items[2].x, test.items[1].x]), [0, 1]);
      assert.equal(await f.page.locator('#gogatki-tile-dock .gogatki-dock-toggle').evaluate(e => e.getBoundingClientRect().width), 28);
      checks += 2; await f.done();
    }
    {
      const f = await fixture(browser, { items: { 1: item(1, 'B', 0), 2: item(2, 'A', 1) }, noResponse: true });
      await f.host.locator('.sort-tab').click();
      await f.page.evaluate(() => test.parse({ e: 'ok', item: { 2: { stat: 'lvl=100;rarity=unique' } } }));
      await f.page.waitForTimeout(100); assert.equal(await f.page.evaluate(() => test.requests.length), 1);
      await f.host.locator('.stop').click(); await f.finished(); checks++; await f.done();
    }
    console.log(`Depo+ organization: ${checks} checks passed (NI geometry, four sorting modes, cycles, empty fields, cross-tab moves, full-tab buffers, no bag commands, acknowledgements, aborts, dock and layout).`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
