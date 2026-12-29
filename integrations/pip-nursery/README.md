# Shared PiP steps for Arena Nursery

The missing piece was the PiP sender: Arena already implemented the egg receiver, but the live provider was disabled. This adapter uses **the same authorised Health Steps source and personal consent as Kanto expeditions**. It maintains independent per-egg progress, so a walk can advance both activities. No active expedition or Boulder Badge is required for an egg.

## Files and integration

- `nursery.ts` installs as PiP `server/nursery.ts`.
- `kanto-hooks.patch` adds an optional, dedicated Nursery credential and invokes the sender from the existing 30-second Kanto worker and foreground refresh. It also exports the existing locked account transaction and Steps reader for reuse.
- `base-sha256.json` records the deployed PiP files reviewed before this patch. Verify these hashes or review/rebase the patch before applying it to newer PiP work. After matching the base hashes, apply the zero-context patch with `git apply --unidiff-zero /path/to/kanto-hooks.patch` from the PiP checkout.
- `nursery.test.ts` installs as PiP `tests/integration/nursery.test.ts`.

The sender shares `kanto_accounts` and its advisory transaction lock, adding a `nursery` JSON property. Its durable receipts use the existing RLS-protected delivery journal with `journey_id = egg:<opaque egg UUID>`. Nursery payloads retain the separate breeding-v1 wire contract; no new chore feed, database schema migration or reward logic is introduced. Existing Kanto fields and delivery rows are retained. Phone responses continue to expose only the signed-in person's existing journey state.

PiP's private Kanto config accepts an optional `nurseryTokenFile`, pointing to a different private 0600 token from the expedition token. Without it, behaviour is unchanged. Enable Arena's existing breeding provider with an explicit stable profile allowlist and its own HTTPS proxy proof, as described in `docs/pip-breeding-v1.md`. Neither credential belongs in an app or in source control.

## Counting and consent

An egg needs its own Arena opt-in and the existing PiP personal Steps opt-in. The sender reads only Steps from the selected Health integration on that person's paired device.

**Daily-total policy (29 December 2026):** first daily enrollment uses the current household day's already-synced Health total, including steps earlier that day. It no longer discards the first snapshot as a starting baseline. No earlier dates are backfilled on connection. Egg progress is cumulative across days, not a counter that resets at midnight. The household timezone is Europe/London, matching the existing Health reader.

A versioned, trainer-scoped Nursery ledger keeps the highest consumed total for each day, independently of the expedition ledger. Further syncs add only increases. Decreases never remove saved progress or make a later correction count twice. The entire observation is reserved even when an egg reaches 10,000, so retries and another egg cannot reuse that day's credited steps or cap overflow. Existing hatched cards are unaffected; hatching still requires the authenticated one-time claim.

For existing baseline-counted eggs, migration consults the durable delivery journal and subtracts each egg's cumulative increase already reserved today. It does not mistake the egg's lifetime total for today's contribution. The missing part of today's real Health total is then sent through the normal authenticated receipt flow exactly once. Prior-day progress is retained. Legacy eggs that already capped today have an unknown overflow, so that remainder is conservatively reserved on migration rather than reused. No historical Health totals are fabricated.

Pausing sharing, changing egg consent or replacing/unavailability of the Health source still requires a fresh resume floor to exclude unauthorised intervals. Stale/offline snapshots retain progress and retry queued receipts; they never mean zero. The first fresh daily total can be used without requiring an extra phone sync when no pause/source change needs reconciliation.

## Verification

In an isolated PiP checkout with the adapter and patch applied:

```sh
PIP_ARENA_TEST_DIR=/path/to/pokemon/arena node --import tsx --test tests/integration/nursery.test.ts tests/integration/kanto.test.ts
```

Original baseline-policy verification on 28 December 2026:

- Six Nursery integration scenarios and all nine existing PiP expedition scenarios passed against real isolated Arena HTTP receivers and embedded PostgreSQL.
- Tests cover shared step increases, separate trainer consent and privacy, an egg without any expedition, daily rollover and corrections, pause/resume, unavailable/other-device Health, fresh baselines, concurrent workers, lost acknowledgements, database reopening, invalid acknowledgements, single hatch reward and a new egg after hatch.
- All nine Arena Nursery tests passed locally and in the Linux image. The Linux fixture uses read-only public card artwork and no household database mount.
- PiP server TypeScript checks passed against the current source tree.

Deployment uses the existing Arena image with a provider configuration overlay; PiP's candidate image replaces only the three reviewed integration files in the running image. Backups and exact household-table comparisons protect existing data. Browser/native code, phone binaries, collections, points, packs, parents and hatch rules are unchanged.

Physical follow-up: sync Apple Health in PiP, then refresh Arena’s egg progress. Allow the existing 30-second sender and 15-second Arena profile refresh. Physical HealthKit capture cannot be verified using synthetic test data; the daily-total correction also verifies the existing real synced aggregate.

Original live activation: `20261228T-nursery-sync` on the Linux host, 28 December 2026. The HTTPS provider rejects anonymous requests, the PiP sender and Arena are healthy, and the worker discovered the existing opted-in egg. It is awaiting the first fresh phone snapshot; no live step data was invented or backfilled. All 27 Arena household tables matched their pre-restart snapshot.

## Daily-total correction verification

The policy update adds a regression for a synthetic 8,200-step day with only 2,300 previously credited: migration yields 8,200 once. A second trainer's egg with 92 steps from a prior day and 4,600 today retains 4,692. Tests also cover old capped eggs, earlier-date exclusion, multiple devices/workers, corrections, lost acknowledgements, persistent reopening, next eggs, separate trainer consent and normal expedition accounting. See [deployment evidence](../../docs/nursery-daily-totals-20261229.md) for deployment evidence. The original 28 December baseline policy above is superseded by this daily-total policy.
