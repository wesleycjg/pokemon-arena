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

An egg needs its own Arena opt-in and the existing PiP personal Steps opt-in. The sender reads only Steps from the existing selected Health integration on that person's paired device. Toggling PiP sharing, moving its source, changing egg consent, or starting a new egg requires a fresh baseline. The first phone snapshot after discovery establishes that baseline; later daily increases count toward 10,000. It does **not** award the entire historical daily total on connection.

Each egg keeps per-day high-water marks. Decreases never remove progress or make a later correction count twice. Subsequent days and eligible late corrections can advance the egg. Missing/stale data retain progress. Wrong-source or unreadable data require a new floor. Lost acknowledgements retry an identical persisted receipt. The same activity can independently advance the expedition; its ledger is not consumed by the egg. Reaching 10,000 does not grant a card automatically: the existing authenticated, retry-safe hatch command still grants exactly one shiny card.

## Verification

In an isolated PiP checkout with the adapter and patch applied:

```sh
PIP_ARENA_TEST_DIR=/path/to/pokemon/arena node --import tsx --test tests/integration/nursery.test.ts tests/integration/kanto.test.ts
```

Verified on 28 December 2026:

- Six Nursery integration scenarios and all nine existing PiP expedition scenarios passed against real isolated Arena HTTP receivers and embedded PostgreSQL.
- Tests cover shared step increases, separate trainer consent and privacy, an egg without any expedition, daily rollover and corrections, pause/resume, unavailable/other-device Health, fresh baselines, concurrent workers, lost acknowledgements, database reopening, invalid acknowledgements, single hatch reward and a new egg after hatch.
- All nine Arena Nursery tests passed locally and in the Linux image. The Linux fixture uses read-only public card artwork and no household database mount.
- PiP server TypeScript checks passed against the current source tree.

Deployment uses the existing Arena image with a provider configuration overlay; PiP's candidate image replaces only the three reviewed integration files in the running image. Backups and exact household-table comparisons protect existing data. Browser/native code, phone binaries, collections, points, packs, parents and hatch rules are unchanged.

Physical follow-up: open PiP on the paired iPhone to supply a fresh baseline, then walk and sync again. Confirm the subsequent increase appears in both the expedition and Nursery (allow the existing 30-second sender and 15-second Arena profile refresh). Physical HealthKit capture cannot be verified using synthetic test data.

Live activation: `20261228T-nursery-sync` on the Linux host, 28 December 2026. The HTTPS provider rejects anonymous requests, the PiP sender and Arena are healthy, and the worker discovered the existing opted-in egg. It is awaiting the first fresh phone snapshot; no live step data was invented or backfilled. All 27 Arena household tables matched their pre-restart snapshot.
