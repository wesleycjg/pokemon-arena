# Native town architecture — 28 December 2026

Deployed original stylised cottages and laboratories to the BC-250 Steam runtime, replacing the shared stone-textured block and prism-roof house. All seven existing houses/labs in Pallet Town, Cerulean, Lavender and Cinnabar use the new architecture. Pallet and Lavender placements are angled and grounded to show depth; other environment geometry, gameplay, cameras, browser/Fire TV and phone UI are unchanged by this revision.

## Construction and provenance

`town_architecture.gd` builds rounded/chamfered plaster, curved overlapping roof tiles with a continuous underlay, inset windows and frames, shutters, covered porches, attic windows, chimney caps, stone foundations, solid entrance steps and planted gardens. Labs have a separate side wing. Lavender uses warmer windows and a purple palette. `architecture.gdshader` supplies restrained painted-surface variation and distinct plaster, glass and metallic properties. Original application-authored geometry and shader; provenance is recorded in `arena/native/CREDITS.md`. No external building assets, extracted Nintendo geometry or new music.

Geometry is merged by material (at most 13 meshes per building), cached by palette and reused on venue revisits. Pallet's three buildings total 79,242 triangles. The buildings retain the scenery lighting layer and cast shadows. A 125-unit visibility limit bounds distant work.

## Verification

Passed native architecture, scenery, graphics, polish and gym scripts. Assertions cover finite vertices/unit normals, bounded geometry, material batching, resource reuse, all eight venues, recursive world-space court clearance, venue rotation/reconnect, reduced motion, existing camera/graphics settings, Trainer artwork and model scale behavior. The actual Linux export passed `NATIVE_SELF_TEST_OK models=151 moves=235 entrance=ready sizing=ready menu=ready renderer=gl_compatibility`.

Rendered all eight venues on the actual BC-250; reviewed the housing locations and a close-up. Render review found and corrected roof underlay gaps and unsupported entrance steps before the final export. The capture fixture has an isolated `--architecture-study` camera with fighters/HUD hidden, without changing the game camera or saved settings.

Actual BC-250, Godot 4.8, GL Compatibility, Balanced, 1920 × 1080, VSync enabled and 60 fps cap. The Pallet battle fixture used Charizard/Blastoise and the production Explosive Vortex/Twin Cannons camera sequence. After 480 warm-up frames, 1,320 measured render-loop frame times were:

| Metric | Result |
| --- | ---: |
| Mean | 16.6662 ms |
| Median | 16.666 ms |
| p95 | 16.713 ms |
| p99 | 16.770 ms |
| p95 draw calls | 447 |
| p95 primitives | 291,426 |

This held 60 fps in the short measured battle sample. Measurements are render-loop wall times, not GPU timer queries. The old idle renderer was paused during measurement and resumed afterwards; its bridge connection remained active. This does not establish extended-session stability or performance of every venue/preset.

Local actual-render artifacts (ignored build output): [before/after gallery](../native/houses-review/index.html), [final close-up](../native/houses-review/detail-final/frame-0000.png), [benchmark JSON](../native/houses-review/battle-benchmark/report.json), and [frame times](../native/houses-review/battle-benchmark/frametimes.csv). Final captures and benchmark are also stored in the deployed release's `verification` directory.

## Deployment and preservation

Activated through the existing Steam shortcut (App ID `3537639305`) from `/home/wes/.local/share/pokemon-arena/native-releases/20261228-town-houses`. Verified the running process executable resolves to that candidate. SHA-256: `51561ce048541f0460e866d5c7a3060b5a1296493c38b9cc28f665dd6512e632`.

The existing bridge/assets/runtime are reused. Before activation the room was verified as a lobby with no match. A passive local display client retained the bridge session while the native renderer restarted. Byte-for-byte settings and room-session checks passed; the same lobby code and QR were present afterwards. No household server, database, collection, points or mobile OTA change was made for this revision. Separate PiP integration work already in the worktree is excluded from the native commit.

Previous release retained for rollback: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-polish`. Deployment proof is in `manifest.json`. Updated architecture provenance and this report are supplied beside the binary under `verification`; the documentation addition occurred after the code export.

Remaining physical checks: assess the new buildings on the living-room TV from normal seating distance; play a longer session and check venue transitions. Performance/Cinematic presets and all venues have not received a new full benchmark for this architecture-only revision. Existing preset and accessibility behavior passed automated checks.
