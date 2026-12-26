#!/usr/bin/env python3
"""Consistent private backup of the household Arena database while it is running."""
import datetime, os, pathlib, shutil, sqlite3, sys
root = pathlib.Path(sys.argv[1]).resolve()
source = root / 'shared/data/collection.sqlite'
if not source.is_file():
    raise SystemExit('Arena database is missing; nothing was changed.')
backups = root / 'backups'
backups.mkdir(mode=0o700, exist_ok=True)
stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
target = backups / ('collection-' + stamp + '.sqlite')
fd = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
os.close(fd)
with sqlite3.connect(source.as_uri() + '?mode=ro', uri=True) as original, sqlite3.connect(target) as backup:
    original.backup(backup)
    if backup.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
        raise SystemExit('Backup verification failed.')
for name in ['profile-pairing.json']:
    source_file = root / 'shared/data' / name
    if source_file.exists():
        destination = backups / (stamp + '-' + name)
        shutil.copyfile(source_file, destination)
        destination.chmod(0o600)
print('Arena backup verified:', target.name)
