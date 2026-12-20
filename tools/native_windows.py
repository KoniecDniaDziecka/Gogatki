"""Share the native window surface across independently built Gogatki modules."""
from pathlib import Path
import re

BEGIN = '// GOGATKI-NATIVE-WINDOWS-BEGIN\n'
END = '// GOGATKI-NATIVE-WINDOWS-END\n'

def integrate(path):
    path = Path(path)
    root = Path(__file__).resolve().parents[1]
    text = path.read_text()
    if BEGIN in text:
        before, rest = text.split(BEGIN, 1)
        _, after = rest.split(END, 1)
        text = before + after
    # Protected reference packages remain byte-for-byte unchanged.
    boundaries = [i for value in ['function launchReference(', '\nstartMargoLabDepo(']
                  if (i := text.find(value)) >= 0]
    boundary = min(boundaries) if boundaries else len(text)
    adapter, reference = text[:boundary], text[boundary:]
    if path.name != 'dock.js':
        adapter = re.sub(r'\b(host|panel|notice|claimHost|battleHost|reminderDialog)\.attachShadow\(\{\s*mode:\s*[\'"]open[\'"]\s*\}\)',
                         r'unsafeWindow.GogatkiWindows.createSurface(\1)', adapter)
    adapter = re.sub(r'(?:document|doc)\.activeElement\s*===\s*(host|panel|notice|claimHost|battleHost|reminderDialog)\b',
                     r'unsafeWindow.GogatkiWindows.hasFocus(\1)', adapter)
    adapter = re.sub(r"((?:document|doc)\.(?:querySelector|getElementById)\(['\"]#?gogatek-panel['\"]\))\?\.shadowRoot",
                     r'unsafeWindow.GogatkiWindows.root(\1)', adapter)
    adapter = re.sub(r'(?<![\w$.])([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)(?:\?\.|\.)shadowRoot\b',
                     r'unsafeWindow.GogatkiWindows.root(\1)', adapter)
    text = adapter + reference
    prefix = BEGIN + (root / 'sources/shared/native-windows.js').read_text() + '\n' + END
    # Userscript metadata must stay at the start of the installable script.
    offset = text.index('// ==/UserScript==') + len('// ==/UserScript==') if '// ==/UserScript==' in text else 0
    text = text[:offset] + ('\n\n' if offset else '') + prefix + '\n' + text[offset:].lstrip('\r\n')
    path.write_text(text)

