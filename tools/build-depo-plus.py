"""Build the native MargoLab depot engine with a standalone Gogatki interface."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bundle = json.loads((root / 'sources/depo-plus/margolab-bundle.json').read_text())
runtime = (root / 'sources/shared/margolab-ui-context.js').read_text() + '\n' + '\n'.join((root / 'sources/depo-plus' / name).read_text() for name in ['panel.js', 'runtime.js'])
module = """// Depo+ 2.2.0 — MargoLab deposit-plus, local bundle 29f62a53f3fe1498.
// Original local package: margolab-lokalne.user.js (MargoLab 0.7.8.2).
GogatkiRuntime.register({
    id:'depo-plus',name:'Depo+',
    description:'Sortowanie, zamiana i łączenie stosów w depozycie.',
    start(){
""" + runtime + '\nstartMargoLabDepo(' + json.dumps(bundle, ensure_ascii=False) + ');\n    }\n});\n'
(root / 'gogatki/modules/depo-plus.js').write_text(module)

from native_windows import integrate
integrate(Path(__file__).resolve().parents[1] / "gogatki/modules/depo-plus.js")
