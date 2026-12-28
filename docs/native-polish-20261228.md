# BC-250 native scenery and stadium polish — 28 December 2026

The native polish release is installed and running through the existing Steam shortcut on WES-BC250. It improves all eight native environments, the stadium, battle presentation, Trainer-card reveals and coiled Pokémon sizing. The existing character meshes remain in use; this is a scenery/material/presentation improvement, not a replacement character-art release.

## Visible changes

- Continuous, seeded landscape geometry replaces the distant primitive mountains. Slope-aware stone/meadow shading, triplanar surface grain, layered cloud shading, denser leaf canopies and instanced grass give the scenes more depth. Cerulean has planted sandy banks, and the town buildings and League entrance have additional architectural detail.
- Each existing venue keeps its palette and identity: Pallet, Viridian, Mt. Moon, Cerulean, Lavender, Seafoam, Cinnabar and Indigo. Low-cost haze, shafts, scattered stones/ice and local accent lights vary by venue. The central battlefield remains clear.
- The marble court has refined roughness/detail, structural base layers, metal edge trim and gently animated luminous inlays. Lower, wider framing reveals more scenery while retaining both fighters and the existing HUD hierarchy.
- Energy attachment, evolution, Trainer plays, knockouts and victories have bounded presentation effects. Attacks add anticipation and impact accents; nearby rocks react briefly to damaging hits. Intro and victory cameras ease into position. These effects use the existing cue timeline and do not change authoritative attack timing.
- Balanced uses 4× MSAA and Cinematic uses 8× MSAA. The existing Performance preset and Compatibility renderer remain available. Express/Reduced Motion suppress camera motion, scenery shake and the new particle/flash-heavy moments.

All new scenery geometry and shader work is original procedural implementation; provenance is recorded in `arena/native/CREDITS.md`. Existing model, card and particle assets are retained. No new music is included.

## Reported defects fixed

**Blank Trainer card:** the public cue sometimes arrives while a Trainer is waiting for a choice, before it reaches the discard pile. The native HUD previously depended on the discarded card object. A display-only public catalog now resolves the already-revealed card name from the acting player's exact public play log, preferring an exact visible print when available. PNG/JPG/WebP fallback handles scan format differences. Unknown scans retain a named placeholder. No private hand, deck or profile data is fetched. Bill's Transfer was rendered successfully while pending a choice.

**Oversized Ekans:** canonical snake length was being treated as upright model height. Native idle-posture targets are now 0.65 m for coiled Ekans and 1.5 m for raised Arbok; canonical species data is unchanged. The actual GPU-calibrated fixture measured 1.82 and 4.20 world units respectively, with uniform model scaling and fitted contact shadows. A regression assertion checks that Ekans remains below 60% of Arbok's displayed height.

## Actual in-engine review

Local review: `native/polish-review/index.html`.

- Matched-camera Mt. Moon before/after images: `after/locked-before/` and `after/locked-after/`.
- Silent, eight-second attack comparison: `native/polish-review/before-after.mp4`. It places separately captured native before/after frames side by side. The comparison video is 30 fps; it is not a benchmark.
- Final eight-venue renders: `after/venues-release/`.
- Snake-size comparison: `before/scale/` and `after/scale-final/`.
- Pending Trainer reveal: `after/trainer/frame-0030.png`.

Images were rendered by Godot at 1920×1080 on the actual BC-250. The first terrain pass had an upward-normal issue and excessive court glare; both were corrected and the final venues recaptured. Intermediate captures are retained for traceability but the gallery links final venue images. The Trainer and sizing fixtures demonstrate their respective fixes; the matched-camera and eight-venue captures use the final scenery configuration.

## Measured performance

Device: WES-BC250, AMD BC-250/gfx1013, 8 GB VRAM, CachyOS kernel `7.3.3-1.404-cachyos-bc250`, Mesa `26.2.6`, Godot 4.8 stable `6b1d9928d`. The final test used Compatibility/OpenGL at 1920×1080, VSync and a 60 fps cap.

Each benchmark used the isolated Charizard-versus-Blastoise fixture with the production attack camera and Explosive Vortex/Twin Cannons sequence, 480 warm-up frames and 1,320 measured frames. Image encoding ran separately. Measurements are render-loop wall times, not GPU timer queries.

