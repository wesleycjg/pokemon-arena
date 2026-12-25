# Native Pokémon model smoothing

Follow-on to the graphics slice at `d71069e`, on `feat/couch-arena`. This is a staged Linux/Steam change, rendered and measured locally on Apple M3 with Godot 4.8 Compatibility. It has **not** been installed or benchmarked on the unavailable BC-250. Phone, browser/Fire TV, server, database, music and household data are unchanged.

## Result and limits

The supplied Pokémon Stadium models are genuinely low polygon: Charizard has 592 triangles and Blastoise 482. Filtering alone cannot round their silhouettes. `model_smoothing.gd` adds conservative curved subdivision and joins compatible surface normals at render time. Actual before/after frames show modest rounding, particularly Blastoise's head and shell. This does not add modern texture detail or replace the original character art. Sharp features, open sheets, separate material borders and articulated joint boundaries deliberately retain their source shape. The result still has the character of the original models.

| Native preset | Model treatment |
| --- | --- |
| Performance | Original geometry |
| Balanced | One refinement pass |
| Cinematic | Two refinement passes |

Geodude, Graveler, Golem, Onix and Porygon retain their intentional facets in every preset. Mesh variants are cached with the existing bounded model cache. Switching quality swaps meshes without replacing the animation player or skeleton. `--original-models` disables refinement for like-for-like comparisons.

Original vertices, UVs, bone indices, bone weights, material surfaces and bounds are retained. New vertices follow the same rigid skin influences, with bounded tangent-plane displacement. Open edges, hard creases, mixed-joint triangles, unsupported custom layouts and morph targets use a conservative fallback. No new character assets were downloaded. Existing asset rights/provenance remain in [MODEL_CREDITS.md](../MODEL_CREDITS.md); original application code does not relicense those assets.

The wider visual check also reproduced a pre-existing Pikachu animation warning with refinement disabled. Two hidden helper bones had fully collapsed rest transforms and zero-scale animation keys. Imported copies now use an effectively invisible, invertible scale; visible keys, clip timing and the source GLBs are untouched. Pikachu's hidden/visible attack extras were checked in an actual four-second `attack_8` render with no engine errors.

## Verified

- `test_model_smoothing.gd`: **151 models, 1,920 material surfaces, zero failures**. Checks original vertex/UV/skin preservation, finite normals, bounds, valid indices, bounded triangle growth, retained materials/animations, invertible rest/scale keys and restoration of original geometry. 146 species are eligible for refinement; this is not a claim of visually reviewing all 151.
- `test_graphics.gd`: presets, idle continuity, camera continuity, authoritative state/timing, effect reuse and Reduced Motion passed.
- Native self-test: all 151 model imports and 235 move profiles; entrance, sizing and menu ready.
- Actual 1080p renders inspected for Charizard, Blastoise, Pikachu, Bulbasaur, Chansey, Lapras, Eevee, Gengar, Onix and Porygon. Charizard/Blastoise fire and water attacks also inspected. Fixed-step recordings are presentation evidence, not frame-rate measurements.
- Linux release export succeeded; output is an ELF x86-64 executable. No live service restarted.

## Measured battle frame times

Apple M3/macOS, Godot 4.8, GL Compatibility, 1920×1080, VSync and 60 fps cap. Same Charizard/Blastoise Mt. Moon attack loop; 480 warm-up frames and 1,320 measured frames per run, without image readback or concurrent GPU tests.

| Run | Mean ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
| Balanced, original meshes | 16.69 | 17.41 | 19.18 | 27.87 |
| Balanced, rounded meshes | 16.69 | 17.36 | 18.24 | 28.21 |
| Cinematic, rounded meshes | 17.04 | 17.68 | 28.24 | 28.60 |

Balanced was approximately 60 fps on this Mac. Cinematic also changes lighting/antialiasing budgets, so its row does not isolate subdivision cost. These are render-loop wall times, not GPU timer queries or BC-250 results. Warm-loop results exclude first model loads and shader compilation. The helper-bone correction runs at import and does not affect the Charizard/Blastoise measurement sequence.

## Local review and staged export

`native/model-smoothing-review/` contains `comparison.png`, `before-after.mp4`, the original PNGs, additional species previews and raw JSON/CSV reports. The eight-second silent clip places original models on the left and Balanced refinement on the right, with identical lighting, locked camera, viewport and sequence. Frames are actual engine output; the comparison only joins them and labels the still outside the viewport. Its fixed 30 fps playback is not a live performance claim.

Current export: `native/PokemonArena.x86_64`.

SHA-256: `366aa71adc591b1084b66da1d612ef5751577b004955c941c575093d405e6b78`

The earlier graphics-slice binary is archived as `native/PokemonArena.graphics-slice-d71069e.x86_64`; its separate results remain in `GRAPHICS_RESULTS.md`.

## Reproduce

Prepare existing local assets and import the project as described in `GRAPHICS.md`. Run with Godot 4.8:

```sh
ARENA_ASSETS="$PWD/arena/public" godot --headless --path arena/native --script res://test_model_smoothing.gd
ARENA_ASSETS="$PWD/arena/public" godot --headless --path arena/native --script res://test_graphics.gd

ARENA_ASSETS="$PWD/arena/public" godot --path arena/native --audio-driver Dummy -- \
  --capture="$PWD/native/review/original-models" --sequence --locked-camera \
  --preset=balanced --original-models --frames=480 --stride=2 --format=jpg
ARENA_ASSETS="$PWD/arena/public" godot --path arena/native --audio-driver Dummy -- \
  --capture="$PWD/native/review/rounded-models" --sequence --locked-camera \
  --preset=balanced --frames=480 --stride=2 --format=jpg
```

Use `tools/encode-comparison.swift` to join the two sequences. Benchmark separately with `--benchmark --frames=1800`, without `--locked-camera` or recording. Capture mode is isolated before resource loading and cannot connect to the live bridge even if initialization fails.

## Still needs physical testing

BC-250 Linux/Steam launch; Compatibility/Vulkan battle measurements before any default renderer change; 1080p 30/60 fps pacing; cold model loads and preset changes; long sessions; all-species animation inspection; real phone-to-TV cue/reconnect checks. Compatibility remains the default. The existing Express/Reduced Motion paths and Fire TV performance settings are preserved.
