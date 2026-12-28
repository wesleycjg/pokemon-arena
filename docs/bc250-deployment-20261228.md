# BC-250 native deployment — 28 December 2026

The native Linux/Steam build from `feat/couch-arena` commit `a0ad3f7` is installed and running on WES-BC250 (`192.168.0.235`). This is the Godot executable, not a browser wrapper. The build uses Godot 4.8 stable and retains Compatibility/Balanced as the default.

## Installed release

- Release: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-a0ad3f7`.
- Active symlink: `/home/wes/.local/share/pokemon-arena/native-current`.
- Executable SHA-256: `f7b6833b9a976a9f92fc3e1010c58396d96ca31314a044885c266da23072a7ea`.
- Steam App ID `3537639305`, game ID `15194045120052723712`; the original shortcut and artwork remain in place. Its existing `arena/launch-tv.sh` now forwards to the active release.
- The loopback-only native bridge connects to `https://arena.wgdigital.net`, using the existing household display credential in a private local file. Cloud room hosting, resume and QR generation were verified. No credential is in a URL, manifest or repository.
- The obsolete local rules service is stopped and disabled. Its database, pairing files, executable and service files remain available. The always-on household service was neither deployed nor restarted.

The release stages the native executable, bridge dependencies and existing artwork/models separately from the old installation. No uncommitted PiP integration files were deployed. No household cards, decks, packs, points, badges or activity progress were changed.

## Actual BC-250 verification

Hardware: AMD BC-250 / gfx1013, 8 GB VRAM, CachyOS kernel `7.3.3-1.404-cachyos-bc250`, Mesa `26.2.6`. GPU rendering was verified with `glxinfo`; Vulkan used RADV GFX1013. Both tests ran on this machine's gamescope X display, not on the Mac.

| Native 1080p battle test | Mean ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
| Compatibility / Balanced / 60 fps cap | 16.666 | 16.726 | 16.819 | 22.316 |
| Vulkan Forward+ / Balanced / 60 fps cap | 16.667 | 26.730 | 28.588 | 29.168 |

Each run used the existing Charizard-versus-Blastoise Mt. Moon fixture, production attack cameras, Explosive Vortex/Twin Cannons, 480 warm-up frames and 1,320 measured frames. These are render-loop wall times, not GPU timer queries. Image capture ran separately. Compatibility has substantially steadier pacing in this sample and remains the default; Vulkan is not enabled by the launcher. The results do not establish long-session, cold-loading, all-venue, Cinematic-preset or 30 fps fallback performance.

The capture harness contains a historical hardcoded `bc250_verified: false` field and Mac-era note. Raw reports are retained unchanged; `device-verification.json` records the actual device provenance and explains that field.

Completed checks:

- Exported native self-test loaded all 151 models and 235 attack profiles, including entrance, size and menu checks.
- Eleven native bridge, cinematic queue and result-presentation tests passed locally.
- Actual 1920×1080 native battle images were captured on the BC-250 and reviewed for models, terrain, HUD and attack effects.
- Steam launched the new release with the original App ID and cloud bridge connected. The TV received an empty household lobby and a ready QR code.
- Existing preferences match their backup except the expected current-tour room-code change. Steam artwork hashes, shortcut identity and local profile-pairing file were preserved.
- A standalone `--script` probe against the release export did not complete and was stopped. It is not counted as a passed graphics regression; the exported self-test and actual battle fixture completed successfully.

Raw reports, frame times, engine logs and captures are in `verification/` inside the BC-250 release and locally in ignored `native/bc250-verification-20261228/`. The release manifest contains the deployed binary and bridge-module hashes.

## Preservation and rollback

Private backup directory: `/home/wes/.local/share/pokemon-arena/native-backups/20261228-a0ad3f7`. It contains an integrity-checked SQLite online backup, the old launcher/service/session/settings, pairing metadata and checksums. The old local database remains separate from the household database and must not be merged automatically.

For a presentation rollback, stop the game and bridge, restore the backed-up launcher and bridge unit, then reload systemd. The old local service can be re-enabled only when deliberately returning to its obsolete local data. Prefer keeping the household bridge when reverting only the native renderer. Do not restore the old local database over the household service.

## Remaining physical playtest

Join the TV from the installed iPhone and play a complete match. Check TV readability/overscan, controller navigation, sound balance, phone-to-TV attack and choice timing, reconnects, match results and rematches. Two-phone play, accessibility settings and extended sessions were not exercised on physical controllers during this deployment. No iOS reinstall is needed for this native-only update.
