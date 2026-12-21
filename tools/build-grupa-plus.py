"""Build Grupa+ with the shared native Margonem window surface."""
from pathlib import Path
from native_windows import integrate

root = Path(__file__).resolve().parents[1]
source = root / 'sources/grupa-plus'
module = '''// Grupa+ 1.0.1 — retry invitations and track party changes, including leaving a group.
GogatkiRuntime.register({
  id: 'grupa-plus', name: 'Grupa+',
  description: 'Automatyczne zapraszanie przyjaciół, klanowiczów i sojuszników do grupy.',
  start() {
    'use strict';
    const window = unsafeWindow;
    const document = window.document;
''' + (source / 'core.js').read_text() + '\n' + (source / 'runtime.js').read_text() + '\n  }\n});\n'
target = root / 'gogatki/modules/grupa-plus.js'
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(module)
integrate(target)
