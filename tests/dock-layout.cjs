const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../gogatki/dock.js'), 'utf8');

async function settle(page) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function assertOnScreen(page) {
    await settle(page);
    const boxes = await page.evaluate(() => {
        const host = document.getElementById('gogatki-tile-dock');
        return [host, host.shadowRoot.querySelector('.grip')].map(node => {
            const r = node.getBoundingClientRect();
            return {left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:innerWidth, height:innerHeight};
        });
    });
    for (const box of boxes) {
        assert.ok(box.left >= -1 && box.top >= -1 && box.right <= box.width + 1 && box.bottom <= box.height + 1,
            'Shell and handle must stay on-screen: ' + JSON.stringify(box));
    }
}
async function dragTo(page, grip, x, y) {
    const box = await grip.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, {steps:5});
    await page.mouse.up();
    await assertOnScreen(page);
}

(async () => {
    const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:['--no-sandbox']});
    try {
        const page = await browser.newPage({viewport:{width:1000, height:600}});
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.setContent('<style>body{margin:0;background:#1a2324}button{padding:40px;border:12px solid red;color:red}svg{width:90px}</style>');
        await page.evaluate(source => {
            window.saved = {'gogatki:tile-dock:anchor:v1':{right:500, top:120}};
            window.GM_getValue = (key, fallback) => saved[key] ?? fallback;
            window.GM_setValue = (key, value) => saved[key] = value;
            for (const id of ['gogatki-stos-plus','gogatki-backpack','gogatki-depo-plus','gogatki-blogo-plus','gogatki-kupiec-plus','gogatki-item-tips','gogatki-dymek-plus','gogatki-alerts']) {
                const node = document.createElement('div'); node.id = id;
                const root = node.attachShadow({mode:'open'});
                root.innerHTML = '<div class="panel collapsed"><button class="gear"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="8"/></svg></button></div>';
                root.querySelector('button').onclick = () => root.querySelector('.panel').classList.toggle('collapsed');
                root.querySelector('button').oncontextmenu = event => {
                    event.preventDefault(); root.querySelector('.panel').classList.toggle('collapsed');
                };
                document.body.append(node);
            }
            new Function('GogatkiDockRuntime','unsafeWindow','GM_getValue','GM_setValue',source)(
                {register:definition => {
                    window.createDock = definition.create;
                    window.__gogatkiTileDock = createDock();
                }}, window, GM_getValue, GM_setValue);
        }, source);
        const host = page.locator('#gogatki-tile-dock');
        const grip = host.locator('.grip');
        const tiles = host.locator('> button.gogatki-dock-toggle');
        await tiles.first().waitFor({state:'visible'});
        await settle(page);
        const box = await host.boundingBox();
        assert.equal(box.width, 284, 'Eight icons retain the original shell width');
        assert.equal(box.height, 38, 'Original shell height');
        for (const tile of await tiles.all()) {
            const r = await tile.boundingBox();
            assert.equal(r.width, 28); assert.equal(r.height, 28);
            const icon = await tile.locator('svg').boundingBox();
            assert.equal(icon.width, 18); assert.equal(icon.height, 18);
        }
        const handle = await grip.boundingBox();
        assert.equal(handle.x, box.x + 5, 'Original grip inside the leading edge');
        assert.equal(handle.y, box.y + 5);
        assert.equal(handle.width, 18); assert.equal(handle.height, 28);
        const appearance = await host.locator('.bar').evaluate(node => {
            const style = getComputedStyle(node);
            return {background:style.backgroundColor, radius:style.borderRadius};
        });
        assert.equal(appearance.background, 'rgba(23, 27, 32, 0.82)', 'Only the background is translucent');
        assert.equal(appearance.radius, '4px', 'Original rectangular shape');
        for (const tile of await tiles.all()) {
            assert.equal(await tile.locator('svg').evaluate(node => getComputedStyle(node).color), 'rgb(18, 201, 189)');
            assert.equal(await tile.evaluate(node => getComputedStyle(node).opacity), '1', 'Icons remain opaque');
        }
        await tiles.first().hover();
        assert.equal(await tiles.first().locator('svg').evaluate(node => getComputedStyle(node).color), 'rgb(18, 201, 189)', 'Hover keeps turquoise');
        const first = await tiles.nth(0).boundingBox(), second = await tiles.nth(1).boundingBox();
        assert.equal(second.x - first.x - first.width, 4, 'Original spacing');
        if (process.env.DOCK_SCREENSHOT) {
            await page.screenshot({path:process.env.DOCK_SCREENSHOT, clip:{x:box.x - 12,y:handle.y - 12,width:box.width + 24,height:box.height + 34}, scale:'css'});
        }
        await tiles.first().click();
        await page.waitForFunction(() => document.querySelector('.gogatki-dock-toggle').getAttribute('aria-expanded') === 'true');
        await tiles.first().click();
        await page.waitForFunction(() => document.querySelector('.gogatki-dock-toggle').getAttribute('aria-expanded') === 'false');
        // The same space at the right/bottom edge must produce transposed layouts.
        await dragTo(page, grip, 900, 200);
        const horizontalEdge = await host.boundingBox();
        const horizontalFirst = await tiles.nth(0).boundingBox();
        const horizontalSecond = await tiles.nth(1).boundingBox();
        const horizontalThird = await tiles.nth(2).boundingBox();
        assert.equal(horizontalFirst.y, horizontalSecond.y);
        assert.ok(horizontalThird.y > horizontalFirst.y, 'Horizontal dock wraps into another row');
        if (process.env.DOCK_EDGE_SCREENSHOTS) await page.screenshot({path:process.env.DOCK_EDGE_SCREENSHOTS + '-horizontal.png',clip:horizontalEdge});
        await dragTo(page, grip, 500, 300);
        await grip.click({button:'right'});
        await dragTo(page, grip, 500, 500);
        const verticalEdge = await host.boundingBox();
        const verticalFirst = await tiles.nth(0).boundingBox();
        const verticalSecond = await tiles.nth(1).boundingBox();
        const verticalThird = await tiles.nth(2).boundingBox();
        assert.equal(verticalFirst.x, verticalSecond.x);
        assert.ok(verticalThird.x > verticalFirst.x, 'Vertical dock wraps into another column');
        assert.equal(verticalEdge.width, horizontalEdge.height, 'Same wrap geometry across orientations');
        assert.equal(verticalEdge.height, horizontalEdge.width);
        const wrappedGrip = await grip.boundingBox();
        assert.ok(Math.abs(wrappedGrip.x + wrappedGrip.width / 2 - 500) < 1);
        assert.ok(Math.abs(wrappedGrip.y + wrappedGrip.height / 2 - 500) < 1);
        if (process.env.DOCK_EDGE_SCREENSHOTS) await page.screenshot({path:process.env.DOCK_EDGE_SCREENSHOTS + '-vertical.png',clip:verticalEdge});
        await page.evaluate(() => {
            window.removedDockPanels = ['gogatki-kupiec-plus','gogatki-item-tips','gogatki-dymek-plus','gogatki-alerts'].map(id => document.getElementById(id));
            removedDockPanels.forEach(node => node.remove());
        });
        await settle(page);
        assert.equal(await tiles.count(), 4);
        assert.equal((await host.boundingBox()).width, 70, 'Removing modules shrinks the wrapped columns');
        await page.evaluate(() => removedDockPanels.forEach(node => document.body.append(node)));
        await settle(page);
        assert.equal(await tiles.count(), 8);
        assert.equal((await host.boundingBox()).width, verticalEdge.width, 'Adding modules restores the wrapped columns');
        const restoredWrappedGrip = await grip.boundingBox();
        assert.equal(restoredWrappedGrip.x, wrappedGrip.x); assert.equal(restoredWrappedGrip.y, wrappedGrip.y);
        await dragTo(page, grip, 500, 300);
        await grip.click({button:'right'});
        const anchorBeforeCollapse = await grip.boundingBox();
        await grip.dblclick();
        assert.equal(await host.getAttribute('data-collapsed'), 'true');
        const compact = await host.boundingBox();
        assert.equal(compact.width, 38); assert.equal(compact.height, 38);
        const collapsedGrip = await grip.boundingBox();
        assert.equal(collapsedGrip.x + collapsedGrip.width / 2, anchorBeforeCollapse.x + anchorBeforeCollapse.width / 2);
        assert.equal(collapsedGrip.y + collapsedGrip.height / 2, anchorBeforeCollapse.y + anchorBeforeCollapse.height / 2);
        await grip.click();
        assert.equal(await host.getAttribute('data-collapsed'), 'false');
        await dragTo(page, grip, 500, 300);
        const anchorBeforeRotation = await grip.boundingBox();
        await grip.click({button:'right'});
        assert.equal(await host.getAttribute('data-orientation'), 'vertical');
        const vertical = await host.boundingBox();
        assert.equal(vertical.width, 38); assert.equal(vertical.height, 284);
        const verticalGrip = await grip.boundingBox();
        assert.equal(verticalGrip.x, vertical.x + 5); assert.equal(verticalGrip.y, vertical.y + 5);
        assert.equal(verticalGrip.width, 28); assert.equal(verticalGrip.height, 18);
        assert.equal(verticalGrip.x + verticalGrip.width / 2, anchorBeforeRotation.x + anchorBeforeRotation.width / 2);
        assert.equal(verticalGrip.y + verticalGrip.height / 2, anchorBeforeRotation.y + anchorBeforeRotation.height / 2);
        for (const [x,y] of [[0,0],[1000,0],[1000,600],[0,600]]) await dragTo(page, grip, x, y);
        await grip.click({button:'right'});
        for (const [x,y] of [[0,0],[1000,0],[1000,600],[0,600]]) await dragTo(page, grip, x, y);
        await page.setViewportSize({width:320,height:240});
        await assertOnScreen(page);
        await page.evaluate(() => {
            const gift = document.createElement('div');
            gift.id = 'standalone-free-gift'; gift.dataset.reward = 'true';
            gift.style.cssText = 'width:42px;height:42px';
            document.body.append(gift);
        });
        await settle(page);
        for (const [x,y] of [[0,0],[320,0],[320,240],[0,240]]) await dragTo(page, grip, x, y);
        await grip.click({button:'right'});
        for (const [x,y] of [[0,0],[320,0],[320,240],[0,240]]) await dragTo(page, grip, x, y);
        const gift = await page.locator('#standalone-free-gift').boundingBox();
        assert.ok(gift.x >= -1 && gift.y >= -1 && gift.x + gift.width <= 321 && gift.y + gift.height <= 241, 'Enlarged Gift stays visible');
        // A ready Gift lives outside the collapsed items, in both orientations.
        await grip.dblclick();
        const giftTile = page.locator('#standalone-free-gift');
        for (const orientation of ['horizontal','vertical']) {
            if (await host.getAttribute('data-orientation') !== orientation) await grip.click({button:'right'});
            await settle(page);
            assert.equal(await giftTile.isVisible(), true, 'Ready Gift stays visible when the dock is collapsed');
            assert.equal(await host.locator('.persistent-tiles .gift-slot').count(), 1);
            for (const [x,y] of [[0,0],[320,0],[320,240],[0,240]]) {
                await dragTo(page, grip, x, y);
                const r = await giftTile.boundingBox();
                assert.ok(r.x >= -1 && r.y >= -1 && r.x+r.width <= 321 && r.y+r.height <= 241, 'Pinned Gift stays on-screen');
            }
            await page.evaluate(() => {document.getElementById('standalone-free-gift').dataset.reward='false';});
            await settle(page);
            assert.equal(await giftTile.isVisible(), false, 'Gift hides after the reward is collected');
            await page.evaluate(() => {document.getElementById('standalone-free-gift').dataset.reward='true';});
            await settle(page);
            assert.equal(await giftTile.isVisible(), true, 'A new reward restores Gift without expanding the dock');
        }
        // Gift shares the persistent area with Hunter autoattack.
        await page.evaluate(() => {
            const hunter=document.createElement('div');hunter.id='wild-hunt-standalone';hunter.dataset.autoAttack='true';
            hunter.attachShadow({mode:'open'}).innerHTML='<div class="panel collapsed"><button id="gear">Hunter</button></div>';
            document.body.append(hunter);
        });
        await settle(page);
        const hunterTile=page.locator('[data-gogatki-dock-item="wild-hunt-standalone"]').first();
        assert.equal(await hunterTile.isVisible(), true);assert.equal(await giftTile.isVisible(), true);
        await page.evaluate(() => {document.getElementById('standalone-free-gift').dataset.reward='false';});
        await settle(page);
        assert.equal(await giftTile.isVisible(), false);assert.equal(await hunterTile.isVisible(), true);
        await page.evaluate(() => {document.getElementById('wild-hunt-standalone').remove();document.getElementById('standalone-free-gift').dataset.reward='true';});
        await settle(page);
        await grip.click();
        await grip.focus(); await page.keyboard.press('ArrowDown');
        const savedAnchor = await page.evaluate(() => saved['gogatki:tile-dock:anchor:v1']);
        assert.ok(savedAnchor);
        await page.evaluate(() => {
            __gogatkiTileDock.destroy();
            window.__gogatkiTileDock = createDock();
        });
        await tiles.first().waitFor({state:'visible'});
        await assertOnScreen(page);
        assert.equal(await host.getAttribute('data-orientation'), 'vertical', 'Saved orientation restored');
        const restoredGrip = await grip.boundingBox();
        assert.ok(Math.abs(320 - restoredGrip.x - restoredGrip.width / 2 - savedAnchor.right) < 1);
        assert.ok(Math.abs(restoredGrip.y + restoredGrip.height / 2 - savedAnchor.top) < 1);
        await page.evaluate(() => __gogatkiTileDock.destroy());
        assert.equal(await host.count(), 0);
        assert.equal(await page.locator('#gogatki-stos-plus[data-gogatki-docked]').count(), 0);
        assert.deepEqual(errors, []);
        console.log('PASS dock: original grip and shape, turquoise opaque icons, translucent background, dimensions, toggles, collapse, both layouts, edge dragging, small viewport, enlarged Gift, cleanup');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
