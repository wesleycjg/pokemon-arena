"""Package local native captures and measurements; does not render/edit images.

Run from the repository root after captures and encode-comparison.swift.
The output stays in ignored native/graphics-review, not the public repository.
"""
from pathlib import Path
import csv
import hashlib
import html
import json
import shutil

root = Path(__file__).resolve().parents[3]
source = root / 'arena/native/.build/graphics'
output = root / 'native/graphics-review'
output.mkdir(parents=True, exist_ok=True)

def copy(relative, name):
    shutil.copy2(source / relative, output / name)

for side, folder in [('before', 'before-locked'), ('after', 'delivery-locked')]:
    for title, frame in [('idle', 30), ('fire', 120), ('water', 300)]:
        copy(f'{folder}/frame-{frame:04}.png', f'{side}-{title}.png')
    copy(f'{folder}/report.json', f'{side}-capture.json')

venues = ['Pallet Town', 'Viridian Forest', 'Mt. Moon', 'Cerulean Cape',
          'Lavender Town', 'Seafoam Islands', 'Cinnabar Island', 'Indigo Plateau']
gallery = ''
for i, name in enumerate(venues):
    filename = f'venue-{i + 1}.jpg'
    copy(f'review-gallery/frame-{30 + 60 * i:04}.jpg', filename)
    gallery += f'<figure><a href="{filename}"><img loading="lazy" src="{filename}" alt="{html.escape(name)} native preview"></a><figcaption>{name}</figcaption></figure>'

iterations = ''
for folder, label in [('before', 'Original render'), ('pass1', 'Pass 1 · materials, geometry and lighting'),
                      ('pass2', 'Pass 2 · restrained surface detail and effects'), ('delivery-locked', 'Final review · animation, fire and pacing refinements')]:
    filename = f'iteration-{folder}.png'
    copy(f'{folder}/frame-0030.png', filename)
    iterations += f'<figure><a href="{filename}"><img loading="lazy" src="{filename}" alt="{label}"></a><figcaption>{label}</figcaption></figure>'

rows = []
datasets = [('Original GL / 60', 'before-benchmark'),
            ('Performance GL / 60', 'delivery-performance-60'),
            ('Balanced GL / 60', 'delivery-balanced-60'),
            ('Cinematic GL / 60', 'delivery-cinematic-60'),
            ('Performance GL / 30', 'delivery-performance-30'),
            ('Cinematic Metal Forward+ / 60', 'delivery-cinematic-metal-60')]
for label, folder in datasets:
    data = json.loads((source / folder / 'report.json').read_text())
    with (source / folder / 'frametimes.csv').open() as file:
        worst = max(float(row['milliseconds']) for row in csv.DictReader(file))
    numbers = [f'{data[key]:.2f}' for key in ['mean_ms', 'p95_ms', 'p99_ms']] + [f'{worst:.2f}']
    rows.append((label, numbers, folder))
    copy(f'{folder}/report.json', folder + '.json')
    copy(f'{folder}/frametimes.csv', folder + '.csv')

