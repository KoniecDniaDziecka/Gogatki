const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../gogatki/modules/ulepa.js'), 'utf8');

(async () => {
    const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
    let checks = 0;
    async function fixture(ni, options = {}) {
        const page = await browser.newPage();
        page.errors = [];
        page.on('pageerror', error => page.errors.push(error.message));
        await page.route('https://ulepa.test/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body></body></html>' }));
        await page.goto('https://ulepa.test/');
        await page.evaluate(({ source, ni, options }) => {
            window.unsafeWindow = window;
            window.inventory = {};
            window.makeItem = (id, patch = {}) => ({ id: String(id), cl: 1, st: 0, loc: 'g', name: 'Ingredient ' + id, stat: 'lvl=100;rarity=common', ...patch });
            for (let id = 1; id <= 26; id++) inventory[id] = makeItem(id);
            inventory[1000] = makeItem(1000, { name: 'Target', stat: 'lvl=100;rarity=legendary;enhancement_upgrade_lvl=4' });
            localStorage.setItem('standalone-fullmetal-v1:ulepa.test:7', JSON.stringify({ target: '1000', mode: options.mode || 'enhancement', autoScan: !!options.autoScan }));
            window.now = 1000000;
            Date.now = () => now;
            const randoms = [...(options.randoms || [0])]; let randomIndex = 0;
            Math.random = () => randoms[(randomIndex++) % randoms.length];
            window.fighting = false;
            window.locks = new Set();
            const lock = { check: key => key === 'battle' ? fighting : locks.has(key), add: key => locks.add(key), remove: key => locks.delete(key) };
            const hero = { id: 7, lvl: 100 };
            const parser = data => {
                for (const [id, item] of Object.entries(data.item || {})) {
                    if (item.del) delete inventory[id];
                    else inventory[id] = { ...inventory[id], ...item, id };
                }
                return 'native parser result';
            };
            if (ni) window.Engine = { hero: { d: hero }, lock, items: { test: () => ({ items: inventory }) }, communication: { parseJSON: parser } };
            else { window.hero = hero; window.g = { lock, item: inventory }; window.parseInput = parser; }
            window.parseGame = data => ni ? Engine.communication.parseJSON(data) : parseInput(data);
            window.jQuery = () => ({ pointerDroppable() {}, droppable() {} });
            jQuery.fn = { pointerDroppable() {}, droppable() {} };
            // Drive the real startup and polling callbacks without waiting on wall time.
            const intervals = new Map(); let timerId = 0;
            window.setInterval = callback => { intervals.set(++timerId, callback); return timerId; };
            window.clearInterval = id => intervals.delete(id);
            const timeout = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window);
            const deadlines = new Map(); let deadlineId = 100000;
            window.setTimeout = (callback, delay, ...args) => {
                if (delay === 15000) { deadlines.set(++deadlineId, callback); return deadlineId; }
                return timeout(callback, delay, ...args);
            };
            window.clearTimeout = id => { if (!deadlines.delete(id)) clear(id); };
            window.expireRequests = () => { const callbacks = [...deadlines.values()]; deadlines.clear(); callbacks.forEach(callback => callback()); };
            window.requests = [];
            window.interrupt = options.interrupt || 'after-progress';
            window.rejection = options.rejection || '';
            let interrupted = false;
            window._g = query => {
                requests.push(query);
                if (rejection === 'timeout') return;
                if (rejection === 'error') { parseGame({ e: 'error', error: 'Test rejection' }); return; }
                const enhancement = { usages_preview: { count: rejection === 'limit' ? 2000 : 1, limit: 2000 }, progressing: { current: 1, max: 100, upgradeLevel: 4 } };
                if (query.startsWith('artisanship&action=open')) {
                    parseGame({ enhancement });
                    if (!interrupted && interrupt === 'after-open') { interrupted = true; fighting = true; }
                    return;
                }
                if (query.startsWith('enhancement&action=open')) { parseGame({ enhancement }); return; }
                const params = new URLSearchParams(query);
                const ids = (params.get('ingredients') || params.get('selectedItems') || '').split(',').filter(Boolean);
                const item = Object.fromEntries(ids.map(id => [id, { del: 1 }]));
                parseGame(query.startsWith('salvager') ? { message: 'Salvaged', item } : { enhancement, item });
                if (!interrupted && interrupt === 'after-progress') { interrupted = true; fighting = true; }
            };
            new Function('GogatkiRuntime', 'unsafeWindow', source)({ register: definition => definition.start() }, window);
            [...intervals.values()][0]();
            window.tick = async () => { for (const callback of [...intervals.values()]) await callback(); };
            window.el = selector => document.querySelector('#standalone-fullmetal ' + selector);
            window.change = (selector, value) => {
                const input = el(selector);
                if (input.type === 'checkbox') input.checked = value; else input.value = value;
                input.dispatchEvent(new Event('change'));
            };
            window.advance = async milliseconds => { now += milliseconds; await tick(); };
            window.manual = async () => { el('[data-scan]').click(); await el('[data-run]').onclick(); };
            window.operations = () => requests.filter(query => query.startsWith('enhancement&action=progress') || query.startsWith('salvager&action=salvage'));
        }, { source, ni, options });
        return page;
    }
    async function paused(page) {
        assert.match(await page.locator('[data-notice]').textContent(), /Po walce ponownie sprawdzę ekwipunek/);
        const count = await page.evaluate(() => requests.length);
        await page.evaluate(async () => { await tick(); await tick(); });
        assert.equal(await page.evaluate(() => requests.length), count, 'No requests while waiting for battle to close');
        checks++;
    }
    async function done(page) {
        assert.deepEqual(page.errors, []);
        await page.close();
    }
    try {
        for (const ni of [true, false]) {
            const page = await fixture(ni);
            await page.evaluate(() => manual());
            await paused(page);
            assert.equal(await page.evaluate(() => operations().length), 1);
            // Inventory changed during battle: never replay old IDs or consumed batches.
            await page.evaluate(async () => {
                delete inventory[26]; inventory[99] = makeItem(99);
                locks.add('crafting'); fighting = false; await tick();
            });
            assert.equal(await page.evaluate(() => operations().length), 1, 'Wait for native crafting lock as well');
            await page.evaluate(async () => { locks.delete('crafting'); await Promise.all([tick(), tick()]); });
            const operations = await page.evaluate(() => operations());
            assert.equal(operations.length, 2, 'Concurrent ticks resume only once');
            assert.equal(new URLSearchParams(operations[1]).get('ingredients'), '99', 'Magnifier rebuilds the current eligible inventory');
            assert.equal(await page.locator('[data-notice]').isHidden(), true);
            assert.equal(await page.locator('[data-stop]').textContent(), 'STOP');
            await page.evaluate(async () => {
                parseGame({ loot: { source: 'fight' }, item: { 101: makeItem(101, { loc: 'l' }) } });
                parseGame({ item: { 101: { loc: 'g' } } });
                await tick();
            });
            assert.equal(await page.evaluate(() => operations().length), 3, 'Loot automation stays enabled after resuming');
            checks += 6;
            await done(page);

            const early = await fixture(ni, { interrupt: 'after-open' });
            await early.evaluate(() => manual()); await paused(early);
            assert.equal(await early.evaluate(() => operations().length), 0, 'Battle between open and progress blocks the destructive request');
            await early.evaluate(async () => { fighting = false; await tick(); });
            assert.equal(await early.evaluate(() => operations().length), 2);
            checks += 2; await done(early);

            for (const action of ['stop', 'settings', 'character', 'pagehide']) {
                const cancel = await fixture(ni);
                await cancel.evaluate(() => manual()); await paused(cancel);
                await cancel.evaluate(async action => {
                    if (action === 'stop') el('[data-stop]').click();
                    if (action === 'settings') { el('[data-blacklist]').value = 'Changed'; el('[data-blacklist]').dispatchEvent(new Event('change')); }
                    if (action === 'character') (window.Engine?.hero.d || window.hero).id = 8;
                    if (action === 'pagehide') window.dispatchEvent(new Event('pagehide'));
                    fighting = false; await tick(); await tick();
                }, action);
                assert.equal(await cancel.evaluate(() => operations().length), 1, action + ' cancels the battle restart');
                checks++; await done(cancel);
            }
            for (const mutation of ['empty', 'max', 'bound']) {
                const invalid = await fixture(ni);
                await invalid.evaluate(() => manual()); await paused(invalid);
                await invalid.evaluate(async mutation => {
                    if (mutation === 'empty') delete inventory[26];
                    if (mutation === 'max') inventory[1000].stat = 'lvl=100;rarity=legendary;enhancement_upgrade_lvl=5';
                    if (mutation === 'bound') inventory[26].stat += ';soulbound';
                    fighting = false; await tick(); await tick();
                }, mutation);
                assert.equal(await invalid.evaluate(() => operations().length), 1, mutation + ' is revalidated after battle');
                checks++; await done(invalid);
            }
            for (const rejection of ['error', 'limit', 'timeout']) {
                const rejected = await fixture(ni, { rejection });
                await rejected.evaluate(() => { window.batch = manual(); });
                await rejected.evaluate(async () => { expireRequests(); await batch; });
                await rejected.evaluate(() => { rejection = ''; });
                const before = await rejected.evaluate(() => requests.length);
                await rejected.evaluate(async () => { fighting = true; await tick(); fighting = false; await tick(); await tick(); });
                assert.equal(await rejected.evaluate(() => requests.length), before + 1, 'Only the usual target inspection may run; ' + rejection + ' never retries the batch');
                assert.equal(await rejected.evaluate(() => operations().length), 0);
                assert.equal(await rejected.locator('[data-stop]').textContent(), 'Wznów');
                checks += 3; await done(rejected);
            }
        }
        const salvage = await fixture(true, { mode: 'salvage' });
        await salvage.evaluate(() => manual()); await paused(salvage);
        await salvage.evaluate(async () => { fighting = false; await tick(); });
        assert.equal(await salvage.evaluate(() => operations().length), 2, 'Salvage queues also resume');
        assert.equal(new URLSearchParams(await salvage.evaluate(() => operations()[1])).get('selectedItems'), '26');
        checks += 2; await done(salvage);
        const automatic = await fixture(true);
        await automatic.evaluate(async () => {
            parseGame({ loot: { source: 'fight' }, item: Object.fromEntries(Array.from({ length: 26 }, (_, i) => [i + 1, makeItem(i + 1, { loc: 'l' })])) });
            parseGame({ item: Object.fromEntries(Array.from({ length: 26 }, (_, i) => [i + 1, { loc: 'g' }])) });
            await tick();
        });
        await paused(automatic);
        await automatic.evaluate(async () => { fighting = false; await tick(); });
        assert.equal(await automatic.evaluate(() => operations().length), 2, 'Automatically buffered loot also resumes after battle');
        checks++; await done(automatic);

        for (const ni of [true, false]) {
            const optIn = await fixture(ni, { interrupt: 'none', randoms: [0, 0.999999, 0.5] });
            assert.equal(await optIn.locator('[data-auto-scan]').isChecked(), false, 'Bag scanning is opt-in');
            await optIn.evaluate(async () => { await advance(120000); });
            assert.equal(await optIn.evaluate(() => operations().length), 0);
            await optIn.evaluate(async () => {
                for (let id = 1; id <= 26; id++) delete inventory[id];
                change('[data-auto-scan]', true);
                await advance(29999);
            });
            assert.equal(await optIn.evaluate(() => operations().length), 0, 'No immediate run on enable');
            await optIn.evaluate(async () => {
                // New bag items, not just newly looted items, are considered at scan time.
                inventory[90] = makeItem(90);
                inventory[91] = makeItem(91, { stat: 'lvl=100;rarity=common;soulbound' });
                inventory[92] = makeItem(92, { stat: 'lvl=100;rarity=heroic' });
                inventory[93] = makeItem(93, { st: 1 });
                inventory[94] = makeItem(94, { loc: 'd' });
                inventory[95] = makeItem(95, { name: 'Excluded' });
                // Keep the scan deadline; saved filters were chosen before enabling.
                const blackList = el('[data-blacklist]');
                blackList.value = 'Excluded'; blackList.dispatchEvent(new Event('change'));
                await advance(59999);
            });
            assert.equal(await optIn.evaluate(() => operations().length), 0, 'Changing filters schedules a fresh delay');
            await optIn.evaluate(async () => { await advance(1); await Promise.all([tick(), tick()]); });
            assert.equal(await optIn.evaluate(() => operations().length), 1, 'Simultaneous ticks never duplicate a scan');
            assert.equal(await optIn.evaluate(() => new URLSearchParams(operations()[0]).get('ingredients')), '90', 'Existing protection and filters are preserved');
            await optIn.evaluate(async () => {
                inventory[96] = makeItem(96);
                el('[data-min]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
                await advance(44999);
            });
            assert.equal(await optIn.evaluate(() => operations().length), 1, 'A new random delay is chosen for every scan');
            await optIn.evaluate(async () => { await advance(1); });
            assert.equal(await optIn.evaluate(() => operations().length), 2, 'Collapsed windows keep scanning');
            assert.equal(await optIn.evaluate(() => JSON.parse(localStorage.getItem('standalone-fullmetal-v1:ulepa.test:7')).autoScan), true);
            await optIn.evaluate(async () => { change('[data-auto-scan]', false); inventory[97] = makeItem(97); await advance(120000); });
            assert.equal(await optIn.evaluate(() => operations().length), 2, 'Disabling cancels future scans');
            assert.equal(await optIn.evaluate(() => JSON.parse(localStorage.getItem('standalone-fullmetal-v1:ulepa.test:7')).autoScan), false);
            checks += 12; await done(optIn);

            const waiting = await fixture(ni, { autoScan: true, interrupt: 'none' });
            assert.equal(await waiting.locator('[data-auto-scan]').isChecked(), true, 'Saved opt-in is restored');
            await waiting.evaluate(async () => { fighting = true; await advance(60000); });
            assert.equal(await waiting.evaluate(() => requests.length), 0, 'No requests while fighting');
            await waiting.evaluate(async () => { fighting = false; locks.add('crafting'); await tick(); });
            assert.equal(await waiting.evaluate(() => operations().length), 0, 'Native crafting prevents a scan');
            await waiting.evaluate(async () => { locks.delete('crafting'); await Promise.all([tick(), tick()]); });
            assert.equal(await waiting.evaluate(() => operations().length), 2, 'All batches run exactly once once idle');
            await waiting.evaluate(async () => {
                inventory[99] = makeItem(99);
                el('[data-stop]').click(); await advance(120000);
            });
            assert.equal(await waiting.evaluate(() => operations().length), 2, 'STOP also stops bag automation');
            await waiting.evaluate(async () => { el('[data-stop]').click(); await advance(29999); });
            assert.equal(await waiting.evaluate(() => operations().length), 2, 'Resume starts a new delay');
            await waiting.evaluate(async () => { await advance(1); });
            assert.equal(await waiting.evaluate(() => operations().length), 3);
            checks += 7; await done(waiting);

            for (const mutation of ['empty', 'max', 'target', 'mode', 'character', 'pagehide']) {
                const blocked = await fixture(ni, { autoScan: true, interrupt: 'none' });
                await blocked.evaluate(async mutation => {
                    if (mutation === 'empty') for (let id = 1; id <= 26; id++) delete inventory[id];
                    if (mutation === 'max') inventory[1000].stat = 'lvl=100;rarity=legendary;enhancement_upgrade_lvl=5';
                    if (mutation === 'target') change('[data-target]', '');
                    if (mutation === 'mode') change('[data-mode]', 'salvage');
                    if (mutation === 'character') (window.Engine?.hero.d || window.hero).id = 8;
                    if (mutation === 'pagehide') window.dispatchEvent(new Event('pagehide'));
                    await advance(120000); await tick();
                }, mutation);
                assert.equal(await blocked.evaluate(() => operations().length), 0, mutation + ' prevents automated processing');
                checks++; await done(blocked);
            }
            for (const rejection of ['error', 'limit', 'timeout']) {
                const rejected = await fixture(ni, { autoScan: true, interrupt: 'none' });
                await rejected.evaluate(async rejection => {
                    await tick(); // Complete the usual target inspection first.
                    window.rejection = rejection;
                    window.scan = advance(30000);
                    await Promise.resolve();
                }, rejection);
                const before = await rejected.evaluate(() => requests.length);
                await rejected.evaluate(async () => { await advance(120000); expireRequests(); await scan; });
                assert.equal(await rejected.evaluate(() => requests.length), before, 'Busy or failed scans never duplicate or retry requests');
                await rejected.evaluate(async () => { window.rejection = ''; await advance(120000); });
                assert.equal(await rejected.evaluate(() => operations().length), 0, rejection + ' stops automation without retrying');
                assert.equal(await rejected.locator('[data-stop]').textContent(), 'Wznów');
                checks += 3; await done(rejected);
            }

            const interrupted = await fixture(ni, { autoScan: true, interrupt: 'after-progress' });
            await interrupted.evaluate(async () => { await advance(30000); });
            await paused(interrupted);
            await interrupted.evaluate(async () => {
                delete inventory[26]; inventory[99] = makeItem(99);
                fighting = false; await tick(); await tick();
            });
            assert.equal(await interrupted.evaluate(() => operations().length), 2, 'Automatic bag runs resume after battle');
            assert.equal(await interrupted.evaluate(() => new URLSearchParams(operations()[1]).get('ingredients')), '99', 'Battle restart scans fresh inventory');
            checks += 2; await done(interrupted);
        }
        console.log('Ulepa: ' + checks + ' checks passed (NI/SI, battle resume, random bag scans, filters, locks, persistence, cancellation, limits and errors).');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