| Configuration | Mean ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
| **Final release**, Viridian, Balanced 4× MSAA | **16.667** | **16.730** | **19.721** | **25.737** |
| Earlier scenery pass, Mt. Moon, Balanced | 16.666 | 16.712 | 16.740 | 22.254 |
| Earlier scenery pass, Viridian, Balanced | 16.667 | 16.727 | 16.792 | 22.058 |
| Earlier scenery pass, Viridian, Cinematic 8× MSAA | 16.667 | 17.493 | 21.962 | 26.408 |

The final Balanced sample averaged 60 fps. Twelve of its 1,320 samples exceeded 20 ms; none exceeded 33.333 ms. The earlier Cinematic pass had more variation, so Balanced remains the default. Earlier-pass numbers must not be presented as final-release venue or Cinematic verification. Vulkan was not made the default; the separate renderer comparison is recorded in `bc250-deployment-20261228.md`. No new claim is made for true volumetric fog, screen-space reflections or Forward+ subsurface scattering under Compatibility.

Raw frame times, engine logs and reports are retained under the release's `verification/` directory and locally in `native/polish-review/after/benchmark-*/`. Generic capture-report text says to verify device provenance separately; the adapter/OS fields, SSH host and display used here establish that these runs were on WES-BC250.

## Verification

- Eleven native bridge, cinematic-queue and result-presentation tests passed.
- Native graphics regression passed: presets, migration, idle motion, cameras, accessibility and presentation state.
- Scenery regression passed for eight venues, rotation, reconnect, clear court, Reduced Motion and mipmapped cards.
- Gym regression retained fixed Mt. Moon challenge presentation and restored ordinary Quick Battle scenery.
- New native polish checks passed: public Trainer art, format fallback, safe local paths, exact actor/name checks, named missing-art fallback, immutable snapshots, original snake imports/canonical data, bounded and completing effects, Reduced Motion, upward terrain normals and impact-reactive scenery.
- Both local and deployed exported self-tests loaded all 151 models and 235 attack profiles successfully.
- Actual GPU sizing assertions and all eight final venue renders passed review. The rendered Trainer fixture shows Bill's Transfer, not an empty panel.
- Active executable, Steam App ID, connected bridge and ready QR were verified after activation. The existing room remained `ZDS2HJ`, in the lobby with its two existing seats. Native settings match the pre-activation backup byte for byte.

The first local bridge-test invocation could not open a loopback socket under the sandbox; its isolated rerun with the necessary permission passed all eleven tests. No production game or household data was used by the fixtures.

## Deployment and preservation

- Release: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-polish`.
- Executable SHA-256: `775a7f7922add3faf7b725b6d7d8141199b864062a4702f5e5faff4077e3bd4d`.
- Active link: `/home/wes/.local/share/pokemon-arena/native-current`.
- Steam App ID: `3537639305`; game ID: `15194045120052723712`. Existing shortcut/artwork retained.
- The unchanged loopback bridge connects to `https://arena.wgdigital.net`. Only the native display was relaunched. The household server was not deployed or restarted, and its room was not reset.
- Existing artwork/models are reused from the preceding native release. No iPhone, browser, Fire TV, rules-engine or database changes are part of this deployment. No cards, collections, decks, packs, points, badges or activity progress were altered. Concurrent PiP work was excluded.
- Previous native release remains at `/home/wes/.local/share/pokemon-arena/native-releases/20261228-a0ad3f7`. A presentation-only rollback can stop the native game, repoint `native-current` to that directory and relaunch the same Steam shortcut. Keep the cloud bridge and household data; do not re-enable the obsolete local rules/database service.

## Remaining physical-device checks

A complete match driven from the installed iPhone still needs a physical playtest: view-distance HUD readability/overscan, sound balance, Trainer choices, final knockout/results, reconnect and rematch. Check Reduced Motion/Express on the TV and undertake an extended session. Cold loading, every venue's sustained frame pacing, the final Cinematic configuration and 30 fps fallback were not benchmarked in this pass. No iOS reinstall is needed.
