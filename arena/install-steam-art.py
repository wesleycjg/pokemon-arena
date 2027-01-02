#!/usr/bin/env python3
"""Install the supplied collage for this existing shortcut only; back up old art."""
from pathlib import Path
import importlib.util, shutil, struct, sys, time

root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('shortcut',root/'add-steam-shortcut.py')
shortcut=importlib.util.module_from_spec(spec);spec.loader.exec_module(shortcut)
config=Path(sys.argv[1])
items=shortcut.decode((config/'shortcuts.vdf').read_bytes())
entries=next(v for t,k,v in items if k=='shortcuts')
matches=[v for t,k,v in entries if any(key=='appname' and value=='Pokémon Arena' for kind,key,value in v)]
if len(matches)!=1:raise SystemExit('Expected exactly one existing Pokémon Arena shortcut.')
appid=struct.unpack('<I',next(v for t,k,v in matches[0] if k=='appid'))[0]
grid=config/'grid';grid.mkdir(exist_ok=True)
source=root/'steam-art/pokemon-collage.png'
if not source.exists():raise SystemExit('Copy the supplied artwork to arena/steam-art/pokemon-collage.png first.')
stamp=time.strftime('%Y%m%d-%H%M%S')
for suffix in ['', 'p', '_hero']:
    target=grid/(str(appid)+suffix+'.png')
    if target.exists():shutil.copy2(target,target.with_suffix('.png.arena-backup-'+stamp))
    shutil.copy2(source,target)
print(f'Installed supplied collage for Pokémon Arena ({appid}); other Steam artwork was preserved.')
