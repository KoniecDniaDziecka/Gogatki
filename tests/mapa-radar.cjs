const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

(async () => {
    const { createMapModel, hasEnemyInRadar } = new Function(read('sources/mapa-podreczna/model.js') + '\nreturn { createMapModel, hasEnemyInRadar };')();
    const hero = { x: 10, y: 10 };
    for (const kind of ['enemy', 'clanEnemy', 'other']) {
        assert(hasEnemyInRadar([{ kind, x: 14, y: 14 }], hero, 4), 'The visible square includes its corners');
        assert(hasEnemyInRadar([{ kind, x: 6, y: 6 }], hero, 4));
        assert(!hasEnemyInRadar([{ kind, x: 15, y: 10 }], hero, 4));
        assert(!hasEnemyInRadar([{ kind, x: 10, y: 5 }], hero, 4));
    }
    for (const kind of ['friend', 'clan', 'ally', 'party']) {
        assert(!hasEnemyInRadar([{ kind, x: 10, y: 10, hostile: true }], hero, 4), kind + ' does not trigger an enemy alert');
    }
    for (const invalid of [null, undefined, '', NaN, Infinity]) {
        assert(!hasEnemyInRadar([{ kind: 'enemy', x: invalid, y: 10 }], hero, 4));
        assert(!hasEnemyInRadar([{ kind: 'enemy', x: 10, y: 10 }], { x: invalid, y: 10 }, 4));
        assert(!hasEnemyInRadar([{ kind: 'enemy', x: 10, y: 10 }], hero, invalid));
    }
    assert(!hasEnemyInRadar([], hero, 4));
    assert(!hasEnemyInRadar([{ kind: 'enemy', x: 10, y: 10 }], hero, 0));
    for (const relation of [1, 3]) {
        const model = createMapModel({ Engine: {
            hero: { d: { id: 1, ...hero } }, map: { d: { id: 1, x: 32, y: 16, visibility: 4 } },
            others: { check: () => ({ 20: { d: { id: 20, relation, x: 11, y: 10, nick: 'Player' } } }) }
        } }, { mmShowOthers: false }, { text: 'unmatched search' }, () => {});
        const snapshot = model.snapshot();
        assert.equal(snapshot.objects.length, 0);
        assert(hasEnemyInRadar(snapshot.players, snapshot.hero, 4), 'Hidden markers and search never suppress enemy or stranger detection');
    }

    const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(6000);
        const errors = [], requests = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.setContent('<style>.handheld-window{width:380px;height:310px}canvas{width:320px;height:160px}</style><div class="c-window handheld-window"><div class="header-label"><span class="text">Mapa podręczna</span></div><canvas width="320" height="160"></canvas></div>');
        const standalone = process.env.NATIVE_MAP_STANDALONE === '1';
        const source = read(standalone ? 'gogatki/standalone/mapa-podreczna.user.js' : 'gogatki/modules/mapa-podreczna.js');
        await page.evaluate(({ source, standalone }) => {
            window.unsafeWindow = window;
            window.GM_getValue = (key, fallback) => fallback;
            window.GM_setValue = () => {};
            const interval = window.setInterval.bind(window);
            window.pauseMapTicks = false;
            window.setInterval = (callback, delay) => interval(() => { if (!(delay === 200 && pauseMapTicks)) callback(); }, delay);
            window.players = { 20: { d: { id: 20, x: 2, y: 1, nick: 'Enemy', relation: 3 } } };
            const terrain = document.createElement('canvas'); terrain.width = 320; terrain.height = 160;
            const context = terrain.getContext('2d'); context.fillStyle = '#444'; context.fillRect(0, 0, 320, 160);
            const image = new Image(); image.src = terrain.toDataURL();
            window.gameRequests = [];
            window._g = query => gameRequests.push(query);
            window.Engine = {
                hero: { d: { id: 1, x: 1, y: 1 } },
                map: { d: { id: 1, x: 32, y: 16, visibility: 4, name: 'Test', file: 'test.png' }, img: image, size: { x: 32, y: 16 } },
                npcs: { check: () => ({}) }, others: { check: () => players },
                communication: { parseJSON(packet) {
                    for (const [id, patch] of Object.entries(packet.other || {})) {
                        if (patch.del) delete players[id];
                        else players[id] = { d: { id, ...players[id]?.d, ...patch } };
                    }
                } }
            };
            if (standalone) window.eval(source);
            else new Function('GogatkiRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', source)({ register: definition => definition.start() }, window, GM_getValue, GM_setValue);
        }, { source, standalone });
        async function expectAlert(expected) {
            await page.waitForFunction(value => document.querySelector('[data-gogatki-map-markers]')?.shadowRoot?.querySelector('[data-kind=view]')?.getAttribute('data-enemy-in-range') === String(value), expected);
            const colors = await page.locator('[data-gogatki-map-markers] [data-kind=view]').evaluate(node => {
                const css = getComputedStyle(node); return [css.borderTopColor, css.backgroundColor];
            });
            assert.deepEqual(colors, expected ? ['rgba(255, 77, 90, 0.9)', 'rgba(255, 77, 90, 0.06)'] : ['rgba(18, 201, 189, 0.9)', 'rgba(18, 201, 189, 0.06)']);
        }
        async function update(other) { await page.evaluate(other => Engine.communication.parseJSON({ other }), other); }
        await expectAlert(true);
        await update({ 20: { x: 6, y: 1 } }); await expectAlert(false);
        await update({ 20: { x: 5, y: 5 } }); await expectAlert(true);
        for (const relation of [2, 4, 5, 7]) {
            await update({ 20: { relation } }); await expectAlert(false);
            await update({ 20: { relation: 3 } }); await expectAlert(true);
        }
        for (const relation of [3, 6, 8, 'cl-en', 1, 'none']) {
            await update({ 20: { relation: 2 } }); await expectAlert(false);
            await update({ 20: { relation } }); await expectAlert(true);
        }
        // Hero motion must update the alert even between 200 ms snapshot ticks.
        await page.evaluate(() => { pauseMapTicks = true; Object.assign(Engine.hero.d, { x: 15, y: 10 }); });
        await expectAlert(false);
        await page.evaluate(() => { Object.assign(Engine.hero.d, { x: 1, y: 1 }); });
        await expectAlert(true);
        await page.evaluate(() => { pauseMapTicks = false; });
        await update({ 20: { relation: 1, x: 6, y: 1 } }); await expectAlert(false);
        await update({ 20: { x: 5, y: 5 } }); await expectAlert(true);
        await update({ 21: { x: 2, y: 2, relation: 1 }, 20: { del: 1 } }); await expectAlert(true);
        await update({ 21: { del: 1 } }); await expectAlert(false);
        await update({ 22: { x: 2, y: 2, relation: 3 } }); await expectAlert(true);
        await page.evaluate(() => { Engine.map.d.id = 2; window.players = {}; }); await expectAlert(false);
        assert.deepEqual(await page.evaluate(() => gameRequests), requests, 'Radar detection sends no game requests');
        assert.deepEqual(errors, []);
        console.log('Mapa+ radar: range, relations, filters/search, hero movement, removal and map change passed (' + (standalone ? 'standalone' : 'module') + ')');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
