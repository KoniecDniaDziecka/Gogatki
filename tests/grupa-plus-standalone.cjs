const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const base = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(base, 'gogatki/standalone/grupa-plus.user.js'), 'utf8');
const moduleSource = fs.readFileSync(path.join(base, 'gogatki/modules/grupa-plus.js'), 'utf8');
assert.ok(source.startsWith('// ==UserScript==\n'));
assert.ok(source.includes(moduleSource), 'Bundle the exact tested module, without changing its invitation logic');
assert.doesNotMatch(source, /^\/\/\s*@(?:require|connect)\s/m, 'No remote runtime dependency');
for (const grant of ['unsafeWindow','GM_getValue','GM_setValue']) assert.match(source, new RegExp('^// @grant\\s+' + grant + '$', 'm'));
let checks = 6;
function eq(actual, expected, message) { assert.deepEqual(actual, expected, message); checks++; }
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  async function fixture(ni, { late = false, store = {}, hostname = 'grupa.margonem.pl' } = {}) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    page.setDefaultTimeout(5000); page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body></body></html>' }));
    await page.goto('https://' + hostname + '/');
    if (ni && process.env.MARGONEM_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.MARGONEM_CSS, 'utf8') });
    await page.evaluate(({ ni, late, store, source }) => {
      window.store = store; window.now = 1000000; Date.now = () => now;
      window.GM_getValue = (key, fallback) => window.store[key] ?? fallback;
      window.GM_setValue = (key, value) => window.store[key] = structuredClone(value);
      window.requests = []; window.players = {}; window.fighting = false;
      const callbacks = new Map(); let serial = 0;
      window.setInterval = fn => { callbacks.set(++serial, fn); return serial; };
      window.clearInterval = id => callbacks.delete(id);
      window.advance = ms => { now += ms; for (const fn of [...callbacks.values()]) fn(); };
      window.timerCount = () => callbacks.size;
      window.nativeParser = () => 'original';
      window.startGame = () => {
        const hero = { id: 1, nick: 'Self' };
        if (ni) window.Engine = { hero: { d: hero }, map: { d: { id: 1 } }, party: { getMembers: () => undefined }, others: { check: () => Object.fromEntries(Object.entries(players).map(([id, d]) => [id, { d }])) }, communication: { parseJSON: nativeParser }, lock: { check: () => fighting } };
        else { window.hero = hero; window.g = { other: players, party: {}, lock: { check: () => fighting } }; window.parseInput = nativeParser; }
        window._g = (query, callback) => { requests.push(query); callback?.({ ok: 1 }); };
      };
      window.parseGame = packet => window.Engine ? Engine.communication.parseJSON(packet) : window.parseInput(packet);
      if (!late) startGame();
      window.install = () => new Function('unsafeWindow','GM_getValue','GM_setValue',source)(window,GM_getValue,GM_setValue);
      install();
    }, { ni, late, store, source });
    return page;
  }
  async function done(page) { eq(page.errors, [], 'No browser errors'); await page.close(); }
  try {
    for (const ni of [true, false]) {
      const page = await fixture(ni, { late: true });
      eq(await page.locator('#gogatki-grupa-plus').count(), 0, 'Wait for the game at document-start');
      await page.evaluate(() => { startGame(); advance(0); });
      await page.locator('#gogatki-grupa-plus').waitFor();
      eq(await page.evaluate(() => typeof window.GogatkiRuntime), 'undefined', 'No Gogatki loader needed');
      eq(await page.evaluate(() => typeof window.__gogatkiTileDock), 'undefined', 'No Gogatki dock needed');
      await page.evaluate(() => {
        players[2] = { id: 2, relation: 2 }; players[3] = { id: 3, relation: 4 }; players[4] = { id: 4, relation: 5 };
        advance(0);
      });
      eq(await page.evaluate(() => requests), ['party&a=inv&id=2','party&a=inv&id=3','party&a=inv&id=4'], 'Standalone sends one fast batch');
      await page.evaluate(() => advance(2999));
      eq(await page.evaluate(() => requests.length), 3);
      await page.evaluate(() => advance(1));
      eq(await page.evaluate(() => requests.length), 6, 'Standalone retries after three seconds');
      await page.locator('#gogatki-grupa-plus .close').click();
      const launcher = page.locator('#grupa-plus-launcher'), button = launcher.locator('button');
      await launcher.waitFor({state:'visible'});
      eq(await launcher.evaluate(node => node.getBoundingClientRect().width), 28, 'Compact icon is 28px');
      await page.evaluate(() => advance(3000));
      eq(await page.evaluate(() => requests.length), 9, 'Minimizing does not stop invitations');
      await button.click({button:'right'});
      await page.waitForFunction(() => document.getElementById('gogatki-grupa-plus').dataset.active === 'false');
      eq(await button.evaluate(node => getComputedStyle(node).color), 'rgb(116, 131, 141)', 'Disabled icon is dimmed');
      await page.evaluate(() => advance(3000));
      eq(await page.evaluate(() => requests.length), 9, 'PPM disables the standalone addon');
      await button.click({button:'right'});
      eq(await page.evaluate(() => requests.length), 12, 'PPM enables the standalone addon');
      const box = await button.boundingBox();
      await page.mouse.move(box.x + 14, box.y + 14); await page.mouse.down();
      await page.mouse.move(400, 310, {steps:6}); await page.mouse.up();
      eq(await page.evaluate(() => document.getElementById('gogatki-grupa-plus').dataset.compact), 'true', 'Dragging the icon does not open the window');
      const savedPosition = await page.evaluate(() => store['grupa-plus:standalone:position:v1']);
      assert.ok(savedPosition.right > 500 && savedPosition.top > 250); checks++;
      await button.click();
      await page.waitForFunction(() => document.getElementById('gogatki-grupa-plus').dataset.compact === 'false');
      eq(await launcher.isVisible(), false, 'LPM opens settings and hides the compact icon');
      await page.locator('[data-key="allies"]').uncheck();
      eq(await page.evaluate(() => store['grupa-plus:global:v1'].allies), false, 'Save filters in userscript storage');
      await page.evaluate(() => {
        parseGame({party:{members:{1:{commander:0},9:{commander:1}}}}); advance(3000);
      });
      eq(await page.evaluate(() => requests.length), 12, 'Ordinary party members do not invite');
      await page.evaluate(() => { parseGame({party:{}}); advance(0); });
      eq(await page.evaluate(() => requests.length), 14, 'Leaving the group resumes only selected relations');
      await page.locator('#gogatki-grupa-plus .close').click();
      await launcher.waitFor({state:'visible'});
      const stored = await page.evaluate(() => structuredClone(store));
      await page.evaluate(() => { install(); advance(3000); });
      eq(await page.locator('#grupa-plus-launcher').count(), 1, 'Duplicate installation creates no duplicate launcher');
      eq(await page.evaluate(() => requests.length), 16, 'Duplicate installation creates no duplicate invitations');
      await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); advance(3000); });
      eq(await page.evaluate(() => requests.length), 16, 'Page cleanup stops requests');
      eq(await page.evaluate(() => timerCount()), 0, 'Page cleanup removes both startup and polling timers');
      eq(await page.locator('#grupa-plus-launcher').count(), 0);
      eq(await page.evaluate(() => (window.Engine?.communication.parseJSON || window.parseInput) === nativeParser), true);
      await done(page);

      const restore = await fixture(ni, { store: stored });
      await restore.locator('#grupa-plus-launcher').waitFor({state:'visible'});
      const restored = await restore.locator('#grupa-plus-launcher').boundingBox();
      eq(Math.round(1200 - restored.x - restored.width), Math.round(savedPosition.right), 'Restore floating icon position');
      await restore.locator('#grupa-plus-launcher button').click();
      eq(await restore.locator('[data-key="allies"]').isChecked(), false, 'Restore global filter settings');
      await done(restore);
    }
    const excluded = await fixture(false, {hostname:'www.margonem.pl'});
    eq(await excluded.locator('#gogatki-grupa-plus').count(), 0, 'Do not run on the game homepage');
    eq(await excluded.evaluate(() => timerCount()), 0);
    await done(excluded);
    console.log('Grupa+ standalone: ' + checks + ' checks passed (NI/SI, no panel or dock, batches, retries, floating icon, drag, persistence, duplicate guard and cleanup).');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
