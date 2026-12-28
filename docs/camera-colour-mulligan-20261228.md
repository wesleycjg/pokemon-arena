# Camera, colour and phone interaction fixes — 28 December 2026

Working branch `feat/couch-arena`, based on `6f7fa67`. Unrelated PiP provider, collection and Expedition changes in the working tree are preserved and excluded from this commit. No cloud Arena restart, database migration or household data mutation.

## Phone behaviour

- Tapping your placed Active Pokémon opens Battle details/moves first. Full card remains a tab. Hand, Bench and opponent inspections retain full-card-first behaviour; opening placement keeps its existing Return to hand action. Legal attack/retreat checks remain authoritative.
- Opponent mulligans have explicit **Draw 1 bonus card** / **No bonus card** actions, a labelled revealed opening hand, and a per-match-setup **Use this choice for further reshuffles** checkbox. Each new failed opening hand may grant its own optional bonus under the existing engine. The same prompt is not sent twice by rapid taps or reprojected state.
- Remembered responses stop repeated choice sheets during that setup. Failed automatic replies restore the manual choice instead of repeatedly retrying. A rematch creates a fresh choice state. WebSocket reconnection retains the mounted match state; force-quitting the app asks again if a new choice is still pending.
- Existing ShowCards resolution semantics are unchanged: `true` draws one card from the trainer's own deck after both sides acknowledge; `null` declines. There is no new server command or extra reward path.
- Presentation acknowledgement callback updates now occur after render, satisfying React's ref rules while retaining the existing acknowledgement/retry flow.

Validation: **184/184 mobile tests**, TypeScript, Expo lint and both installed-runtime TypeScript checks passed. New tests exercise 200 actual seeded openings, both draw/decline choices, repeated mulligans, original hand preservation, exactly one card/deck decrement, duplicate suppression, failed replies and rematch reset. Existing tests cover presentation holds, setup/rematches and attacks.

Both iOS exports retain all 30 expected artwork/font files byte-for-byte and all existing Nursery, Expedition, result and battle components. They were copied from the latest shipped Nursery compatibility exports and patched only with these phone changes, preserving that release's separately deployed PiP work. Runtime fingerprints are unchanged. EAS preview manifests were fetched back and verified:

- Build 3 runtime `f04786bd85b81214ea198c062bc264f102c811d0`: update `01a2bd45-54bf-704c-b9a6-560ad766a918`, group `84f8c49a-301d-4c69-8ea6-2e60626e9c50`.
- Build 4 runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`: update `01a2bd45-56a6-7f19-ab2b-2267a105a7d6`, group `d260b9d6-6b15-4b2b-85e3-aabe6ac7b374`.

Apply Settings → Check for app updates → Restart; no reinstall. Complete the current match before restarting the phone app.

## Native camera and colour

The native camera now follows continuous, critically damped position and focus targets, including changes in Pokémon size, empty Active spots, introduction, entry, attack, victory and interrupted cues. Position speed is bounded. Empty courts have a restrained wide orbit. Impact shake remains on the existing attack timeline, outside the camera easing; authoritative durations and match state are unchanged. Express/Reduced Motion uses one fixed readable composition.

Reduced broad ambient/fill and rim lighting, reflection intensity and haze preserve more texture colour and shading. A modest scene-only brightness/contrast adjustment reduces pale highlights. Original creature colours, materials, geometry and the HUD are unchanged. No new assets, music, browser/Fire TV changes or renderer migration.

The capture fixture adds an offline camera tour and a `--legacy-lighting` comparison flag which restores the previous shipped lighting without changing production configuration. Actual Mac renders were used to tune the change, followed by actual **BC-250 1920×1080 Balanced/GL Compatibility** before/after Pallet Town and Mt. Moon captures, all eight venue previews, and a 14-second empty/intro/entry/attack/victory camera sequence.

- Native camera regression passed at 30/60/120 Hz; maximum measured position step 0.141667 world units and rotation step 0.395648 degrees in the scripted transition test. Long-frame recovery, interrupted cues, Reduced Motion and unchanged fixture state are covered.
- Existing graphics and Poké Ball transfer/recall/damage regression tests passed. Mac headless tests retain the existing unrelated certificate-store warning.
- Native BC-250 self-test passed: **151 models, 235 moves**.
- Separate BC-250 transition/battle benchmark: 2,160 frames, 840 warm-up frames excluded, **1,320 measured samples**. Mean **16.666 ms**, p95 **16.744 ms**, p99 **18.743 ms**, at a 60 fps cap. Render-loop wall time, not GPU timer queries; screenshot capture overhead is excluded. This verifies the repeated fixture, not every species/venue combination or a long household play session.
- Review artifact: `native/camera-review/index.html` with untouched in-engine comparisons, captured camera sequence, benchmark JSON and raw CSV. Large captures are ignored by Git.

Activated native release `/home/wes/.local/share/pokemon-arena/native-releases/20261228-camera-colour`, binary SHA-256 `aa198298f23da8afc71a9e9fcb857a79b8400ebe45b7529ea5888fd6e9d3a26a`. Previous release `20261228-transfers` remains available for rollback. Steam shortcut AppID `3537639305` and running binary verified. Tests and activation were guarded against active matches; a passive loopback display client preserved room **7QWSAR**. Its QR remains ready. Native preferences and saved room session were compared byte-for-byte and preserved. The bridge and cloud server were not restarted.

## Remaining physical checks

- iPhone: native touch targets/scrolling on the new mulligan sheet, repeated reshuffle choice, Active-card moves-first, and foreground/reconnect during bonus draw animations. The actual RN Web app loaded in the computer-use preview, but complete interaction testing was interrupted by concurrent browser use; this is not claimed as an end-to-end UI pass.
- TV: user's display brightness/HDR processing and perceived colour balance from normal seating distance; long-session camera pacing across more species. Captures verify rendered pixels and BC-250 frame times, not the panel's calibration.
