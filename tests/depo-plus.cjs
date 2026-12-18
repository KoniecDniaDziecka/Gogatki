const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../gogatki/modules/depo-plus.js'), 'utf8');
const dockSource = fs.readFileSync(path.join(__dirname, '../gogatki/dock.js'), 'utf8');
const item = (id, name, x, stat = 'rarity=unique;lvl=100', extra = {}) => ({ id, loc: 'd', cl: 9, tpl: 10, name, x, y: 0, stat, ...extra });
const initial = {
  1: item(1, 'Pierścień', 1), 2: item(2, 'Pierścień', 15, 'lvl=100;rarity=unique', { y: 2 }),
  3: item(3, 'Pierścień', 28, 'rarity=unique;lvl=100;enhancement_upgrade_lvl=1;permbound'),
  4: item(4, 'Mikstura', 4, 'amount=5;capacity=100', { cl: 16, tpl: 20 }),
  5: item(5, 'Mikstura', 18, 'amount=10;capacity=100', { cl: 16, tpl: 20 }),
  6: item(6, 'Pojedynczy', 6), 7: item(7, 'Pierścień', 7, undefined, { loc: 'g' }),
  8: item(8, 'Pierścień', 8, undefined, { loc: 'c' }),
  9: item(9, '<img src=x onerror=alert(1)>', 9), 10: item(10, '<img src=x onerror=alert(1)>', 23)
};
async function fixture(browser, mode, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  page.setDefaultTimeout(6000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message)); page.on('request', request => requests.push(request.url()));
  await page.setContent('<style>.depo{width:200px;height:100px}</style><div class="depo" id="depo"><div class="card active"><span class="number">1</span></div></div>');
  await page.evaluate(({ mode, options, initial, source, dockSource }) => {
    window.unsafeWindow = window; window.saved = {}; window.test = { items: structuredClone(options.initial || initial), gameRequests: [], writes: [] };
    window.GM_getValue = (key, fallback) => saved[key] ?? fallback;
    window.GM_setValue = (key, value) => { saved[key] = structuredClone(value); test.writes.push(key); };
    window._g = (...args) => { test.gameRequests.push(args); throw Error('Depo+ must never send game requests'); };
    const native = function(packet, extra) {
      test.nativeThis = this; test.extra = extra; test.inputType = typeof packet;
      if (extra === 'throw') throw Error('Native parser failure');
      if (typeof packet === 'string') packet = JSON.parse(packet);
      for (const [id, patch] of Object.entries(packet.item || {})) {
        if (patch.del) delete test.items[id]; else test.items[id] = { ...test.items[id], ...patch, id: Number(id) };
      }
      if (options.mutate) delete packet.item;
      return 42;
    };
    test.native = native;
    if (mode === 'NI') {
      const items = { getItemById: id => test.items[id] && { d: test.items[id] } };
      if (!options.cacheOnly) items.fetchLocationItems = loc => options.map ? new Map(Object.entries(test.items).filter(([, i]) => i.loc === loc).map(([id, d]) => [id, { d }])) : Object.values(test.items).filter(i => i.loc === loc).map(d => ({ d }));
      window.Engine = { hero: { d: { id: 100 } }, map: {}, items, communication: { parseJSON: native } };
    } else { window.hero = { id: 100 }; window.g = { item: test.items, depo: { vis: true } }; window.parseInput = native; }
    test.parse = (packet, extra) => mode === 'NI' ? Engine.communication.parseJSON(packet, extra) : parseInput(packet, extra);
    if (options.dock) new Function('GogatkiDockRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', dockSource)({ register: definition => { window.__gogatkiTileDock = definition.create(); } }, window, GM_getValue, GM_setValue);
    test.install = () => new Function('GogatkiRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', source)({ register: definition => definition.start() }, window, GM_getValue, GM_setValue);
    test.install();
    if (options.cacheOnly) test.parse({ depo: {}, item: structuredClone(test.items) });
  }, { mode, options, initial, source, dockSource });
  const host = page.locator('#gogatki-depo-plus');
  return { page, host, group: name => host.locator('details').filter({ has: page.locator('.item-name').filter({ hasText: new RegExp('^' + name + '$') }) }),
    async open() { await host.getByRole('button', { name: 'Depo+ — rozwiń lub zwiń' }).click(); },
    async scan() { await host.getByRole('button', { name: 'Szukaj duplikatów', exact: true }).click(); },
    async done() { await page.evaluate(() => dispatchEvent(new Event('pagehide'))); assert.deepEqual(errors, []); assert.deepEqual(requests, []); assert.deepEqual(await page.evaluate(() => test.gameRequests), []); await page.close(); }
  };
}
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let checks = 0;
  try {
    for (const mode of ['NI', 'SI']) for (const options of [{}, { map: true, mutate: true }, ...(mode === 'NI' ? [{ cacheOnly: true, mutate: true }] : [])]) {
      const f = await fixture(browser, mode, options), p = f.page;
      await f.open(); await f.scan();
      assert.equal(await f.host.locator('details').count(), 3);
      assert.equal(await f.group('Pierścień').locator('.count').textContent(), '3 poz.');
      assert((await f.group('Mikstura').textContent()).includes('Łącznie: 15 szt. w 2 pozycjach.'));
      await f.group('Pierścień').locator('summary').click();
      assert((await f.group('Pierścień').textContent()).includes('Zakładka 2 · pole 2, 3'));
      assert((await f.group('Pierścień').textContent()).includes('Zakładka 3 · pole 1, 1 · 1 szt. · +1 · związany'));
      assert.equal(await f.host.locator('img').count(), 0, 'Untrusted item names are rendered as text');
      await f.host.getByLabel('Tylko identyczne właściwości').check();
      assert.equal(await f.group('Pierścień').locator('.count').textContent(), '2 poz.', 'Exact mode distinguishes upgrade/binding, ignoring stat order');
      assert.equal(await f.group('Mikstura').locator('.count').textContent(), '2 poz.', 'Stack quantities do not split identical variants');
      await f.host.getByLabel('Tylko identyczne właściwości').uncheck();
      await f.host.getByRole('searchbox').fill('MIKSTURA'); assert.equal(await f.host.locator('details').count(), 1);
      await f.host.getByRole('searchbox').fill('');
      const semantics = await p.evaluate(() => { const owner = window.Engine?.communication || window; return [test.parse(JSON.stringify({ item: { 2: { loc: 'g' } } }), 'kept'), test.nativeThis === owner, test.extra, test.inputType]; });
      assert.deepEqual(semantics, [42, true, 'kept', 'string']);
      await p.waitForFunction(() => document.getElementById('gogatki-depo-plus').shadowRoot.querySelector('details .count').textContent === '2 poz.');
      assert.equal(await f.group('Pierścień').locator('.count').textContent(), '2 poz.');
      await p.evaluate(() => test.parse({ item: { 3: { del: 1 }, 5: { stat: 'amount=1;capacity=100' } } }));
      await p.waitForFunction(() => ![...document.getElementById('gogatki-depo-plus').shadowRoot.querySelectorAll('.item-name')].some(node => node.textContent === 'Pierścień'));
      assert((await f.group('Mikstura').textContent()).includes('Łącznie: 6 szt.'));
      assert.equal(await p.evaluate(() => { try { test.parse({ item: { 4: { del: 1 } } }, 'throw'); return false; } catch (e) { return e.message === 'Native parser failure'; } }), true);
      await p.evaluate(() => test.install()); assert.equal(await f.host.count(), 1);
      await f.host.getByLabel('Tylko identyczne właściwości').check();
      await p.evaluate(() => { __gogatkiDepoPlus.destroy(); test.install(); });
      assert.equal(await f.host.getByLabel('Tylko identyczne właściwości').isChecked(), true, 'Global settings survive a restart');
      assert.equal(await f.host.locator('details').count(), 0, 'Inventory results are never persisted');
      await f.scan();
      await p.evaluate(() => { (window.Engine?.hero.d || window.hero).id = 101; });
      await p.waitForFunction(() => document.getElementById('gogatki-depo-plus').shadowRoot.querySelectorAll('details').length === 0);
      await f.scan();
      await p.evaluate(() => { document.getElementById('depo').style.display = 'none'; if (window.g) g.depo.vis = false; });
      await p.waitForFunction(() => document.getElementById('gogatki-depo-plus').shadowRoot.querySelector('.scan').disabled);
      assert.equal(await f.host.locator('details').count(), 0, 'Closed depot clears stale visible results');
      await p.evaluate(() => { document.getElementById('depo').style.display = ''; document.getElementById('depo').classList.add('depo-clan'); if (window.g) g.depo.vis = true; });
      await p.waitForTimeout(1100);
      assert(await f.host.getByRole('button', { name: 'Szukaj duplikatów' }).isDisabled(), 'Clan depot cannot mix with personal depot');
      await p.evaluate(() => __gogatkiDepoPlus.destroy());
      assert.equal(await p.evaluate(() => (window.Engine?.communication.parseJSON || window.parseInput) === test.native), true);
      checks += 22; await f.done();
    }
    {
      const f = await fixture(browser, 'NI', { dock: true }), p = f.page;
      const tile = p.locator('[data-gogatki-dock-item="gogatki-depo-plus"]'); await tile.waitFor();
      assert.deepEqual(await tile.evaluate(node => [node.offsetWidth, node.offsetHeight]), [28, 28]);
      assert.equal(await tile.locator('svg').count(), 1);
      await tile.click(); await f.scan(); assert.equal(await f.host.locator('details').count(), 3);
      await tile.click(); assert(await p.evaluate(() => __gogatkiTileDock.isDocked(document.getElementById('gogatki-depo-plus'))));
      await p.evaluate(() => test.parse({ item: { 2: { del: 1 }, 3: { del: 1 } } }));
      await p.waitForFunction(() => document.getElementById('gogatki-depo-plus').shadowRoot.querySelectorAll('details').length === 2);
      await tile.click();
      await p.setViewportSize({ width: 350, height: 360 });
      await p.waitForFunction(() => { const r = document.getElementById('gogatki-depo-plus').getBoundingClientRect(); return r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
      const bounds = await f.host.boundingBox(); assert(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= 350 && bounds.y + bounds.height <= 360);
      // An authoritative empty collection must replace, rather than reuse, old cached data.
      await p.evaluate(() => { test.items = {}; }); await f.scan();
      assert.equal(await f.host.locator('details').count(), 0);
      checks += 7; await f.done();
    }
    for (const mode of ['NI', 'SI']) {
      const dataset = {}, ids = {}; let id = 100;
      function stackGroup(name, amounts, capacities, extras = []) {
        ids[name] = amounts.map((amount, index) => {
          const current = ++id;
          const stat = (extras[index]?.ammo ? 'ammo=' : 'amount=') + amount + (capacities[index] == null ? '' : ';capacity=' + capacities[index]) + (extras[index]?.bound ? ';permbound' : '');
          dataset[current] = item(current, name, current - 100, stat, { cl: 16, tpl: extras[index]?.tpl ?? name });
          return current;
        });
      }
      stackGroup('Pasujące', [5, 10], [100, 100]);
      stackGroup('Pełne', [100, 100], [100, 100]);
      stackGroup('Jeden niepełny', [100, 20], [100, 100]);
      stackGroup('Mieszane', [100, 20, 30], [100, 100, 100]);
      stackGroup('Inne przypisanie', [20, 30], [100, 100], [{}, { bound: true }]);
      stackGroup('Inny szablon', [20, 30], [100, 100], [{ tpl: 1 }, { tpl: 2 }]);
      stackGroup('Inny limit', [20, 30], [50, 100]);
      stackGroup('Nieznany limit', [3, 4], [null, null]);
      stackGroup('Strzały', [2, 5], [10, 10], [{ ammo: true }, { ammo: true }]);
      stackGroup('Zwój Czerwonego Smoka', [20, 30], [100, 100]);
      stackGroup('Zwój zbiega', [1, 2], [5, 5]);
      stackGroup('Limit jeden', [1, 1], [1, 1]);
      for (let i = 0; i < 2; i++) { const current = ++id; dataset[current] = item(current, 'Zwykły przedmiot', current - 100); }
      const f = await fixture(browser, mode, { initial: dataset }), p = f.page;
      await f.open(); await f.scan();
      for (const name of ['Pasujące', 'Mieszane', 'Strzały']) assert.equal(await f.group(name).locator('.merge-note').getAttribute('data-mergeable'), 'true', name + ' has compatible non-full stacks');
      for (const name of ['Pełne', 'Jeden niepełny', 'Inne przypisanie', 'Inny szablon', 'Inny limit', 'Nieznany limit', 'Zwój Czerwonego Smoka', 'Zwój zbiega', 'Limit jeden', 'Zwykły przedmiot']) assert.equal(await f.group(name).locator('.merge-note').getAttribute('data-mergeable'), 'false', name + ' must not be suggested for merging');
      assert.match(await f.group('Pełne').textContent(), /pełne stosy: 2/);
      assert.match(await f.group('Pełne').textContent(), /100\/100 szt\. · pełny stos/);
      assert.match(await f.group('Mieszane').textContent(), /Stosy do połączenia: 2 · pełne stosy: 1/);
      assert.match(await f.group('Pasujące').textContent(), /5\/100 szt\. · można połączyć/);
      assert.match(await f.group('Nieznany limit').textContent(), /Brak danych o limicie stosu/);
      assert.match(await f.group('Zwój zbiega').textContent(), /Wykluczone w Stos\+/);
      await f.host.getByLabel('Tylko do połączenia', { exact: true }).check();
      assert.equal(await f.host.locator('details').count(), 3, 'Filter excludes full stacks and nonmergeable duplicate types');
      await p.evaluate(({ a, b }) => test.parse({ item: { [a]: { stat: 'amount=50;capacity=100' }, [b]: { stat: 'amount=50;capacity=100' } } }), { a: ids['Pełne'][0], b: ids['Pełne'][1] });
      await p.waitForFunction(() => [...document.getElementById('gogatki-depo-plus').shadowRoot.querySelectorAll('.item-name')].some(node => node.textContent === 'Pełne'));
      assert.equal(await f.host.locator('details').count(), 4, 'Capacity/quantity updates recalculate merge candidates');
      await p.evaluate(id => test.parse({ item: { [id]: { stat: 'amount=100;capacity=100' } } }), ids['Pasujące'][0]);
      await p.waitForFunction(() => ![...document.getElementById('gogatki-depo-plus').shadowRoot.querySelectorAll('.item-name')].some(node => node.textContent === 'Pasujące'));
      await p.evaluate(() => { saved['stos-plus:global:v1'] = { excludedNames: 'Zwój Czerwonego Smoka', exclusionDefaultsVersion: 1 }; });
      await p.waitForFunction(() => [...document.getElementById('gogatki-depo-plus').shadowRoot.querySelectorAll('.item-name')].some(node => node.textContent === 'Zwój zbiega'));
      assert.equal(await f.group('Zwój zbiega').locator('.merge-note').getAttribute('data-mergeable'), 'true', 'Intentional removal from Stos+ exclusions is respected');
      await p.evaluate(() => { saved['stos-plus:global:v1'] = { excludedNames: 'Zwój Czerwonego Smoka\nSTRZAŁY', exclusionDefaultsVersion: 1 }; });
      await p.waitForFunction(() => ![...document.getElementById('gogatki-depo-plus').shadowRoot.querySelectorAll('.item-name')].some(node => node.textContent === 'Strzały'));
      assert(await p.evaluate(() => test.writes.every(key => key === 'depo-plus:global:v1')), 'Finder never changes Stos+ settings');
      await p.evaluate(() => { __gogatkiDepoPlus.destroy(); test.install(); });
      assert(await f.host.getByLabel('Tylko do połączenia', { exact: true }).isChecked(), 'Merge-only filter survives restart');
      await f.scan();
      assert.equal(await f.group('Strzały').count(), 0);
      checks += 27; await f.done();
    }
    console.log('Depo+: ' + checks + ' checks passed (NI/SI, cross-tab duplicates, exact variants, capacities/full stacks, merge compatibility, Stos+ exclusions, live changes, filtering, parser semantics, dock, cleanup; no game requests).');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
