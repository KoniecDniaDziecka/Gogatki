"""Build clan-depot controls embedded in the native deposit window."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
header = """// Depo klanowe+ 1.2.0 — embedded sorting and stack merging, cross-tab moves via bags.
GogatkiRuntime.register({id:'clan-depo',name:'Depo klanowe+',description:'Sortowanie otwartej zakładki depozytu klanowego (NI).',start(){
'use strict';
"""
output = root / 'gogatki/modules/clan-depo.js'
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(header + '\n'.join((root / ('sources/clan-depo/' + file)).read_text() for file in ['sorter.js','transfers.js','runtime.js']) + '\n}});\n')
