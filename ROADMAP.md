# Pokémon Arena development roadmap

Quick Battle remains available throughout. Each phase must be tested and deliverable before the next starts. Live profiles, collections, packs, decks and PiP rewards are preserved. Production room resets require approval.

## Phase 1 — Kanto Gym Challenge

**First deliverable: Boulder Badge Challenge, implemented, verified and live on the household server, browser TV and both iPhone preview runtimes.**

- Phone progression trail lists eight gyms, with Boulder open and seven clearly marked as future content. Trophy cabinet shows earned badges separately from cards and rewards. Elite Four is an explicitly unavailable future destination.
- Select Boulder from Play → Gyms & trophy cabinet after joining a TV room. Choose an owned, legal deck and start from the phone. Brock uses the existing Boulder Brawlers deck; Mt. Moon overrides scenery until returning to Quick Battle.
- Rematch and lobby restarts retain Brock, his deck and backdrop. Switching to Quick Battle restores rotating practice decks and the display's scenery preference. A second human's seat cannot be replaced by a gym opponent.
- Server match completion, never a client-supplied winner, records a result and awards the badge transactionally. One badge per trainer; repeat wins retain its original date. Loss, draw and either player's concession give no badge. Disconnects do not imply defeat.
- Additive migration `001-kanto-gyms` adds `arena_migrations`, `gym_results` and `trainer_badges`. No existing table or economy changes. Results contain IDs, outcomes and timestamps, not private hands, deck order or prompts.
- Later Phase 1 content can open the remaining themed gyms, then the Elite Four. They cannot be entered or awarded by guessing IDs now.

Acceptance coverage: old database migration and reopening; duplicate selections/moves/results; repeated wins; rollback after simulated write failure; win/loss/draw/concession; phone/TV reconnect; fixed challenge rematches; complete legal-move battles; ten-deck practice regression; owned-deck enforcement; two-human play; public TV privacy; offline cabinet snapshots; older-server compatibility; unchanged mobile native fingerprints and Fire TV rendering settings.

Physical checks still required: iPhone map/cabinet layout and tapping through selection, opening hand and result; two real phones switching between gym and Quick Battle; badge visible after app restart/offline browsing; Silk on the first-generation Fire Stick at Mt. Moon, with final-result text readable and effects smooth; native Steam display on BC-250. Browser automation inventory currently reports a closed native pipe, so protocol tests and successful exports do not constitute a visual device check.

Activation completed with approval: a fresh verified SQLite backup preceded the room-clearing restart, the matching browser bundle is active, and both compatible iPhone OTAs are published and delivery-verified. Retain the old image and browser symlink for rollback; leave additive tables and earned badges intact on rollback. BC-250 native package rollout is separate and must not clear a game.

## Phase 2 — Pokédex and collection

Track all 151 species separately from prints, artwork and rarities. Add trainer wishlists and shared family progress. Produce a reviewable duplicate-exchange design before implementing any spending, conversion rates or rewards. Do not change the current pack economy or PiP rewards without review.

## Phase 3 — Intelligent deck builder

Build legal decks around selected favourites using owned cards. Explain evolution chains, Energy choices, gaps and swaps. Isolated test decks may use temporary loans; server boundaries must prevent loans entering inventory, packs, points or permanent decks.

## Phase 4 — Living Room League

Optional best-of-three series, persistent head-to-head records, winning-deck statistics and shared TV celebrations. Keep one-off Quick Battle intact and define concession/draw/reconnect rules before recording series outcomes.

## Phase 5 — Opponents and coaching

Selectable difficulty, Energy planning, tactical retreats and deck-specific strategies. Beginner coaching uses only the requesting player's visible state and legal actions, never hidden opponent cards or future random outcomes.

## Phase 6 — Match insights

Authoritative, privacy-safe match events for damage, prizes, decisive plays and biggest hits. One useful deck recommendation and a short TV highlight reel, with retention and private-card boundaries tested before enabling capture.

## Phase 7 — Cinematic presentation

Trainer introductions, attack/evolution camera cuts, knockouts, podiums and optional phone haptics. Express/reduced-motion controls, bounded animation queues and first-generation Fire TV compatibility remain required. Any added audio uses the Sound workflow and only authorized existing recordings.
