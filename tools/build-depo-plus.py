"""Build Depo+ using the unchanged deposit-plus bundle from local MargoLab."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bundle = json.loads((root / 'sources/depo-plus/margolab-bundle.json').read_text())
runtime = (root / 'sources/depo-plus/runtime.js').read_text()
module = """// Depo+ 2.0.0 — MargoLab deposit-plus, local bundle 29f62a53f3fe1498.
// Original local package: margolab-lokalne.user.js (MargoLab 0.7.8.2).
GogatkiRuntime.register({
    id:'depo-plus',name:'Depo+',
    description:'Depozyt+ z MargoLab jako osobny dodatek.',
    start(){
""" + runtime + '\nstartMargoLabDepo(' + json.dumps(bundle, ensure_ascii=False) + ');\n    }\n});\n'
(root / 'gogatki/modules/depo-plus.js').write_text(module)
