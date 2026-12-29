"""Gather license texts for normal dependencies of nav.wasm (no dev tools)."""
import json
from pathlib import Path
import subprocess
import re

deps = subprocess.check_output([
    'cargo', 'tree', '--target', 'wasm32-unknown-unknown', '--locked',
    '--offline', '--edges', 'normal', '--prefix', 'none', '--charset', 'ascii'
], text=True)
names = set(re.findall(r'^([\w-]+) v', deps, flags=re.M)) - {'parkan-nav'}
meta = json.loads(subprocess.check_output([
    'cargo', 'metadata', '--offline', '--format-version=1', '--locked',
    '--filter-platform=wasm32-unknown-unknown'
]))
notices = ['Parkan NAV decoder (nav.wasm)\nThird-party components']
for dep in meta['packages']:
    name = dep['name']
    if name not in names:
        continue
    names.remove(name)
    src = Path(dep['manifest_path']).parent
    assert 'MIT' in dep['license']
    primary = src / 'LICENSE-MIT'
    if not primary.exists():
        primary = src / 'LICENSE'
    notices += [f"{name} {dep['version']}\n{dep['repository']}", primary.read_text().strip()]
    if name == 'unicode-ident':
        notices.append((src / 'LICENSE-UNICODE').read_text().strip())
assert not names, names
Path('../../web/media/NOTICE.txt').write_text('\n\n'.join(notices) + '\n')
