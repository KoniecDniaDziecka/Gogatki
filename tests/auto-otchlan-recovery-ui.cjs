const {chromium} = require('playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../gogatki/modules/otchlan-plus.js'), 'utf8');
(async () => {
    const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox']});
    try {
        for (const ni of [false, true]) {
            const page = await browser.newPage(), errors = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.route('https://test.margonem.pl/**', route => route.fulfill({contentType: 'text/html', body: '<html><body></body></html>'}));
            await page.goto('https://test.margonem.pl/');
            await page.evaluate(ni => {
                window.unsafeWindow = window; window.memory = {}; window.requests = []; window.callbacks = [];
                window.GM_getValue = (k, d) => memory[k] ?? d;
                window.GM_setValue = (k, v) => memory[k] = structuredClone(v);
                window.GogatkiRuntime = {register: d => d.start()};
                const hero = {id: 1, nick: 'Tester', prof: 'w'};
                if (ni) { window.Engine = {hero: {d: hero}, allInit: true, communication: {parseJSON: () => 'native'}, lock: {check: () => false}}; window.emit = p => Engine.communication.parseJSON(p); }
                else { window.hero = hero; window.g = {init: 5}; window.parseInput = () => 'native'; window.emit = p => parseInput(p); }
                window._g = (q, cb) => { requests.push(q); callbacks.push(cb); };
            }, ni);
            await page.addScriptTag({content: source});
            const host = page.locator('#gogatki-auto-otchlan'); await host.waitFor();
            await page.evaluate(() => emit({matchmaking_state: 0}));
            await host.locator('[data-enabled]').check();
            await page.waitForFunction(() => requests.length === 1);
            // No callback: the actual browser timer must release the runner and show the failure.
            await page.waitForFunction(() => memory['gogatki:auto-otchlan:settings:v1'].enabled === false, null, {timeout: 15000});
            assert.equal(await host.locator('[data-enabled]').isChecked(), false);
            assert.match(await host.locator('[role=status]').textContent(), /Brak odpowiedzi/);
            assert.equal(await page.evaluate(() => requests.length), 1);
            await page.evaluate(() => callbacks[0]({matchmaking_state: 5}));
            assert.equal(await host.locator('[data-phase]').textContent(), 'Poza kolejką', 'late reply is ignored');
            await page.evaluate(() => { window._g = (q, cb) => { requests.push(q); const p = {matchmaking_state: 1}; emit(p); cb(p); }; });
            await host.locator('[data-enabled]').check();
            await page.waitForFunction(() => document.querySelector('#gogatki-auto-otchlan').shadowRoot.querySelector('[data-phase]').textContent === 'Wyszukiwanie przeciwnika');
            await page.evaluate(() => __gogatkiAutoAbyss.destroy());
            const count = await page.evaluate(() => requests.length);
            await page.waitForTimeout(700);
            assert.equal(await page.evaluate(() => requests.length), count);
            assert.equal(await host.count(), 0); assert.deepEqual(errors, []);
            await page.close(); console.log((ni ? 'NI' : 'SI') + ' PASS real request timeout, immediate failure UI, late callback isolation, explicit restart and teardown');
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
