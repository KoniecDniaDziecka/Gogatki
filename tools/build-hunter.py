"""Build the unchanged MargoLab hunter engine with pursuit disabled by its adapter."""
from pathlib import Path
import hashlib,json,re
root=Path(__file__).resolve().parents[1]
library=(root/'margolab-lokalne.user.js').read_text()
bundles=json.loads(re.search(r'const INLINE_BUNDLES\s*=\s*(\{.*?\});\s*// END INLINE BUNDLES',library,re.S).group(1))
assert bundles['hunter']['version']=='9673868c7a3597f6'
source=bundles['hunter']['code']
assert hashlib.sha256(source.encode()).hexdigest()=='b28b9d2418cb6921257b190dbc0f1e00400f343bb066d6dc594761b9e0ff906e'
adapter=(root/'sources/hunter/runtime.js').read_text()
header="""// Hunter+ 1.0.1 — Gogatki integration of MargoLab hunter, without pursuit.
// Original local hunter 9673868c7a3597f6 is preserved unchanged; the adapter forces follow=false.
GogatkiRuntime.register({id:'hunter',name:'Hunter+',description:'Oznaczanie wrogów i atakowanie w zasięgu (NI).',start(){
'use strict';
"""
reference="""
function launchReference(window,unsafeWindow,document,GM_getValue,GM_setValue,localStorage,MutationObserver,setTimeout,setInterval,requestAnimationFrame,API,Engine,getEngine){
const __mlApiGet=undefined;
const clearTimeout=id=>window.clearTimeout(id),clearInterval=id=>window.clearInterval(id),cancelAnimationFrame=id=>window.cancelAnimationFrame(id);
"""+source+'\n}\n'
(root/'gogatki/modules/hunter.js').write_text(header+adapter+reference+'\n}});\n')
