"""Build the clan-depot module with the shared native NI window frame."""
from pathlib import Path
from native_windows import integrate

root = Path(__file__).resolve().parents[1]
header = """// Depo klanowe+ 1.0.0 — Gogatki, sort only the current clan-depot tab.
GogatkiRuntime.register({id:'clan-depo',name:'Depo klanowe+',description:'Sortowanie otwartej zakładki depozytu klanowego (NI).',start(){
'use strict';
"""
output = root / 'gogatki/modules/clan-depo.js'
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(header + (root / 'sources/clan-depo/sorter.js').read_text() + '\n' + (root / 'sources/clan-depo/runtime.js').read_text() + '\n}});\n')
integrate(output)
