# Scarlet & Violet—151

Card definitions are pinned from the Pokémon TCG Developers data project:
https://github.com/PokemonTCG/pokemon-tcg-data (MIT), downloaded 23 December 2026.
`cards.json` contains all 207 Scarlet & Violet—151 prints, eight Scarlet &
Violet Basic Energy cards, and 32 Paldean Fates shiny Kanto prints.
All 151 original species are represented. Different prints retain their own
art and printed rules; the four-copy deck limit groups them by card name.

Transparent 600×825 PNG card art is served locally after downloading from
TCGdex: https://tcgdex.dev/assets. Basic Energy images use the Pokémon TCG API's
large PNGs because TCGdex has no images for those eight prints. Pokémon names,
card text and illustrations belong to their respective owners.

The game rules are implemented against these printed definitions. New artwork
is never substituted for a Classic card while retaining its old statistics.
The existing RyuuPlay engine supplies turn sequencing, prompts and card zones.
