# Native Poké Ball transfers and TV damage — 28 December 2026

This update targets the existing Godot Linux/Steam display. Phone controls, the browser/Fire TV bundle, TCG rules, music and household economy are unchanged.

## Presentation

- Entrances now throw and hinge-open a spherical Poké Ball, followed by a brief soft cloud/light veil, outward wisps and sparkles. The model appears inside the veil rather than growing visibly out of the floor.
- Active knockouts turn the Pokémon into a pink light silhouette, gather it along a return beam into the ball, close its lid and return the ball toward the trainer. Bench knockouts cannot recall the active model. Completed recalls remain removed through subsequent cosmetic cues that contain older board snapshots.
- A large, outlined damage plate appears beside the defender at the existing impact beat. It shows the final applied damage and a knockout caption where applicable. Zero damage is explicit; legacy snapshots without a numeric knockout hit display K.O. rather than inventing an amount.
- Reduced Motion/Express retain shortened cue durations, suppress thrown balls, flash lights, camera movement and glowing silhouettes, and keep a static damage readout. Transfers use normalized cue progress, so cancellation and reconnects leave no delayed timers or material changes behind.
- Existing imported model materials are restored after recall. No model import, original colour, canonical scale or gameplay state is changed.

## Public hit data

The existing authoritative `AfterDamageEffect` telemetry now includes the public target slot. `Match.view().hits` is a bounded list of at most 32 applied hits with only `{id,turn,player,target,slot,amount,name}`. It excludes hands, deck lists, private identities, account data and tokens. Legal-move probes produce no events. The TV feed selects only new opposing active-slot hits from the current attack, including damage that caused a knockout. Bench damage, recoil and old hits are not attributed to the active defender.

This is an additive projection of existing battle telemetry, not a rules change or database migration. Existing clients can ignore the field. The native bridge reads it; the deployed browser bundle is retained.

## Verification

- 393 server checks passed in a read-only, network-isolated Linux container with synthetic/in-memory profiles. No household database or reward feed was mounted. The existing Nursery artwork test was supplied its required Squirtle PNG as a single read-only test asset.
- Focused tests cover real engine knockout-to-TV delivery, weakness, shields, slot attribution, duplicate snapshots, reconnect history suppression, legacy fallback, bounded public projection and legal probes.
- Native transfer, graphics, polish and entrance/audio regression scripts passed. Coverage includes 1,800 / 750 / 450 ms cues, hidden pre-release models, cloud/light overlap, return completion, stale queued snapshots, interruption, bench knockouts, Reduced Motion, 151 voice assets, mute/cancellation and unchanged state.
- The exported Linux self-test loaded all 151 models and 235 move profiles.
- Actual 1080p before/after images and full release / attack / recall captures were taken on the BC-250. The capture fixture never opens a live room or writes settings. A passive local display connection retained the idle room while the production renderer was temporarily suspended; it was resumed afterward.
- Raw captures and frame-time CSVs are in `native/transfer-review/` (ignored local artifacts), with a silent comparison viewer at `native/transfer-review/index.html`. Capture readback was excluded from benchmarking.

Actual final-build BC-250 benchmark: Compatibility / Balanced, 1920×1080, VSync 60 fps cap, Mt. Moon production camera, repeated release / attack / recall sequence. After 480 warm-up frames, 1,320 measured frames averaged **16.666 ms** (60 fps), with **16.743 ms p95** and **18.200 ms p99**. These are render-loop wall times, not GPU timer queries; they do not establish every-venue or long-session performance.

## Deployment

- Native release: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-transfers`, active through `native-current`, Steam App ID `3537639305`. SHA-256: `06f36a51117daccee4e757f221abeed4137ed00833f48009fcb6f4b48287201c`.
- The native activation initially rolled back at a launch guard; the verified retry runs the expected executable (PID 11120), preserves the Steam identity, settings and post-server-restart room session, and uses the updated bridge reader. The previous native release remains available.
- Household server release: `20261228T-tv-damage`, based on the running `20261228T-pip-shared` image, with only the four tested telemetry/TV-feed source files and focused test added. Container image ID: `sha256:872fee8f8536384c20272e4af6347b0a4f4cd3f06922a6e63733e98b27a13496`.
- The server restart used the user's continuing permission after confirming only the idle TV connection. Verified backup: `collection-20261228T143337098501Z.sqlite`. All database tables matched their pre-restart fingerprints except `settings`; a key-level comparison found only `pip_last_sync` changed. SQLite integrity, container health and public HTTPS health passed.
- The TV resumed with ready QR/room `7QWSAR`. Its new damage-feed module hash matches the tested local module. No iOS OTA/reinstall, browser-bundle deployment or new music was required.
- Raw release manifests, backup hashes, tests and frame-time reports are retained on the corresponding servers. No concurrent uncommitted PiP/collection source files were included in this change.

## Remaining physical-device check

Play a complete match from the installed iPhone and check couch-distance damage readability, TV overscan, sound/visual alignment, same-species replacements, multiple simultaneous knockouts, rematches and reconnects. Reduced Motion and Express need a household-device feel check. Automated fixtures and actual BC-250 rendering do not replace that complete controller-to-TV playtest.

## Assets

The cloud veil and recall glow shaders are original procedural code. Existing locally licensed effect sprites and the existing Poké Ball geometry are reused; no new downloaded art, music or voice assets were introduced.
