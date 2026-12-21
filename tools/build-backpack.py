"""Embed the unchanged MargoLab backpack engine with the Gogatki interface."""
from pathlib import Path
import hashlib,json,re
root=Path(__file__).resolve().parents[1]
library=(root/'margolab-lokalne.user.js').read_text()
bundles=json.loads(re.search(r'const INLINE_BUNDLES\s*=\s*(\{.*?\});\s*// END INLINE BUNDLES',library,re.S).group(1))
assert bundles['backpack']['version']=='04e0662f9f3de470'
source=bundles['backpack']['code']
assert hashlib.sha256(source.encode()).hexdigest()=='70a82dfafaca4a64bd0fee02e72f1a0616fe73f6ce158ba06e2d692e50558440'
adapter=(root/'sources/shared/margolab-ui-context.js').read_text()+'\n'+(root/'sources/backpack/runtime.js').read_text()
header="""// Backpack 1.0.5 — Gogatki integration of MargoLab backpack.
// Original local backpack 04e0662f9f3de470 is preserved unchanged.
GogatkiRuntime.register({id:'backpack',name:'Backpack',description:'Sortowanie i operacje na przedmiotach w torbach (NI).',start(){
'use strict';
"""
reference="""
function launchReference(window,unsafeWindow,document,GM_getValue,GM_setValue,localStorage,MutationObserver,setTimeout,setInterval,requestAnimationFrame,API,Engine,getEngine,_g){
const globalThis=window;
const __mlApiGet=undefined;
const clearTimeout=id=>window.clearTimeout(id),clearInterval=id=>window.clearInterval(id),cancelAnimationFrame=id=>window.cancelAnimationFrame(id);
"""+source+'\n}\n'
(root/'gogatki/modules/backpack.js').write_text(header+adapter+reference+'\n}});\n')

from native_windows import integrate
integrate(Path(__file__).resolve().parents[1] / "gogatki/modules/backpack.js")
