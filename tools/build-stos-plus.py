"""Build the Stos+ module from the standalone item merging adapter."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
runtime = (root / 'sources/stos-plus/runtime.js').read_text()
module = """// Stos+ 1.0.0 — itemMerge (Dark-Sad Panel dodatków 6.2.4).
GogatkiRuntime.register({
    id: 'stos-plus',
    name: 'Stos+',
    description: 'Łączenie identycznych stosów w torbach i po wyjęciu z depozytu.',
    start() {
""" + runtime + "\n    }\n});\n"
(root / 'gogatki/modules/stos-plus.js').write_text(module)
