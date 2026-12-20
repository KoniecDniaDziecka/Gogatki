"""Build the global colossus caller with the shared native NI window frame."""
from pathlib import Path
from native_windows import integrate

root = Path(__file__).resolve().parents[1]
runtime = (root / 'sources/wolacz/runtime.js').read_text()
module = """// Wołacz Kolosy 1.4.18 — native Gogatki window.
GogatkiRuntime.register({id:'wolacz',name:'Wołacz Kolosy',description:'Wołanie na globalny według mapy i grupy',start(){
""" + runtime + '\n}});\n'
path = root / 'gogatki/modules/wolacz.js'
path.write_text(module)
integrate(path)
