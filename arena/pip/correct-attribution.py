#!/usr/bin/env python3
"""Explicit, audited repair of approved credits. No automatic reallocation.

Call correct() with a separately verified plan: taskId, completedAt, from, to.
The caller backs up the database first. This only appends paired ledger entries;
the original completion IDs remain consumed so feed retries cannot pay twice.
"""
import datetime


def correct(db, plan):
    if not plan or len({r['taskId'] for r in plan}) != len(plan):
        raise ValueError('Expected distinct approved completions')
    db.execute('BEGIN IMMEDIATE')
    try:
        pending = []
        for r in plan:
            if {r['from'], r['to']} != {'wesley', 'taryn'}:
                raise ValueError('Invalid correction profiles')
            original = db.execute('SELECT profile_id,delta,created_at,reason FROM ledger WHERE id=?',
                                  ('pip:' + r['taskId'],)).fetchone()
            if original != (r['from'], 10, r['completedAt'], 'PiP task completed'):
                raise ValueError('Original credit no longer matches the approved plan')
            prefix = 'pip-attribution-v1:' + r['taskId']
            expected = [(prefix + ':debit', r['from'], -10), (prefix + ':credit', r['to'], 10)]
            existing = [db.execute('SELECT id,profile_id,delta FROM ledger WHERE id=?', (v[0],)).fetchone() for v in expected]
            if existing == expected:
                continue
            if any(existing):
                raise ValueError('Incomplete or conflicting previous correction')
            pending.extend(expected)
        for profile in ('wesley', 'taryn'):
            balance = db.execute('SELECT coalesce(sum(delta),0) FROM ledger WHERE profile_id=?', (profile,)).fetchone()[0]
            if balance + sum(r[2] for r in pending if r[1] == profile) < 0:
                raise ValueError('Correction would overdraw a trainer')
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        db.executemany('INSERT INTO ledger(id,profile_id,delta,reason,created_at) VALUES(?,?,?,?,?)',
                       [(*r, 'PiP chore attribution correction', now) for r in pending])
        db.commit()
        return len(pending) // 2
    except BaseException:
        db.rollback()
        raise
