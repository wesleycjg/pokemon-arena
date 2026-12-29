# Nursery daily Health totals

The old sender discarded the first daily snapshot as a per-egg baseline, leaving egg progress below the synced daily Health total. The requested policy now counts the current household day's already-synced total, with durable deduplication. No earlier dates are backfilled on first connection. Egg progress remains cumulative across midnight.

## Implementation

Only the PiP Nursery sender changed at runtime. Arena's version-1 authenticated cumulative receipt interface, step target and hatch action are unchanged. No Arena, TV, browser or iPhone deployment/restart was needed.

The sender retains a version-2 Nursery daily high-water ledger per trainer, separate from expedition accounting. Increases count once; repeated snapshots, downward corrections, concurrency and acknowledgement retries cannot create extra progress. Reserving the whole observed total also prevents a new egg from reusing capped overflow. Pause/resume and unavailable/replaced Health sources still establish a fresh resume floor to exclude unauthorised intervals.

Legacy migration computes today's already-reserved cumulative increases from the durable delivery journal, not from an egg's lifetime total. It credits only the missing portion of today's selected-source aggregate, preserving prior-day egg progress. An old egg that already capped today has unknown overflow: migration conservatively reserves the current day's remainder rather than reusing it. The ledger and receipts are updated under the existing PiP transaction lock. No manual step edits or invented Health samples are used.

## Verification

The isolated integration suite covers daily-total migration, another trainer retaining prior-day progress, independent consent/source ownership, earlier-date exclusion, daily rollover, corrections, missing/stale Health, pause/resume, source replacement, concurrent workers, lost replies, database reopening, invalid receipts, one-time hatching and no reuse by the next egg, including legacy cap overflow. Committed fixtures use synthetic step values.

All 18 integration scenarios passed locally and on Linux: nine Nursery and nine existing expedition scenarios. PiP server and the relevant integration tests passed TypeScript checking. An initial whole-checkout TypeScript run was blocked by an unrelated absent mobile module in the isolated checkout; the scoped server check passed. Tests used embedded PostgreSQL and isolated Arena profiles, without household databases or credentials mounted.

The live receiver correction was verified, with no pending delivery or issue. Prior-day progress was retained. Profiles, inventory, points ledger, packs, decks and parent-copy identities matched their pre-deployment digests. No hatch claim was made. Real household readings and private deployment records are intentionally excluded from this document.

## Delivery

The sender update is deployed and healthy. Scoped backups were taken before activation. A configuration guard initially rolled back because a pre-existing web-interface environment setting would have been dropped. The retry preserved that setting, and all environment values and mounts matched the original running service. Future deployments must retain the active Compose configuration. No Arena room or match was cleared.

Physical HealthKit capture remains owned by PiP. The server-side daily aggregate and receiver correction were verified; refresh Nursery progress to display the saved total. Further activity appears after PiP receives another authorised Health sync. No app reinstall is needed.
