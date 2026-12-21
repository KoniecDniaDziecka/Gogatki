"""Package the unchanged Grupa+ module with a standalone floating launcher."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
module = (root / 'gogatki/modules/grupa-plus.js').read_text()
version = re.search(r'^// Grupa\+ ([\d.]+)', module, re.MULTILINE).group(1)
url = 'https://raw.githubusercontent.com/KoniecDniaDziecka/Gogatki/main/gogatki/standalone/grupa-plus.user.js'
header = f'''// ==UserScript==
// @name         Grupa+ — samodzielny (SI/NI)
// @namespace    gogatki.local.grupa-plus.standalone
// @version      {version}
// @description  Automatyczne zaproszenia dla przyjaciół, klanowiczów i sojuszników. Szybkie serie, ponawianie co 3 sekundy, tylko bez grupy lub jako dowódca.
// @author       Gogatki; zapraszanie na podstawie Szybkiej grupy Gargonem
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
// @exclude      *://commons.margonem.pl/*
// @exclude      *://commons.margonem.com/*
// @exclude      *://new.margonem.pl/*
// @exclude      *://new.margonem.com/*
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
    if (page.top !== page.self || page[Symbol.for('gogatki.grupa-plus.instance')]) return;
    const world = /^([a-z0-9-]+)\.margonem\.(pl|com)$/.exec(page.location.hostname.toLowerCase());
    if (!world || ['www','forum','commons','new','dev-commons'].includes(world[1])) return;
    let definition;
    const GogatkiRuntime = Object.freeze({register(value) {
        if (definition || value?.id !== 'grupa-plus' || typeof value.start !== 'function') throw Error('Nieprawidłowy moduł Grupa+.');
        definition = value;
    }});
'''
result = header + wrapper + module + '\n' + (root / 'sources/grupa-plus/standalone.js').read_text() + '\n})();\n'
target = root / 'gogatki/standalone/grupa-plus.user.js'
if '--check' in sys.argv:
    if not target.exists() or target.read_text() != result:
        raise SystemExit('Grupa+ standalone is outdated: run python tools/build-grupa-plus-standalone.py')
else:
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(result)
