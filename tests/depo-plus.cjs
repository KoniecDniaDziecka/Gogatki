const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'gogatki/modules/depo-plus.js'), 'utf8');
const adapter = fs.readFileSync(path.join(root, 'sources/depo-plus/runtime.js'), 'utf8');
const stored = JSON.parse(fs.readFileSync(path.join(root, 'sources/depo-plus/margolab-bundle.json'), 'utf8'));
const original = fs.readFileSync(path.join(root, 'margolab-lokalne.user.js'), 'utf8');
const inlineStart = original.indexOf('const INLINE_BUNDLES = ') + 'const INLINE_BUNDLES = '.length;
const inlineEnd = original.indexOf('\n', inlineStart);
const inline = JSON.parse(original.slice(inlineStart, inlineEnd).trim().replace(/;$/, ''));
assert.deepEqual(stored, inline['deposit-plus'], 'Reuse the supplied local MargoLab module byte for byte');
const marker = '\nstartMargoLabDepo(';
const embedded = JSON.parse(source.slice(source.lastIndexOf(marker) + marker.length, source.lastIndexOf(');\n    }')));
assert.deepEqual(embedded, stored, 'Build embeds the complete unchanged module');
let definition;
new Function('GogatkiRuntime', source)({register: value => { definition = value; }});
assert.equal(definition.id, 'depo-plus');
assert.equal(definition.name, 'Depo+');
const catalogue = JSON.parse(fs.readFileSync(path.join(root, 'gogatki/catalogue.json'), 'utf8'));
assert.equal(catalogue.modules.filter(m => m.id === 'depo-plus').length, 1);
assert.ok(catalogue.modules.find(m => m.id === 'depo-plus').url.endsWith('?v=2.0.0'));
assert.ok(catalogue.modules.find(m => m.id === 'stos-plus').url.endsWith('?v=1.3.0'));

