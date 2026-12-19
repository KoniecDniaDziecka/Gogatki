"""Build Stos+ inventory stacking and read-only depot search."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
runtime=(root/'sources/stos-plus/depot-search.js').read_text()+'\n'+(root/'sources/stos-plus/runtime.js').read_text()
module="""// Stos+ 1.4.0 — torby i wyszukiwanie w depozycie; bag merging adapted from Dark-Sad itemMerge.
GogatkiRuntime.register({
    id:'stos-plus',name:'Stos+',
    description:'Łączenie stosów w torbach, wyszukiwanie w depozycie i porównanie stosów.',
    start(){
"""+runtime+'\n    }\n});\n'
(root/'gogatki/modules/stos-plus.js').write_text(module)
