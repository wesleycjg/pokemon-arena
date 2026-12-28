# Nursery and shiny vitality — 28 December 2026

Delivered on the existing `feat/couch-arena` branch. The worktree already contained separately developed live PiP expedition changes. Those changes were preserved in deployment and mobile bundles, and excluded from the Nursery commit.

## Implemented

- Per-copy female/male Arena attributes for owned Basic Pokémon; matching same-species parents; one active elemental egg per trainer; both parents retained and still playable.
- 10,000 new authorised steps per egg; private progress, pause/resume, fixed reward preview, hatch animation/replay and one-time transactional inventory grant.
- Existing official shiny Basic prints preferred. 71 Arena Shiny fallback editions reuse existing installed scans with a labelled mobile foil finish. These are custom editions, not new official prints; they are absent from booster pools.
- Flat +10 maximum HP on all shiny Pokémon. The bonus survives normal evolution and retreat, never stacks through multiple shiny stages, and does not transfer to another Pokémon. Damage counters remain unchanged. Knockout checks, card inspector and public/private board HP agree.
- Nursery entry on Play and Collection; copy-sex counts in Collection; cached offline viewing; online-only mutations. Existing phone-only, TV, Gym, League, pack and deck functionality retained.
- Additive SQLite migration `007-pokemon-nursery`. No parent consumption, point spending, pack changes or fabricated activity.
- Separate, scoped, authenticated, default-off PiP egg receiver; [integration contract](pip-breeding-v1.md). Live expedition syncing remains enabled and unchanged. Live **egg** activity awaits the PiP sender and end-to-end verification.

## Verification

- Complete server suite: **388/388** on Mac and on the staged Linux Docker image, including all ten practice decks' seeded matches. Linux run: 199.7 seconds; this is test duration, not runtime frame-time data.
- Mobile TypeScript check and **180/180** mobile tests passed.
- Nursery tests cover eligibility, owned copies, separate trainer scope, immutable genders, unchanged pack RNG, one active egg, same/different request retries, stale/conflicting receipts, source-independent absolute totals, consent changes, early/cross-profile hatching, transaction rollback, concurrent hatch requests, SQLite reopen, preserved parent cards, independent next-egg progress and default-off endpoints.
- Live-provider tests use isolated persistent profiles and verify private configuration files, HTTPS proxy authentication, independent provider credentials, scope and no-store responses. No production steps or household rewards were used.
- HP tests cover every original shiny print, normal print stats, shiny-to-normal evolution through two stages, multiple shiny stages, retreat, unchanged damage counters, replacement reset, matching private/public projections, and actual knockout thresholds at the boosted maximum.
- Actual mobile React components were exercised through the Computer Use browser workflow at phone dimensions using `arena/dev/breeding-mock.cjs`: female/male Squirtle selection, exact 70-HP Arena Shiny reward, egg creation, 5,000/10,000 synthetic progress, hatch grant and history. No household profile was used. The in-app browser was unavailable (`native pipe closed before response`); the earlier native Chrome preview supplied the UI checks.
- Both iOS exports retained all 30 expected artwork/font files byte-for-byte and all existing battle/journey screens. No native dependency or installed runtime changes.

## Live delivery

- API image: `pokemon-arena:20261228T-nursery`; staged from the actual live `20261228T-battle-flow-pip-daily` release, with matching environment and persistent mounts.
- Backup: `/home/wesley/server/pokemon-arena/shared/backups/before-nursery-20261228T124904Z/collection.sqlite`.
- Activation verified SQLite integrity, unchanged rows in **22 pre-existing household tables**, previous migration timestamps, the new additive migration, existing live PiP expedition authentication, and the disabled egg receiver. The routine PiP sync timestamp was excluded from row comparisons.
- Browser release unchanged: `browser-releases/20261227T-kanto-expedition`; existing Fire TV performance settings untouched.
- All 71 compatibility artwork aliases installed and verified on the BC-250, without rebuilding or changing its current polished native runtime. BC-250 verified in the lobby before restart and reconnected afterwards with room `WAG6NL` and QR ready.
- Public HTTPS catalog verified at 318 cards; Squirtle normal 60 HP / Arena Shiny 70 HP; new artwork URL returns PNG; live egg enrollment endpoint remains 404.
- EAS `preview`, installed build 3: update `01a2bcb2-eba1-7934-9956-1e745ce92c3d`, group `a31bcd04-1a24-4fef-8955-560eae75cf42`, runtime `f04786bd85b81214ea198c062bc264f102c811d0`.
- EAS `preview`, installed build 4: update `01a2bcb3-d912-7ef8-b58a-d3b008ee3b72`, group `8536bf5b-4111-4131-aa08-a85eac0e4c02`, runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`.
- Expo's actual preview manifests verified against both update IDs and unchanged runtime fingerprints. No reinstall required.

## Remaining device/integration checks

- Physical iPhone: safe areas, touch/long-press parent selection, nested card inspector/hatch reveal, reduced-motion transitions, offline Nursery reopening and receipt recovery after force-quitting during a hatch.
- A real shiny match on BC-250 and Fire TV: artwork readability, inherited HP badges and knockout presentation. Authoritative engine/projection behaviour is covered by automated tests; no new hardware battle benchmark was claimed.
- PiP egg sender: source overlap and multiple-device reconciliation, baseline recovery, paused intervals, fresh baseline for each new egg, authenticated receipts, and a real opted-in 10,000-step hatch. Keep the receiver disabled until these checks pass. Expedition/non-step progress is not silently converted into egg steps.
