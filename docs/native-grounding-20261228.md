# Native floor placement and active-trainer camera — 28 December 2026

The native stadium now accounts for animated model movement instead of pinning only the first sampled pose to the court. Dewgong's swims and Gastly/Haunter's hover cycles no longer pass through the floor in the verified sequences. The camera gently favours the active trainer and eases across turn handoffs; both fighters remain in view. Reduced Motion retains its fixed camera.

Changes are limited to the native presentation. Canonical size rules, original GLBs, animation clips, server state, household data, browser/Fire TV rendering and phone gameplay are unchanged. A deterministic idle reference replaces phase-dependent first-frame calibration. The original size calculation now receives that repeatable reference pose.

Implementation:

- Offline GPU measurements of the existing 151 imports, covering the idle, attack, fallback attack, entrance and faint clips; Blastoise's two water attack variants are included. Existing asset SHA-256 provenance is recorded in `arena/native/grounding_sources.json`.
- 65 samples per clip, plus 257-sample overrides for six swimming/hovering species. Interpolation includes conservative curvature padding for fast poses. The assigned animation remains tracked after a non-looping clip ends.
- Short crossfades also use CPU skin support from the original vertices and bind poses, because blending skeleton rotations can dip below either separate animation envelope. Shared bone transforms are cached per evaluation; ordinary playback uses the inexpensive measured curves. There is no runtime mesh baking or GPU readback.
- Surplus clearance is held through the blend and released gradually. Original upward movement remains visible. Hovering species retain an intentional gap above the floor.

Verification:

- All 151 profiles and source hashes checked; finite bounds, valid reference sizes and complete sample arrays.
- Real Compatibility-renderer pose/cue checks on the Mac: Dewgong, Gastly, Haunter, Seel, Charizard, Blastoise and Charmeleon; 97 idle samples each, plus entrance/attack/knockout and return-to-idle in Standard, Express and Reduced Motion. All visible checks passed. Hidden wind-up and recalled poses are excluded from visible-cue clearance assertions.
- CPU skin support compared with the GPU-skinned Dewgong/Gastly meshes at five poses. Maximum difference was 0.0168 world units with existing mesh refinement; the clearance covers that difference.
- Native camera, transfers and graphics regressions passed: continuous turn handoff, interrupted cues, fixed Reduced Motion camera, entry/return timing, contact shadows, preset migration and immutable game snapshots.
- BC-250 release self-test passed: 151 models, 235 move profiles. Actual 1920×1080 Balanced/GL Compatibility captures were inspected; before/after uses identical Dewgong/Gastly poses and a fixed camera. A separate eight-second turn-handoff capture checks the production camera.
- Device benchmark and activation details are recorded below after verification. Captured frame sequences are not used to infer performance.

Review artifact: `native/grounding-review/index.html` contains actual BC-250 screenshots, silent clips and raw reports. These larger local artifacts are intentionally not committed.

Physical TV follow-up: subjective turn-camera preference and a full human-controlled match, especially unusual species/animation combinations and Cinematic/Vulkan settings. The measured performance applies to Balanced Compatibility at 1080p, not every renderer, venue or setting. No claim of a physical iPhone test is made for the separate inspector fix; its native presentation check remains on-device follow-up.

Device evidence and delivery state:

- Actual BC-250, Balanced GL Compatibility, 1920×1080: mean **16.6663 ms**, p95 **16.756 ms**, p99 **18.569 ms**. 1,320 measured render-loop frames after 840 warm-up frames; populated/empty, intro, entrance, attack and victory phases. This supports 60 fps for this tested sequence.
- Candidate `/home/wes/.local/share/pokemon-arena/native-releases/20261228-grounding`; executable SHA-256 `b8387dddd8488814ee8fc68e80bb2ea0ead11a8ab6dad91687e9cdfb37424a19`.
- The first device verification finished and restored the existing display. A new household match then started. The guard refused the additional Dewgong/Gastly-specific benchmark, so activation was deliberately deferred; the running release remains `20261228-camera-colour` at the time of this record.
- The bounded user service `pokemon-arena-native-grounding-update.service` was confirmed running independently of SSH at 16:42 UTC, PID 13763 (maximum runtime 2 hours 5 minutes). It polls for a safe gap for approximately two hours, aborts captures if play resumes, verifies the targeted benchmark, and activates through the existing guarded/rollback-capable Steam launcher. It stops if another release has replaced the expected previous version. It does not restart the bridge/cloud server or reset the room.
- Live delivery status: `verification/deployment-status.txt`; worker log: `verification/deploy-worker.log`; final activation evidence (when completed): `manifest.json`. The exact worker, benchmark and activation scripts are saved alongside those logs. If the worker expires, the candidate remains staged rather than forcing an interruption.
- The existing room and native preferences were retained throughout the completed device captures. The activation script additionally checks both after switching releases.
