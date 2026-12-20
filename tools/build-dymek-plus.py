"""Embed the unchanged Margolab player-tip module behind the Gogatki adapter."""
from pathlib import Path
import hashlib,json,re
root=Path(__file__).resolve().parents[1]
library=(root/'margolab-lokalne.user.js').read_text()
bundles=json.loads(re.search(r'const INLINE_BUNDLES\s*=\s*(\{.*?\});\s*// END INLINE BUNDLES',library,re.S).group(1))
assert bundles['player-tip']['version']=='dfbccd96b872bd7c'
source=bundles['player-tip']['code']
assert hashlib.sha256(source.encode()).hexdigest()=='477e82155787f32b79a934819f99c2d8ea9d78c304feb3d6f4b59659be8c844e'
adapter=(root/'sources/shared/margolab-ui-context.js').read_text()+'\n'+(root/'sources/dymek-plus/runtime.js').read_text()
header="""// Dymek+ 1.0.1 — Gogatki integration of Margolab Dymek gracza.
// Original player-tip dfbccd96b872bd7c from margolab-lokalne.user.js, preserved unchanged.
GogatkiRuntime.register({id:'dymek-plus',name:'Dymek+',description:'Ekwipunek i jego moc w dymku postaci (NI).',start(){
'use strict';
"""
reference="""
function launchReference(window,unsafeWindow,document,GM_getValue,GM_setValue,localStorage,MutationObserver,setTimeout,setInterval,requestAnimationFrame,API){
const globalThis=window,Engine=window.Engine,getEngine=()=>Engine;
const clearTimeout=id=>window.clearTimeout(id),clearInterval=id=>window.clearInterval(id),cancelAnimationFrame=id=>window.cancelAnimationFrame(id);
const __mlApiGet=undefined;
"""+source+'\n}\n'
(root/'gogatki/modules/dymek-plus.js').write_text(header+adapter+reference+'\n}});\n')

from native_windows import integrate
integrate(Path(__file__).resolve().parents[1] / "gogatki/modules/dymek-plus.js")
