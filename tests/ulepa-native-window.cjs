// Run with MARGONEM_CSS=/path/to/the/original/game.css node tests/ulepa-native-window.cjs
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = path.join(__dirname, '..');
if (!process.env.MARGONEM_CSS) throw Error('Set MARGONEM_CSS to the original Margonem NI stylesheet.');
const css = fs.readFileSync(process.env.MARGONEM_CSS, 'utf8');
const source = fs.readFileSync(path.join(base, 'gogatki/modules/ulepa.js'), 'utf8');
const dock = fs.readFileSync(path.join(base, 'gogatki/dock.js'), 'utf8');
const themeSource = fs.readFileSync(path.join(base, 'gogatki/modules/cyberpunk-ni-0.2.96.js'), 'utf8');
const theme = JSON.parse(themeSource.match(/const theme = (\{[^\n]+\});/)[1]);

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  try {
    async function fixture(saved = {}, options = {}) {
      const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
      page.setDefaultTimeout(5000);
      page.errors = [];
      page.on('pageerror', e => page.errors.push(e.message));
      await page.route('**/*', route => route.request().isNavigationRequest() ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }) : route.abort());
      await page.goto('https://fixture.margonem.pl/');
      await page.addStyleTag({ content: css });
      await page.evaluate(({ source, saved, options }) => {
        window.unsafeWindow = window;
        window.store = structuredClone(saved);
        window.GM_getValue = (k, fallback) => store[k] ?? fallback;
        window.GM_setValue = (k, value) => store[k] = structuredClone(value);
        window.inventory = {};
        window.requests = [];
        window._g = query => requests.push(query);
        const lock = { check: () => false, add() {}, remove() {} };
        const hero = { id: 7, lvl: 100 };
        window.g = { lock, item: inventory };
        if (options.si) { window.hero = hero; window.parseInput = data => data; }
        else window.Engine = { hero: { d: hero }, lock, items: { test: () => ({ items: inventory }) }, communication: { parseJSON: data => data } };
        window.jQuery = () => ({ pointerDroppable() {}, droppable() {} });
        jQuery.fn = { pointerDroppable() {}, droppable() {} };
        const callbacks = new Map(); let timer = 0;
        window.setInterval = fn => { callbacks.set(++timer, fn); return timer; };
        window.clearInterval = id => callbacks.delete(id);
        new Function('GogatkiRuntime', 'unsafeWindow', 'GM_getValue', 'GM_setValue', source)({ register: m => m.start() }, window, GM_getValue, GM_setValue);
        [...callbacks.values()][0]();
      }, { source, saved, options });
      return page;
    }
    const page = await fixture();
    const panel = page.locator('#standalone-fullmetal');
    assert.equal(await panel.locator('.header-label-positioner').count(), 1);
    assert.equal(await panel.locator('header').count(), 0, 'Legacy header styles do not participate in the native frame');
    assert.equal(await panel.locator('.collapse').count(), 0, 'X is the sole window minimize control');
    assert.equal(await panel.locator('.ulepa-actions button').count(), 2, 'Only scan and play remain in the body toolbar');
    assert.equal(await panel.locator('[data-min]').isVisible(), false, 'The dock anvil is hidden in the expanded window');
    assert.equal(await panel.evaluate(e => e.getBoundingClientRect().width), 242);
    assert.equal(await panel.locator('.header-label-positioner').evaluate(e => e.getBoundingClientRect().height), 28);
    assert.equal(await panel.locator('.text').evaluate(e => getComputedStyle(e).fontSize), '11px');
    assert.equal(await panel.evaluate(e => { const p = e.getBoundingClientRect(), t = e.querySelector('.text').getBoundingClientRect(); return Math.abs(p.x + p.width / 2 - t.x - t.width / 2) < 1; }), true);
    assert.equal(await panel.locator('.draggable-window-element').evaluate(e => e.getBoundingClientRect().width), 242, 'Full-width native drag area');
    for (const selector of ['.increase-opacity', '.manage-configuration-button']) {
      const box = await panel.locator(selector).boundingBox();
      assert.deepEqual([box.width, box.height], [13, 13], selector + ' uses original sprite dimensions');
    }
    assert.equal(await panel.locator('.close-button').evaluate(e => e.getBoundingClientRect().width), 20);
    assert.equal(await panel.locator('.text').evaluate(e => getComputedStyle(e).color), 'rgb(245, 245, 220)');
    assert.equal(await panel.getAttribute('data-opacity-lvl'), '3');
    const opacity = panel.locator('.increase-opacity');
    for (const [level, expected] of [[4, '1'], [5, '1'], [0, '0'], [1, '0.25'], [2, '0.5'], [3, '0.75']]) {
      await opacity.click();
      assert.equal(await panel.getAttribute('data-opacity-lvl'), String(level));
      assert.equal(await panel.locator('.border-image').evaluate(e => getComputedStyle(e).opacity), expected);
      assert.equal(await panel.locator('.ulepa-content').evaluate(e => getComputedStyle(e).opacity), '1');
      if (level === 5) assert.equal(await panel.locator('.border-image').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(0, 0, 0)');
    }
    await opacity.focus(); await page.keyboard.press('Enter');
    const saved = await page.evaluate(() => structuredClone(store));
    const restored = await fixture(saved);
    assert.equal(await restored.locator('#standalone-fullmetal').getAttribute('data-opacity-lvl'), '4', 'Opacity restores in another page');
    await restored.close();
    await page.addStyleTag({ content: theme.css });
    await page.evaluate(() => document.documentElement.dataset.cyberpunkNi = 'on');
    assert.equal(await panel.locator('.text').evaluate(e => getComputedStyle(e).color), 'rgb(18, 201, 189)');
    assert.equal(await panel.locator('.header-label-positioner').evaluate(e => e.getBoundingClientRect().height), 28, 'Theme preserves native header geometry');
    assert.equal(await panel.locator('.increase-opacity').evaluate(e => getComputedStyle(e).backgroundImage.startsWith('url("data:image/svg+xml')), true, 'Theme supplies opacity artwork');
    if (process.env.WINDOW_SCREENSHOT) await panel.screenshot({path:process.env.WINDOW_SCREENSHOT});
    const settings = panel.locator('.manage-configuration-button');
    await settings.click();
    assert.equal(await panel.locator('[data-settings]').evaluate(e => e.open), true, 'Native settings gear opens options');
    assert.equal(await settings.getAttribute('aria-expanded'), 'true');
    await settings.focus(); await page.keyboard.press('Enter');
    assert.equal(await panel.locator('[data-settings]').evaluate(e => e.open), false);
    await page.keyboard.press('Space');
    assert.equal(await panel.locator('[data-settings]').evaluate(e => e.open), true);
    await settings.click();
    const before = await panel.boundingBox(), grip = await panel.locator('.draggable-window-element').boundingBox();
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down(); await page.mouse.move(grip.x + grip.width / 2 + 60, grip.y + grip.height / 2 + 30, { steps: 4 }); await page.mouse.up();
    const after = await panel.boundingBox();
    assert.ok(after.x > before.x + 50 && after.y > before.y + 20, 'Header drag uses existing saved position logic');
    const position = await page.evaluate(() => JSON.parse(localStorage.getItem('standalone-fullmetal-v1:fixture.margonem.pl:7')));
    assert.ok(position.right !== null && position.top > 100, 'Position is still persisted');
    assert.equal(await panel.locator('[data-stop]').textContent(), 'STOP');
    await panel.locator('.close-button').click();
    assert.equal(await panel.getAttribute('data-compact'), 'true');
    assert.equal(await panel.locator('[data-stop]').textContent(), 'STOP', 'Close does not stop automation');
    const compactBox = await panel.boundingBox(); assert.deepEqual([compactBox.width, compactBox.height], [28, 28]);
    await panel.locator('[data-min]').click();
    assert.equal(await panel.getAttribute('data-compact'), 'false');
    await page.evaluate(dock => new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',dock)({ register: d => window.__gogatkiTileDock = d.create() }, window, GM_getValue, GM_setValue), dock);
    await panel.locator('.close-button').click();
    await page.waitForFunction(() => __gogatkiTileDock.isDocked(document.getElementById('standalone-fullmetal')));
    const tile = page.locator('#gogatki-tile-dock').getByRole('button', { name: /Ulepa/ });
    assert.equal(await tile.locator('svg').count(), 1, 'Dock retains the Ulepa icon');
    await tile.click(); await panel.locator('.header-label-positioner').waitFor({ state: 'visible' });
    assert.equal(await panel.locator('[data-stop]').textContent(), 'STOP');
    assert.equal(await panel.locator('[data-scan]').isVisible(), true);
    assert.equal(await panel.locator('[data-run]').isVisible(), true);
    await tile.click();
    await page.waitForFunction(() => document.getElementById('standalone-fullmetal').dataset.compact === 'true');
    assert.deepEqual(page.errors, []);
    await page.close();
    const si = await fixture({}, { si: true });
    assert.equal(await si.locator('#standalone-fullmetal > header').count(), 1, 'SI keeps its supported legacy header');
    assert.equal(await si.locator('#standalone-fullmetal .increase-opacity').count(), 0);
    assert.deepEqual(si.errors, []); await si.close();
    console.log('PASS Ulepa native window: actual game CSS, geometry, native opacity states, global save, Cyberpunk theme, settings, drag, compact icon, dock and SI fallback.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
