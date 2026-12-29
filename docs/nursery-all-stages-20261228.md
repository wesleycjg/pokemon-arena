# Nursery pairs and all evolution stages — 28 December 2026

The Nursery now lists owned species with female and male copy counts, a Ready to pair status and a Ready to pair / All Pokémon filter. Counts combine different prints of the same Pokédex species. A ready species selects both parent copies, then shows the exact hatch reward before the existing explicit create/step-sharing confirmation. Missing genders are named. The home entry reports the number of complete species pairs, and the individual parent tiles also show whether a match is owned.

Basic, Stage 1 and Stage 2 Pokémon are now eligible. Parents must still be owned copies of the same species: Charmander and Charmeleon cannot cross-pair. Trainer fossils, Energy and temporary loans remain ineligible. Existing gender identities, active eggs, rewards already fixed at creation, saved steps and hatch receipts are retained. Newly eligible owned copies receive permanent gender metadata lazily, using the separate existing Nursery random source. No database schema change or inventory migration is needed.

Evolved pairs hatch the same species. Existing official shiny prints take priority; missing species use Arena Shiny editions of the female parent's print. The extension adds 74 such editions (145 total), bringing the catalog to 392 prints while retaining all previous IDs. Existing attacks/evolution requirements, the single +10 shiny HP bonus, one active egg, 10,000 new authorised steps and the one-time hatch transaction are unchanged. Arena editions remain outside booster pools. No points, parent cards or packs are spent by this update; no live egg was created or hatched during verification.

## Verification

- 401 local server tests and all 401 tests in the isolated Linux deployment image passed, including coverage of every Pokémon print's same-species/same-stage reward, evolved hatching, retry-safe single grants, preserved parents, existing eggs/copy identities, invalid cross-evolution pairs, profile privacy, progress receipts, inventory/deck rules and unchanged pack randomness.
- 190 mobile logic tests passed; TypeScript and lint passed.
- The real Nursery component passed interaction tests with mocked native hosts: ready/all filters, missing gender, selecting evolved parents across prints, reward inspection, no creation on selection, explicit confirmation and offline disabling. This does not substitute for physical iPhone touch/layout verification.
- Both installed preview runtime fingerprints match: build 3 `f04786bd85b81214ea198c062bc264f102c811d0`, build 4 `e388621163c155240fe0af9bfcdcb504c98c7d62`. Each exported source map matches all 89 staged app modules byte-for-byte, and all 30 expected artwork/font files are bundled.
- BC-250: 145 artwork aliases verified, including 74 new hardlinks to existing scans. No native executable change or restart was needed. Browser artwork uses the existing server alias handler.

## Deployment

Activated at **2026-12-29 08:15:54 UTC**: `/home/wesley/server/pokemon-arena/releases/20261228T-nursery-stages`, image `pokemon-arena:20261228T-nursery-stages`. This is a minimal overlay of the previous room-controls image, retaining the live Nursery/expedition provider configuration, persistent mounts and browser release.

No phones or TVs were connected at activation. Backup `collection-20261229T081551771304Z.sqlite` was verified before the restart. All 27 household tables retained identical row counts and digests (excluding only the routine `pip_last_sync` timestamp), and SQLite integrity passed. Existing eggs and step totals were not reset. The release's `.verification/nursery-activation.json` records the data/configuration checks. The BC-250 was unreachable during final activation; its artwork aliases had already been verified before the pause, and its native executable was not changed.

Public HTTPS verification returned the 392-card catalog, Stage 1 Wartortle Arena Shiny at 110 HP and Stage 2 Blastoise ex Arena Shiny at 340 HP, with valid PNG artwork for both. No household hatch action was used to test deployment.

Published preview OTAs and actual served manifests verified:

- Build 3 update `01a2beed-7083-70fd-af79-83422ce13ab7`, group `a8902c07-9e7f-4a32-a012-17e1ec889ce9`.
- Build 4 update `01a2beee-2956-7ac9-9fc6-71855b68d0ed`, group `cc11f519-f3ff-45f2-8a3c-5d9fa11d1fb8`.

No new installation is required. Use the app's update check and restart to load the new UI. Physical iPhone touch/layout and an evolved shiny battle on the TV remain device follow-up checks. The prior activation delay came from an automatic approval-review usage-limit failure; deployment resumed after the user instructed continuation.
