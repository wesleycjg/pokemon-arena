#!/usr/bin/env python3
"""Forced SSH command: exports only completion IDs, trainer mapping and time."""
import json, pathlib, re, subprocess
config=json.loads((pathlib.Path.home()/'.config/pokemon-arena/pip-export.json').read_text())
ids=config['people']
if set(ids)!= {'wesley','taryn'} or not all(re.fullmatch(r'[a-f0-9-]{36}',v) for v in ids.values()):
    raise SystemExit('Invalid trainer mapping')
sql="""BEGIN READ ONLY;
SET LOCAL statement_timeout='5s';
SELECT coalesce(json_agg(json_build_object('taskId',id,'profileId',CASE completed_by WHEN '%s' THEN 'wesley' ELSE 'taryn' END,'completedAt',completed_at)), '[]'::json)
FROM tasks WHERE done=true AND completed_by IN ('%s','%s') AND completed_at>='2026-12-23T00:00:00Z';
COMMIT;""" % (ids['wesley'],ids['wesley'],ids['taryn'])
result=subprocess.run(['docker','exec','-i','pip-database-1','psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','pip_owner','-d','pip'],input=sql,text=True,capture_output=True,timeout=12)
if result.returncode: raise SystemExit('PiP completion export unavailable')
rows=json.loads(result.stdout.strip())
print(json.dumps(rows,separators=(',',':')))
