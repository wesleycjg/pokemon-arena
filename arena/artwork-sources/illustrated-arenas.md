# Illustrated TV artwork

The lightweight browser renderer uses two still backgrounds and cached public Pokémon cutouts. This is a browser presentation feature, not a new gym or change to challenge rules. Other seven gyms remain unavailable. The standalone BC-250 renderer retains its existing scenery.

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
