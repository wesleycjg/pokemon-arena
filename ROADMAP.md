# Pokémon Arena development roadmap

Quick Battle remains available throughout. Each phase must be tested and deliverable before the next starts. Live profiles, collections, packs, decks and PiP rewards are preserved. The user authorizes restarting after each completed phase while Arena is not in use (24 December 2026). Preserve household data with verified backups; recheck before interrupting play if usage resumes.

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

**Implemented, verified and live on Linux and both iPhone preview runtimes.** The user approved moving into Phase 2 while the BC-250 is unavailable. Its Phase 1 installation and physical tests remain pending.

- Collection now has Pokédex, Cards and Family views. The Pokédex groups all 247 supported prints into 151 Pokémon species (217 Pokémon prints plus Trainer/Energy prints), counts a species only once across alternate artwork, ex and shiny versions, and keeps print, rare and shiny totals separate. Rare/shiny totals overlap by design.
- Search by name or zero-padded Pokédex number; browse owned/missing species, owned/all/rare/shiny prints, or wishlist filters. Species details list their variants and individual ownership. Full card inspection and the existing deck-builder navigation remain available.
- Wish for any version of a species or a particular print. Wishes remain marked after collection until explicitly removed. Each trainer's wishlist is private. Offline edits use the existing durable account-scoped journal and sync on reconnect, with request receipts preventing duplicate/lost-ack replay. Distinct targets merge; a newly accepted change to the same target wins. Blocked changes stay visible for review.
- Family progress shares only names, species discovery IDs and aggregate print/rarity counts. The union counts shared species once. Other trainers' exact inventories, wishes, decks, points and receipts stay private; family discoveries confer no ownership. A dated cached snapshot remains available offline after one connected launch.
- Additive migration `002-pokedex-wishlist` creates `profile_wishlist` and `wishlist_requests`. All original tables and existing badges remain intact. No pack, point, reward or ownership writes are part of this phase.
- [Duplicate-exchange proposal](DUPLICATE_EXCHANGE.md) is design only: voluntary one-for-one spare-copy swaps, two confirmations, protected deck copies and transactional conservation. It requires review before any trading endpoint or ownership change is implemented.

Validation passes 288 Arena tests locally and in the isolated staged Linux image, plus 113 mobile tests, TypeScript, Expo lint and both installed iOS exports. Verification includes isolated-profile migration/restart, all-species/variant counting, wishlist retries and rollback, authenticated requests and spoofed trainer IDs, family privacy, offline journal recovery, edits during uploads, multi-device merges, lost acknowledgements, account isolation, existing deck sync and unchanged ownership. Both installed iOS runtime fingerprints and exports pass. Existing phone/TV match protocol, Boulder, practice rotation, two-human and Fire TV regressions remain part of the full Arena suite.

Physical checks still required: iPhone Collection navigation, small-screen spacing, readable print inspection, wishlist stars, airplane-mode editing/restart and reconnect sync on both trainers; Family updates after a legitimate pack opening; Quick Battle/gym smoke test on Silk. The BC-250 can be checked later and is not required for collection management. No browser visual check is claimed. Phase 2 was activated with the user’s approval after a verified backup and strict comparison of all existing household tables. The expected restart cleared in-memory rooms; all cards, points, decks, packs, sessions and badges were preserved. Both matching phone OTAs are published and delivery-verified.

## Phase 3 — Intelligent deck builder

**Implemented, verified and live on Linux, browser TV and both iPhone preview runtimes.**

