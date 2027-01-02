# Native attack contact and hit reactions — 28 December 2026

Physical attacks now approach the defender, stop at its animated collision envelope and return home. The defender makes a quick backward stagger with a smaller follow-through, accompanied by a coloured impact burst. Hit sounds, hurt reactions, the damage counter, scenery response and camera impact consume the same presentation beat. Existing authoritative damage, attack durations and rules remain unchanged.

The previous fixed-distance lunge did not account for model size or displacement baked into imported animation clips. Independent sound timers could also fire before contact. `fighter_contact.gd` now prepares conservative bone-local bounds once, updates them from the skeleton during play, and maintains a 0.07-unit separation. Horizontal body displacement is stabilised without editing the shared animation assets. A short pinned blend back to idle prevents swimming models from jumping during recovery. There is no runtime mesh baking or GPU readback in the battle loop.

`attack_timing.gd` supplies release, contact, approach and recoil timing. Physical impacts occur at 48% of the cue; ranged impacts retain 38%. Support moves keep their existing supportive presentation. Blocked attacks do not produce hurt recoil. Express/Reduced Motion retain stationary fighters, a small impact ring and the existing fixed camera. Effect resources remain bounded and cached. This is presentation collision handling, not a change to TCG rules or damage calculation.

Scope is the native Godot renderer only. No phone update, browser/Fire TV change, new music, server restart or database change was needed. Existing licensed effects and local sounds are reused.

## Verification

- Real Mac Compatibility-renderer contact test: Dewgong/Machamp, Charmander/Snorlax, Charizard/Blastoise and Onix/Pikachu, both attacking directions, 30/60 Hz, normal/short cues, Reduced Motion, blocked attacks, cancellation, recovery and immutable game snapshots. Minimum measured envelope gap: 0.0699997 units. No early hit/hurt/burst, and exactly one release/contact signal per cue.
- Actual skinned Dewgong grounding test: no floor crossings; minimum visible attack clearance 0.13525 units.
- Native graphics, camera, entrance/audio, transfers and volcanic/Vortex/support regression tests passed. The camera transition check retained its 0.141668-unit maximum per-frame displacement and 0.32626-degree maximum rotation at 60 Hz.
- Mac and exported Linux self-tests passed all 151 model imports and 235 move profiles.
- Actual BC-250 before/after renders were captured and inspected at 1920×1080. The offline Dewgong/Machamp fixture deliberately uses Headbutt/Mach Turn to exercise contact; it is a presentation probe, not a legal-deck gameplay test. The raw report's legacy sequence caption still says Twin Cannons for its second move; the recorded command and rendered HUD identify the actual Mach Turn override.

Actual BC-250, Godot 4.8 Compatibility, Balanced, 1080p, 60 fps cap/vsync:

| Rendered sequence | Warm-up / measured frames | Mean | p95 | p99 |
| --- | --- | --- | --- | --- |
| Mt. Moon contact attacks | 480 / 1,680 | 16.666 ms | 16.749 ms | 16.802 ms |
| Cinnabar Vortex / Twin Cannons | 480 / 840 | 16.667 ms | 16.731 ms | 17.351 ms |

These are render-loop wall times on the physical BC-250, measured separately from screenshot capture, not GPU timer queries or a long-session guarantee. Local review: `native/contact-review/index.html`, including a silent side-by-side comparison (before left, after right), device frames, benchmark reports and activation manifest. Raw evidence and exact commands also remain in the release's `verification/` directory.

## Deployment

Activated through the existing Steam shortcut (`3537639305`) on the BC-250:

- Release: `/home/wes/.local/share/pokemon-arena/native-releases/20261228-contact`
- Executable SHA-256: `ad155dc075a45cac5909c50a5d3e7892d3e1d8a6441345f5b68c6d1f066cc367`
- Previous release retained: `20261228-volcanic`

Verification ran with the previous renderer paused and a passive display connection preserving the lobby. Activation replaced only the native process. The live executable path and Steam identity match the candidate. Native settings and the saved room session were verified byte-for-byte unchanged; room `HP75VF` remained in the lobby and the bridge stayed active. No household points, collections, eggs, badges or matches were changed.

Still needs a human-controlled TV follow-up for subjective impact strength, unusual species matchups and speaker/Bluetooth latency. Event dispatch timing is tested; physical speaker output was not recorded. Vulkan/Cinematic performance is not claimed by these Compatibility measurements.
