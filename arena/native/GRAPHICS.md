# Native graphics vertical slice

This is a staged Godot 4.8 native-renderer upgrade, based on `66f3063`. The review scene is Charizard ex versus Blastoise ex in Mt. Moon. It does not change server rules, household data, music, phone controllers, browser/Fire TV rendering or the HUD hierarchy. **BC-250 performance and Steam deployment remain unverified while that machine is unavailable.** GL Compatibility remains the default.

## Implemented presentation

- Shared seeded height/normal maps, world-space triplanar stone/moss/soil/sand/grass/bark/ice/masonry, irregular rock strata, masonry seams and metre-scaled surface detail. Marble has slab joints, warped veins and restrained roughness variation; stone is nonmetallic.
- Original eroded rock meshes with generated LODs, layered Mt. Moon cliffs, a clear central sightline, gabled roofs, branching trunks and curved instanced foliage. The existing eight locations retain their identifiers and rotation behaviour.
- Warm/cool key, fill and rim lighting, environment reflections, soft foot-contact shadows on every preset, restrained glow, filmic tone mapping and per-venue atmosphere. Reflections are reserved for suitable surfaces. No blur is applied to the HUD.
- Flowing water normals and foam, emissive lava fissures, wind on leaves, rear mist ribbons and instanced motes/snow. Reduced Motion freezes venue motion. Cinematic/Forward+ additionally enables local volumetric fog, SSR and contact shadows; the battlefield centre stays outside the local fog volume.
- Leaf backlighting and optional Forward+ subsurface scattering. Only the inspected Charizard wing-membrane surfaces receive subtle backlighting; anonymous materials on the other imports are not guessed to be skin or wings.
- Layered fire/embers/smoke, water/foam, electrical/psychic accents, lit ice/rock fragments and short local impact lights. Recent attacks retain a bounded cache of eight effect roots to avoid repeated Compatibility-driver allocation/release stalls. Hidden roots do not render and are not advanced.
- Idle animation continuity across state updates, blended transitions, bounded attack playback speed inside the existing cue, smaller recoil and continuous camera easing. Charizard and Blastoise clips were inspected in-engine; Blastoise's water attacks use its cannon pose and Twin Cannons has two streams. Other species retain their supplied animation fallbacks, model scales and silhouettes.

The native palettes are limestone/grass (Pallet), moss/bark (Viridian), slate/minerals (Mt. Moon), sandstone/water (Cerulean), masonry/slate (Lavender), ice/snow (Seafoam), basalt/lava (Cinnabar) and granite/brass accents (Indigo). These are shared-material previews across all eight environments. Mt. Moon is the first art-direction review slice; the other locations still need dedicated composition/detail passes after that style is approved.

## Presets and renderer boundary

| Setting | Performance | Balanced | Cinematic |
| --- | --- | --- | --- |
| Shadow maps / reflection probe | Off | On | On |
| Soft contact fallback | On | On | On |
| Detail normals / glow | Off | On | On |
| Effect budget | 45% | 75% | 100% |
| MSAA | 2× | 2× | 4× |
| SSAO | Off | Off | On |
| SSR / local volumetric fog / true contact shadows | Off | Off | Forward+ only |