- Deck Builder → Build around my favourites selects one or two Kanto species and proposes a deck using only owned prints. The deterministic assistant supports all 151 species, follows complete evolution/Fossil chains, shares the four-copy limit across variants and plans Basic Energy from printed attack costs, including Dragonite's Water/Lightning requirements. It favours draw/search/recovery Trainers and explains the choices. Insufficient collections produce an explicit draft and collection gaps, never fabricated ownership.
- The normal editor remains available. Current-deck advice shows missing parents and Energy recommendations; suggested single-card swaps use available owned copies and require an explicit tap. Plans are starting points to test, not claims of optimal competitive play. Owned generation, advice and draft saving work offline using the existing caches and journal.
- Loan-card test is a separate, clearly labelled plan mode. It cannot call the save-deck path. Starting it requires a paired trainer in a solo Quick Battle lobby and a legal 60-card library deck; the server adds/uses the demo, marks the match as training and retains the previous owned loadout only in room memory. No collection or database migration is involved.
- Training matches cannot enter gyms, replace another human, change profile or remove their demo opponent. Ready and replay revalidate the isolated mode. Reconnect/replay keeps the test; exit to the lobby or leaving restores the previous owned deck. Empty exit requests cannot disturb ordinary two-human readiness. Normal save/configure paths still reject unowned cards, regardless of client-supplied loan flags. The training marker must also exclude these matches from future league statistics and highlights intended as progression.
- Phones, browser TV and standalone TV show loan-practice labels, with no badges or records. Fire TV quality settings, rendering budgets and existing assets remain unchanged.

Validation: 295 Arena tests locally and in the isolated Linux release, plus 121 mobile tests, TypeScript, Expo lint and both compatible iOS exports. Generator cases cover every Kanto species, owned starters, mixed favourites, alternate prints, Fossils, Energy types, scarcity and safe swaps. Loan tests cover real phone/TV socket entry, reconnect/replay/exit, natural win and concession, owned-loadout restoration, malicious/invalid requests, unchanged household tables and private projections. The standalone Linux export and embedded presentation checks pass, along with the 151-model/235-move runtime self-test. Activation followed a fresh verified backup and strict preservation checks for all existing household tables. The public TV bundle hash matches the tested release.

Physical checks still required: iPhone favourite selection, plan explanations, swap buttons and offline draft saving; entering a loan test from a paired solo TV room, replay and restoration of an owned custom deck; Fire Stick loan labels and frame pacing; BC-250 installation when available. Automated exports/protocol checks are not device playtests.

## Phase 4 — Living Room League

**Implemented, verified and live on Linux, browser TV and both installed iPhone preview runtimes.**

- Play → League & records opens private head-to-head and winning-deck statistics. Two paired trainers can start an optional first-to-two series with owned decks; both ready up on their phones. Quick Battle stays available and its completed two-human matches also count toward records. Demo, gym and loan practice do not count.
- Series freeze both deck lists and trainers. Draws replay without a win; concessions lose the round; disconnects never forfeit. Both phones choose Next round. After two wins, phones and both TV runtimes celebrate the series champion and offer return to the lobby.
- Additive migration `003-living-room-league` stores series, server-confirmed results and per-trainer deck composition statistics. Result and score updates are atomic and idempotent. No points, packs, ownership, saved decks or badges change.
- Completed rounds survive restarts. Both original trainers can join a new room and resume an unfinished series with the same decks and score; an interrupted round restarts. Closing/leaving a series retains completed-round records without declaring a champion. Parallel rooms cannot run the same series.
- TV gets the public score only. Deck lists and records stay private to authenticated trainers. Existing cached collection snapshots retain records offline.

Validation: 298 Arena tests locally and in the isolated Linux image, 123 phone tests, TypeScript, lint, both iOS exports, native Linux export, embedded presentation checks and the 151-model/235-move self-test pass. Activation used a fresh verified backup and strict preservation comparison of all existing household tables.

Physical checks pending: two iPhones starting/resuming a series, readable score and champion result, offline records, Silk remote/score layout and the BC-250 display when available. Protocol/export checks cannot replace these device checks.

## Phase 5 — Opponents and coaching

**Implemented, verified and live on Linux, browser TV and both installed iPhone preview runtimes.**

