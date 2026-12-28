# Native volcanic effects and active-trainer framing — 28 December 2026

This revision implements four connected TV presentation requests on `feat/couch-arena`:

- Cinnabar has a lower, visible crater, connected lava spillways and a meandering runoff with cooled basalt banks. Short, seeded magma eruptions recur every 20 seconds, with a quiet interval, warm vent puffs and local crater illumination. Fragments remain behind the court. The fixed pools use 48 instances on Balanced/Cinematic or 18 on Performance; Performance omits trails and the crater light. Reduced Motion freezes flow/smoke and suppresses bursts.
- Explosive Vortex has its own charge, spiralling flame jet, open rising fire helix, expanding floor wave, embers and local fire lighting. Its impact begins at 38% of the existing presentation cue. Effects finish inside the cue, reuse cached resources and leave both Pokémon readable. Express/Reduced Motion retain the existing short, non-flashing ring. Other move timings, damage and rules are unchanged.
- Support moves are classified using the public played card and applied damage. Lapras's Hop on My Back now keeps the actor idle and uses a small local supportive cue; no attack lunge, opponent hit, damage counter or impact sound plays. Printed damaging attacks that miss or are blocked remain attack attempts. Applied bench/counter damage overrides the blank printed damage classification. No private hand or deck identities are read.
- The active-trainer camera shifts 6 world units to the relevant side (previously 1.65), with a restrained 0.65 focus offset. A slower damped response makes the larger turn handoff glide. Both fighters remain visible. Empty-board framing and the fixed Reduced Motion/Express view remain available.

Scope: native Godot only. The browser/Fire TV renderer, iOS controllers, UI hierarchy, TCG engine, server, database, collections, points and packs are unchanged. Existing models, scales and animation clips are retained. Original procedural geometry/shaders and the existing licensed sprites are recorded in `arena/native/CREDITS.md`; no new music or downloads.

## Verification completed

- `test_volcanic_effects.gd`: bounded trajectories and allocations over two eruption cycles; upward lava/bank normals; runoff above the ocean; clear battle volume; quiet intervals; Performance/Reduced Motion budgets; venue cleanup; exact impact beat; effect completion, cancellation and cache reuse; blocked attacks versus support moves; applied bench damage; no mutation of the game or caller cue.
- `test_world.gd`: five architectural styles, three tree families, finite normals, outward volcanic slopes and geometry reuse.
- `test_scenery.gd`: all eight venues, clear court, rotation/reconnect behaviour, Reduced Motion and card mipmaps.
- `test_graphics.gd`: preset migration, stable idle animation, camera continuity, cached effects, blocked-damage recoil, Reduced Motion and immutable game snapshots.
- `test_camera.gd`: stronger opposite-side views; smooth populated/empty/intro/entrance/attack/interruption/result transitions; fixed Reduced Motion; consistent response at 30/60/120 Hz. Final transition sample maximum displacement 0.141668 units/frame and rotation 0.32626 degrees/frame at 60 Hz.
- Native self-test: all 151 models and 235 move profiles, including the cached signature effect.
- Actual Mac Compatibility renders inspected through several passes: Cinnabar, fire charge/jet/impact, Lapras support move and both active-player views. Tests and fixtures are offline and use no household data.

Local visual review: `native/volcanic-review/index.html`. The BC-250 section contains actual device captures; the earlier Mac development renders are separately labelled. `--force-draw` is a capture-only option for occluded Mac windows; it is explicitly disabled during benchmark runs. The fixture also accepts a first-move/damage override for Lapras. Captures retain their configuration in `report.json`.

## Deployment and device verification

Candidate: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-volcanic`.

Executable SHA-256: `afc34b615a205ec16aa6df92eab86ee5c18e01fbc85ac94adc9705fe64299c66`.

The user confirmed the game had ended and authorised the update. The queued worker began verification at 17:18 UTC after observing a safe lobby/finished state. Its procedure:

1. Holds the existing room via a passive loopback connection; pauses only the old renderer for offline captures.
2. Captures the old and new releases with the same Charizard/Blastoise sequence, Cinnabar venue, resolution and production camera, plus a quiet eruption view, Lapras support view and turn handoff. The deliberate camera change is included in the comparison.
3. Runs a separate 1080p Balanced Compatibility battle benchmark with real render deltas: 480 warm-up frames and 1,680 measured frames. Activation requires BC-250 adapter evidence, p95 below 20 ms and p99 below 33.34 ms, plus the release's 151-model/235-move self-test. Captured-image frame times are never used as performance results.
4. Aborts the offline run and restores the current renderer if play resumes. On success it performs a guarded Steam activation, preserving the bridge, room session and native preferences, with rollback on failure.

All device checks passed. The first Steam launch failed because the staged release lacked its unchanged `launch-tv.sh` wrapper and runtime link. Those were restored from the previous release, then the candidate launched successfully through the existing Steam shortcut at **17:25:29 UTC**. The running executable path and SHA match the candidate, with `SteamAppId=3537639305`. Native preferences and the saved room session were verified byte-for-byte unchanged. Neither the bridge nor the server was restarted, and no room was reset. The initial activation failure and recovery logs remain available.

Actual BC-250 battle measurement (Godot 4.8, GL Compatibility, Balanced, 1920×1080, 60 fps cap/vsync):

| Measurement | Result |
| --- | --- |
| Warm-up / measured frames | 480 / 1,680 |
| Mean frame time | 16.666 ms (~60 fps) |
| p50 / p95 / p99 | 16.667 / 16.744 / 16.831 ms |
| p95 draw calls / primitives | 652 / 275,756 |
| Sequence | Cinnabar, Charizard Explosive Vortex / Blastoise Twin Cannons |

This is a rendered battle fixture on the physical BC-250, measured separately from screenshot encoding; frame times are render-loop wall times, not GPU timer queries. Captures include before/after attacks, eruptions, Lapras support and active-player turn handoffs. The embedded Linux self-test passed all 151 models and 235 move profiles. A standalone `--script` check against the release template did not execute the test entry point and was stopped; it is not counted as a passed Linux test.

Evidence remains under the release's `verification/`: `volcanic-benchmark/report.json`, capture reports, `self-test.log`, recovery logs and exact verification/activation scripts. `manifest.json` records successful activation; `deployment-status.txt` reads `activated`. Local copies of device images, silent clips, reports and the manifest are in `native/volcanic-review/bc250/` (ignored artifacts).

Still needs a physical TV follow-up: subjective camera preference and attack intensity during a human-controlled match, especially unusually large/small opponents. Cinematic/Vulkan performance is not claimed by the Balanced Compatibility check. No iPhone rebuild is needed for this native-only revision.
