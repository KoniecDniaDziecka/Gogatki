"""Package the current Gift module as a self-contained Tampermonkey userscript."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
module = (root / 'gogatki/modules/gift.js').read_text()
version = re.search(r'^// Gift ([\d.]+)', module).group(1)
url = 'https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/gift.user.js'
header = f'''// ==UserScript==
// @name         Gift — samodzielny (SI/NI)
// @namespace    gogatki.local.gift.standalone
// @version      {version}
// @description  Kalendarz i darmowe pakiety, wybór postaci 25+, automat, powrót i ponawianie przelogowania. PPM na prezencie otwiera opcje.
// @author       Gogatki
// @match        https://*.margonem.pl/*
// @match        https://*.margonem.com/*
// @match        http://*.margonem.pl/*
// @match        http://*.margonem.com/*
// @exclude      *://margonem.pl/*
// @exclude      *://margonem.com/*
// @exclude      *://www.margonem.pl/*
// @exclude      *://www.margonem.com/*
// @exclude      *://forum.margonem.pl/*
// @exclude      *://forum.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://dev-commons.margonem.pl/*
// @exclude      *://dev-commons.margonem.com/*
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @noframes
// @downloadURL  {url}
// @updateURL    {url}
// ==/UserScript==
'''
wrapper = r'''
(() => {
    'use strict';
    const page = unsafeWindow;
    if (page.top !== page.self || page.__standaloneFreeGift) return;
    const host = page.location.hostname.toLowerCase();
    const match = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(host);
    if (!match || ['www','forum','commons','new','dev-commons'].includes(match[1])) return;
    let definition;
    // Private registration only: the complete module is bundled below, with no loader.
    const GogatkiRuntime = Object.freeze({register(value) {
        if (definition || value?.id !== 'gift' || typeof value.start !== 'function') throw Error('Nieprawidłowy moduł Gift.');
        definition = value;
    }});
'''
startup = r'''
    const positionKey = 'gogatki:gift:standalone:position:v1';
    let startupTimer = null, tileObserver = null, tileCleanup = () => {};
    const deadline = Date.now() + 180000;
    function floatingTile(tile) {
        let saved = null;
        try { saved = GM_getValue(positionKey, null); } catch {}
        let x = Number.isFinite(saved?.x) ? saved.x : null;
        let y = Number.isFinite(saved?.y) ? saved.y : 240;
        let drag = null, suppressClickUntil = 0;
        const docked = () => tile.hasAttribute('data-gogatki-docked');
        function position() {
            if (docked()) return;
            const rect = tile.getBoundingClientRect();
            x = Math.max(0, Math.min(x ?? page.innerWidth - rect.width - 24, Math.max(0, page.innerWidth - rect.width)));
            y = Math.max(0, Math.min(y, Math.max(0, page.innerHeight - rect.height)));
            Object.assign(tile.style, {left:x+'px', top:y+'px', right:'auto'});
        }
        function save() { try { GM_setValue(positionKey, {x,y}); } catch {} }
        function down(event) {
            if (event.button !== 0 || docked()) return;
            position();
            drag = {id:event.pointerId, startX:event.clientX, startY:event.clientY, x,y, moved:false};
            tile.setPointerCapture(event.pointerId);
        }
        function move(event) {
            if (!drag || drag.id !== event.pointerId) return;
            const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
            if (!drag.moved && Math.hypot(dx,dy) < 4) return;
            drag.moved = true; event.preventDefault();
            x = drag.x + dx; y = drag.y + dy; position();
        }
        function up(event) {
            if (!drag || drag.id !== event.pointerId) return;
            if (drag.moved) { suppressClickUntil = Date.now() + 400; save(); }
            drag = null;
            if (tile.hasPointerCapture(event.pointerId)) tile.releasePointerCapture(event.pointerId);
        }
        function click(event) {
            if (Date.now() < suppressClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
        }
        function resized() { position(); if (!docked()) save(); }
        tile.style.touchAction = 'none';
        tile.querySelector('header').style.cursor = 'grab';
        tile.title = 'Przeciągnij, aby przesunąć. PPM: opcje Gift.';
        tile.addEventListener('pointerdown', down);
        tile.addEventListener('pointermove', move);
        tile.addEventListener('pointerup', up);
        tile.addEventListener('pointercancel', up);
        tile.addEventListener('lostpointercapture', up);
        tile.addEventListener('click', click, true);
        page.addEventListener('resize', resized);
        const sizeObserver = new MutationObserver(position);
        sizeObserver.observe(tile, {attributes:true, attributeFilter:['data-reward','data-gogatki-docked']});
        position();
        tileCleanup = () => {
            sizeObserver.disconnect(); page.removeEventListener('resize', resized);
            tile.removeEventListener('pointerdown', down); tile.removeEventListener('pointermove', move);
            tile.removeEventListener('pointerup', up); tile.removeEventListener('pointercancel', up);
            tile.removeEventListener('lostpointercapture', up); tile.removeEventListener('click', click, true);
        };
    }
    function finishStartup() {
        if (startupTimer !== null) page.clearInterval(startupTimer);
        startupTimer = null;
    }
    function launch() {
        if (page.__standaloneFreeGift) { finishStartup(); return true; }
        if (!page.document.body || !page.document.head || typeof page._g !== 'function' || !(page.Engine?.hero?.d?.id || page.hero?.id && page.g)) return false;
        finishStartup();
        try {
            definition.start();
            const attach = () => {
                const tile = page.document.getElementById('standalone-free-gift');
                if (!tile) return;
                tileObserver?.disconnect(); tileObserver = null; floatingTile(tile);
            };
            tileObserver = new MutationObserver(attach);
            tileObserver.observe(page.document.body, {childList:true, subtree:true});
            attach();
        } catch (error) { console.error('[Gift] Nie udało się uruchomić dodatku:', error); }
        return true;
    }
    if (!launch()) startupTimer = page.setInterval(() => {
        if (launch()) return;
        if (Date.now() >= deadline) { finishStartup(); console.warn('[Gift] Nie wykryto gotowej gry. Odśwież stronę po zalogowaniu.'); }
    }, 250);
    page.addEventListener('pagehide', () => { finishStartup(); tileObserver?.disconnect(); tileCleanup(); }, {once:true});
})();
'''
result = header + wrapper + module + startup
target = root / 'gogatki/standalone/gift.user.js'
if '--check' in sys.argv:
    if not target.exists() or target.read_text() != result:
        raise SystemExit('Gift standalone is outdated: run python tools/build-gift-standalone.py')
else:
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(result)

from native_windows import integrate as integrate_native_windows
integrate_native_windows(Path(__file__).resolve().parents[1] / 'gogatki/modules/gift.js')
