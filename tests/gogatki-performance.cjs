const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const profiler = read('gogatki/performance.js'), theme = read('gogatki/modules/cyberpunk-ni.js');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  let checks = 0;
  async function fixture(ni = true, themeFirst = false) {
    const page = await browser.newPage({ acceptDownloads: true });
    page.errors = []; page.on('pageerror', error => page.errors.push(error.message));
    await page.setContent('<div id="gogatek-panel"></div><div class="layer interface-layer"><canvas></canvas><div class="hp-indicator"><div class="hpp">100%</div></div></div>');
    await page.evaluate(({ ni, themeFirst, theme, profiler }) => {
      window.unsafeWindow = window;
      if (ni) window.Engine = { hero: { d: { id: 1 } }, map: {}, lock: { check: () => false } };
      else { window.hero = { id: 1 }; window.g = { battle: null }; }
      window.stored = {}; window.writes = [];
      window.GM_getValue = (key, fallback) => stored[key] ?? fallback;
      window.GM_setValue = (key, value) => { stored[key] = value; writes.push(key); };
      window.fetch = window.GM_xmlhttpRequest = window._g = () => { throw Error('Measurement must never send requests'); };
      window.GogatkiRuntime = { register: definition => definition.start() };
      const root = document.getElementById('gogatek-panel').attachShadow({ mode: 'open' });
      root.innerHTML = '<section><header><button aria-label="Zamknij">X</button></header><footer><button class="refresh-list">Odśwież listę</button><button class="apply">Zastosuj</button></footer></section>';
      window.context = { version: '0.9.16', modules: [{ id: 'ulepa', name: 'Ulepa', enabled: true, running: true, url: 'https://example.test/ulepa.js?token=PRIVATE' }] };
      window.observers = [];
      window.PerformanceObserver = class {
        static supportedEntryTypes = ['longtask', 'long-animation-frame'];
        constructor(callback) { this.callback = callback; this.active = false; observers.push(this); }
        observe(options) { this.type = options.type; this.active = true; }
        disconnect() { this.active = false; }
        takeRecords() { return []; }
        deliver(entries) { if (this.active) this.callback({ getEntries: () => entries }); }
      };
      if (themeFirst) window.eval(theme);
      window.GogatkiPerformanceRuntime = { register(definition) { window.api = definition.create({ getContext: () => context, readValue: GM_getValue, writeValue: GM_setValue }); } };
      window.eval(profiler);
      window.installTheme = () => window.eval(theme);
    }, { ni, themeFirst, theme, profiler });
    return page;
  }
  async function clean(page) { assert.deepEqual(page.errors, []); await page.close(); }
  try {
    for (const ni of [true, false]) {
      const page = await fixture(ni);
      assert.equal(await page.locator('[data-gogatki-performance]').count(), 1, 'Available without any theme on NI and SI');
      const first = await page.evaluate(async () => {
        const pending = api.start({ durationMs: 600, saveFile: false });
        const startTime = performance.now();
        observers.find(o => o.type === 'longtask').deliver([{ startTime, duration: 120 }]);
        observers.find(o => o.type === 'long-animation-frame').deliver([{ startTime, duration: 125, blockingDuration: 75,
          scripts: [{ sourceURL: 'https://gargonem.margoworld.pl/addon/main.js?secret=PRIVATE', sourceFunctionName: 'update', duration: 90, forcedStyleAndLayoutDuration: 15, invokerType: 'user-callback' }] }]);
        window.dispatchEvent(new ErrorEvent('error', { message: 'Injected diagnostic error', error: new Error('Injected diagnostic error'), filename: 'https://example.test/addon.js?token=PRIVATE' }));
        return pending;
      });
      assert.equal(first.kind, 'gogatki-game-performance');
      assert.equal(first.start.interface, ni ? 'NI' : 'SI');
      assert.equal(first.complete, true); assert(first.frames.samples > 1 && first.frames.fps > 0);
      assert.equal(first.longTasks.count, 1); assert.equal(first.longTasks.blockingDurationMs, 70);
      assert.equal(first.scriptSamples[0].source, 'https://gargonem.margoworld.pl/addon/main.js');
      assert.equal(first.errors.count, 1); assert.equal(first.comparison, null);
      assert(!JSON.stringify(first).includes('PRIVATE')); assert(JSON.stringify(first).length < 50000);
      assert.equal(await page.evaluate(() => observers.filter(o => o.active).length), 0);
      const next = await page.evaluate(async () => { context.modules = []; return api.start({ durationMs: 600, saveFile: false }); });
      assert.deepEqual(next.comparison.modulesStopped, ['ulepa']); assert.equal(next.comparison.comparable, true);
      assert.equal(next.start.themeEnabled, false);
      const before = await page.evaluate(() => writes.length);
      await page.evaluate(() => { window.cancelled = api.start({ durationMs: 20000, saveFile: false }); });
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => cancelled), null);
      assert.equal(await page.evaluate(() => writes.length), before, 'Cancelled test preserves previous valid baseline');
      assert.equal(await page.locator('[data-gogatki-tools]').isDisabled(), false);
      assert.equal(await page.evaluate(() => observers.filter(o => o.active).length), 0);
      const paused = await page.evaluate(async () => {
        window.fakeHidden = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => fakeHidden });
        const pending = api.start({ durationMs: 600, saveFile: false });
        setTimeout(() => { fakeHidden = true; document.dispatchEvent(new Event('visibilitychange')); }, 100);
        setTimeout(() => { fakeHidden = false; document.dispatchEvent(new Event('visibilitychange')); }, 500);
        return pending;
      });
      assert.equal(paused.hiddenCount, 1); assert(paused.wallDurationMs - paused.visibleDurationMs >= 300);
      assert(paused.complete); assert(paused.frames.maxGapMs < 350, 'Hidden interval is excluded from FPS gaps');
      await page.evaluate(() => { window.pending = api.start({ durationMs: 20000, saveFile: false }); window.dispatchEvent(new Event('pagehide')); });
      assert.equal(await page.evaluate(() => pending), null);
      assert.equal(await page.evaluate(() => observers.filter(o => o.active).length), 0);
      assert.equal(await page.locator('[data-gogatki-tools]').count(), 0);
      checks += 25; await clean(page);
    }
    for (const themeFirst of [true, false]) {
      const page = await fixture(true, themeFirst);
      if (!themeFirst) await page.evaluate(() => installTheme());
      assert.equal(await page.locator('[data-cyberpunk-tools],[data-gogatki-tools]').count(), 1, 'One shared menu regardless of load order');
      assert.equal(await page.locator('[data-cyberpunk-diagnostics]').count(), 1);
      assert.equal(await page.locator('[data-cyberpunk-comparison]').count(), 0, 'Main panel uses general measurement');
      const report = await page.evaluate(() => api.start({ durationMs: 500, saveFile: false }));
      assert(report.start.themeEnabled && report.end.themeEnabled, 'Measurement never toggles the theme');
      assert.equal(await page.evaluate(() => writes.filter(key => key !== 'gogatki:performance:last:v1').length), 0);
      assert.equal(await page.evaluate(() => document.getElementById('cyberpunk-ni-style').dataset.version), '0.2.92');
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      assert.equal(await page.locator('[data-cyberpunk-diagnostics],[data-gogatki-tools]').count(), 0);
      checks += 7; await clean(page);
    }
    const unsupported = await fixture();
    await unsupported.evaluate(() => { window.PerformanceObserver = undefined; });
    const minimal = await unsupported.evaluate(() => api.start({ durationMs: 500, saveFile: false }));
    assert.equal(minimal.capabilities.longTasks, false); assert.equal(minimal.capabilities.longAnimationFrames, false); assert(minimal.frames.samples > 0);
    checks += 3; await clean(unsupported);
    // Exercise the real 20-second UI action, download and default duration.
    const page = await fixture();
    const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
    await page.locator('[data-gogatki-tools]').click(); await page.locator('[data-gogatki-performance]').click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), 'gogatki-plynnosc.json');
    const report = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(report.requestedDurationMs, 20000); assert(report.visibleDurationMs >= 20000); assert(report.timeline.length >= 15);
    assert.equal(await page.locator('[data-gogatki-tools]').isDisabled(), false);
    checks += 5; await clean(page);
    console.log('Gogatki performance: ' + checks + ' checks passed (NI/SI, no theme, full-page metrics, attribution, errors, comparison, visibility, cancel, download, shared menu, cleanup).');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
