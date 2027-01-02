# Native Kanto world polish — 28 December 2026

This revision extends the previous town-house work across the native scenery. It is confined to the Godot Linux/Steam presentation, its fixtures/tests and documentation. Browser/Fire TV graphics, phone controllers, gameplay, household server/data, cards, points and music are not changed. Existing PiP work in the worktree is excluded.

## Delivered scenery

- Three original tree families: branching broadleaf trees, fuller drooping riverside trees and layered cedars. Each uses three cached material meshes: branching wood, an opaque organic crown and curved leaf tips. No alpha leaf cards or per-leaf nodes. Generated LODs, distance limits and seeded variants bound work and reuse geometry on venue revisits. Performance mode retains the solid crown; Reduced Motion freezes wind.
- Softer continuous terrain with indexed smooth normals, broader hills and restrained ground variation. Trails, stone edging, flower borders and route posts connect the town settings. Scenery shadows ground trees/buildings in Balanced and Cinematic and are off in Performance.
- Five town styles: cottage, garden cottage with dormer/sunroom, coastal veranda with a hip roof, taller timber townhouse and research building with roof dome. The original laboratory wing remains. Final Pallet building geometry totals 91,792 triangles, within the new 100k budget including the garden wing.
- Cerulean's curved footbridge, shaped transparent waterfall sheets, ripples and corrected cliff placement replace box rails and opaque sheets intersecting rocks. Lavender has a tiered memorial tower with framed warm windows and hip roofs. Cinnabar has an eroded radial volcano with an inset crater and soft procedural smoke. Indigo receives cedar/flower framing; all eight venues retain their identities and clear battle volume.
- The reported roof gap is fixed: gable geometry follows every segment of the curved underside with a small overlap, and a wider ridge cap overlaps the apex. Attic panes sit in front of the new gable. Fine architectural surfaces use authored recess contrast without receiving shadow-map self-striping; they still cast onto the landscape. This is a deliberate Compatibility rendering tradeoff, not a new renderer requirement.

All new scenery geometry/shaders are original project-authored assets; provenance is in `arena/native/CREDITS.md`. No downloaded/extracted Nintendo scenery or new music.

## Actual renders and verification

The [local comparison gallery](../native/world-review/index.html) contains matched before/after production-camera frames in all eight venues. It also includes final scenery close-ups and an actual in-engine roof inspection. These PNGs were captured on the BC-250 at native 1920 × 1080, not generated concept artwork or upscaled images. `--world-study` is an isolated capture-only camera; production cameras and the HUD hierarchy are unchanged.

Final source tests passed:

- Architecture: bounded geometry/material batching, finite unit normals, cache reuse, exact gable-to-curved-roof joins including apex.
- World: five architecture styles, three tree families, three meshes per tree, bounded surfaces, finite normals, outward volcanic slopes, cached revisits, frozen material motion and solid low-quality silhouettes.
- All-eight-venue scenery/court-clearance, rotation/reconnect and reduced-motion checks.
- Existing graphics migration/presets, idle/attack camera, accessibility, state integrity, Trainer artwork, model scaling, bounded effects and gym/Quick Battle presentation checks.
- Final exported Linux self-test: `NATIVE_SELF_TEST_OK models=151 moves=235 entrance=ready sizing=ready menu=ready renderer=gl_compatibility`.

Reviewed actual final battle renders in all eight venues and roof/town detail views. Also captured Performance plus Reduced Motion in Viridian. Roof seams, attic occlusion, coarse architectural self-shadows and waterfall/rock intersections found in intermediate renders were corrected before the final export. Local headless logs contain the existing macOS CA-certificate warning; no script failures remain.

## Measured battle performance

Actual AMD BC-250, CachyOS, Godot 4.8, OpenGL Compatibility, Balanced, 1920 × 1080, VSync and 60 fps cap. Each run used the production Charizard-versus-Blastoise attack choreography, 480 warm-up frames and 1,320 measured frames.

| Venue | Mean | p95 | p99 | p95 draw calls | p95 primitives |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pallet Town | 16.6662 ms | 16.733 ms | 19.561 ms | 811 | 1,147,347 |
| Viridian Forest | 16.6662 ms | 16.731 ms | 17.974 ms | 908 | 1,299,658 |

Both samples averaged 60 fps. These are render-loop wall times, not GPU timer queries; this does not establish a locked minimum frame rate or long-session performance. Only the idle native renderer was paused during measurement and resumed using an EXIT trap; no active match was present. Measurements and raw frame-time CSVs are in `native/world-review/benchmark-pallet` and `benchmark-viridian`, and the release's `verification` directory.

Remaining physical checks: view colour/scale and roof seams from normal seating distance on the living-room TV; play a longer session with venue changes. Cinematic/Vulkan and full benchmarks in every venue are not newly verified. The default remains Compatibility and the existing Performance fallback remains available.

## Native release

Release path: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-world-polish`.

Final executable SHA-256: `51bd323572abd1ed6a63e194fd35964205333510f78b3c786b3f4ba52ed79d9b`.

Previous release retained for rollback: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-town-houses`. Existing runtime, bridge, local artwork/models/media and Steam shortcut are reused. Activation verifies the lobby, holds a passive display connection across the renderer restart, checks settings/session bytes and records the active executable and Steam App ID in `manifest.json`.

Activation completed and was independently verified: the Steam process runs the candidate executable, App ID `3537639305`, with settings and room-session bytes unchanged across activation. The final lobby code is `KEBUS9`, with QR ready. The Linux server and its household database were not restarted or modified by this task.
