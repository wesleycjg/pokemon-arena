# Nursery sync configuration repair

A later PiP deployment used its base, normal override and web overlay without the optional Kanto overlay. The deployed sender code was still present, but the enabling environment variables and private credential mount were absent. Health summaries continued arriving while Nursery progress stopped advancing.

Restored the existing authorised integration in the household's normal Compose override: enable the Kanto worker, reference its existing private config, and mount the existing credential directory read-only. This also enables its existing Nursery sender; no second feed, new credentials or manual step edits were introduced. New installations remain opt-in.

Before activation, backed up the override and compared effective Compose configuration. Only the two integration variables and one mount changed. Verified that the existing image tag still resolved to the running application image. Recreated only the PiP service with no build or dependency restart; Arena and its room service were not restarted.

Verification: PiP is healthy and the worker has its Nursery configuration. The previously stalled egg received one ordinary authenticated cumulative receipt and reached its hatch target. The acknowledgement returned successfully with no pending outbox or provider issue. The egg remains unhatched. Read-only digests confirmed inventory, packs, decks, default decks and parent-copy records were unchanged. No household Health totals or identifiers are recorded in this document.

Future PiP deployments must preserve these settings in the normal override or explicitly include the integration overlay. Validate effective runtime configuration after recreation; retained source files alone do not prove the worker is enabled.
