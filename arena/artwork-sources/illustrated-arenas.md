# Illustrated TV artwork

The lightweight battle renderer uses two still backgrounds and cached public Pokémon cutouts. A separate artwork gallery previews all eight Kanto gyms. These are browser presentation features, not new gyms or changes to challenge rules. Other seven gym challenges remain unavailable. The standalone BC-250 renderer retains its existing scenery.

## Local backgrounds

- `arena/public/scenes/pewter-gym-v1.jpg` — generated using the built-in image tool; PNG master remains in the user's generated-images folder. JPEG encoding for delivery, 1672 × 941, approximately 541 KB.
- `arena/public/scenes/kanto-field-v1.jpg` — same generation/encoding workflow, 1672 × 941, approximately 547 KB.
- Build copies both into `/dist/scenes/` alongside the matching TV client and stylesheet. Only the selected background is loaded. No animated background, model download or WebGL renderer runs in Illustrated mode.

### Pewter prompt

Use case: stylized-concept. Asset type: finished background image for a Pokémon living-room battle game, no interface. Generate one wide 16:9 landscape illustration of the INTERIOR of Brock's Pewter City Gym, a beautiful pre-rendered 3D-looking environment for a lightweight game. Low camera across an open arena floor; two spacious empty battle areas around 30% and 70% of image width, on same horizontal ground line around 64% image height. Polished warm grey stone and dark marble floor with subtle pale-gold luminous battle markings, surrounding rugged slate boulders, stratified rock walls, high stone arches, warm overhead shafts of light, earthy amber accents and cool teal shadows. A discreet faceted Boulder Badge emblem carved into far wall at center. Premium stylized game-environment render, convincing depth and lighting, crisp materials, restrained detail, inviting and dramatic. Keep the middle foreground clear for separately composited Pokémon and leave upper corners relatively quiet for text overlays. No Pokémon, no trainers, no people, no text, no UI, no foreground pillars, no watermarks. Entire background must be finished scenery, no transparency.

### Kanto prompt

Use case: stylized-concept. Asset type: finished wide 16:9 background illustration for a lightweight Pokémon battle game. A sunlit Kanto countryside arena, rendered with the depth and materials of a polished stylized 3D game: broad circular pale stone battle court with subtle marble veins and thin warm luminous lines, two empty battle circles at 23% and 77% of image width on a common ground line 63% down the image. Beyond the court: lush grass, layered leafy trees, distant gentle blue mountains and glimpses of red-roofed small-town buildings. Beautiful soft daylight, teal and green foliage, ivory stone, warm gold detail, calm welcoming atmosphere. Camera low looking across the court, symmetrical uncluttered stage composition with strong depth. Keep both battle circles and middle foreground empty for separately overlaid Pokémon, and upper corners quiet for interface text. No Pokémon, no trainers, no people, no lettering, no UI, no foreground obstructions, no watermarks. Finished environment only, no transparency.

## Brock portrait

The character-generation attempt did not produce an asset. The game instead uses the existing official Pokémon: Let's Go Brock artwork, downloaded unchanged from the official site:

- Source: https://pokemonletsgo.pokemon.com/assets/img/kanto-region/pewter-city-char-brock_2x.png
- Context: https://bulbapedia.bulbagarden.net/wiki/File:Lets_Go_Pikachu_Eevee_Brock.png
- Local installation: `arena/public/art/brock-leader-lgpe.png` / household shared art directory. 400 × 1020 transparent PNG, approximately 70 KB. Not included in the source repository, like the existing Pokémon artwork.
- This remains Pokémon artwork, not an original or openly licensed asset. No ownership or redistribution license is asserted. The game's existing asset attribution applies.

To install the portrait alongside existing art, run `node arena/fetch-leader-art.cjs`; the game serves it locally and does not request the source website during play.

## Complete gym artwork gallery

Seven additional backgrounds were generated with the built-in image tool, using the Pewter background as a perspective/material reference. The exact successful prompts and original PNG paths are in [kanto-gym-prompts.json](kanto-gym-prompts.json). Delivery JPEGs are 1672 × 941, approximately 0.5–0.8 MB each:

| Leader | Local background | Direction |
| --- | --- | --- |
| Misty | `arena/public/scenes/cerulean-gym-v1.jpg` | Turquoise pools and waterfalls |
| Lt. Surge | `arena/public/scenes/vermilion-gym-v1.jpg` | Turbines and golden electrical coils |
| Erika | `arena/public/scenes/celadon-gym-v1.jpg` | Glasshouse, bamboo and blossoms |
| Koga | `arena/public/scenes/fuchsia-gym-v1.jpg` | Violet dojo and moss garden |
| Sabrina | `arena/public/scenes/saffron-gym-v1.jpg` | Mirrored psychic hall and floating geometry |
| Blaine | `arena/public/scenes/cinnabar-gym-v1.jpg` | Volcanic research cavern and obsidian court |
| Giovanni | `arena/public/scenes/viridian-gym-v1.jpg` | Layered stone, marble and amber light |

A new Misty character-generation request was rejected, so all eight matching portraits use existing official Pokémon: Let's Go artwork, unchanged. They are sourced portraits, not newly generated character art. [leader-portraits.json](leader-portraits.json) records each source URL, context page, dimensions, size and SHA-256. Brock, Misty, Lt. Surge and Erika come from the official Pokémon Let's Go site; Koga, Sabrina, Blaine and Giovanni are official artwork hosted by Poképédia. The same Pokémon attribution and local-asset policy applies; these PNGs are not committed to the repository. The fetch command above installs all eight and checks their hashes before replacement.

Open **TV Display → Explore gym artwork**, or `/dist/gyms.html` without starting a TV room. Left/right cycles the gyms; up/down or Tab moves between controls; Back closes the preview and restores focus. The standalone gallery has no match connection, profile API, audio or 3D renderer. Only the selected background and portrait load. Actual battles continue to use Pewter for Brock and Kanto Field for ordinary illustrated play; the gallery does not unlock the other gyms or change an opponent. Build-time dependency guards enforce the lightweight standalone path.

The gallery uses the existing Bai Jamjuree fonts, italic headings, remote focus styling and static artwork. Physical Fire TV layout, selection and loading checks remain necessary; automated DOM fixtures do not replace a browser/device playtest.
