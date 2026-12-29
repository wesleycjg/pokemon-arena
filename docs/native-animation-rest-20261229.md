# Native animation transition repair

Chansey could retain part of its entrance pose after returning to idle, leaving its lower body visibly separated. Starting a fixture directly in idle did not reproduce it; playing the production entrance and then returning to idle did.

The runtime GLTF importer removes constant rest-pose tracks independently for each clip. Chansey's source idle contains 162 transform channels but imports with 102 tracks. Other clips animate properties omitted from idle, and AnimationPlayer retains their last values. The native loader now fills absent skeletal transform tracks with the imported initial pose, for the union of properties animated by the model. Existing keys, animation lengths, meshes, skins and motion timing remain unchanged. This also protects other species with sparse clips.

Validation:

- Local real-renderer entrance-to-idle reproduction: split body before, intact body after.
- Local regression: all 151 species, 1,171 clip-to-idle transitions, zero failures.
- Regression compares every bone's transform at the same idle timestamp after each clip, including the existing idle crossfade.
- The staged Linux binary passed its headless self-test on the BC-250: 151 models and 235 move presentations.
- The capture fixture supports `--entry-idle` to exercise the entrance, return to idle, attack and second idle transition in a rendered sequence.
- Final Linux rendered verification and activation are pending an idle TV or permission to interrupt it. The update is staged separately; the active room remains untouched.

No phone, browser, gameplay, collection, points or database changes are included.
