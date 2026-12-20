"""Apply the common native UI without changing addon IDs or stored preferences."""
from pathlib import Path
import json
from native_windows import integrate

root = Path(__file__).resolve().parents[1]
catalogue = json.loads((root / 'gogatki/catalogue.json').read_text())
paths = ['gogatki/gogatki.user.js', 'gogatki/dock.js', 'gogatki/performance.js']
paths += ['gogatki/modules/' + module['url'].split('?')[0].rsplit('/', 1)[1]
          for module in catalogue['modules'] if module['id'] != 'ulepa']
for path in paths:
    integrate(root / path)
