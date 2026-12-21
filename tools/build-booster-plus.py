"""Embed the unchanged MargoLab Margo Booster engine with the Gogatki interface."""
from pathlib import Path
import hashlib,json,re
root=Path(__file__).resolve().parents[1]
library=(root/'margolab-lokalne.user.js').read_text()
bundles=json.loads(re.search(r'const INLINE_BUNDLES\s*=\s*(\{.*?\});\s*// END INLINE BUNDLES',library,re.S).group(1))
assert bundles['margo-booster']['version']=='bb1049920f92aee2'
source=bundles['margo-booster']['code']
assert hashlib.sha256(source.encode()).hexdigest()=='f568b52900b6b8fcce996d8a968cb9945c2f7d96052e8a34ca8794b3baa44791'
adapter=(root/'sources/shared/margolab-ui-context.js').read_text()+'\n'+(root/'sources/booster-plus/runtime.js').read_text()
header="""// Booster+ 1.0.1 — Gogatki integration of MargoLab Margo Booster.
// Original local margo-booster bb1049920f92aee2 is preserved unchanged.
GogatkiRuntime.register({id:'booster-plus',name:'Booster+',description:'Limity FPS i optymalizacja efektów oraz interfejsu gry (NI).',start(){
'use strict';
"""
reference="""
function launchReference(window,unsafeWindow,document,GM_getValue,GM_setValue,localStorage,MutationObserver,setTimeout,setInterval,requestAnimationFrame,API,Engine,getEngine,_g){
const globalThis=window;
const __mlApiGet=undefined;
const clearTimeout=id=>window.clearTimeout(id),clearInterval=id=>window.clearInterval(id),cancelAnimationFrame=id=>window.cancelAnimationFrame(id);
"""+source+'\n}\n'
(root/'gogatki/modules/booster-plus.js').write_text(header+adapter+reference+'\n}});\n')

from native_windows import integrate
integrate(Path(__file__).resolve().parents[1] / "gogatki/modules/booster-plus.js")
