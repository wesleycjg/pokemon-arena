#!/usr/bin/env python3
"""Publish the existing read-only PiP export for the isolated Arena container."""
import json, os, pathlib, subprocess, tempfile

destination = pathlib.Path(os.environ['ARENA_PIP_FEED_DIRECTORY'])
exporter = pathlib.Path.home() / '.local/lib/pokemon-arena/export-rewards.py'
result = subprocess.run([str(exporter)], check=True, capture_output=True, text=True, timeout=20)
rows = json.loads(result.stdout)
if not isinstance(rows, list) or len(rows) > 50000:
    raise SystemExit('Invalid PiP completion export')
destination.mkdir(mode=0o700, parents=True, exist_ok=True)
temporary = None
try:
    with tempfile.NamedTemporaryFile(mode='w', dir=destination, delete=False) as file:
        temporary = file.name
        json.dump(rows, file, separators=(',', ':'))
        file.flush()
        os.fsync(file.fileno())
    os.replace(temporary, destination / 'completions.json')
finally:
    if temporary and os.path.exists(temporary):
        os.unlink(temporary)
