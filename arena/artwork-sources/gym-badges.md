# Elemental gym badges

Eight original vector UI icons authored for Arena on 26 December 2026. These use hand-authored SVG geometry, gradients and enamel/metal-style edges; no downloaded artwork, fonts or external image assets are embedded.

| Badge | Gym element | Motif |
| --- | --- | --- |
| Boulder | Rock | Faceted slate with a stone crack |
| Cascade | Water | Turquoise drop and flowing wave |
| Thunder | Electric | Gold starburst and lightning |
| Rainbow | Grass | Six leaves and a flower jewel |
| Soul | Poison | Violet venom with a lime drop |
| Marsh | Psychic | Amethyst eye and orbital ring |
| Volcano | Fire | Layered orange and gold flame |
| Earth | Ground | Amber mountain and geological strata |

Editable source: `gym-badges.cjs`. Browser vectors: `../public/badges/*-v1.svg`. Offline iPhone assets: `../../mobile/assets/badges/*-v1.png` (512 × 512, transparent).

The source is rendered with `@resvg/resvg-js` 2.6.2 from the npm registry, installed separately as an artwork tool. Set `ARENA_BADGE_RENDERER` to its module directory and run `node arena/artwork-sources/gym-badges.cjs` from the repository root. It is not an app dependency and changes no installed iOS runtime.

Unearned badges are dimmed and explicitly labelled. Only server-confirmed challenge wins display the earned badge on results. This artwork does not change gym availability, awards, progression, household data or the economy.