// A harmless stand-in verifies the adapter's timing, realm and ownership contract.
// Native MargoLab item operations are retained unchanged, not exercised against a game.
const fakeBundle = {context:'page',version:'fixture',code:`
    if (__mlApiGet !== undefined) throw Error('Unexpected account bridge');
    window.fixtureRuns = (window.fixtureRuns || 0) + 1;
    window.fixtureRealm = this === window && window.Engine === Engine;
    window.__mlAddonList = {entries:{'deposit-plus':{fixture:true}}};
    const ui = document.createElement('div'); ui.id = 'fixture-native-depot'; document.body.append(ui);
`};
(async () => {
    const browser = await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
    let scenarios = 0;
    try {
        async function fixture(options = {}) {
            const page = await browser.newPage();
            const errors = [], requests = [];
            page.on('pageerror', e => errors.push(e.message));
            page.on('request', r => requests.push(r.url()));
            await page.setContent('<body></body>');
            await page.evaluate(({adapter,fakeBundle,options}) => {
                window.unsafeWindow = window;
                window.activeTimers = new Set();
                const nativeSet = setInterval, nativeClear = clearInterval;
                window.setInterval = (fn, delay) => {const id = nativeSet(fn, delay); activeTimers.add(id); return id;};
                window.clearInterval = id => {activeTimers.delete(id); nativeClear(id);};
                window.readyEngine = () => {window.Engine={interface:{},apiData:{},hero:{d:{id:1}},items:{}};};
                if (options.ready !== false) readyEngine();
                if (options.owner) window.__mlLocalOfflineOwners = {'deposit-plus':true};
                if (options.registry) window.__mlAddonList = {entries:{'deposit-plus':{external:true}}};
                window.launch = () => new Function('unsafeWindow','bundle', adapter+'\nreturn startMargoLabDepo(bundle);')(window,fakeBundle);
                launch();
            }, {adapter,fakeBundle,options});
            return {page, async done() {
                assert.deepEqual(errors, [], 'No bootstrap errors');
                assert.deepEqual(requests, [], 'No bootstrap HTTP requests');
                assert.equal(await page.evaluate(() => activeTimers.size), 0, 'No readiness poll remains');
                assert.equal(await page.locator('script').count(), 0, 'Injected script is removed');
                scenarios++; await page.close();
            }};
        }
        {
            const f = await fixture(), p = f.page;
            assert.equal(await p.evaluate(() => fixtureRuns), 1);
            assert.equal(await p.evaluate(() => fixtureRealm), true, 'Runs inside the game realm');
            assert.equal(await p.evaluate(() => __gogatkiDepoPlus.state), 'loaded');
            await p.evaluate(() => {launch();launch();});
            assert.equal(await p.locator('#fixture-native-depot').count(), 1, 'Repeated starts do not duplicate UI');
            await f.done();
        }
        {
            const f = await fixture({ready:false}), p = f.page;
            assert.equal(await p.evaluate(() => window.fixtureRuns || 0), 0);
            assert.equal(await p.evaluate(() => activeTimers.size), 1);
            await p.evaluate(() => readyEngine());
            await p.waitForFunction(() => window.fixtureRuns === 1);
            await f.done();
        }
        for (const existing of ['owner','registry']) {
            const f = await fixture({[existing]:true}), p = f.page;
            assert.equal(await p.evaluate(() => window.fixtureRuns || 0), 0, 'Keep an existing MargoLab instance');
            assert.equal(await p.evaluate(() => __gogatkiDepoPlus.state), 'external');
            await f.done();
        }
        {
            const f = await fixture({ready:false}), p = f.page;
            await p.evaluate(() => {window.__mlAddonList={entries:{'deposit-plus':{external:true}}};readyEngine();});
            await p.waitForFunction(() => __gogatkiDepoPlus.state === 'external');
            assert.equal(await p.evaluate(() => window.fixtureRuns || 0), 0, 'Check ownership again after waiting');
            await f.done();
        }
        {
            const f = await fixture({ready:false}), p = f.page;
            await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
            assert.equal(await p.evaluate(() => window.__gogatkiDepoPlus), undefined);
            await p.evaluate(() => readyEngine());
            assert.equal(await p.evaluate(() => window.fixtureRuns || 0), 0, 'Leaving cancels pending startup');
            await f.done();
        }
        {
            const f = await fixture({ready:false}), p = f.page;
            await p.evaluate(() => {dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));readyEngine();});
            await p.waitForFunction(() => window.fixtureRuns === 1);
            await f.done();
        }
        {
            const f = await fixture({owner:true}), p = f.page;
            // Run the actual published entry with an already-active native module.
            await p.evaluate(() => {delete window.__gogatkiDepoPlus;});
            await p.evaluate(source => {
                new Function('GogatkiRuntime','unsafeWindow',source)({register:value => value.start()},window);
            }, source);
            assert.equal(await p.locator('#fixture-native-depot').count(), 0);
            assert.equal(await p.evaluate(() => __mlLocalOfflineOwners['deposit-plus']), true);
            assert.equal(await p.evaluate(() => __gogatkiDepoPlus.source), 'margolab-deposit-plus');
            assert.equal(await p.evaluate(() => __gogatkiDepoPlus.bundleVersion), '29f62a53f3fe1498');
            await f.done();
        }
        {
            const page = await browser.newPage(), errors = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.route('**/*', route => route.abort());
            await page.setContent('<body></body>');
            await page.evaluate(source => {
                window.unsafeWindow=window;
                window.Engine={interface:{},apiData:{},hero:{d:{id:123}},items:{}};
                new Function('GogatkiRuntime','unsafeWindow',source)({register:module=>module.start()},window);
            }, source);
            await page.waitForFunction(() => window.__mlAddonList?.entries?.['deposit-plus']);
            assert.equal(await page.evaluate(() => __gogatkiDepoPlus.state), 'loaded');
            assert.deepEqual(errors, [], 'Native bundle registers in the browser fixture');
            await page.close();
        }
        console.log('Depo+ MargoLab: original bundle preserved; '+scenarios+' bootstrap scenarios and native registration passed.');
    } finally {await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
