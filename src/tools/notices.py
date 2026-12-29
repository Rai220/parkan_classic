"""Bundle third-party notices from the dependencies compiled into the WASM host."""
import json, subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
meta=json.loads(subprocess.check_output(['cargo','metadata','--manifest-path',str(root/'core/Cargo.toml'),'--filter-platform','wasm32-unknown-unknown','--offline','--format-version','1','--locked']))
texts=["Parkan Classic Web · Browser host. Game data © Nikita Ltd. (1997). Unofficial fan project.\nRuntime components and accompanying notices:"]
for dep in sorted(meta['packages'],key=lambda k:k['name']):
 if dep['name']=='parkan-web':continue
 texts.append(f'{dep["name"]} {dep["version"]}   {dep["license"]}\n{dep["repository"] or ""}')
 folder=Path(dep['manifest_path']).parent
 for f in sorted(folder.iterdir()):
  if f.name.upper().startswith(('LICENSE','LICENCE','COPYING','NOTICE')) and f.is_file() and f.stat().st_size<150000:
   texts.append(f.read_text(errors='replace'))
assert all('/Users/' not in t for t in texts)
(root/'web/CREDITS.txt').write_text('\n\n'.join(texts))
