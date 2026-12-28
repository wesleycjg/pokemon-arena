# Remove a player from the room

The iPhone Play page now offers **Room controls → Remove [name] from room…**. The same action is in the battle menu, for both phone-only and TV-controller play. A confirmation names the person and explains what happens to the current match or series.

The first human trainer to join manages the room. Authority follows arrival order rather than the reusable seat number; it passes to the remaining trainer when the manager leaves. The server advertises this permission and enforces it independently of the app. TV/display sessions, guests, strangers, removed sessions and self-removal requests cannot use the command. Older servers simply hide the new controls.

Removal frees the seat, revokes its reconnect token and detaches every socket using it before broadcasting again. The removed phone clears its saved seat and shows an explanation. A disconnected player can also be removed. This is room removal, not a permanent profile ban: the person may deliberately join again with the room code. Unique public seat IDs, revision checks and bounded idempotent receipts prevent delayed confirmations/retries from removing a replacement occupant.

An unfinished match is cancelled with no winner, concession, badge or match-record award. Completed results remain saved. A league series closes while retaining completed rounds; loan-deck state is restored, gym/practice context and replay votes are cleared, and the remaining trainer returns to an unready lobby. Cards, points, packs and decks are not changed.

## Verification

- 399 server checks passed. An existing gym-flow test raced the demo's queued lobby-ready revision; it now waits for that transition before its revision-bound challenge request. The initial failure and successful rerun are recorded in local logs.
- 189 mobile checks passed, plus TypeScript and lint.
- Real BattleBoard/CardFocus render tests passed in phone and TV modes, including the new manager menu action/guest visibility and the prior Energy-attachment regression.
- 26 isolated Linux checks passed in the exact deployment image: removal, socket revocation, reconnect, replacement-seat retries, self/guest/TV permission rejection, completed and cancelled series, gym and loan-deck cancellation, phone entry, demo rotation and complete seeded demo matches. No production data was mounted for tests.
- Both iOS runtime fingerprints remained unchanged. All 89 app source-map modules matched staged source byte-for-byte, all 30 expected art/font files were present, and both published preview manifests were verified.

Physical iPhone confirmation layout, the removed-phone notice and two-device background/resume behaviour still need a device check. No native graphics or Fire TV rendering changes are included.

## Deployment

Activated `20261228T-room-controls` at 19:56:54 UTC on 28 December 2026, as a minimal overlay of the running `20261228T-tv-damage` image. The existing PiP adapter, service environment, mounts and browser-release pointer were preserved. The TV was confirmed idle and the connection guard allowed only that display connection before the previously authorised restart.

Backup: `collection-20261228T195652210145Z.sqlite`. All 27 household tables matched their before/after row counts and digests (excluding only the normal `pip_last_sync` timestamp). Database integrity passed. The BC-250 reconnected automatically to a fresh lobby and received `playerManagement:true`. Native files and its bridge were not restarted or changed.

Activation proof and Linux logs are under `/home/wesley/server/pokemon-arena/releases/20261228T-room-controls/.verification/`. No new database migration was required. The unrelated PiP work in the local worktree was retained.

Preview OTA delivery:

- Build 3: update `01a2be3a-7005-73ad-a03b-e20607ae428d`, group `8dca2238-de0b-4a5c-87b8-05c3f24706a3`, runtime `f04786bd85b81214ea198c062bc264f102c811d0`.
- Build 4: update `01a2be3a-b95b-7dd4-b1bd-6a88251d9770`, group `e643a35f-cd15-446d-b84f-d00d92f11237`, runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`.

Use **Check for app updates → Restart**, then join the room code currently shown on the TV. No new iOS installation is needed.
