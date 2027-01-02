# PiP rewards connector

PiP has task completion attribution, but no existing points ledger. Arena stores the points locally and imports a minimal read-only feed once per minute.

Recurring chore occurrences now credit their mapped assignee, including when checked off using the shared household login. Ordinary tasks, unassigned chores and chores without a mapped household assignee still credit the person who completed them. The export remains read-only and contains only task ID, trainer ID and completion time. Rewards remain 10 points per completion; repeated imports or later reassignment cannot pay twice.

`correct-attribution.py` supports explicitly approved historical corrections by appending paired, idempotent ledger entries after verifying each original credit and preventing a negative balance. It is not an automatic reconciliation job. Any correction needs a separately verified, approved plan and database backup. The host keeps the private plan and audit beside its database; household task IDs, actual attribution details and balances must not be committed here. The repair writes only ledger entries and requires no Arena restart.

Run `python3 -m unittest discover -s arena/pip -p 'test_*.py'` and `node --test arena/test/pip-rewards.test.cjs` for assignment, retry, conservation and rollback checks.

`export-rewards.py` is installed as a forced SSH command on the PiP host. Its private configuration is `~/.config/pokemon-arena/pip-export.json`, containing a `people` mapping from `wesley` and `taryn` to their verified PiP UUIDs. The dedicated public key is restricted with `restrict,command="/home/wesley/.local/lib/pokemon-arena/export-rewards.py"`; it cannot open a shell, forward ports or choose a different SQL query. The script exports only task ID, mapped profile and completion timestamp. Existing PiP authentication and services remain unchanged.

The BC-250 stores its dedicated private key and pinned server host key under `~/.config/pokemon-arena/`. A mode-0700 wrapper runs SSH with `-n`, `BatchMode`, `IdentitiesOnly` and `StrictHostKeyChecking`. The systemd user-service drop-in sets `ARENA_PIP_EXPORT` to that wrapper. Keep these host-specific credentials outside Git. The installed connector uses PiP's verified home-network address.

`pip-rewards.cjs` imports only validated trainer IDs and timestamps. Each task ID can earn once, including across repeated polls, retries or reassignment. The collection database records the integration start time; older completions do not grant points. Redeemed points and pack results use SQLite transactions and persistent receipts.

To disable the connector, remove only the `ARENA_PIP_EXPORT` service drop-in and restart the Arena server when no match is in progress. Remove only its dedicated forced-command public-key line from PiP's `authorized_keys` to revoke access. Leave the collection database and PiP's other SSH keys intact. The pre-install authorized-keys backup is kept beside that file on the PiP host.