The existing Low Graphics setting migrates to Performance; new installations use Balanced. The same settings menu adds a 30/60 fps cap and retains Express and Reduced Motion. Presets never silently change the renderer. In Godot 4.8, Compatibility supports SSAO and reflection probes; volumetric fog, SSR, true contact shadows and subsurface scattering require Forward+. See the [4.8 renderer comparison](https://docs.godotengine.org/en/4.8/tutorials/rendering/renderers.html), [Environment](https://docs.godotengine.org/en/4.8/classes/class_environment.html) and [Light3D](https://docs.godotengine.org/en/4.8/classes/class_light3d.html) documentation.

## Reproduce the actual-render comparison

Use Godot 4.8 and the existing prepared local model/card/effect assets. `ARENA_ASSETS` points to `arena/public`. The fixture is synthetic public state with no household information. Its damage value is a presentation-test cue, not a simulation of legal card rules. Captures never open a socket, write settings, spend points or update match state. Audio is disabled in the fixture.

After preparing assets or checking out a clean project, run `godot --headless --path arena/native --editor --import` once before launching a capture. The normal Linux build script already performs this import step. Local font/import sidecars remain ignored but should not be deleted between direct preview runs.

The follow-on model rounding pass and its separate verification are recorded in `MODEL_SMOOTHING.md`. `--original-models` disables only that refinement for a comparison with identical lighting and camera settings.

```sh
ARENA_ASSETS="$PWD/arena/public" godot --path arena/native --audio-driver Dummy -- \
  --capture="$PWD/native/review/locked" --sequence --locked-camera \
  --venue=moon --preset=balanced --frames=480 --stride=2 --format=jpg

ARENA_ASSETS="$PWD/arena/public" godot --path arena/native --audio-driver Dummy -- \
  --capture="$PWD/native/review/cinematic" --sequence \
  --venue=moon --preset=balanced --frames=480 --stride=2 --format=jpg
```

Each capture renders at an actual 1920×1080 viewport with a fixed 1/60-second animation step. Frames are not upscaled. At stride 2, 240 images form an eight-second 30 fps clip: idle, Explosive Vortex, idle, Twin Cannons, idle. The locked camera is identical before/after; the second clip demonstrates production choreography. JPG sequences also retain lossless PNGs at frames 0, 30, 120 and 300. `--gallery --stride=30` provides eight venue previews; `--reduced` exercises the accessibility path. The macOS helper `tools/encode-comparison.swift` joins actual frames without generating or retouching imagery.

The original-render baseline is a separate ignored copy of native files from `66f3063`, with only this capture harness/fixture and its capture entry point added. Keep its original renderer code and settings. Intermediate pass captures are retained locally so surface/lighting and animation/VFX decisions can be traced to actual renders.

## Benchmark separately from recording

```sh
ARENA_ASSETS="$PWD/arena/public" godot --path arena/native --audio-driver Dummy -- \
  --capture="$PWD/native/review/benchmark-balanced" --benchmark \
  --venue=moon --preset=balanced --fps=60 --frames=1800
```

No screenshots, video encoding, asset importing or other GPU tests should run during this measurement. The benchmark uses real render delta, includes repeated attacks and camera movement, excludes 480 warm-up frames, and writes 1,320 frame samples plus a JSON summary. These are render-loop wall times, **not GPU timer queries**. The 30 fps run takes longer in wall time. Cold-start shader/resource creation and model loading are outside the reported warm sample; they need separate device observation. Recorded video cadence is not evidence of live performance.

On the actual BC-250, compare Compatibility against `--rendering-method forward_plus --rendering-driver vulkan`, with the same fixture, resolution, preset and frame cap. Do not change the shipped default until battle frame-time results justify it. A Mac Metal Forward+ result cannot establish Vulkan performance on AMD hardware.

## Verification and remaining device work

Local checks cover all 151 model imports and 235 move profiles; settings migration; idle continuity; camera continuity; cue/state immutability; effect cancellation/reuse; reduced motion; all eight venue rotations; challenge/reconnect handling; clear battle bounds; spherical Poké Ball geometry; existing audio cancellation/mute; and the public-state bridge's privacy boundaries. Native GL captures and a Metal Forward+ preview were rendered on Apple M3. See `GRAPHICS_RESULTS.md` for measured results and the exact staged export status.

Still required on BC-250: Linux/Steam launch and controller menu operation; 1080p Compatibility/Vulkan battle runs in all presets; 30 fps fallback pacing; cold first attacks and model swaps; dense Viridian foliage and Cinnabar effects; long-session cache/memory behaviour; real two-phone matches, reconnects and authoritative cue sequencing; TV colour/HUD readability; Express/Reduced Motion. All 151 imports loading successfully does not replace inspecting every species' animation and thin-surface materials.

Asset provenance is in `CREDITS.md`. New environment geometry, procedural maps and shaders are original application source; existing Pokémon assets and CC0 effect sprites keep their prior provenance. No new music or external environment asset downloads were introduced.
