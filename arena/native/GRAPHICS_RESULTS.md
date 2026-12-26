# Native graphics verification

The graphics/animation slice is staged on `feat/couch-arena`, based on `66f3063`. Native captures and frame-time runs used Godot 4.8 stable on Apple M3/macOS. The Linux x86-64 release export succeeded; it has not been run on the unavailable BC-250 or deployed to Steam. No production service was restarted.

## Measured results

| Preset / frame cap | Mean ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
| Original GL / 60 | 17.13 | 17.67 | 27.35 | 109.21 |
| Performance GL / 60 | 16.67 | 17.42 | 18.46 | 30.09 |
| Balanced GL / 60 | 16.74 | 17.43 | 20.91 | 27.63 |
| Cinematic GL / 60 | 16.82 | 17.38 | 21.16 | 28.43 |
| Performance GL / 30 | 33.68 | 39.11 | 43.66 | 45.40 |
| Cinematic Metal Forward+ / 60 | 16.67 | 17.05 | 17.34 | 18.34 |

All runs: native 1920×1080, VSync enabled, offline Charizard/Blastoise attack loop in Mt. Moon, 480 warm-up frames followed by 1,320 measured frames. Benchmarks use real render delta and no image readback/encoding. Numbers are render-loop wall times, not GPU timer queries. These Mac measurements do not establish BC-250/Vulkan performance. They exclude cold asset/shader loading. The 30 fps target remains a fallback option rather than a claim of perfectly even device pacing.

The first post-upgrade Balanced run had p99 32.28 ms and a 125.89 ms worst frame. Keeping eight recent effects alive removed repeated resource-creation/release stalls in the local warm-loop test. This is a bounded cache; cold attacks, eviction and long sessions still need physical testing.

## Verification completed

- Native self-test: all 151 model imports and 235 move profiles; entrance, sizing and menu ready.
- Native graphics regression: presets/migration, idle continuity, continuous camera movement, unchanged cue/state, no recoil on prevented damage, bounded effect reuse/cancellation, Reduced Motion.
- Existing native venue/gym/entrance regressions: eight venue rotation, clear court, reconnect, fixed challenge venue and restored Quick Battle, spherical Poké Ball, voice/mute/cancellation behaviour.
- Native bridge tests: 4/4 passed; public-state privacy, same-room resume, reproducible move profiles and Trainer draw privacy. Cinematic queue/timing tests: 3/3 passed.
- Actual GL renders: final locked-camera and production-camera sequences, all eight venue previews, menu, Reduced Motion. Actual Metal Forward+ battle benchmark also passed; it is not a Vulkan/AMD test.
- Linux release export and ELF x86-64 inspection passed. No phone/browser/server/database/music files changed.

## Review artifacts and staged build

Local review: `native/graphics-review/index.html`, `comparison.png`, `before-after.mp4`, `cinematic-attacks.mp4`, original PNGs and raw JSON/CSV measurements. Videos contain actual captured frames and no audio; their fixed 30 fps playback is not a live-performance claim. Assets and recordings remain outside Git.

Archived slice binary: `native/PokemonArena.graphics-slice-d71069e.x86_64`. The current `native/PokemonArena.x86_64` includes the follow-on model refinement documented in `MODEL_SMOOTHING.md`.

SHA-256: `621595fcc53a8632370b3ad70642b54be2d64f924f05d9a4c98b2809ea85272f`

## Outstanding

BC-250 Linux/Steam launch, Compatibility versus Vulkan battle benchmarks, 30/60 fps pacing, cold model/attack loading, long sessions, actual two-phone cue/reconnect flow, TV readability and accessibility checks remain outstanding. Compatibility is still the shipped default. Mt. Moon is ready for visual feedback; dedicated composition/detail passes for the other seven locations follow approval of this style. See `GRAPHICS.md` for commands, renderer boundaries and the full physical-device checklist.
