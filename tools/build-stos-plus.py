"""Build Stos+ for inventory stacks; depot operations live in the separate Depo+."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
runtime=(root/'sources/stos-plus/runtime.js').read_text()
module="""// Stos+ 1.3.0 — torby; bag merging adapted from Dark-Sad itemMerge.
GogatkiRuntime.register({
    id:'stos-plus',name:'Stos+',
    description:'Łączenie stosów w torbach, ręcznie i po wyjęciu z depozytu.',
    start(){
"""+runtime+'\n    }\n});\n'
(root/'gogatki/modules/stos-plus.js').write_text(module)
