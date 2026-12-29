# Native animation transition repair

Chansey could retain part of its entrance pose after returning to idle, leaving its lower body visibly separated. Starting a fixture directly in idle did not reproduce it; playing the production entrance and then returning to idle did.

The runtime GLTF importer removes constant rest-pose tracks independently for each clip. Chansey's source idle contains 162 transform channels but imports with 102 tracks. Other clips animate properties omitted from idle, and AnimationPlayer retains their last values. The native loader now fills absent skeletal transform tracks with the imported initial pose, for the union of properties animated by the model. Existing keys, animation lengths, meshes, skins and motion timing remain unchanged. This also protects other species with sparse clips.

Validation:

- Local real-renderer entrance-to-idle reproduction: split body before, intact body after.
- Local regression: all 151 species, 1,171 clip-to-idle transitions, zero failures.
- Regression compares every bone's transform at the same idle timestamp after each clip, including the existing idle crossfade.
- The staged Linux binary passed its headless self-test on the BC-250: 151 models and 235 move presentations.
- The capture fixture supports `--entry-idle` to exercise the entrance, return to idle, attack and second idle transition in a rendered sequence.
- BC-250 rendered verification: Chansey remains intact after entrance and return to idle. The 1080p Balanced battle benchmark measured 16.67 ms mean, 16.73 ms p95 and 16.88 ms p99 across 960 measured frames after 480 warm-up frames (60 fps cap, Compatibility renderer).
- Activated after approval for a brief TV interruption. The existing bridge, room session and native settings were preserved; no server restart was needed.

No phone, browser, gameplay, collection, points or database changes are included.
