"""Build Stos+ inventory stacking, depot search and group withdrawal."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
runtime='\n'.join((root/'sources/stos-plus'/name).read_text() for name in ['depot-withdrawal.js','depot-search.js','runtime.js'])
module="""// Stos+ 1.4.2 — torby i wyszukiwanie w depozycie; bag merging adapted from Dark-Sad itemMerge.
GogatkiRuntime.register({
    id:'stos-plus',name:'Stos+',
    description:'Łączenie stosów w torbach, wyszukiwanie w depozycie i porównanie stosów.',
    start(){
"""+runtime+'\n    }\n});\n'
(root/'gogatki/modules/stos-plus.js').write_text(module)

from native_windows import integrate as integrate_native_windows
integrate_native_windows(Path(__file__).resolve().parents[1] / 'gogatki/modules/stos-plus.js')