- Solo practice lobbies offer Gentle, Standard and Tactical. Selection is validated by the server, visible on both TVs, retained across rematches/reconnects and locked during a match. Two-human play is unaffected. Brock uses fixed Standard difficulty.
- Gentle retains straightforward play. Standard plans Energy against attack costs and visible evolution cards, prefers each deck's developed attackers, preserves Water ammunition for Blastoise ex, supports Alakazam's Bench attacks and uses useful healing. Tactical additionally prioritizes visible knockouts and retreats from danger into ready attackers. These are bounded heuristics, not an optimal-play claim; damage estimates use printed values and cannot predict coin flips.
- Opponents receive only their own phone projection and use the same legal command checks as humans. Existing turn budgets prevent endless support-action loops. No hidden opponent hand, deck order or random outcome is available to the policy.
- Match menu → Beginner coach enables explanatory hints without auto-playing. It uses only that phone's visible cards, prompts and server-listed legal moves, stays within the existing hint rail and saves the preference on the iPhone. Coaching is optional and defaults off.
- No database or economy change. Existing badges, collections, owned decks, points and packs remain intact.

Validation: 303 local full-suite Arena tests plus the added phone/TV difficulty flow, all 304 tests in the isolated Linux image, 125 mobile tests, TypeScript, lint, both compatible iOS exports and native export/presentation/runtime checks pass. Activation preserved household data after a verified backup. Seeded Gentle/Tactical games cover mixed Energy, Bench attackers and gym decks; the normal ten-deck rotation suite also runs the improved Standard policy. Tests guard private-information access and validate reconnect/retry/lobby constraints.

Physical checks pending: selecting difficulty on an iPhone, coach toggle persistence/readability/dismissal, comparing play styles over several real games, Silk performance, and BC-250 lobby labels when available.

## Phase 6 — Match insights

**Implemented, verified and live on Linux, browser TV and both installed iPhone preview runtimes.**

- Live engine hooks capture applied attack damage after Weakness/protection, attack names, knockouts and evolutions. Public Prize-count changes capture Prizes taken. Damage counters are separate events; status damage and healing do not inflate attack-damage totals. Legal-move probes and duplicate requests never add statistics.
- Match results show both trainers' damage, biggest hit, knockouts and Prizes, up to three decisive moments, and one evidence-based deck suggestion. Play → League & records also exposes recent match summaries; cached summaries remain available offline.
- Browser and native TVs show a short three-moment text recap after the final effects. It does not block phone replay/exit or request private projections. Browser reduced motion shows a static recap. This is a public-moment recap, not a saved video or a replay of hidden actions.
- Additive migration `004-match-insights` saves reports for participating paired trainers only. Up to 256 public events per match are retained, while aggregate counters cover the whole game. Each trainer retains their most recent 30 reports; reports with no remaining participants are removed. Permanent league records and badges are unaffected. Loan tests show temporary results only and are never saved.
- No hands, deck order, unrevealed Prize identities, prompts, tokens or collection data enter reports. Public room state sends only summary/highlights; authenticated profile history contains only that trainer's participated matches. No client result-submission endpoint exists. Save failures can retry transactionally without duplicate reports.

Validation: 308 local full-suite tests plus the expanded persistence/Prize/phone-flow checks, all 310 tests in the isolated Linux image, and 157 attack-outcome audits with capture enabled pass. Also verified 126 mobile tests, TypeScript, lint, both iOS fingerprints/exports, native export/embedded/runtime checks and the public TV bundle hash. Activation preserved all prior household data after a fresh verified backup.

Physical checks pending: phone result/history spacing and offline access, timing/readability of the short TV recap on first-generation Silk, and the native BC-250 display when available.

## Phase 7 — Cinematic presentation

**Implemented, verified and live on Linux, browser TV and both installed iPhone preview runtimes.**

