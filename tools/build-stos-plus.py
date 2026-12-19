"""Build the combined Stos+ bag/depot module; preserve both legacy settings namespaces."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
runtime=(root/'sources/stos-plus/runtime.js').read_text()
depot=(root/'sources/depo-plus/runtime.js').read_text()
module="""// Stos+ 1.2.1 — torby i depozyt; bag merging adapted from Dark-Sad itemMerge.
GogatkiRuntime.register({
    id:'stos-plus',name:'Stos+',
    description:'Łączenie stosów w torbach i depozycie, duplikaty oraz porządkowanie depozytu.',
    start(){
"""+depot+'\n'+runtime+'\n    }\n});\n'
(root/'gogatki/modules/stos-plus.js').write_text(module)
