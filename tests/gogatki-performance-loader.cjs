const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    for (const mode of ['online', 'cached', 'late']) {
      const page = await browser.newPage();
      const errors = []; page.on('pageerror', error => errors.push(error.message));
      await page.route('https://test.margonem.pl/', route => route.fulfill({ contentType: 'text/html', body: '<div class="game-window-positioner"></div>' }));
      await page.goto('https://test.margonem.pl/');
      await page.evaluate(({ main, profiler, mode }) => {
        window.unsafeWindow = window;
        window.Engine = { hero: { d: { id: 1 } }, map: {}, communication: { parseJSON: packet => packet }, lock: { check: () => false } };
        window._g = () => { throw Error('Tools must not control the game'); };
        window.saved = { 'gogatek:modules:v1': { dummy: true } };
        if (mode === 'cached') saved['gogatki:performance:source:v1'] = profiler;
        window.GM_getValue = (key, fallback) => saved[key] ?? fallback;
        window.GM_setValue = (key, value) => { saved[key] = value; };
        window.GM_info = { script: { version: '0.9.16' } };
        window.GM_xmlhttpRequest = options => {
          const file = new URL(options.url).pathname.split('/').at(-1);
          let body;
          if (file === 'performance.js') {
            if (mode === 'cached') { queueMicrotask(() => options.onerror()); return; }
            if (mode === 'late') { window.finishPerformanceLoad = () => options.onload({ status: 200, responseText: profiler }); return; }
            body = profiler;
          } else if (file === 'dock.js') body = 'GogatkiDockRuntime.register({apiVersion:2,create(){return {isDocked(){return false}}}})';
          else if (file === 'catalogue.json') body = JSON.stringify({ schemaVersion: 1, modules: [{ id: 'dummy', name: 'Dummy', description: 'Test', url: 'https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/modules/dummy.js' }] });
          else if (file === 'dummy.js') body = 'GogatkiRuntime.register({id:"dummy",start(){unsafeWindow.dummyRunning=true}})';
          else if (file === 'gogatki.user.js') body = main;
          else throw Error('Unexpected request: ' + file);
          queueMicrotask(() => options.onload({ status: 200, responseText: body }));
        };
        window.eval(main);
      }, { main: read('gogatki/gogatki.user.js'), profiler: read('gogatki/performance.js'), mode });
      await page.waitForFunction(() => window.dummyRunning);
      if (mode === 'late') {
        assert.equal(await page.locator('[data-gogatki-tools]').count(), 0, 'Addon startup does not wait for performance tools');
        await page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); finishPerformanceLoad(); });
        await page.waitForTimeout(100);
        assert.equal(await page.locator('[data-gogatki-tools]').count(), 0, 'Late response never installs tools after leaving the page');
      } else {
        await page.locator('[data-gogatki-performance]').waitFor({ state: 'attached' });
        const report = await page.evaluate(() => __gogatkiPerformance.start({ durationMs: 350, saveFile: false }));
        assert.equal(report.start.gogatkiVersion, '0.9.16');
        assert.equal(report.start.modules[0].running, true);
        assert.equal(report.start.modules[0].id, 'dummy');
        assert.equal(await page.evaluate(() => typeof saved['gogatki:performance:source:v1']), 'string');
        await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
        assert.equal(await page.locator('[data-gogatki-tools]').count(), 0);
      }
      assert.deepEqual(errors, []); await page.close();
    }
    console.log('Performance tools loader: current source, offline cache, real addon context, independent startup and late-response cleanup passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