- Both TV runtimes introduce the trainers briefly at each new match/rematch, add focused attack/evolution camera movement, emphasize knockouts and raise the winner onto a gold-toned victory podium. Draws have no winner podium; the next match/lobby removes it. Existing models, scenery, marble surfaces and effects are retained.
- TV display settings offer Cinematic, Express and Reduced Motion (native uses Express/Reduce Motion toggles). Express limits effects to 750 ms; reduced motion limits them to 450 ms and suppresses camera movement. Browser system Reduce Motion takes priority. Extra camera movement is disabled in low/Fire TV mode; adaptive resolution, 30 fps pacing, shadow/material budgets and card-view fallback stay unchanged.
- Match menu offers equivalent phone presentation preferences and opt-in vibration for incoming attacks and the trainer's turn. Vibration uses the existing installed iOS runtime; strength follows device settings. It defaults off, is deduplicated/rate-limited, and does not fire while disconnected. Phone system Reduce Motion takes priority.
- TV animation queues have a hard limit of 16 and phone queues 12. During catch-up, keep the current cue and latest events, including the latest knockout/result, while skipping old presentation backlog. Game state and legal actions are unaffected. Reduced phone effects complete within 450 ms; opening deals and card arrivals continue respecting the existing reduced-motion setting.
- No database, pack economy, ownership or native iOS dependency changes. No new audio was generated or fetched.

Local validation: 313 Arena tests, 129 phone tests, TypeScript, lint and TV bundle build pass, including rematch introductions, motion precedence, low-detail camera limits, bounded catch-up and vibration opt-in/deduplication. The isolated Linux full suite also passes all 313 tests; 21 presentation/entry checks pass on the final image after the last adjustments. Both installed iOS fingerprints/exports, native export/embedded checks and the runtime self-test (including podium reset) pass. Verified backups and strict data comparisons succeeded at every phase activation. Delivery details are in ARENA.md.

Physical checks required: iPhone vibration strength and preference persistence, express/reduced attack-to-KO timing, small-screen result/history layout, Silk remote presentation controls and frame pacing, native BC-250 installation/camera/podium appearance when powered on. Existing browser automation is unavailable, so no visual device playtest is claimed.

## Illustrated browser follow-up

Live browser-only updates add a light still-background battle renderer, Brock's trainer identity and an eight-gym artwork gallery. The gallery is a preview; only the Boulder challenge is playable. Seven generated backdrops and matching sourced official portraits are installed. No match-server restart or phone reinstall was needed; deployment details and asset provenance are in ARENA.md and `arena/artwork-sources/`.

26 targeted checks pass locally and in isolated Linux. Physical first-generation Silk checks remain: 720p text/portrait spacing, Pokémon placement, battle smoothness, left/right gallery navigation, focus restoration on Back, image loading/fallbacks and the native Select menu. The ChatGPT browser failed before opening a preview, so no browser visual check is claimed.

The battle-explanations follow-up implements server-confirmed Guts/coin-flip, damage-reduction and protection notices, together with a read-only phone inspector for the opponent's public cards. Repeated Machamp saves, tails/KO sequencing, reconnects, duplicate snapshots, public-zone exclusion and persistent/dismissible phone explanations are covered. Delivery/activation details are in ARENA.md. Physical checks remain for iPhone inspector navigation and banner readability, reduced-motion timing, Silk rule messages and the staged native HUD on BC-250.

The layered-scenery follow-up adds faint parallax/light, generated transparent edge rocks/foliage, theme-specific impact reactions across the eight gym previews and countryside, and a short setup zoom. It retains the light Illustrated renderer and stops motion in Express/Reduced Motion, hidden tabs and covered arenas. The new gallery Preview impact control never sends a game command. Only Boulder remains playable. All 332 Arena checks pass locally; desktop Chrome was visually checked through an isolated in-memory Brock match, gallery and motion settings using Computer Use. First-generation Fire Stick frame pacing, decoded-image memory and remote/overscan still require a physical check; BC-250 remains unavailable.

Recurring chore rewards now follow their assigned trainer, including when completed through a shared login. The approved historical repair mechanism appends paired audit entries and keeps each original task consumed; rewards, pack prices/odds and collections are unchanged. Household attribution details and balances remain in the private server audit. Implementation and test coverage are in `arena/pip/README.md`.
