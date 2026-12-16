const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ acceptDownloads: true });
    await page.route('**/*', route => route.abort());
    await page.setContent(`<style id="fixture-native">
      .character_wrapper { position:relative; width:120px; height:180px }
      .pvp-btn { position:absolute; width:24px; height:28px; left:80px; bottom:0; background-image:url('https://example.invalid/buttony.png?token=private'); background-position:-430px -369px }
      .pvp-btn.fixture-consent-on { background-position:-454px -369px }
      .pvp-btn::after { content:''; position:absolute; width:5px; height:5px; background:#678 }
    </style><div id="gogatek-panel"></div><div class="character_wrapper"><div class="pvp-btn"><span class="fixture-state"></span></div></div>`);
    await page.evaluate(() => {
      document.getElementById('gogatek-panel').attachShadow({ mode: 'open' }).innerHTML = '<footer><button class="apply">Zastosuj</button></footer>';
      window.pvpReads = 0;
      window.pvpClicks = 0;
      const nativeRect = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () { if (this.matches('.pvp-btn')) pvpReads++; return nativeRect.call(this); };
      document.querySelector('.pvp-btn').onclick = () => pvpClicks++;
      window.fetch = window._g = () => { throw new Error('Diagnostics must not send requests or game commands'); };
    });
    const before = await page.locator('.character_wrapper').evaluate(e => e.outerHTML);
    await page.addScriptTag({ path: path.join(__dirname, '../cyberpunk-ni/diagnostics.js') });
    await page.evaluate(() => { window.stopDiagnostics = installCyberpunkNiDiagnostics(window, { version: 'test' }, (_key, fallback) => fallback, {}); });
    assert.equal(await page.evaluate(() => pvpReads), 0, 'no PvP reads before manual report');
    const pending = page.waitForEvent('download', { timeout: 20000 });
    await page.locator('#gogatek-panel [data-cyberpunk-tools]').click();
    await page.locator('#gogatek-panel [data-cyberpunk-diagnostics]').click();
    const report = JSON.parse(fs.readFileSync(await (await pending).path(), 'utf8'));
    for (const snapshot of [report.pvpConsentAtStart, report.pvpConsentAtEnd]) {
      assert.equal(snapshot.schema, 1);
      const button = snapshot.nodes.find(n => n.classes === 'pvp-btn');
      const child = snapshot.nodes.find(n => n.classes === 'fixture-state');
      assert.equal(button.bounds.width, 24);
      assert.equal(button.bounds.height, 28);
      assert.equal(button.computed['background-position'], '-430px -369px');
      assert.equal(button.after['background-color'], 'rgb(102, 119, 136)');
      assert.equal(child.parentIndex, button.index);
      assert(snapshot.ancestors[0].some(n => n.classes === 'character_wrapper'));
      assert(snapshot.rules.some(r => r.selector === '.pvp-btn' && r.matches.includes(button.index)));
      assert(snapshot.rules.some(r => r.selector === '.pvp-btn.fixture-consent-on' && r.matches.length === 0), 'collect other state without enabling consent');
      assert(snapshot.rules.some(r => r.selector === '.pvp-btn::after' && r.matches.includes(button.index)));
      assert(!JSON.stringify(snapshot).includes('token=private'), 'strip URL queries');
    }
    assert.equal(await page.evaluate(() => pvpClicks), 0, 'never toggle consent');
    assert.equal(await page.locator('.character_wrapper').evaluate(e => e.outerHTML), before, 'leave inventory DOM and classes unchanged');
    await page.evaluate(() => stopDiagnostics());
    console.log('PASS: manual-only PvP snapshots, native geometry, pseudo-elements, ancestors, both state rules, sanitized URLs and no consent changes.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
