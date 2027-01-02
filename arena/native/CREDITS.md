# Native stadium assets

The Cinnabar eruption and Explosive Vortex revision adds original crater/spillway geometry, flowing lava and cooled banks, pooled ballistic magma, smoke/vent shaders, open helical fire ribbons and impact waves. These are application-authored under the project's MIT licence. The existing Kenney CC0 flame/star sprites and generated noise maps are reused. No new downloads, music or Pokémon model replacements are included.

The native renderer and choreography code are part of this repository's MIT-licensed application. Godot 4.8 is MIT licensed: [Godot licence](https://godotengine.org/license/). The Linux export contains the Godot runtime; it does not launch a browser.

Downloaded assets are prepared by `arena/prepare-native-assets.py` and remain outside Git in `arena/native/assets/`.

| Asset | Author / source | Licence |
| --- | --- | --- |
| Fire, smoke, spark, ring and star particle sprites | [Kenney Particle Pack](https://kenney.nl/assets/particle-pack), downloaded from the [space-shooter-3d mirror](https://github.com/nealholt/space-shooter-3d/tree/main/Assets/Textures/kenney_particle-pack) | CC0 |
| Card movement and slash sounds | [Kenney RPG sounds](https://opengameart.org/content/50-rpg-sound-effects) | CC0 |
| Water splash | [rubberduck, 40 water/splash/slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | CC0 |
| Rocks, glass, air and impact | [rubberduck, 100 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | CC0 |
| Magic and electrical sounds | [JaggedStone, Magic Spell SFX](https://opengameart.org/content/magic-spell-sfx) | CC0 |
| Fire sound (trimmed and faded) | [PagDev, Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop) | CC0 |
| Lobby, battle and victory music | [Juhani Junkala, 5 Chiptunes (Action)](https://opengameart.org/content/5-chiptunes-action), Title Screen / Levels 1, 2, 3 / Ending | CC0 |

The music is existing licensed original chiptune music; it is not an official Pokémon soundtrack. Audio is converted to Ogg Vorbis for the game. Independent music/effects volume controls are saved on the host.

The eight Kanto-inspired arena backdrops are procedural geometry and shaders authored for this application, with no extracted map assets. Their locations follow [Kanto's towns and landmarks](https://bulbapedia.bulbagarden.net/wiki/Kanto). Marble, water, clouds, crystals and ambient motion are rendered locally by Godot.

The native graphics vertical slice adds original seeded rock meshes/LODs, curved instanced leaves, gabled buildings, triplanar surface shaders, marble joints, water/lava normals, atmospheric ribbons and elemental stream shaders. Their source is included under the application's MIT licence. Shared height and normal maps are generated locally using Godot's bundled FastNoiseLite with a fixed seed; no new external environment textures, models or music are downloaded. Existing Kenney CC0 sprites listed above remain in use. Pokémon meshes and colour maps retain their existing provenance and are not relicensed by these rendering changes. See `GRAPHICS.md` for the staged-build and device-test boundaries.

Damaging attacks use separate, short nonverbal hurt recordings, including knockouts. Entrance names are never used for damage. `arena/prepare-hit-reactions.py` trims, pitch-edits, fades and normalises the existing recordings into six variants, chosen by the defender's canonical height with alternating takes. Sources:

- [Ogrebane, Monster Sound Effects Pack](https://opengameart.org/content/monster-sound-effects-pack), CC0: monster-2, 3, 4, 5 and 7 recordings.
- [Iwan ‘qubodup’ Gabovitch, Squeaky Rat](https://opengameart.org/content/squeaky-rat), CC0: the pain recording, derived from Zabuhailo's CC0 sample as credited on that page.

These are edited creature sound effects, not official Pokémon pain recordings. Prevented damage stays silent. Cancellation, effect-volume mute and music ducking apply to both voice players.

Species-specific entrance and active evolution voices use [Galladito/RojoY’s HQ Pokémon Anime Cries pack](https://forums.pokemmo.com/index.php?/topic/86447-hq-pokemon-anime-cries-gen-1-5/), [RealCries.zip](https://www.mediafire.com/file/bwtoaxbvt2fnage/RealCries.zip/file). `arena/prepare-pokemon-cries.py` verifies the archive SHA-256, reads only its numbered Kanto WAV entries, normalises their levels and converts them to Ogg Vorbis without changing pitch. It creates an explicit species-to-ID index from `arena/kanto.json`. The 151 clips stay outside Git and are bundled in the personal offline build. These are anime character vocalisations, including names and characteristic roars; they are not the main-series electronic game cries. The Pokémon recordings remain the property of their respective rights holders and are not covered by this application's MIT licence or the CC0 effects licences above. The music briefly lowers while a character speaks.

Pokémon model/card sources and ownership are documented in `ARENA.md`. The card back comes from the [official TCG site](https://tcg.pokemon.com/assets/img/global/tcg-card-back-2x.jpg). Canonical heights are derived from the [PokeAPI Pokémon CSV](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/pokemon.csv), whose height values are decimetres. The visual scale is 2.8 world units per metre, with minimum 0.4 and maximum 4.8 units, and a width/depth cap of 6.8 units for exceptionally large models.

Steam's collage artwork was supplied by Wesley as `Khuze7t.png`; it is used unchanged for the personal Steam installation. The original generated stadium concept images are retained as visual references for the marble floor and lighting, not as Pokémon artwork. This remains an unofficial personal fan project.

Interface typography uses **Bai Jamjuree** by Cadson Demak, distributed under the SIL Open Font License (see `assets/fonts/OFL.txt`). Regular body text, bold italic headings and semibold italic subheadings are bundled locally. The navy/cyan/yellow palette and clipped-corner panels are inspired by the Nintendo Pokémon Legends: Z-A page and Wesley's visual reference; the UI is implemented for Arena.

The menu rotates through Level 2, Level 3 and Title Screen, playing each once with short fades. Battle and victory music keep their separate tracks; the playlist resumes with its next track when returning to the lobby.

The 28 December native polish adds original continuous terrain meshes, layered procedural clouds, wind-driven grass clumps, scenery dressing, light-shaft approximations, court inlay shaders and bounded celebration/evolution effects. These are application-authored geometry/shaders under the application's MIT licence; existing licensed sprites remain unchanged. No external scenery assets or new music were acquired. The Trainer artwork index contains only public catalog metadata for the existing local scans. Ekans and Arbok have explicit coiled/upright presentation heights (0.65 m and 1.5 m) so listed body length does not inflate their idle poses; the canonical Pokédex/voice data remains unchanged.

The town architecture revision replaces the shared primitive house with original procedural cottages and laboratories: rounded/chamfered plaster walls, overlapping curved roof tiles with a continuous underlay, recessed windows, shutters, covered porches, attic windows, masonry plinths, grounded steps and planted gardens. The geometry and low-contrast painted-surface shader are authored for Arena under the application's MIT licence. Shapes are merged by material and cached by palette for repeat visits. No extracted Nintendo buildings, external textures, models or music were used in this revision.

The native world revision adds original cached broadleaf, willow and cedar geometry with branching trunks, solid foliage crowns, curved leaf surfaces, wind shaders and generated LODs. Original trails, flower borders, a curved footbridge, a tiered memorial tower, an eroded volcanic crater, smoke and waterfall shaders extend the scenery. Towns use cottage, garden/sunroom, coastal veranda, timber townhouse and research-dome variants. Roof gables follow the curved roof underside and ridge caps overlap the apex. These meshes and shaders are application-authored under the project's MIT licence; no external building/tree assets, extracted Nintendo scenery, textures or new music were used.
