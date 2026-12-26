#!/usr/bin/env python3
"""Forced SSH command: exports only completion IDs, trainer mapping and time."""
import json, pathlib, re, subprocess


def completion_query(ids):
    if set(ids) != {'wesley', 'taryn'} or not all(
        isinstance(v, str) and re.fullmatch(r'[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}', v)
        for v in ids.values()
    ) or len(set(ids.values())) != 2:
        raise ValueError('Invalid trainer mapping')
    # A recurring chore belongs to its assignee even when checked off on the
    # shared login. Ordinary tasks and unassigned chores retain completer credit.
    return """SELECT id AS "taskId",
CASE recipient WHEN '%s' THEN 'wesley' ELSE 'taryn' END AS "profileId",
completed_at AS "completedAt"
FROM (SELECT id, completed_at,
CASE WHEN chore_id IS NOT NULL AND occurrence_date IS NOT NULL
AND assigned_to IN ('%s','%s') THEN assigned_to ELSE completed_by END AS recipient
FROM tasks WHERE done=true AND completed_at>='2026-12-23T00:00:00Z') AS completions
WHERE recipient IN ('%s','%s')""" % (ids['wesley'], ids['wesley'], ids['taryn'], ids['wesley'], ids['taryn'])


def main():
    config=json.loads((pathlib.Path.home()/'.config/pokemon-arena/pip-export.json').read_text())
    sql="""BEGIN READ ONLY;
SET LOCAL statement_timeout='5s';
SELECT coalesce(json_agg(row_to_json(reward)), '[]'::json) FROM (%s) AS reward;
COMMIT;""" % completion_query(config['people'])
    result=subprocess.run(['docker','exec','-i','pip-database-1','psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','pip_owner','-d','pip'],input=sql,text=True,capture_output=True,timeout=12)
    if result.returncode: raise SystemExit('PiP completion export unavailable')
    rows=json.loads(result.stdout.strip())
    print(json.dumps(rows,separators=(',',':')))


if __name__ == '__main__':
    main()