table = ''.join('<tr><th scope="row">' + label + '</th>' + ''.join(f'<td>{n}</td>' for n in values) + f'<td><a href="{folder}.csv">CSV</a></td></tr>' for label, values, folder in rows)
page = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arena · Native graphics review</title>
<style>body{margin:0;background:#0b1524;color:#e8f3fa;font:17px/1.55 system-ui,sans-serif}main{max-width:1440px;margin:auto;padding:40px 24px}h1{font-size:clamp(30px,5vw,56px);font-style:italic;line-height:1.1}h2{margin-top:48px;color:#8cdeec}p{max-width:80ch;color:#bfccdb}a{color:#97e5f2}small{color:#becbd7}figure{margin:0}img,video{display:block;width:100%;height:auto;border-radius:4px}figcaption{padding:10px 0;color:#cbdce9}.tag{display:inline-block;padding:7px 14px;border:1px solid #477186;border-radius:22px;font-size:14px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}.compare{position:relative;aspect-ratio:16/9;overflow:hidden;background:#142a3d}.compare img{position:absolute;inset:0}.compare .old{clip-path:inset(0 50% 0 0)}label{display:block;margin-top:12px}input{width:100%;accent-color:#e5ef30}button{padding:10px 20px;background:#173b51;color:white;border:1px solid #4d879e;border-radius:5px;margin:4px;cursor:pointer}table{border-collapse:collapse;width:100%;font-size:15px}td,th{text-align:left;padding:12px;border-bottom:1px solid #304355}.scroll{overflow-x:auto}.note{border-left:3px solid #e2e945;padding:12px 20px;background:#15283b}.labels{display:flex;justify-content:space-between;margin:10px 0}footer{margin-top:48px;color:#a3b5c6}</style>
<main><span class="tag">Actual Godot renders · staged native build</span><h1>A more cinematic Arena.</h1>
<p>Charizard versus Blastoise in Mt. Moon. The comparison uses the same offline fixture, locked camera, 1080p viewport and eight-second attack sequence. These are actual engine captures, not concept images.</p>
<p class="note">Rendered and measured on Apple M3. The Linux/Steam executable is staged locally. BC-250 testing and Vulkan approval are still pending; Compatibility remains the default. Phones, browser/Fire TV, server and household data were not changed.</p>
<h2>Compare the same frame</h2><div><button data-scene="idle">Idle</button><button data-scene="fire">Fire impact</button><button data-scene="water">Twin Cannons</button></div>
<div class="labels"><b>Before</b><b>After · Balanced</b></div><div class="compare"><img id="after" src="after-idle.png" alt="Updated native stadium"><img id="before" class="old" src="before-idle.png" alt="Original native stadium"></div>
<label for="wipe">Move the divider to compare</label><input id="wipe" type="range" min="0" max="100" value="50">
<p><a id="before-link" href="before-idle.png">Open original screenshot</a> · <a id="after-link" href="after-idle.png">Open updated screenshot</a> · <a href="comparison.png">Side-by-side screenshot</a></p>
<h2>The attack sequence</h2><p>Left: original. Right: updated. Both use the locked camera. Fixed-step captures are presented at 30 fps; live frame-time measurements are separate below. The clips are silent.</p>
<video controls muted playsinline preload="metadata" poster="comparison.png" src="before-after.mp4"></video>
<h2>The new camera movement</h2><p>Blended attack poses, restrained impact movement and Blastoise’s cannon animation. Express and Reduced Motion remain available.</p><video controls muted playsinline preload="metadata" poster="after-water.png" src="cinematic-attacks.mp4"></video>
<h2>Eight venue material previews</h2><p>Shared materials and atmosphere now work across the existing venues. Mt. Moon is the first detailed review slice; the other locations still need their own art-direction passes.</p><div class="grid">GALLERY</div>
<h2>Actual render iterations</h2><p>Intermediate captures guided the reduction of excessive surface detail and highlights. The main comparison above is the final camera-locked pair.</p><div class="grid">ITERATIONS</div>
<h2>Measured battle frame times</h2><p>Apple M3 · Godot 4.8 · 1920×1080 · VSync enabled. Each run includes repeated attacks, excludes 480 warm-up frames and measures 1,320 frames without screenshot readback or video encoding. Lower times are better. These are render-loop wall times, not GPU timer queries or BC-250 results.</p>
<div class="scroll"><table><thead><tr><th>Preset / frame cap</th><th>Mean ms</th><th>95th percentile</th><th>99th percentile</th><th>Worst ms</th><th>Raw data</th></tr></thead><tbody>TABLE</tbody></table></div>
<p>60 fps corresponds to 16.67 ms per frame; 30 fps to 33.33 ms. Cold model loads and first-use shader creation are outside these warm measurements. Cinematic GL and the 30 fps cap still need device pacing checks.</p>
<footer>Visual review build. Existing models, card artwork, HUD layout and authoritative match cues are retained. All 151 model imports and 235 move profiles passed the native functional check; this does not mean every species has been visually reviewed.</footer></main>
<script>const wipe=document.querySelector('#wipe'),old=document.querySelector('#before');wipe.oninput=()=>old.style.clipPath=`inset(0 ${100-wipe.value}% 0 0)`;document.querySelectorAll('[data-scene]').forEach(button=>button.onclick=()=>{for(const side of ['before','after']){const path=`${side}-${button.dataset.scene}.png`;document.getElementById(side).src=path;document.getElementById(side+'-link').href=path;}});</script></html>'''
(output / 'index.html').write_text(page.replace('GALLERY', gallery).replace('ITERATIONS', iterations).replace('TABLE', table))

binary = root / 'native/PokemonArena.graphics-slice-d71069e.x86_64'
digest = hashlib.sha256(binary.read_bytes()).hexdigest()
metrics = '\n'.join('| ' + label + ' | ' + ' | '.join(values) + ' |' for label, values, _ in rows)
results = f'''# Native graphics verification

The graphics/animation slice is staged on `feat/couch-arena`, based on `66f3063`. Native captures and frame-time runs used Godot 4.8 stable on Apple M3/macOS. The Linux x86-64 release export succeeded; it has not been run on the unavailable BC-250 or deployed to Steam. No production service was restarted.

## Measured results

| Preset / frame cap | Mean ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
{metrics}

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

SHA-256: `{digest}`

## Outstanding

BC-250 Linux/Steam launch, Compatibility versus Vulkan battle benchmarks, 30/60 fps pacing, cold model/attack loading, long sessions, actual two-phone cue/reconnect flow, TV readability and accessibility checks remain outstanding. Compatibility is still the shipped default. Mt. Moon is ready for visual feedback; dedicated composition/detail passes for the other seven locations follow approval of this style. See `GRAPHICS.md` for commands, renderer boundaries and the full physical-device checklist.
'''
(root / 'arena/native/GRAPHICS_RESULTS.md').write_text(results)
(output / 'README.md').write_text(results)
print(f'REVIEW_PACKAGED {output}')
