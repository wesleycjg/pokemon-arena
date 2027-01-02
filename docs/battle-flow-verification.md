# Card inspection, phone board and battle completion

Working branch: `feat/couch-arena`. Based on `49a8fb4`. Only the battle files listed below belong to this change. Concurrent PiP provider changes in the worktree are excluded from the release.

## Behaviour

- Tapping a hand, own Active/Bench or opponent Pokémon opens its full card first. Battle details remain a tab; the explicit Moves button opens attacks directly.
- Phone-only play uses a shared Active row between the opposing benches, with larger Active artwork, readable species labels and separate Energy trays. Both sides, five Bench slots each, public piles and Stadium remain available without scrolling. TV controller and TV/native rendering layouts are unchanged.
- Selecting a face-down prize reveals it and automatically moves it into the hand. There is no second “Add to hand” confirmation. Rule-required card selections remain explicit.
- Updated phones negotiate presentation version 1 on their first ordinary game command. After a move, the server issues private opaque receipts to those phones and prevents further game moves until their animation queues finish. Prompt resolutions still follow the TCG engine. The practice scheduler observes the same hold.
- Receipt acknowledgements are idempotent, trainer-scoped, and do not require a current board revision. Old or cross-player receipts cannot release another hold. Receipts survive reconnects, are recreated per move, and cannot cross rematches. Terminal results bypass presentation holds. Legacy clients never opt in and keep their existing behaviour.
- Both trainers' prize selections resolve before the winner check. A continuing game then asks for replacement Active Pokémon. A final-prize win never waits for unnecessary promotion. Simultaneous knockout outcomes retain the existing win-condition comparison. Result reasons and logs remain authoritative.

## Verification

- Local server suite: 375 checks passed (includes the separately modified PiP provider test). Clean staged Linux image: all 374 battle-release checks passed, including 20 complete seeded practice matches across the ten demo decks.
- Mobile suite: 177 checks passed; TypeScript checks passed for working mobile and both staged installed runtimes.
- Added targeted regression checks: final prize with a live Bench for either player; nonterminal knockout/promotion; simultaneous final prizes/draw; legacy clients; two-human holds; private receipts; lost/stale/duplicate acknowledgements; reconnect projection; concession/rematch cleanup; practice pause and resume.
- Phone layout checked at widths 320–430 and heights 232–600, including all ten Bench positions and separate name/Energy space.
- Actual app components exercised in Chrome through the computer-use tool, using an isolated in-memory service: App Game → friendly room → practice opponent → match; populated phone board; own and opponent full-card-first inspectors; explicit Moves shortcut; attack and knockout → face-down prize selection → automatic reveal/hand arrival → opponent resume; final prize → victory with “All Prize cards taken” and no replacement prompt; browser reload/reconnect → retained result → replay → fresh opening selection and coin flip → normal opponent play.
- Both OTA packages include all 30 expected artwork/font files byte-for-byte (60 bundled assets total). iOS fingerprints match installed build 3 `f04786bd85b81214ea198c062bc264f102c811d0` and build 4 `e388621163c155240fe0af9bfcdcb504c98c7d62`.

## Physical checks still needed

Actual iPhone animation pacing, touch/drag targeting on the enlarged layout, background/reconnect while an animation is running, and two iPhones playing together. Browser testing uses React Native Web with native storage/update bridges; it is not an iPhone device test. The BC-250 is unavailable. No native graphics, Fire TV quality presets, assets, music, pack economy or database schema changed.

## Release

Battle-only server release staged as `20261228T-battle-flow`, copied from the current Kanto Expedition release, with a clean container build and isolated Linux regression suite. Activation must verify the current release has not changed, preserve the household database, and refuse to reset connected rooms without approval. Leave the separately staged PiP adapter release and `pending-release` pointer alone; that future release must include these committed battle changes before activation.

OTA packages were staged from committed mobile sources plus the explicit battle patch, excluding uncommitted PiP changes. Server activation and OTA delivery receipts are recorded below once verified.

### Verified iPhone delivery

- Installed build 3: update `01a2b9b8-40f4-7fd7-b7bf-915378addca6`, group `dff66118-72e3-4e11-9af5-755d06e8df62`; preview-channel manifest verified for its existing runtime.
- Installed build 4: update `01a2b9b8-d9c1-7531-a1e9-c7c91762692e`, group `615d19f6-2073-406c-82b4-18511488768a`; preview-channel manifest verified for its existing runtime.

### Verified server activation

- Activated `20261228T-battle-flow` on 27 December 2026 at approximately 22:59 UTC, after the connection guard confirmed no phones/TVs were connected. The public health endpoint and container health were checked after activation.
- Backup: `collection-20261227T225933739286Z.sqlite`. SQLite integrity passed. Before/after row counts and SHA-256 digests matched for every pre-existing household table; only the routine `pip_last_sync` timestamp was excluded. No migrations were added.
- Browser release remains `browser-releases/20261227T-kanto-expedition`. The unrelated pending PiP adapter release was not activated or edited.
- Implementation commit: `4e02c2c`, pushed to `origin/feat/couch-arena`.
