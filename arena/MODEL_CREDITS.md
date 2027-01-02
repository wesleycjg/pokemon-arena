# Stadium assets

The stadium geometry, lighting, effects and application code are part of this fork. Three.js is MIT licensed; the generated bundle retains its notices.

The locally downloaded animated Pokémon models are the Pokémon Stadium GLB files hosted by [Nostalgia64](https://www.nostalgia64.com/assets/pokemon-stadium/models/pokemon/). `fetch-models.cjs` records their download path using the national Pokédex IDs in `kanto.json`. Special source spellings are Nidoran female, Nidoran male and Farfetch-d. All 151 are cached locally for this personal installation, and are excluded from Git. Their original Pokémon artwork/model rights remain with Nintendo, Creatures, GAME FREAK and their respective owners; the repository's MIT code licence does not license those assets.

Portraits and the factual species index come from [PokeAPI](https://pokeapi.co/) and [PokeAPI/sprites](https://github.com/PokeAPI/sprites). Classic card scans use RyuuPlay's configured scan host. Mew uses the [Wizards Black Star Promo 9 scan](https://images.pokemontcg.io/basep/9_hires.png). Downloaded scans and portraits are excluded from Git.

The 151-species card library uses one implemented card per species, preferring Base, then Jungle, then Fossil. Ditto uses the implemented FireRed & LeafGreen card (RG), because the upstream Fossil Ditto is explicitly unfinished. Mew uses Promo 9; its Psywave and Devolution Beam rules are implemented and tested in `mew.cjs`. This is a personal mixed-era format, not a claim of current tournament legality.
