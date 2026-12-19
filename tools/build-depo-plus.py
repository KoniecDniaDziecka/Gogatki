"""Build the legacy Depo+ entry for cached catalogues; new installs use combined Stos+."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
runtime=(root/'sources/depo-plus/runtime.js').read_text()
(root/'gogatki/modules/depo-plus.js').write_text("// Depo+ 1.5.1 — legacy entry; depot features are now part of Stos+.\nGogatkiRuntime.register({id:'depo-plus',name:'Depo+',description:'Funkcje depozytu są teraz częścią Stos+.',start(){\n"+runtime+"\nstartDepoPlus();\n}});\n")
