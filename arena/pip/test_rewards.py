import importlib.util
import pathlib
import sqlite3
import unittest


def module(name):
    spec = importlib.util.spec_from_file_location(name, pathlib.Path(__file__).with_name(name + '.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


exporter = module('export-rewards')
repair = module('correct-attribution')
ids = {'wesley': '00000000-0000-0000-0000-000000000001', 'taryn': '00000000-0000-0000-0000-000000000002'}
when = '2026-12-24T12:00:00Z'


class Rewards(unittest.TestCase):
    def test_recipients(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('CREATE TABLE tasks(id,done,completed_at,completed_by,chore_id,occurrence_date,assigned_to)')
        fixtures = [
            ('shared', 1, when, ids['wesley'], 'c', '2026-12-24', ids['taryn']),
            ('own', 1, when, ids['wesley'], 'c', '2026-12-24', ids['wesley']),
            ('task', 1, when, ids['wesley'], None, None, ids['taryn']),
            ('unassigned', 1, when, ids['taryn'], 'c', '2026-12-24', None),
            ('unknown-assignee', 1, when, ids['wesley'], 'c', '2026-12-24', 'unknown'),
            ('shared-device', 1, when, None, 'c', '2026-12-24', ids['taryn']),
            ('not-occurrence', 1, when, ids['wesley'], 'c', None, ids['taryn']),
            ('incomplete', 0, when, ids['wesley'], 'c', '2026-12-24', ids['taryn']),
            ('old', 1, '2026-12-22T12:00:00Z', ids['wesley'], 'c', '2026-12-22', ids['taryn']),
            ('unknown', 1, when, 'unknown', None, None, None),
        ]
        db.executemany('INSERT INTO tasks VALUES(?,?,?,?,?,?,?)', fixtures)
        self.assertEqual(dict((r[0], r[1]) for r in db.execute(exporter.completion_query(ids))), {
            'shared': 'taryn', 'own': 'wesley', 'task': 'wesley', 'unassigned': 'taryn',
            'unknown-assignee': 'wesley', 'shared-device': 'taryn', 'not-occurrence': 'wesley'})

    def test_invalid_mapping(self):
        for mapping in ({}, dict(ids, wesley="';DELETE FROM tasks;--"), dict(ids, taryn=ids['wesley'])):
            with self.assertRaises(ValueError): exporter.completion_query(mapping)

    def database(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.execute('CREATE TABLE ledger(id TEXT PRIMARY KEY,profile_id,delta,reason,created_at)')
        db.execute('CREATE TABLE inventory(card,count)')
        db.execute("INSERT INTO inventory VALUES('unchanged',4)")
        db.execute("INSERT INTO ledger VALUES('pip:task','wesley',10,'PiP task completed',?)", (when,))
        db.commit()
        return db

    def plan(self):
        return [{'taskId': 'task', 'completedAt': when, 'from': 'wesley', 'to': 'taryn'}]

    def test_correction_atomic_idempotent_and_conserves_points(self):
        db = self.database()
        self.assertEqual(repair.correct(db, self.plan()), 1)
        self.assertEqual(repair.correct(db, self.plan()), 0)
        self.assertEqual(dict(db.execute('SELECT profile_id,sum(delta) FROM ledger GROUP BY profile_id')), {'wesley': 0, 'taryn': 10})
        self.assertEqual(db.execute('SELECT * FROM inventory').fetchall(), [('unchanged', 4)])
        self.assertEqual(db.execute("SELECT delta FROM ledger WHERE id='pip:task'").fetchone(), (10,))

    def test_invalid_plan_rolls_back_and_spent_credits_cannot_overdraw(self):
        db = self.database()
        for plan in (self.plan() * 2, self.plan() + [dict(self.plan()[0], taskId='missing')]):
            with self.assertRaises(ValueError): repair.correct(db, plan)
            self.assertEqual(db.execute('SELECT count(*) FROM ledger').fetchone()[0], 1)
        db.execute("INSERT INTO ledger VALUES('spent','wesley',-10,'pack',?)", (when,))
        db.commit()
        with self.assertRaises(ValueError): repair.correct(db, self.plan())
        self.assertEqual(db.execute('SELECT count(*) FROM ledger').fetchone()[0], 2)

    def test_partial_previous_correction_is_rejected(self):
        db = self.database()
        db.execute("INSERT INTO ledger VALUES('pip-attribution-v1:task:debit','wesley',-10,'correction',?)", (when,))
        db.commit()
        with self.assertRaises(ValueError): repair.correct(db, self.plan())


if __name__ == '__main__': unittest.main()
