# Pokémon Arena

A personal couch-play fork of [RyuuPlay](https://github.com/keeshii/ryuu-play): a React Native iPhone app for each private hand, and a shared TV arena hosted on a BC-250 running CachyOS with Steam.

## What this preview implements

- Two players join a six-character room. Scanning its QR code inside the iOS app fills both the local server address and room code.
- Native React Native controls for hands, opening Pokémon, playing cards, attacks, evolution, energy payments, retreat, Trainer cards, prize choices and post-knockout promotion.
- A personal phone playmat for your own Active Pokémon, Bench, piles and hand; the opponent's board is on the TV. The larger fanned hand spreads as you scroll, raising and straightening the centre card in front of its neighbours so its whole face is visible. The first and last cards can also be centred. Tap a side card to bring it forward, or tap the centre card to inspect it.
- Playable cards glow; drag a Basic Pokémon into the Active Spot during setup and then onto the Bench, drag Energy onto a Pokémon, or drag an evolution onto its matching Pokémon. Trainers can be dropped onto the playmat. Inspection provides alternative play controls; tap your Active Pokémon to attack or retreat. Required rule prompts still show any cards needed to make a choice.
- Drops infer a single legal target after a deliberate forward lift; when several targets are available, the nearest highlights as the card approaches. Failed or cancelled drags stay visible and spring back to their measured hand position. Blocked evolutions explain the missing base or timing rule.
- The arena stays fixed, with a compact header and larger Active/Bench cards. Hints and errors occupy a fixed notification rail below the header; they dismiss on tap without covering cards or changing the arena height. Full-card inspection fills most of the phone width. Active and Bench slots reserve space for Energy count badges. A dedicated Moves panel shows readable attack names, costs and descriptions. Pop-ups have a fixed top-right close button. End Turn only warns about actions the engine currently allows.
- Pokémon details use a focused, opaque panel with compact Pokémon artwork, current/max HP, a health bar and attached Energy above the attacks. Select a move to read its effect, then use the fixed action button. Energy costs use plain grouped labels; printed Fire/Water abbreviations and evolution stages are expanded. Full-card artwork has its own tab. Retreat opens a dedicated Bench picker with HP/Energy and confirmation. Top-right close stays visible, and arena hints cannot show through the panel.
- Type-coloured ambient lighting and particles add motion without changing the fixed board. Confirmed Energy attachments, evolution, Bench placement, Trainer plays, retreat/promotion and turn changes have distinct effects for both players. Cosmetic effects preserve ongoing animations but never hold rule prompts; a bounded queue prevents a long backlog. Opponent Trainer artwork comes only from public played-card information.
- Phone attacks show directional type-coloured effects, an Active-card lunge or impact, named attack banners, observed HP loss and knockout cues. Other opponent plays show short notices. Initial joins and reconnections skip old animations; attacks with Energy-payment prompts wait for resolution. Effects respect Reduce Motion.
- New games show a skippable shuffle and deal, revealing each opening card before it flies into the hand. The seven-card sequence takes about 3.2 seconds, with a 75 ms face-up pause per card. Flips use a single plane that closes to a thin edge, rather than two perspective surfaces. Confirmed turn draws fly from the deck, flip face-up, and land in the focused hand position. The official blue Pokémon card back is bundled for offline decks, prizes and deal effects. Reconnections skip historical draws.
- Replacement and Switch choices use a matching dark picker with live HP and attached Energy for each legal Bench candidate; tap a Pokémon to make it Active. Duplicate Pokémon retain their individual state.
- Prize choices show the remaining face-down card backs in a compact grid. Tap a card to take a single prize directly; multi-prize choices use selection and confirmation. The server supplies only selectable indices, never hidden prize identities. After selection, the server-confirmed card flips face-up and stays visible until you tap **Add to hand**. The final prize is revealed before the match result.
- Knockouts have their own elimination animation after the attack. Prize and replacement choices stay hidden from the first knockout snapshot until both animations complete. This works while the engine remains in its attack phase awaiting those choices and also covers checkup knockouts.
- Victory, defeat and draw screens offer Replay, Exit to lobby and final-board review. Both seated players must vote Replay before a fresh match starts; the demo player automatically accepts.
- Playable-card and target highlights come from private server projections. The server probes isolated copies through its existing rules engine, including Energy limits, evolution timing and Trainer requirements. Probes do not change the real match or settle random choices. Gestures carry the board revision they began with, so an interrupted or stale drag cannot play a different hand card.
- The existing RyuuPlay engine owns rules and card effects. Clients cannot choose coin-flip outcomes or deck order. The TV and other player never receive private hands or prompts.
- Two 60-card modern starter decks, **Ember 151** for Wesley and **Tidal 151** for Taryn. Each is issued through a one-time Starter Arena Pack. The server accepts only cards owned by the paired profile; demo players use separate practice fixtures. The collection is a custom supported format, not a claim of current Standard tournament legality.
- Steam launches a native Godot 4.8 Linux game with its own bundled runtime. The stadium has a polished teal marble floor, luminous court markings, reflection probes and grandstands behind the battle. Pokémon use Pokédex height proportions with caps for giants. Poké Balls arc into the arena with round glossy shells and a hinged lid before an Active Pokémon appears. All 151 species have local anime voice clips on entrance and active evolution, with music ducking while they speak. A menu provides separate music/effect volume, Reduce Motion, Low graphics, window/fullscreen and Return to Steam.
- The native TV uses named move profiles for every supported modern attack built from elemental choreography families: flame jets, fireballs, fire spirals, water streams, bubbles, waves, whirlpools, rocks, ground eruptions, ice shards, lightning, beams, psychic rings, leaves, vines, poison clouds, slashes, bites and physical hits. Related moves share primitives but vary their arrangement, count, size, timing and sound. Public overlays show HP, Energy, benches, prizes and deck counts. Trainer reveals precede face-down draw flights. The menu cycles three licensed chiptune tracks with short fades; battle and victory have separate music. Recorded effects and music are bundled for offline play; sources are in [native credits](arena/native/CREDITS.md).
- The Three.js browser stadium remains at `/tv` for development and older clients, with the classic 2D view at `/tv?view=classic`. Neither is used by the Steam launcher.
- The Kanto collection contains 247 modern prints across all 151 original species. Search, rare/shiny filters, owned counts and profile-saved deck drafts support collection-based deck building. Full rules and artwork sources are documented in [modern card sources](arena/modern151/SOURCES.md).
- The phone lobby changes decks, adds/removes a built-in demo opponent, and readies each trainer. The match menu can concede with confirmation. Exit to lobby keeps the room and saved seat; leaving a room frees that seat for another trainer. Replay needs both votes and never requires a TV click.
- Phone sleep/disconnection preserves the seat, with a saved session token and reconnect on foreground. Both phones can request Replay after the game ends or return to the same lobby.
- Preview EAS builds and compatible OTA updates use account `wesleycjgpreview`, channel `preview`, fingerprint runtime policy and remote build numbers, following the existing PiP setup.

This is a personal supported modern-card format. Pack pulls and one starter pack per profile provide playable ownership. Deck imports and saved match recovery are not implemented; collections, balances and deck drafts persist across server restarts. See [modern card sources](arena/modern151/SOURCES.md) and [asset credits](arena/MODEL_CREDITS.md).

## Start locally (Node 22)

From the repository root:

```sh
npm ci --ignore-scripts --workspace=@ptcg/common --workspace=@ptcg/sets --workspace=@ptcg/server --workspace=@ptcg/simple-bot
npm run arena:build
npm ci --prefix arena --workspaces=false
npm run arena:art
npm run models --prefix arena
npm run build:tv --prefix arena
npm run arena:start
```

The separate Arena server does not use the upstream account database or native SQLite module; ignoring upstream install scripts is intentional. The original simulator remains in `packages/`.

Open `http://localhost:3000/tv` on the TV host. It automatically opens a room or restores its previous room; no TV button is required. In the iPhone app, tap **Scan the TV’s room code**. Alternatively, enter the host's LAN address (for example `http://192.168.1.100:3000`) and the six-character code. Pick a deck on each phone and tap **I’m ready**. Each player selects their opening Active Pokémon first, then any Bench Pokémon.

Keep both iPhones on the same home network as the host. Ethernet from the BC-250 to the Wi-Fi router is fine. Guest-network isolation can block the connection. Allow the app's iOS **Local Network** permission; Camera access is only needed for QR scanning. There is no Safari phone client.

`PORT` and `HOST` configure the server. `ARENA_ORIGIN=http://<BC250-LAN-IP>:3000` overrides the address advertised by the TV. Use it when multiple network interfaces are present or when running in a container. A join code identifies a room on that server; it cannot locate an unknown computer by itself.

The preview is designed for a trusted home LAN. Keep port 3000 off the public internet. The local connection is HTTP/WebSocket, with server-issued private seat tokens. Server restarts clear all rooms; the app then returns to Join. Disconnected rooms expire after 12 hours. App updates need internet; matches and downloaded artwork work locally.


## Kanto collection, packs and PiP rewards

The catalog contains **247 prints**: all 207 Scarlet & Violet—151 cards, eight Basic Energy cards, and 32 Paldean Fates shiny Kanto prints. There are 151 distinct original species. Card definitions include their printed HP, attacks, Abilities, retreat, Weakness and Resistance. Alternate art does not bypass the four-copies-by-name rule. Modern rules include first-player attack restrictions, ex prize counts, modern Burn, Fossils, Tools, Stadiums and Alakazam's Bench attack. Classic definitions remain only for regression fixtures.

On the phone, scan the TV room code, choose Wesley or Taryn, and enter that profile's **10-character pairing code**. Codes appear only in rooms created from the host's loopback connection, disappear once claimed and are never sent to player projections. The profile credential is stored in iOS SecureStore. The home menu has Play, Collection, Deck Builder, Packs and Settings. Deck Builder opens saved decks directly and supports owned-card editing offline; changes sync to the trainer profile after reconnecting.

Each profile receives exactly one unopened **Starter Arena Pack**: its complete 60-card starter deck, one bonus Basic Energy and one bonus hit using Silver odds. Open it from Packs before readying for a match. Opening results are committed before animation and replayed safely on retry; closing the reveal never loses cards. Owned counts and the matching print are checked on deck selection, Ready and Replay.

| Booster | Cost | Extra guaranteed card | Bonus slot: rare | Rare artwork | Shiny |
|---|---:|---|---:|---:|---:|
| Bronze | 20 points | — | 95% | 3% | 2% |
| Silver | 50 points | Rare or Double Rare Pokémon | 77% | 15% | 8% |
| Gold | 100 points | Standard ex Pokémon | 0% | 50% | 50% |

All boosters contain eight cards. Bronze contains four Common, two Uncommon, one Basic Energy and one hit from the table. Silver and Gold replace one Common with their extra guaranteed card, so Gold always contains an ex Pokémon plus rare artwork or a shiny. These odds apply only to the final bonus slot; duplicates are possible. Existing opened receipts retain their original cards. Unopened packs use the current rules when opened. The app reads guarantee metadata from the server so the shop, sealed pack and reveal agree with the active rules. Costs, guarantees, odds and the default **10 points per completed PiP task** are configured in `arena/economy.json`.

The **Energy Pack costs 20 PiP points** and contains **10 random Basic Energy cards**. Each card independently selects from Grass, Fire, Water, Lightning, Psychic, Fighting, Darkness and Metal with equal probability. Duplicates are possible; there is no guaranteed distribution or rare slot. It uses the same transactional purchase, ownership and recoverable receipt flow as boosters. The phone shows its teal foil wrapper, correct ten-card contents and an individual reveal for every card.

PiP did not have an existing points wallet. Arena now owns a persistent points ledger and polls PiP completion records once per minute. Only the completing person's mapped profile earns points. The task ID is credited once globally, so retries, reassignment or toggling a task do not pay twice. Completions before the collection database's `rewards_since` time are excluded. The mobile balance refreshes every 15 seconds.

The connector is a restricted SSH key on the BC-250, pinned to PiP's SSH host key. Its only allowed command is `arena/pip/export-rewards.py`, installed in `~/.local/lib/pokemon-arena` on the PiP host. It uses a read-only database transaction and exports only completion ID, mapped trainer and completion time—no task titles, profile passwords or unrelated household data. PiP's app, authentication, database schema and services are unchanged. `ARENA_PIP_EXPORT` points to the host-local executable wrapper; no reward-granting HTTP route exists.

Collection state lives in `~/.local/share/pokemon-arena/data/collection.sqlite` (WAL), outside the checkout. Private pairing codes live in `profile-pairing.json` beside it. Back up SQLite using its online backup API, or stop the arena before copying the database with its WAL/SHM files. Never replace this directory when deploying code. Disabling the PiP systemd environment drop-in stops polling; earned balances and owned cards remain intact.

The phone and TV share Bai Jamjuree regular body text, bold italic headings and semibold italic subheadings, with navy/yellow accents and cyan cut-corner panels inspired by the supplied Nintendo reference. Fonts and their SIL OFL license are bundled locally; no native dependency was added, so existing preview installations receive the UI through EAS Update.

## Solo practice with Arena Demo

Open the TV arena and join its code from one iPhone. In the phone lobby, tap **Play with a demo opponent**, then **Ready to battle**. The demo picks from ten 60-card practice decks in a shuffled cycle. Each deck appears once before the pool reshuffles, with no consecutive repeat at a cycle boundary. The first deck is shown in the lobby; subsequent **Replay** games and games started after **Exit to lobby** rotate automatically. Your own selected deck stays unchanged. The demo chooses opening Pokémon, plays cards, attaches matching Energy, attacks and resolves its prompts, with a short pause between moves. It automatically accepts Replay. Remove the demo in the lobby to let Taryn's iPhone join the same room.

| Practice deck | Featured Pokémon |
|---|---|
| Ember 151 | Charizard ex, Magmar, Rapidash |
| Tidal 151 | Blastoise ex, Dewgong, Lapras |
| Verdant Garden | Venusaur ex, Scyther, Pinsir |
| Thunder Circuit | Raichu, Zapdos ex, Magneton |
| Psychic Masters | Alakazam ex, Hypno, Mewtwo |
| Lavender Haunting | Gengar, Slowbro, Mr. Mime |
| Boulder Brawlers | Machamp, Onix, Hitmonlee, Hitmonchan |
| Toxic Royalty | Nidoking, Arbok ex |
| Safari Stampede | Kangaskhan ex, Snorlax, Tauros, Dodrio |
| Dragon Sky | Dragonite, Pidgeot |

These decks are practice fixtures, separate from starter packs and owned collections. Rotation state stays with the room, so reconnecting does not pick another deck. Duplicate demo/Ready/Replay requests do not consume another selection. The opponent's private hand and deck list are not exposed to the human phone or TV.

The built-in demo uses only its private projection and the same command validation as a phone. It pauses while no human is online. It is a simple practice opponent for the supported decks, not a competitive AI. No terminal command is needed for routine solo play.

The optional standalone client remains available for development servers without collection enforcement:

```sh
npm run arena:demo -- --room ABC234
```

Optional flags: `--deck tide` and `--server http://<BC250-LAN-IP>:3000`. This external client occupies an ordinary player seat; use the built-in phone toggle for a demo that can be removed from the app.

## BC-250 / CachyOS and Steam

The installed BC-250 server is at `http://192.168.0.235:3000`. The isolated application lives in `/home/wes/.local/share/pokemon-arena`, including its own Node 22.24.0 runtime, 151 GLB models and Classic and modern card images. The user service `pokemon-arena.service` starts at login and survives closing the TV window. Matches remain memory-only.

`arena/install-linux.sh` registers the rules service, loopback-only `pokemon-arena-tv-bridge.service`, desktop entry and `~/.local/bin/pokemon-arena-tv` launcher. The launcher executes `native/PokemonArena.x86_64`, an embedded-PCK Linux ELF executable, and keeps Steam's overlay environment. It uses no browser, webview or browser profile. The bridge adapts the public Socket.IO host projection to native WebSocket on `127.0.0.1:3001`; it never forwards player commands. Host credentials are stored with mode 0600 in `~/.config/pokemon-arena/native-room.json`, and relaunching the native game resumes that room while the rules service remains alive. Existing phone sessions and the Mac server are unaffected by installing the bridge.

Build on Linux with the official Godot 4.8 editor and matching `linux_release.x86_64` export template (verify the official download checksums):

```sh
python3 arena/prepare-native-assets.py  # curl and ffmpeg required
GODOT_BIN=/path/to/Godot_v4.8-stable_linux.x86_64 \
GODOT_RELEASE_TEMPLATE=/path/to/linux_release.x86_64 bash arena/build-native.sh
bash arena/install-linux.sh
```

The native asset preparation also downloads the checksum-pinned Galladito/RojoY anime voice pack, converts its 151 Kanto recordings to consistent-volume Ogg files and builds the species index. To reuse a downloaded archive, run `python3 arena/prepare-pokemon-cries.py --archive /path/to/RealCries.zip`. The voices are stored outside Git with the other downloaded assets; see [native credits](arena/native/CREDITS.md).

Native 0.3.0 adds eight procedural Kanto-inspired locations: Pallet Town, Viridian Forest, Mt. Moon, Cerulean Cape, Lavender Town, Seafoam Islands, Cinnabar Island and Indigo Plateau. The default **Kanto tour** advances when a new match starts, including phone Replay or lobby/Ready, and preserves its place across reconnects. **Stadium settings → Arena scenery** can pin a location instead. Each has its own scenery, sky, lighting and marble palette, with restrained water/cloud/ambient motion; Reduce motion freezes it, and Low graphics reduces ambient details. Scenery stays behind the fighting area. These are stylised interpretations, not ripped game maps.

TV card scans and backs now use mipmaps with linear filtering for smoother downsampling at their displayed sizes. The source card scans remain 600×825; this is a rendering correction, not invented high-resolution detail. The defending Pokémon also plays its anime vocalisation shortly after a damaging impact, including knockouts using the pre-hit board. Zero/prevented damage stays silent, and effects mute silences these reactions.

The 151 GLBs and card images remain in `arena/public/models` and `arena/public/art`; download them using the existing asset scripts. Native assets are bundled in the executable, while the larger models/art are loaded from that local installation. No firmware or driver changes are required. The supplied Pokémon collage is installed with `arena/install-steam-art.py`; it changes only this game's custom Steam images and backs up previous artwork.

`arena/add-steam-shortcut.py` adds one non-Steam game, verifies a lossless VDF round trip, backs up the original file, and refuses to write while Steam is running. Existing games are preserved. `arena/register-steam-when-closed.sh` can wait for Steam to exit before registering the game. The current Steam account’s config is `~/.local/share/Steam/userdata/145500573/config/shortcuts.vdf`.

Open **Pokémon Arena** in Steam. Update the iPhone from **Check for app updates → Restart**, choose **Change room** if still paired with the Mac, and scan the TV’s new QR code. From the phone lobby, choose **Kanto collection · Build a deck**. Start, replay, concede and return to the lobby from the phone. To inspect the service:

```sh
systemctl --user status pokemon-arena.service
systemctl --user status pokemon-arena-tv-bridge.service
journalctl --user -u pokemon-arena.service --since today
```

A container is also provided; it is optional for this installation:

```sh
ARENA_ORIGIN=http://<BC250-LAN-IP>:3000 docker compose up -d --build
docker compose exec arena node arena/fetch-art.cjs
docker compose exec arena node arena/fetch-models.cjs
```

The image builds the TV bundle. Downloaded images/models persist in `arena-art` and `arena-models` volumes. The Compose `.local` address is a placeholder; set the actual LAN address. The container recipe has not been run on the BC-250; its deployed installation uses the user service above.

## iOS app / EAS

```sh
cd mobile
npm ci
node fetch-assets.cjs
npm run check
npm run lint
npm run export:ios
node --experimental-strip-types --test test/*.test.mjs
npm run build:preview
```

App identifier: `com.wesleycjg.pokemonarena`. The EAS project is [wesleycjgpreview/pokemon-arena](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena). This is a separate app from PiP and WJD OPS.

EAS internal distribution requires both phones to be included in the app's Apple provisioning profile. Use the installation link from the completed EAS build on each registered phone. An existing certificate can be reused, but this new app needs its own provisioning profile. No App Store submission is needed for this private preview.

The Camera and Local Network descriptions and local HTTP permission are configured in `mobile/app.json`. Native projects are generated by Expo; do not hand-edit an `ios/` directory.

### Released preview and OTA updates

The cleaner hand-card appearance was published on 23 December 2026 for both installed runtimes: [build-4 OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/2f1f47c2-8ea9-4714-91a9-25b7876739df), update `01a2a2ec-5267-78b3-b674-1b84ce46bf19`, and [build-3 OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/2b91a622-9450-4fb7-b990-97c9a655b2ad), update `01a2a2ec-eefe-7727-85ef-e295504fb738`. It removes the added grey/cyan card frames, rear-stack outlines, counter outlines and bright top tabs. Playable cards use a softer glow and a stationary caption label; dragged cards also retain clean edges. Original card artwork, gestures and legal-move checks are preserved. TypeScript, lint and both iOS exports pass. The older release was generated using its original app config from commit `6b245b8`; both native fingerprints and delivery manifests were verified independently. Apply **Check for app updates → Restart** with no reinstall. The final scrolling appearance still needs a physical-iPhone check.

[Install iOS preview 0.1.0, build 4](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/builds/3e9a4f36-6098-46d1-8dc3-439fe11e3570) for the new Poké Ball / fanned-card Home Screen icon. This signed internal build completed on 23 December 2026 and includes the preceding gameplay, hand-stack and scanner fixes. Install it over the existing app on a registered iPhone. Home Screen artwork requires a native build, so the icon cannot be applied through the in-app OTA button. Future compatible changes still use **Check for app updates → Restart**. Build 4 uses runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`; [OTA group b2c6516e](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/b2c6516e-9c39-4b9d-be84-257d4ebec8a8), update `01a2a2df-ee80-77b4-b6c1-6ec6ac6fd511`, was verified at its preview delivery endpoint. Build 3 continues to receive its compatible scanner update. Artwork source and the final built-in generation prompt are recorded in [mobile/ICON.md](mobile/ICON.md).

The [scanner zoom OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/434b4f7b-d8d5-47d7-b3bc-c87435fb147f) was published on 23 December 2026 as update `01a2a2db-da10-789f-90d5-eb0d83010d51`, retaining the build-3 runtime. The room-code scanner supports two-finger pinch zoom, accessible +/− controls and a Reset button. Reopening the scanner starts at the wide view. Zoom uses the installed [Expo Camera `zoom` property](https://docs.expo.dev/versions/latest/sdk/camera/#zoom), so this change requires no native dependencies, permissions or reinstall. The scan still fills the existing server/room fields, and duplicate barcode callbacks are ignored while closing. TypeScript, Expo lint and iOS export pass; camera zoom and scanning distance need a physical-iPhone check.

[Install iOS preview 0.1.0, build 3](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/builds/3f242996-c08b-43b1-bf7e-2edd604a6be4) on each registered iPhone. The signed build completed on 22 December 2026. Its embedded configuration was inspected: updates are enabled, launch checks are `ALWAYS`, and the channel is `preview`.

The [initial OTA release](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/89f841eb-e943-4eee-8ea2-cd8f88056df3) was published and its delivery was verified for the build's runtime, `f04786bd85b81214ea198c062bc264f102c811d0`. Compatible JavaScript and asset changes download at launch and apply on a subsequent launch. **Check for app updates** can download and restart into an update immediately; finish your match before choosing to restart. Adding native modules, changing native permissions or otherwise changing the native runtime requires another signed build.

The [interactive playmat OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/3753eddb-6d0e-465a-9a60-c10b532d329e) was published on 22 December 2026 with the same build-3 runtime. The preview endpoint was verified to serve update `01a29fdf-6038-79a0-9e76-83f78670d8e5`. It adds the fanned hand and drag-and-drop board without adding native dependencies. The server must also run the updated legal-move projection for accurate highlights. Wesley subsequently played with this interface and supplied feedback for the interaction updates below.

The [personal playmat and expanding-hand OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/4af14834-12cd-4c18-ad7f-4323a8192fff) was published on 22 December 2026. Update `01a29ff1-5914-72df-b320-18bfbd9f53f3` retains the build-3 runtime and was verified at the delivery endpoint. It dedicates the phone to your own side and spreads the hand around the focused card as you scroll. Apply it from **Match menu → Check for app updates → Restart**; the saved seat reconnects to the existing match. This release requires no server changes.

The [attack feedback, match results and interaction OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/ea333da8-6464-4a9d-8707-758097007194) was published on 22 December 2026. Update `01a2a008-5ef2-7703-a41d-cbe8bca12dbb` was verified at the preview delivery endpoint with the same build-3 runtime. It includes smart drops, visible spring returns, readable Moves, Energy spacing, close buttons, attack effects and animated match results. No reinstall is required. Apply it with **Match menu → Check for app updates → Restart**.

The [phone-control OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/6fa2d390-9014-42c2-bbed-de66039c7830) adds the phone lobby, deck selection, built-in demo toggle, concession and Exit to lobby. Update `01a2a012-f5ea-71e6-8628-02840a056031` was verified at the preview delivery endpoint with the same build-3 runtime. The Mac server was restarted with these controls on 22 December 2026, replacing the previous test room. Live Socket.IO/HTTP checks confirmed phone controls, phone Replay and the automatic TV-room code are active. Refresh an already-open TV page once to load this deployment, then join its new code. Subsequent games and rematches are managed entirely from the app. The old standalone demo process was stopped; use **Add a demo opponent** in the lobby.

The [face-down prizes and knockout-sequencing OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/4252dbdf-2493-4a59-ad01-8c91c82de660) was published on 22 December 2026. Update `01a2a01a-42c5-78b1-b575-e2f8dcc55c1c` was verified at the preview delivery endpoint with the unchanged build-3 runtime. It adds the tap-to-take prize grid and sequences attack → elimination → prize/replacement choices. The app now consumes knockout logs before the engine completes its attack phase, avoiding late effects after the replacement was already chosen. This update requires no server restart, TV refresh or app reinstall; existing rooms remain active. Apply it from **Check for app updates → Restart**.

The [shuffle, draws and prize-reveal OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/6221f3e7-709e-49fb-af7c-e80a022bcd23) was published on 22 December 2026. Update `01a2a02e-bedd-729c-a5cb-55e688f584c6` was verified at the preview endpoint with the unchanged build-3 runtime and bundled official card-back asset. It adds opening shuffle/deal, server-confirmed turn draws, tap-to-continue prize flips, floating dismissible hints, live Energy/HP in the Active picker, larger cards on the fixed arena and a wider card inspection view. The arena does not scroll. No server restart or app reinstall is needed. Apply it from **Match menu → Check for app updates → Restart**. Animation timing and appearance still need a physical-iPhone playtest.

The [card-focus and play-effects OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/3beff935-52c4-46c5-aabb-39c484ce4711) was published on 23 December 2026. Update `01a2a041-2aa0-751e-ab89-6aa53bf18981` was verified at the preview endpoint for the unchanged build-3 runtime. It adds glowing full-card inspection, layered move panels, type-coloured arena lighting, richer attack particles, and distinct attachment/evolution/Trainer/Bench/switch/turn effects. The opening deal now takes roughly 3.2 seconds and uses thin single-plane flips. No server restart or reinstall is required; use **Match menu → Check for app updates → Restart**. Physical-iPhone appearance and timing remain to be checked.

The [card-back sizing correction](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/4bfbabc7-30b7-4898-81c5-d78e1d4d8a8c) was published on 23 December 2026. Update `01a2a044-2f05-79bc-a415-26437323083a` was verified at the preview endpoint for the unchanged build-3 runtime. The bundled image had retained its intrinsic 660 × 921 dimensions behind a smaller clipped frame. Explicit 100% width/height and contain scaling now fit the complete artwork in deck piles, prize choices and animated backs. TypeScript, lint and iOS export pass. Apply through **Check for app updates → Restart**; no reinstall or server restart is needed.

The [focused Pokémon details OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/d3b2e840-2c2a-4ad5-b12f-0575853c725d) was published on 23 December 2026. Update `01a2a21d-7495-7de3-bebf-5d6fc22aca98` was verified at the preview endpoint with the unchanged build-3 runtime. It replaces overlapping card overlays with an opaque details panel: compact Pokémon artwork, HP and attached Energy, selectable attacks and a fixed action button. Full-card artwork and the Bench retreat picker have separate views. All 39 mobile tests, TypeScript, lint and iOS export pass. Apply through **Match menu → Check for app updates → Restart**; no reinstall or server restart is needed. The final appearance still needs a physical-iPhone playtest.

The [Kanto deck-builder OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/b6fea462-6794-45a2-a896-eda1a668ec54) was published on 23 December 2026. Update `01a2a247-e97d-7cb7-9482-1daa63594e6b` was verified at the preview endpoint with the unchanged build-3 runtime. It adds the 151-species library, saved deck building, Pokémon Powers and additional effect choices, including Fossil placement and discard. Apply **Check for app updates → Restart**; no reinstall is needed. The BC-250 server supplies the library, local artwork and rules. Change room and scan the new TV code if the phone is still paired with the Mac.

The [Trainer draw OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/48e35661-dd6e-4ad4-ac4b-1a1faf9e0c54) was published on 23 December 2026. Update `01a2a275-0ce1-7398-937a-a18c3947fbab` was verified at the preview delivery endpoint with unchanged runtime `f04786bd85b81214ea198c062bc264f102c811d0`. Bill and Professor Oak now show the played Trainer before each drawn card flips and flies into the owner's hand, including duplicate card names. Non-prize draws have a shorter face-up pause. No reinstall or rules-server restart is needed.

The [hand stacks and replay fixes OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/d648b070-bb9c-40b0-be0e-525465e41035) was published on 23 December 2026. Update `01a2a2ab-d4a9-74b3-ac60-afd043295418` was verified at the preview delivery endpoint with the unchanged build-3 runtime. Identical cards share a two-card visual stack with a copy counter, while actions retain their actual hand indices. All pending Trainer/turn/prize arrivals are hidden before the new hand commits, then revealed individually after their animations. Replay remounts the board, and opening placements are bound to the exact hand and prompt to prevent stale Active/Bench previews. Own-hand mulligans automatically acknowledge the reshuffle; opponent bonus-card choices remain manual. The opening deal absorbs touches until it finishes or is skipped. Apply **Match menu → Check for app updates → Restart**; no reinstall or server restart is required.

Build 3 and its first OTA were published from an isolated copy of `mobile/`, avoiding the upstream simulator's separate monorepo dependencies. Use the same layout for subsequent releases. From the repository root:

```sh
release_dir=$(mktemp -d /private/tmp/pokemon-arena-release.XXXXXX)
rsync -a --exclude node_modules --exclude .expo --exclude dist --exclude ios --exclude android mobile/ "$release_dir/"
cd "$release_dir"
npm ci
EAS_NO_VCS=1 EAS_PROJECT_ROOT="$PWD" npx --yes eas-cli@28.5.0 update --channel preview --platform ios --environment preview --message 'Describe this update' --non-interactive
```

For a native change, run `EAS_NO_VCS=1 EAS_PROJECT_ROOT="$PWD" npx --yes eas-cli@28.5.0 build --platform ios --profile preview` from that prepared directory instead. Check the published OTA runtime against the installed build; fingerprint policy intentionally prevents incompatible updates from being delivered. Wesley has installed build 3 and played against the demo. The latest gestures and animation timing still need a physical-device check, and a two-iPhone/TV playtest remains outstanding.

## Verification

The Kanto scenery / hand-stack release passes 52 mobile tests, TypeScript, Expo lint and iOS export. Coverage includes duplicate physical indices, cancelling a stacked-card drag, hiding all Bill/Oak arrivals, stale setup drafts, and 40 real-engine match openings that exercise automatic mulligans and rematch resets. Packaged Godot tests verify all eight venues, tour rotation/reconnect persistence, a clear fighting area, reduced motion, mipmapped card images, all 151 voice streams, damaged-defender reactions, prevented damage and knockouts. All eight scenes were rendered and inspected on the BC-250 GPU; short captures reported 60 FPS, not a sustained benchmark. Native 0.3.0 was relaunched through Steam while rules PID 4593 and room A5RLEA's two seats were preserved. The phone's final gesture/animation appearance and TV audio levels still require physical-device playtesting.

The entrance update adds `arena/native/test_entrance.gd`, run with `godot --headless --path arena/native --script res://test_entrance.gd`. On the BC-250 it verified spherical shell bounds, uniform scale during flight, hinge opening, all 151 voice streams, entrance/evolution timing, cancellation, mute, reduced motion and music ducking/restoration. BC-250 GPU captures were inspected at 0.0, 0.35 and 0.95 seconds to check the round closed ball, mid-spin silhouette and lid opening. Voice source/coverage and decoding were checked; the audio-preview tool could not provide audible input to the agent, so final listening quality and TV levels still need a hardware playtest.

The native release passed 26 Arena tests and 43 mobile tests, native TypeScript, Expo lint and iOS export. New coverage checks native host privacy and room restoration, ignored display-client commands, all 170 move profiles, Trainer-before-draw sequencing, Bill drawing another Bill, and Oak replacing the hand. The preview OTA manifest was verified against the installed runtime. A Godot test loaded all 151 GLBs and exercised all 170 profiles and the Poké Ball trajectory without script errors. Actual OpenGL frames were rendered on the BC-250 GPU and inspected for the marble floor, model proportions and Flamethrower. The short captures reported 55–60 FPS after startup; this is not a sustained performance benchmark. Live iPhone gesture timing, sound levels on the TV and a two-player hardware match still need Wesley's playtest.

The Linux build was verified as an x86-64 ELF with embedded Godot project data. The bridge is a separate service, so the existing rules process and matches were not restarted. The native game creates/restores its own TV room; phones previously paired to the browser TV should scan its new code once. Artwork installation uses the original supplied collage and preserves other Steam entries and images.

```sh
npm run arena:verify
cd mobile
npm run check
npm run lint
npm run export:ios
node --experimental-strip-types --test test/*.test.mjs
```

The modern collection release passes 243 common-engine specs, 516 existing card-set specs, 41 Arena integration tests and 53 mobile behavior tests, plus TypeScript, lint and iOS export. It exercises every distinct modern printed attack through real prompts, private multiplayer projections, ownership enforcement, idempotent pack opening/purchasing and PiP credits. The exported Godot runtime verifies all 151 models and 235 modern attack profiles. Native GPU captures verify modern PNG artwork, model selection, Bai Jamjuree headings and menu layouts on the BC-250; the captured scenes ran at 60 fps. The final iPhone visual layout still needs device review. Both installed preview runtime fingerprints are preserved for OTA delivery.

The Arena tests exercise private-state projections, prompt ownership, duplicate-selection rejection, turn and energy rules, seat credentials, revision guards, duplicate action retries, four complete matches, and real Socket.IO clients reconnecting to the same private hand. Legal-move tests verify that probing leaves the full live state unchanged and that highlights follow Energy attachment, evolution and Bench requirements. The focused-details redesign passed all 39 mobile tests, native TypeScript, lint and iOS export. New selection tests confirm that inspecting an unavailable move cannot enable the fixed action button, and that live legal-move changes disable a previous selection. The earlier card-focus and play-effects release passed all 37 mobile tests, native TypeScript, lint and iOS export. New tests cover exact Energy destinations, before/after evolution art, public Trainer reveals, paid retreat timing including identical Pokémon, promotion, turn announcements, and cosmetic queues that preserve attack/knockout sequencing without blocking choices. The earlier shuffle/draw/prize-reveal release passed all 30 mobile tests, native TypeScript, lint and iOS export. Its additional coverage checks actual private hand arrivals, duplicate cards, last-prize reveals before results, reconnection resets, and live Energy/HP mapping for duplicate Bench Pokémon on either player side. A full engine game validates owner-only prize and draw reveals. The earlier prize/knockout release passed all 23 mobile tests, native TypeScript, lint and iOS export. Tests exercise six-to-one hidden prize selection against the real engine, single/multiple selection validation, immediate knockout cues on both player projections, and blocking choices until the elimination cue completes. The earlier attack/interaction release passed 18 mobile tests and 12 Arena tests. The phone-control release passed all 15 Arena tests, native TypeScript, lint and iOS export. Mobile tests cover setup, legal/smart drop targets, compact Energy layout, accurate End Turn notices, the expanding fan, attack deduplication, reconnect/rematch resets, delayed attack payments, knockout feedback and win/loss/draw outcomes. Two complete engine matches exercise the mobile attack feed. Socket tests verify demo Replay acceptance and preserved seats; server tests require both votes and reject rematches during play. Additional real-socket coverage runs the entire phone-only solo flow: add demo, start, concede, replay, lobby, deck change, remove demo, human join, leave and rejoin. TV tests verify automatic hosting, resume and expired-room recovery without clicks. Passing these does not replace a two-iPhone/TV hardware playtest; new gesture and animation changes still require physical-device verification.

## Credits

The game engine and original card implementations are from RyuuPlay, copyright Keeshii, retained under its MIT licence in `LICENSE`. Card scans are downloaded from RyuuPlay's configured image host; Pokémon artwork is downloaded from [PokeAPI/sprites](https://github.com/PokeAPI/sprites). The blue card back comes from the [official Pokémon TCG site](https://tcg.pokemon.com/assets/img/global/tcg-card-back-2x.jpg); run `node mobile/fetch-assets.cjs` before a fresh mobile export/build to download it. It is bundled in the app so matches do not need internet. Downloaded images are not committed to this fork. Pokémon names and artwork belong to their respective owners; this is an unofficial personal project.

### December 23 preview delivery

The collection/theme release is published to `preview` for both installed iOS runtimes:

- Build 4 runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`: update `01a2a328-de74-709a-af37-bd9b5c2f82cc`, group `b556a3b6-7870-4bbc-8b8e-b98183440aac`.
- Build 3 runtime `f04786bd85b81214ea198c062bc264f102c811d0`: update `01a2a329-8edc-7a12-9202-298575d9507b`, group `c1cb87e8-b61d-46c7-95f2-5619c00b714b`.

Both update manifests were checked directly against the Expo delivery endpoint. Use Settings or Match menu → Check for app updates → Restart. Scan the TV's room code after the approved server restart, pair the trainer profile, then open the Starter Arena Pack from Packs. The two starter packs were issued unopened; verification did not claim either profile or consume any user cards/points.

### Pack reveal and foil-wrapper update (23 December 2026)

Opening a pack now returns both its saved receipt and the updated inventory in one response. The phone shows the sealed pack before requesting the opening, rejects stale collection polls, refreshes when brought back to the foreground, and remembers the collection arena independently of a match. An interrupted reveal can be replayed from **Packs → Opened packs** without awarding more cards. Card-library loading failures have an explicit retry instead of falsely prompting an owner to open a starter.

All four pack tiers use local foil-wrapper artwork based on the app icon, including crimped seals and serrated edges. Opening tears the seal, performs a short shuffle and reveals thin, flipping cards. A starter's full 60-card deck appears as duplicate stacks, followed by its two bonus pulls. Artwork and generation prompts are in `mobile/assets/packs/README.md`.

The user's failed Wesley starter opening was reset with a SQLite backup, returning that same pack to unopened. Taryn's pack, paired sessions and points were preserved. The rules service was updated while the arena was idle; the TV reconnected in room `PZJ5CR`. Tests passed: 42 Arena integrations, 57 mobile behaviors, TypeScript/lint and iOS export, plus eight collection/PiP checks on the BC-250. Final touch interaction and reveal appearance require an iPhone check.

Preview delivery was verified for both installed runtimes: build 4 update `01a2a346-4aa8-734f-9de0-7c1b82bc7ac5` (group `b3bd4b7b-4226-4b36-8c75-16ca3c4b107f`), and build 3 update `01a2a347-1ff3-7109-9485-32010c2b0cfd` (group `cf94eeec-a645-42cd-88e4-e0e415c2edae`). Apply **Settings → Check for app updates → Restart**, then open the starter from **Packs**. No reinstall is needed.

### Owned-card deck filters (23 December 2026)

The deck builder lists only prints owned by the paired trainer, including when searching or viewing an existing deck. Swipe the type chips to filter Pokémon or Energy by Grass, Fire, Water, Lightning, Psychic, Fighting, Darkness, Metal, Dragon or Colorless. Search combines name, type, rarity and Pokédex number, with familiar aliases such as electric and steel. Clear filters resets the search and type together. Cards already used up in the draft remain visible for removal; adding further copies still respects ownership and deck limits. If an older draft contains unowned cards, its cleanup action removes them from the draft.

Six focused deck/filter tests, TypeScript, lint and iOS export passed. Preview delivery was verified for build 4 update `01a2a35d-fa8b-734a-96e8-b47623868cff` (group `f5ad6ea7-2cc0-42a2-a4c9-5be44f1bd6c2`) and build 3 update `01a2a35e-a82b-747e-b71d-b325186c56f2` (group `ec2aea37-84a1-4c5c-80f2-3086d04bfbba`). Apply **Settings → Check for app updates → Restart**. This release is phone-only and needs no arena restart.

## Special-attack audit and hurt reactions

Ponyta's Collect already drew a card in the server; the phone only animated normal turn draws and Classic Bill/Oak effects. Modern draws now carry a public count/source receipt, while identities remain private to the owner's hand. The phone animates every appended copy after an attack, Trainer or Ability, including cards joining an existing stack, and hides them until the reveal. Its fallback recognises existing modern draw logs on older hosts. Empty/short decks report the actual draw count.

The rules audit asserts the outcomes of all 156 distinct printed attacks with effect text in the supported collection. Additional cases cover short decks, coin failures, deferred effects, turn restrictions and attack-effect protection. Fixes include mandatory Grass Energy attachment for Helpful Slash, active-only damage modifiers applied before Weakness (without making non-damaging/failed attacks deal damage), Mimic Barrier comparing the opposing Active's Energy during bench attacks, protected switching, preserving effects on a protected Bye-Bye Flight target, and Reflective Barrier respecting attack-effect immunity.

The native TV client now uses a separate hurt player with six short nonverbal reaction variants. Canonical species height selects small, medium or large voices; consecutive hits alternate recordings. Entrance and evolution names remain separate. The pre-hit defender supplies the knockout reaction, while zero damage, cancellation and effects mute remain silent. Source recordings and their edits are credited in `arena/native/CREDITS.md`; regenerate with `python3 arena/prepare-hit-reactions.py` (FFmpeg and bsdtar required). Final TV sound balance needs a hardware listening check.

Validation: 238 Arena tests, 70 mobile behavior tests, TypeScript and Expo lint. Godot 4.8 on the Mac passes the native geometry/audio regression, loading all 151 entrance clips and six hit reactions and checking timing, cancellation, mute, prevented damage, knockouts and music restoration. BC-250 deployment is pending because the host at 192.168.0.235 was offline during this update; the LAN check found only the existing Mac server.

The phone draw fix was published and delivery-verified for both installed preview runtimes (build 4: [01a2a38a-b0a6-7494-ae98-3d8f5b9ea111](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/42bcd9d8-77c6-4610-9db8-9e974552b9cd); build 3: [01a2a38b-5d02-73eb-b38c-1af086f4debd](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/4fc922ba-1a57-4135-9280-ab315cbca53e)). Apply **Settings → Check for app updates → Restart**; no reinstall is needed.

## Always-on household service and public browser stadium — 23 December 2026

Public entry: **https://arena.wgdigital.net** (redirects to `/tv`). The dedicated `pokemon-arena` Docker Compose project runs on WASHD-DEV, independently of PiP's containers and the BC-250. Nginx terminates HTTPS and proxies HTTP/WebSocket traffic to `192.168.0.111:3011`. GoDaddy's existing updater now manages just the additional `arena.wgdigital.net` A record alongside its previous records; its existing ten-minute schedule maintains the address. Certbot handles renewal.

The iPhone collection service is fixed to the public HTTPS origin, independently of scanned TV addresses. Home, profile names, pack opening, owned cards, and saved decks work with no room or TV connected. Enter the TV room code to play; games, demo opponents, replay and exit remain phone-controlled. Matching EAS preview updates are published for installed builds 3 and 4. A new profile token is paired separately for the new origin; retired BC/Mac seats are discarded at startup.

The user explicitly chose a fresh database because the BC-250 was unavailable. Wesley and Taryn each have one unopened Starter Arena Pack, zero owned cards until opening, and zero initial points. Existing BC-250 data is untouched. One-time pairing codes are stored privately in `shared/data/profile-pairing.json`; never commit them or include them in a public display. The public room projection excludes profile pairing codes even when reached through a loopback proxy; an explicit display credential remains available for a trusted native TV.

Deployment source: `compose.household.yaml`, `arena/Dockerfile`, `arena/deploy/nginx.conf`. Server root: `/home/wesley/server/pokemon-arena`, with `current` pointing to a versioned release. Persistent `shared/data`, `shared/art`, `shared/models`, `shared/media`, and a private read-only PiP completion feed live outside the container image. Read-only container filesystem, non-root Node, dropped capabilities and no Docker socket. Startup refuses to silently create an empty database if its persistent mount is missing. `arena/deploy/backup.py` uses SQLite's online backup API, validates the copy and keeps pairing metadata private; a user timer runs daily at 04:20. The PiP host exporter runs separately every minute and writes an atomic minimal completion feed; the Arena container only reads that file. Historical completions before database creation earn no points.

Browser presentation now uses the same species dimensions, eight Kanto location palettes, and attack recipe module as Steam. Three.js implementations cover the native scenery (houses, trees, waterfalls, caves, ice, volcano and League), marble veining, polished materials, coloured arena lines, 24 move families, spherical Poké Ball throws, evolution, knockouts, Trainer reveals, private-safe card-back draw sequences, rotating lobby music, named entrances and separate hurt reactions. Bai Jamjuree italic headings and subheadings, cut panels and rectangular card holders match the native HUD. Models are fitted in their own space before the entrance root is scaled, preventing disappearing or offscreen fighters. Model cache retains at most six inactive/recent models plus any still in use.

Amazon Silk is explicitly targeted: automatic 720p rendering, a 30 fps render cap, no dynamic shadows and reduced particle/mote counts, while cards and text retain browser resolution. Remote cursor clicks and keyboard/D-pad focus are supported; Left/Right adjusts selectors and sliders. Enter unlocks audio; media pauses when hidden. Fullscreen is optional because browser policies vary. The bundle targets ES2020 and supplies `Array.at` for older browsers. WebGL 2 is required for 3D; if unavailable the same live public card board, match cues, sound and phone controls remain available. Fire TV Stick HD (1st Gen) is the user's target; physical Silk frame rate/audio/input verification remains outstanding. Desktop Chrome visual checks verified public HTTPS, loaded Pokémon/scenery, remote-style settings, live demo battle layout and knockout effects; the demo used an isolated in-memory local server and did not claim or open household packs.

The native BC-250 renderer remains available and visually unchanged. When the BC-250 returns, deploy the updated `native-bridge.cjs`, point `ARENA_SERVER` at `https://arena.wgdigital.net` and provision its trusted display token from `shared/display-token` (private file, never a URL). Stop the old BC collection backend after verifying the new connection, retaining its database backup. This cannot be activated while the BC-250 is offline.

Household/browser release verification: 246 Arena tests pass locally and in the release container, plus 72 mobile behavior tests, TypeScript, Expo lint and both iOS exports. The public JavaScript/CSS hashes match the tested build; HTTPS, WebSocket room hosting/resume, model/audio delivery, backup and PiP feed timers were checked. The active Linux release is `20261223T195301Z-silk`. No household starter pack was opened during verification.

Final preview delivery was verified for build 4 update `01a2a47c-0b83-7a4f-8917-0a5b7aadaf38` (group `90541d2f-53a5-4858-8487-047b1d6fe034`) and build 3 update `01a2a47b-53ef-7833-a8ff-78fd2d426300` (group `ee088903-a121-402a-9e69-e0d6cd7bb326`). Apply **Settings → Check for app updates → Restart**, then pair the fresh profile on the Play tab using its private one-time code. The Play address defaults to the public service, so entering only the TV room code is sufficient. Open **Packs → Starter Arena Pack** before readying a match. No reinstall is required.

## Collection artwork delivery and on-phone storage — 23 December 2026

The public proxy's shared API limiter rejected 134 artwork requests when the collection requested many scans together, leaving sticky, narrow placeholders. Artwork now has a separate unthrottled public route with a one-day HTTP cache; API limits remain in place. A graceful Nginx reload applied the change without restarting Arena or touching collections/matches. All 247 catalog image URLs returned images successfully in a concurrent public check after deployment. The collection now uses a three-column virtualized list and fixed card proportions instead of mounting every image at once.

The phone saves viewed scans and Pokémon portraits under its private Documents/arena-artwork-v1 directory. This storage survives app relaunches and OTA updates. Owned artwork downloads automatically while the app is open; Settings → Artwork on this iPhone → Save full artwork library downloads the remaining collection and portraits, with progress and a retry after interruption. Existing local files are used without a network request. Files are keyed by source URL, validated before atomic publication, and partial/error responses are discarded. Downloads are deduplicated and limited to three at once, with visible cards ahead of queued background work; local disk hits never wait for network jobs. Image decode errors invalidate damaged files and retry. If storage cannot be written, online image display remains available. All phone artwork surfaces use the same cache, including hand/board, inspection, prompts, pack reveals and the home hero. Profile data, pack awards and live matches still use the server.

Expo already includes the exact FileSystem native module in both installed previews. Metro resolves that locked dependency without changing native module versions or the installed runtime fingerprints. TypeScript and Expo lint pass, plus 77 mobile tests including persistent offline reuse across cache instances, duplicate requests, concurrency/priority, atomic failure cleanup, interrupted prefetch and damaged-file recovery. iPhone visual/device checks remain a user playtest.

Artwork-cache delivery was verified for both installed previews: build 4 update `01a2a499-2b10-7896-8669-b80907966b34` (group `444f582e-34a8-4e61-b0c2-40e6f9fca541`); build 3 update `01a2a49a-1631-7b19-ac98-721222d12c97` (group `89ba2168-b293-4773-9a03-3e8533fc935e`). Apply **Settings → Check for app updates → Restart**. No reinstall is needed. The Settings artwork panel offers the optional full-library download; completed image files remain on the phone.

## Offline collections and deferred deck sync — 23 December 2026

After one connected launch, the phone keeps the complete card catalog, the paired trainer's collection snapshot, saved decks and outstanding deck edits in its private Documents directory. Collection search, ownership/type filters, card inspection and deck creation/editing work after a disconnected app restart. Artwork uses the existing persistent image cache. The deck builder no longer needs its own live catalog request. Save/Save draft commits locally before reporting success; the phone retries sync every fifteen seconds while running, when returning to the foreground, and through Sync now. Offline and pending-change notices explain the state without repeatedly inserting a banner during ordinary background polls.

Collection files are scoped to the server and secure credential; tokens themselves remain in SecureStore. Catalog and trainer journals alternate complete snapshots so an interrupted write preserves the previous acknowledged save. Shared journal instances serialize writes. Pending edits overlay incoming server snapshots and remain durable until acknowledged. A newer edit made during an upload is rebased onto that acknowledgement and sent next. Pack opening/purchases and trainer-name changes remain online operations, serialized with refreshes so stale replies cannot rewind inventory or receipts. Owned-card checks apply to offline saves and remain authoritative on the server when syncing; rejected drafts stay on the phone for correction.

The deck endpoint accepts an optional expected deck snapshot, checks it and writes under one SQLite transaction, and accepts retries that already match the saved result. A conflict returns HTTP 409 with the current deck belonging to the authenticated trainer. The phone preserves the remote version and queues the latest local version under a fresh ID with an `(offline copy)` name; this copy is persisted before upload, preventing duplicate conflict copies after interruptions. Older clients remain compatible. This change needs no database schema migration and does not reset profiles, cards, packs, points or saved decks.

Validation: 249 Arena tests pass locally and in the release container, and 91 mobile tests pass with TypeScript, Expo lint and iOS exports for both installed runtimes. New cases cover disconnected restarts, lost acknowledgements, simultaneous edits, changes made during uploads, ownership rejection/recovery, stale-refresh serialization, storage failures, account isolation, journal recovery and authenticated conflict responses. The PiP command-connector test now explicitly disables ambient file-feed configuration so container checks use its test fixture. Physical iPhone airplane-mode interaction still needs a device playtest.

With the user's approval to clear the active room, the Linux service was restarted onto `20261223T205824Z-offline` after a verified SQLite backup. The container and public health endpoint are healthy, and deployed server hashes match the tested source. SQLite integrity is intact; both profiles, two saved decks and all 62 owned card copies were preserved.

Preview delivery was verified for build 4 update `01a2a4bb-00c3-7eab-b887-bd8557c69502` (group `c2bcda44-a4af-45db-91b1-f46500fb6be2`) and build 3 update `01a2a4ba-53df-761b-aa71-e561655ead1d` (group `2be79881-cc6c-4b57-8c39-a88aecba76c5`). Apply **Settings → Check for app updates → Restart**, then open once online to store the catalog and trainer snapshot. Collection browsing and saved deck edits then work offline and sync while the app is open again with a connection. Existing pairing and completed artwork downloads carry over; no reinstall is needed. Packs, points and live matches require a connection.

## Fire Stick rendering performance — 23 December 2026

The first-generation Fire Stick's reported issue is jerky stadium and battle animation. Automatic Silk detection and the explicit **Display → Graphics → Fire TV · smoother 3D** setting now use a lighter 3D path: Lambert lighting for Pokémon/scenery, specular marble with inexpensive flowing veins, no environment-map generation, multisample antialiasing, dynamic shadows or attack point lights, and smaller particle budgets. The 3D canvas starts at 960 pixels wide and adapts down to 640 when delivered frames stay slow; it recovers gradually after sustained smooth rendering. HTML card scans and text retain display resolution. The explicit High setting keeps the detailed materials and effects.

Static scenery is merged by material while retaining the full geometry, colours and positions. Across all eight constructed scenes, mesh count drops from 846 to 177 (79% before camera culling); Indigo drops from 264 to 19. Some background objects remain still while others animate. Frame pacing targets 30 fps on 50/60/120 Hz displays without catch-up bursts. Battle effects use elapsed wall time so dropped frames do not prolong attacks or Poké Ball throws. The Display menu shows delivered frame rate and current 3D resolution for on-device diagnosis; 30 fps is a target, not a measured Fire Stick result.

Fourteen focused browser tests pass, covering quality selection, pacing, adaptive detail/recovery, precise scenery bounds and triangle/colour preservation, materials, all supported attack families, model fitting, room resumption and attack/knockout ordering. The production browser bundle builds successfully. Computer-use failed with a closed native pipe, so final visual and Fire Stick frame-rate verification remains a device playtest; no alternate browser automation was used.

Browser release `20261223T211525Z-firetv` is live at `https://arena.wgdigital.net/tv?quality=fire`. Its bundle, legal notices and source map were verified against their local hashes. Nginx now serves `/dist/` from `/home/wesley/server/pokemon-arena/browser-current/dist/`, a symlink to a complete versioned `browser-releases/` directory; responses revalidate on refresh. A validated graceful Nginx reload left the Arena container PID, in-memory rooms and persistent collections untouched. No iPhone OTA is needed. Future browser releases must update this symlink as well as building the container bundle. For rollback of this first browser-only release, reinstall its saved `nginx.previous.conf`, validate Nginx and reload; `/dist/` then returns to the running container's bundle.

## Energy Pack — 23 December 2026

The requested pack is implemented at 20 PiP points for ten independently drawn Basic Energy cards. The user selected a random mixture rather than a chosen Energy type. Purchase retries preserve the original pack and charge once; opening retries return the same ten cards without re-awarding them. The new teal wrapper is bundled in `mobile/assets/packs/energy-v1.png`, with its generation prompt recorded alongside the other wrappers. Shop, sealed pack and reveal text share the correct contents; the Energy Pack has no rare-slot odds panel. Existing starter and booster rules remain compatible, with no database migration.

All 259 Arena tests pass locally and in the staged release container, and 92 mobile behavior tests pass with TypeScript, Expo lint and both iOS exports. Coverage includes the eight-type sampling pool, allowed duplicates, 20-point charge, retry/restart persistence, ownership, authenticated purchase/open responses, ten-card reveals and no duplicate awards. Production profiles and points were not used for pack testing.

Phone preview delivery is verified for build 4 update `01a2a4d4-e000-76cc-9e2c-1611b8b550b9` (group `8056d2a8-5f21-4b69-b82a-187c28b49354`) and build 3 update `01a2a4d6-5b19-785e-bbf8-80a9f47985a6` (group `d4e56404-4978-48d7-b383-bbdaad9c1f65`). Apply **Settings → Check for app updates → Restart**; no reinstall is required.

The user approved the restart and clearing the current room. After a fresh verified SQLite backup, server release `20261223T213338Z-energy` was activated and `current` updated. The container and public health check are healthy. Read-only checks of both trainer summaries confirm the Energy Pack costs 20 points and contains ten cards. Existing profiles, owned card counts, saved decks and all previous points-ledger entries were preserved; SQLite integrity is OK. No household pack was purchased or opened during verification. The separate Fire TV browser release remains active. Open Packs after applying the phone update to see the Energy Pack.


## Deck Builder menu and booster guarantees — 23 December 2026

The home menu now includes **Deck Builder**, opening saved decks directly without a TV connection. It retains owned-card filters, offline edits and queued syncing. Unpaired phones are directed to pair their trainer profile; an unavailable catalog shows a retry instead of an endless spinner.

The booster audit found that the old tiers shared seven filler cards and a single hit slot, allowing a Gold pack to contain only a regular rare even though its artwork/shiny odds were higher. At unchanged prices and eight cards per booster, Silver now replaces one Common with a guaranteed Rare/Double Rare Pokémon, while Gold replaces one Common with a guaranteed standard ex and gives its last slot 50% rare artwork / 50% shiny. Bronze remains unchanged. Starter bonuses still contain one Basic Energy and one Silver-odds hit. Previously opened receipts never reroll; existing unopened packs use the new rules. Shop and reveal descriptions follow server guarantee metadata, including during a staggered app/server rollout.

Validation: 262 Arena tests pass locally and in the release container; 93 mobile tests, TypeScript, Expo lint and both iOS exports pass. New coverage enumerates every rarity roll, preserves starter composition, verifies retry-safe awards and ensures old receipts do not change. No household cards or points were consumed during tests. Physical iPhone menu layout remains for device review.

Preview delivery was published and verified for build 4 update `01a2a4eb-d66e-7f8f-91e2-c5ceb4bce126` (group `af5c5ffd-2cb2-4ee4-a99a-81999502f73d`) and build 3 update `01a2a4ec-faa6-7cdb-883e-18b370592b1c` (group `751a7435-6634-4ef2-a01d-06cca8b82995`). Both native fingerprints are unchanged. Apply **Settings → Check for app updates → Restart**; no reinstall is required.

With approval to clear the connected room, server release `20261223T215929Z-decks-packs` was activated after verified backup `collection-20261223T220230397761Z.sqlite`. Public health, SQLite integrity and both trainer summaries confirm the new pack guarantees. Before/after comparisons preserve profiles, inventory, decks, pack receipts and points history. The separate Fire TV browser release remains active.


## Direct Play home screen — 23 December 2026

The large “A new way to play together” introductory panel and its decorative card fan are removed. Play now starts with the trainer profile and points, followed by unopened packs and stadium controls. The compact app heading, sync notices and menu remain available. Removed the unused panel styles and artwork import.

TypeScript and Expo lint pass. EAS exported and published both iOS bundles with unchanged native fingerprints; delivery was verified for build 4 update `01a2a4f2-921f-7b91-8e6c-6cd5e552b32d` (group `0e5e2176-a7ca-4a60-8c70-33213e679a7a`) and build 3 update `01a2a4f3-2f67-7f95-89cb-c5cff10b5798` (group `646c360c-4b3d-44e1-bb32-aad3861892e1`). Apply **Settings → Check for app updates → Restart**. This is a phone-only update; the Arena server and current room were left running.


## Collection Pokédex numbers — 23 December 2026

Each Pokémon entry shows its three-digit Kanto Pokédex number beneath the artwork and above its name, such as **#001** for Bulbasaur. Alternate artwork, ex and shiny prints share the species number. Trainer and Energy entries have no Pokédex label. VoiceOver includes the number, and the existing cached catalog supplies it offline.

TypeScript and Expo lint pass. All 217 Pokémon prints were checked against the Kanto roster, and the remaining 30 cards correctly have no Pokédex number. Both iOS bundles exported and published with unchanged native fingerprints. Preview delivery was verified for build 4 update `01a2a508-29be-755f-a9d3-74196517108b` (group `60cf95ea-c8b0-4e25-afe8-b7dc293effcd`) and build 3 update `01a2a508-ad26-7121-91e6-76bddc7e38e4` (group `74cd84c1-9493-49a6-a708-162bf0b25c1e`). Apply **Settings → Check for app updates → Restart**. No server restart or room reset was required.


## Rotating demo decks — 23 December 2026

The built-in practice opponent has ten themed 60-card decks: the two existing starters plus Venusaur, Raichu/Zapdos, Alakazam, Gengar, Machamp, Nidoking/Arbok, Safari and Dragonite teams. A room-local shuffled bag uses every deck once before reshuffling, avoids adjacent repeats across cycles, and rotates on phone Replay or a new game through the lobby. The initial lobby preview is retained when the first game starts. Duplicate commands, waiting replay votes and reconnects do not select another deck. All human ownership checks remain in place; no collection cards, packs or points are awarded by practice deck selection. Mixed-type Energy choices now reduce an actual printed attack-cost deficit instead of checking only the number of attachments.

All 276 Arena tests pass locally and in the isolated release container. Added checks cover legal deck sizes/copies, evolution parents, sufficient Basic Pokémon, supported Energy types, complete no-repeat cycles, unchanged human decks/ownership, private projections, lobby/replay behavior and twenty complete seeded battles across all ten decks. The real Socket.IO phone-control test verifies a different demo deck after Replay. No mobile code or native dependency changed, so existing iPhone previews already support this feature.

With the user’s approval to clear the connected room, release `20261223T223747Z-demo-rotation` was activated after verified backup `collection-20261223T225327822525Z.sqlite`. The container and public health check are healthy. The deployed module exposes all ten decks and passes a two-cycle no-repeat check. Before/after database comparisons confirm profiles, owned cards, saved decks, packs and points history were preserved; SQLite integrity is OK. The separate Fire TV browser release remains active. Rejoin using the new TV room code and enable the demo from the phone; no app update is required.

## Deck-building tips and live composition — 23 December 2026

The Deck Builder includes an expandable guide on its home screen and above the editable card grid. Suggested starting ranges are 14–20 Pokémon, 24–30 Trainers and 14–20 Energy, with a concrete 16/24/20 example matching both Arena starter decks. These are optional Arena recommendations, not extra legality rules or a universal competitive ratio. Tips explain Basic Pokémon, evolution lines, draw/search/switch Trainers, matching Energy to attacks and tuning the deck after playing. The linked [official deck-building guide](https://asia.pokemon-card.com/sg/deck/first-deck/) provides further reading.

Editing a deck shows live Pokémon, Trainer, Energy and Basic Pokémon counts. Totals include every copy and artwork version across the complete draft, independently of search/type filters. Missing library entries are reported separately; Fossil Trainers do not inflate the Basic count. The guide scrolls with the card grid and its longer tips stay collapsed initially. All guidance and counts work offline using the cached catalog. Existing ownership, save and sync behavior is unchanged.

Validation: all 96 mobile behavior tests pass, plus TypeScript and Expo lint. New cases verify both real starter compositions, repeated and alternate prints, Fossil categorization, empty/unknown entries and legal decks outside the suggested ranges. Physical iPhone layout remains for device review. This phone-only change does not require restarting Arena or clearing a match.

Preview delivery was published and verified for build 4 update `01a2a529-7464-762e-91c9-8c50ae6c960d` (group `c2e6b083-ab87-48ce-91ee-5fc0cafc5395`) and build 3 update `01a2a529-ffd8-725b-a2c0-1bfb48c903b0` (group `cc882de5-b7f0-44fe-b03b-b3d12b73da29`). Both native fingerprints are unchanged and both iOS exports succeeded. Apply **Settings → Check for app updates → Restart**; no reinstall is required.

## Boulder Badge Challenge — 24 December 2026

Phase 1 adds a separate Kanto Gym Challenge alongside Quick Battle. The phone has an eight-stop progression trail, Brock's Boulder challenge and a trophy cabinet cached with the trainer profile for offline viewing. Seven further gyms and the Elite Four are labelled as future content and cannot be selected through the server. Entry is phone-controlled from **Play → Gyms & trophy cabinet**, after joining a TV room; owned-deck validation remains unchanged. Brock uses the existing Boulder Brawlers deck. Challenge Replay and lobby restarts retain the same opponent and deck, while Quick Battle retains the ten-deck practice rotation and unchanged two-human flow.

Both TV implementations select the existing Mt. Moon scenery for the challenge, regardless of the user's scenery preference; returning to Quick Battle restores that preference. Lobby and completed-match panels identify the gym and badge result. The phone shows server-confirmed badge text and “Rematch Brock”, and refreshes its cached profile after receiving the result. No native modules or new media assets are required, and Fire TV rendering settings, budgets and animation timing are unchanged.

Additive migration `001-kanto-gyms` creates `arena_migrations`, `gym_results` and `trainer_badges`. A server-generated match ID and authenticated trainer identity are captured when a gym match starts. Only a finished engine win without concession earns the badge. Result recording and the unique trainer/badge award share one transaction; duplicate requests return the original receipt, repeat wins preserve the first earned date, and write failures can retry before replay/lobby clears the finished match. Loss, draw and either player's concession award nothing. There is no client badge-award endpoint. No existing tables, PiP credits, pack ratios or collection ownership rules change.

Local validation passes 282 Arena tests, 99 mobile behavior tests, TypeScript, Expo lint and the browser production bundle. New tests use separate in-memory/temporary databases with test-only trainer profiles. They verify additive migration, restart persistence, atomic failure recovery, duplicate requests, all outcomes, private projections, offline snapshots and old-server compatibility. The full phone/TV protocol flow uses actual Socket.IO clients and the TV session controller: host, pair/join, choose a gym, ready/opening choices, authoritative finishing attack, badge, reconnect, rematch, return to practice, rotated replay and a two-human match. Two additional complete gym games run through legal private moves. Every existing household table is compared before/after the challenge tests.

Physical testing still needed: iPhone layout and gestures through the map/lobby/results; a two-iPhone/TV session; offline trophy viewing after an app restart; Mt. Moon and badge-result readability/performance on first-generation Fire TV Silk; BC-250 Steam presentation. The computer-use browser inventory still reports “native pipe closed before response”; no alternative browser automation was used. See `ROADMAP.md` for the remaining phases and boundaries.

All 282 tests also pass in the staged Linux container without household mounts. Godot 4.8 passes the isolated native presentation test: challenges force Mt. Moon and returning to Quick Battle restores the chosen scenery. Both iOS exports succeed and retain the installed build-4/build-3 fingerprints (`e388621163c155240fe0af9bfcdcb504c98c7d62` / `f04786bd85b81214ea198c062bc264f102c811d0`).

Active release: `/home/wesley/server/pokemon-arena/releases/20261224T103626Z-gym-boulder`, image `pokemon-arena:20261224T103626Z-gym-boulder`; `browser-current` serves the matching `browser-releases/20261224T103626Z-gym-boulder` bundle. The user approved clearing rooms and the release was activated after verified backup `collection-20261224T110631411207Z.sqlite`. Public health, container health and SQLite integrity pass; the public TV JavaScript hash matches the tested local and container bundle. Existing profiles, sessions, inventory, ledger, packs and decks are unchanged. The migration is recorded and no household badges or test results were issued during deployment. The BC-250 package remains a separate hardware installation.

The standalone Steam-compatible Linux executable is also staged at `releases/20261224T103626Z-gym-boulder/.verification/PokemonArena.x86_64`. It is an x86-64 ELF with an embedded Godot project. The gym test passes against that embedded content, and the exported runtime's isolated self-test passes all 151 models and 235 move profiles, plus entrance, sizing and menu checks. These are headless checks, not measurements on the BC-250 or Fire TV. Installation remains pending; no existing Steam game was replaced.

The initial activation check automatically rolled back because the existing PiP importer updates `pip_last_sync` on startup. Read-only comparison confirmed that this timestamp was the only setting change and all household data was intact. Activation then succeeded with only that routine timestamp excluded; all other settings and core table comparisons remained strict. The approved restart cleared in-memory rooms as expected.

Phone preview delivery is published and verified for build 4 update `01a2a7bc-ec3d-7e92-b956-c31e723a888e` (group `b4d32806-b091-4ec8-8f67-7c1bbda6dcc9`) and build 3 update `01a2a7bc-10f5-7d16-b5ff-5d4f6318fc8b` (group `0756455d-a315-4e4c-8938-bf053aaa75e0`). Both fingerprints are unchanged. Refresh the TV page, apply **Settings → Check for app updates → Restart**, join the new TV room code, and open **Play → Gyms & trophy cabinet**. No reinstall is needed.

## Pokédex, wishlists and family discoveries — Phase 2

Implemented on `feat/couch-arena` after the user approved moving on while BC-250 remains unavailable. Collection now has Pokédex, Cards and Family views: all 151 species count independently from 247 supported prints, with separate Pokémon-print, rare and shiny totals. Species pages group alternate artwork, ex and shiny variants; search supports names and `#004`-style numbers. Cards retain owned/all/rare/shiny filters and full inspection. A personal wishlist can target any version of a species or an exact print, including Trainer and Energy cards. Wishes remain until explicitly removed, even after discovery.

The authenticated profile response includes derived species progress, its private wishlist and household discovery aggregates. Family progress is a union of species, with each trainer's name and aggregate print/rarity counts; it does not expose another trainer's exact inventory, wishlist, deck, balance or pack receipts, and it never authorizes using their cards. The existing catalog, artwork and account-scoped snapshot caches support offline browsing. Family data is a dated snapshot offline.

Migration `002-pokedex-wishlist` adds only `profile_wishlist` and `wishlist_requests`, plus its migration record. Wishlist requests are authenticated sets with per-profile idempotency receipts, committed in one transaction. A duplicate request returns current preferences without reapplying its old intent; a new accepted preference for the same target wins, while different targets merge. Pending preferences are saved before the phone reports success, coalesced per target, retained through restart/re-pairing for the same trainer, and matched by change ID on acknowledgement so edits during uploads survive. Invalid pending changes remain visible for review/discard. Older journal formats and servers without wishlist capability remain readable; enabling wishes requires one successful compatible server refresh.

All 288 Arena tests pass locally and in the isolated staged Linux image, alongside 113 mobile tests, TypeScript, Expo lint and iOS exports for both installed runtimes. Coverage includes all 151 species and 217 Pokémon prints, variant/rarity separation, additive migration and persistence, unchanged existing tables and badges, authentication and spoofed profile IDs, privacy, duplicate/lost-ack requests, transactional failure rollback, offline restarts, concurrent edits, other-device removals, journal/storage failures and existing deck ownership/sync. Full regressions include Boulder outcomes/rematches, rotating practice, two-human play and the phone/TV entry protocol. No live household data was used or changed by these tests.

Active backend: `/home/wesley/server/pokemon-arena/releases/20261224T-phase2-pokedex`, image `pokemon-arena:20261224T-phase2-pokedex`. The approved restart followed verified backup `collection-20261224T140840637632Z.sqlite` and a private snapshot of every existing household table, including badges. Integrity and strict before/after comparisons pass; only the routine PiP sync timestamp may advance. Migration 002 is recorded and no preferences were created during deployment. TV JS, source map and legal-file hashes are byte-for-byte identical to the previous live release, so the existing browser symlink and all Fire TV settings remain unchanged. BC-250's Phase 1 package remains staged in the prior release's `.verification` directory.

Both installed iOS fingerprints remain `e388621163c155240fe0af9bfcdcb504c98c7d62` (build 4) and `f04786bd85b81214ea198c062bc264f102c811d0` (build 3). Both matching Phase 2 preview OTAs are published and delivery-verified: build 4 update `01a2a862-9b76-757b-b059-2e3eeb03fddc` (group `8f40884d-ea51-4601-8693-793d899cef77`), build 3 update `01a2a863-ce93-718a-ab83-5185d684c034` (group `403454c5-1b27-41c7-bdb1-4057fad0d781`). Apply Settings → Check for app updates → Restart; no reinstall is required. Collection → Pokédex / Cards / Family is available without the BC-250.

The user has authorized phase-boundary restarts while not using Arena. Continue taking verified backups and preserving all household tables, with the normal PiP sync timestamp exception. No need to ask again for those restarts unless circumstances change or actual play resumes. This does not authorize spending points, modifying collections for tests, or implementing the proposed duplicate exchange without review.

[Duplicate exchange](DUPLICATE_EXCHANGE.md) is a reviewable design only. There is no new trading endpoint, duplicate conversion, ownership write, PiP reward change or pack-economy change. Phase 3 is documented below. iPhone visual/touch/airplane-mode testing and final Silk/BC-250 physical checks are recorded in [ROADMAP.md](ROADMAP.md); automated protocol and export checks are not presented as device playtests.

## Intelligent deck builder and isolated loan practice — Phase 3

Deck Builder → Build around my favourites proposes a deck for one or two selected Pokémon. Owned mode runs entirely against the cached catalog and real inventory, respects every print quantity and the four-copy name limit across alternate artwork, follows evolution and Fossil chains and plans Basic Energy from actual attack costs. Draw/search/recovery Trainers are favoured. Each plan explains its choices and shortages; insufficient collections remain explicit drafts rather than gaining cards. All 151 species can generate a complete legal plan when the required stock exists. These deterministic recommendations are starting points, not claims of an optimal competitive deck.

The existing editor remains available, including offline saving. Deck advice identifies missing evolution parents and Energy gaps and suggests owned spare-copy swaps that require a tap to apply. The helper never automatically saves or spends points. A separate Loan-card test mode uses a virtual planning inventory; its editor cannot invoke the save-deck path and clearly lists temporary cards. Testing requires a paired trainer in a solo Quick Battle lobby. The server validates the complete 60-card list and stores the loan loadout only in that room, retaining the previous owned loadout for restoration. No collection/database migration is needed.

The loan mode creates or reuses a rotating demo opponent. It rejects gyms, second humans, profile changes and removal of its opponent; normal save/configure paths still enforce ownership even if a client supplies loan flags. Readiness and rematches revalidate training scope. The match is marked `training`, and progression completion explicitly excludes it. Reconnect and replay retain the test; returning to the lobby, exiting the test or leaving restores the owned loadout. Duplicate commands do not recreate the opponent, and an exit request outside test mode cannot unready a two-human game. Future league/progression recording must continue excluding training matches.

Phone lobby, battle and result screens, browser TV and the standalone runtime label loan practice and its lack of badges/records. Existing models, audio, scenery, card images and Fire TV rendering settings/budgets are unchanged. The browser bundle changes only to present the new mode. New standalone artifacts are staged separately; the BC-250 is not required to manage collections or build decks.

Validation passes 295 Arena tests locally and in the isolated Linux release, plus 121 mobile tests, TypeScript, Expo lint, browser bundling and both iOS exports with unchanged installed runtime fingerprints. Generator coverage includes every Kanto species, real owned starter stock, alternate-print limits, mixed favourites, Fossils, Dragonite's Water/Lightning requirements, insufficient ownership, safe swaps and unchanged inputs. Loan tests cover authoritative finishing attacks and concessions, server ownership/progression boundaries, malformed requests, loadout restoration, demo rotation, private TV projections and real phone/TV Socket.IO entry/reconnect/replay/exit. Temporary test profiles/databases are used exclusively. The Linux native presentation test and exported embedded test pass, and the standalone runtime self-test validates all 151 models, 235 move profiles, entrances, sizing and menu.

Active release: `releases/20261224T-phase3-decks`, image `pokemon-arena:20261224T-phase3-decks`, browser bundle `browser-releases/20261224T-phase3-decks`. Activation used the user's continuing restart permission and verified backup `collection-20261224T142421576342Z.sqlite`. All existing household records, settings (except PiP's routine sync timestamp), migrations and badges match the pre-restart snapshot; no ownership or progression was awarded during verification. Public health and the container health check pass. Public TV JavaScript matches tested hash `4e004f58ae62f74df0d5f4a11a7e3fe1b29c8a2594dc4c582931dc7ede309b24`.

The standalone executable is `.verification/PokemonArena.x86_64` within that release. Its embedded presentation test and runtime self-test pass; installation on BC-250 remains pending. Physical-device checks are listed in ROADMAP.md. Subsequent phase releases are recorded below.

Phase 3 phone delivery is published and verified: build 4 update `01a2a872-6b32-720f-a381-c63725e76cd2` (group `d92f1bbe-f011-4f09-807e-c9e7057f06d4`), build 3 update `01a2a871-c918-70a5-93ca-96283c7cecb3` (group `1b003b50-09ea-494c-a753-5d6ca81703ea`). Both installed native fingerprints are unchanged. Apply **Settings → Check for app updates → Restart**; no reinstall is required. Open **Deck Builder → Build around my favourites** for owned plans or solo loan tests.

### Living Room League — Phase 4

Play → League & records adds optional best-of-three play between paired trainers. Each chooses an owned deck before starting; both phones ready up and request subsequent rounds. First to two wins takes the series, draws replay without a point, concessions lose the current round, and disconnects do not lose games. Completed two-human Quick Battles also contribute to head-to-head and deck statistics. Demo, gym and loan tests are excluded.

Migration `003-living-room-league` is additive. A transaction records each authoritative match once together with both trainer results and the series score. Composition keys group the same deck even if reordered; different card lists get separate statistics. No household economy or ownership writes occur. An unfinished series survives server restart; the original two trainers rejoin and choose Resume with its fixed loadouts and completed score. An interrupted round starts over. Explicit close/leave preserves prior rounds but declares no series winner. Public TV projections contain score/names, never stored loadouts or private records.

Phase 4 verification: 298 local Arena tests, 123 mobile tests, TypeScript and Expo lint pass. Both installed iOS runtime fingerprints remain unchanged and both exports pass. Linux image, native export and OTA activation records follow below. Pending physical checks: two iPhone series entry/replay/resume, cached records offline, first-generation Silk scoreboard/celebration, BC-250 runtime when powered on.

Phase 4 activated on 24 December 2026 after backup `collection-20261224T144004685146Z.sqlite`. Release/image/browser tag: `20261224T-phase4-league`; implementation commit `6df0299`. All 298 isolated Linux tests pass. Native export, embedded presentation and runtime self-tests pass. Existing tables and migration timestamps were preserved; only the normal `pip_last_sync` timestamp may advance. Public health is healthy and `tv.js` SHA-256 is `c1891e1e9c2ec4fed2a4468534e5a75b483effe951358029feb4b1143a7aafbf`. BC-250 installation remains pending.

Phase 4 phone OTAs published and manifest-delivery verified on preview: build 3 update `01a2a87f-43f6-788e-8947-e685bb3ef2f2` (group `7369d424-4ace-4eed-81b3-a7e57901d457`, runtime `f04786bd85b81214ea198c062bc264f102c811d0`); build 4 update `01a2a87f-cf82-7745-8f7a-3847494612ec` (group `785a2c0f-37aa-4cdd-8c35-f20a90acf57d`, runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`); no reinstall required.

### Opponents and coaching — Phase 5

Practice lobbies expose Gentle, Standard and Tactical with server validation; Brock remains Standard. The private-view policy now plans mixed Energy and future visible evolutions, holds Blastoise ammunition, prioritizes deck attackers and legal knockouts, supports Bench attacks/healing, and uses tactical retreats. It cannot inspect hidden cards or future outcomes. The existing action budget bounds support loops. Match menu adds an optional, locally saved beginner coach that describes legal actions without executing them or resizing the arena. No database or economy change.

303 local Arena suite tests plus the phone/TV difficulty flow and 125 mobile tests pass, with TypeScript, Expo lint and TV build. Remaining device checks are recorded in ROADMAP.md.

Phase 5 activated after verified backup `collection-20261224T144918372886Z.sqlite`; release/image/browser tag `20261224T-phase5-coaching`, implementation `3ed7a44`. All 304 isolated Linux tests pass. Both installed iOS fingerprints/exports and the native export/embedded/runtime checks pass. Strict comparison preserved every existing household table and migration timestamp, apart from the normal PiP sync timestamp. Public health passes and TV SHA-256 matches `4c9c914b73b697ae774aa559f1ee7735e0f3f783dd5aca2511eecfe32450af3b`.

Phase 5 compatible preview OTAs published and manifest-delivery verified: build 3 update `01a2a887-b6fe-7c9f-9cc3-df785a4d0776` (group `50905216-4f6f-4f01-8c49-ce6691e71dac`, runtime `f04786bd85b81214ea198c062bc264f102c811d0`); build 4 update `01a2a888-5619-71b2-849f-a9f96060ec28` (group `019c744d-3ec6-400c-b062-577731926ef8`, runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`); no reinstall required.

### Match insights — Phase 6

Authoritative live-engine events capture applied attack damage, knockouts, evolutions, attack names and public Prize-count changes. Damage counters remain separate; healing/status effects are not counted as attack damage. Results and private recent history show damage, biggest hits, knockouts, Prizes, decisive moments and one deck suggestion. Both TV runtimes present up to three public moments after final effects; replay/exit remains on phones.

Migration `004-match-insights` adds only `match_reports` and `trainer_reports`. Reports contain no hidden hands, ordered decks, prompts, unrevealed Prize identities or credentials. Summaries go only to participating profiles, while the current room gets public highlights. Keep the latest 30 reports per trainer and at most 256 public events per report; aggregate totals span the match. Permanent league and badge records remain independent. Loan practice reports are ephemeral. Device layout/recap tests remain recorded in ROADMAP.md.

Phase 6 activated after backup `collection-20261224T150103535750Z.sqlite`; release/image/browser tag `20261224T-phase6-insights`, implementation `5a8b325`, additional attack-capture audit `1e19655`. All 310 isolated Linux tests pass, along with 157 special-attack audit tests with capture enabled, 126 mobile tests, TypeScript/lint, both iOS fingerprints/exports, and native export/presentation/runtime checks. Strict comparison preserved existing household tables and migration timestamps, apart from normal PiP sync time. Public TV SHA-256 matches `1b732bdf27a2c54d78c182417355d1349afa1070be9d835f12797205e2cb857d`.

Phase 6 compatible preview OTAs published and manifest-delivery verified: build 3 update `01a2a892-9c1e-7076-bc02-6077bc6660bc` (group `070e0058-5525-4e09-a761-ac27c1bb4bc8`, runtime `f04786bd85b81214ea198c062bc264f102c811d0`); build 4 update `01a2a893-997e-7b4d-9f58-080a499e1d00` (group `99b22bd6-e356-441f-b706-e7b3bd4e8ce3`, runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`); no reinstall required. The staged native HUD also refreshes through the bounded recap interval.

### Cinematic presentation — Phase 7

Both TVs now introduce trainers for each new match/rematch, focus attack/evolution camera motion, emphasize knockouts and present a gold-toned winner podium. Cinematic/Express/Reduced Motion settings control effect timing; Express caps at 750 ms, reduced at 450 ms. Extra camera motion is disabled for low-detail/Fire TV graphics and browser system reduced motion takes priority. Phone match settings add saved presentation preferences and opt-in, deduplicated/rate-limited vibration using the existing runtime.

Catch-up animation queues are bounded to 16 TV cues and 12 phone cues, retaining the current cue and most recent events. Old presentation backlog can be skipped without changing game state. No database/economy changes, additional iOS native dependency, new audio generation or fetched audio. Local verification passes 313 Arena tests, 129 mobile tests, TypeScript, lint and TV build. Physical device checks remain explicitly pending in ROADMAP.md.

Phase 7 activated after verified backup `collection-20261224T151133413063Z.sqlite`; final release/image/browser tag `20261224T-phase7-cinematic`, implementation `17ceea1`, renderer cleanup `8d1afff`. All 313 tests pass locally and in the isolated Linux image. After the final presentation adjustments, 21 browser/native entry, timing and performance tests pass against the final image. Also verified 129 phone tests, TypeScript, lint, both installed iOS fingerprints/exports, native export/embedded checks and the 151-model/235-move runtime self-test, including podium appearance/reset.

The final activation preserved every existing household table and migration timestamp, apart from routine PiP sync time. Public health passes. Final TV SHA-256: `ba7cd6f2a79b33cd4df19cd755017d13a58fea3abebb2c4e968e6e6ac6917269`. The BC-250 package is staged at `/home/wesley/server/pokemon-arena/releases/20261224T-phase7-cinematic/.verification/PokemonArena.x86_64`; installation waits for the device. Refresh the browser TV to load the latest presentation.

Phase 7 compatible preview OTAs are published and manifest-delivery verified: build 3 update `01a2a89c-44a5-702d-ac7c-3620290f298e` (group `b61978f9-208b-4be7-a8c3-c28ef623f7bf`, runtime `f04786bd85b81214ea198c062bc264f102c811d0`); build 4 update `01a2a89e-bbf1-7179-8b9c-0fe1d61d2945` (group `cf0f4c02-8320-4b71-bf91-491b48b7b22d`, runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`). Apply Settings → Check for app updates → Restart; no reinstall is needed.

All seven initial roadmap deliverables are now deployed through their independent phase boundaries. Quick Battle remains available. The seven later gyms and Elite Four are future content; duplicate exchange remains a proposal requiring review. Physical iPhone/Silk checks and BC-250 installation remain pending as detailed in ROADMAP.md.

### Illustrated TV arenas and Brock identity

Display → Graphics → Illustrated arena is a lightweight browser alternative. Automatic chooses it for Silk/AFT/Fire TV user agents; explicit High, Smooth and Fire TV 3D choices stay available. A failed 3D startup falls back to Illustrated rather than an empty stadium. This path imports no Three/WebGL or models, has no continuous scene render loop, and uses one pre-rendered background plus two cached Pokémon cutouts. Existing finite battle cues, elemental attacks, Poké Ball entrances, KO ordering, public card panels, recap and phone controls remain. Reduced/Express presentation suppresses sprite motion; images have card/text fallbacks and species sizing distinguishes smaller Pokémon from evolved forms.

The Boulder challenge gets an illustrated Pewter Gym interior with marble, boulders and warm lighting. Other illustrated matches use Kanto Field. These are the first two illustrated venues; the existing eight-location tour remains available in 3D. Changing presentation does not change Brock's deck, rules, badge conditions or rematch identity. Native BC-250 scenery is unchanged.

All browser graphics modes show Brock's local official character artwork in the challenge lobby, introduction and trainer panel. Ordinary practice with the Boulder deck does not impersonate Brock. Artwork sources, installation command and exact generation prompts are recorded in `arena/artwork-sources/illustrated-arenas.md`. Generated backgrounds live in `arena/public/scenes`; build copies them and the CSS into the versioned `/dist/` release. Brock's portrait stays in the shared art directory under the existing local-asset policy.

The TV build now splits the 3D renderer into a lazy chunk. A build-time dependency-graph assertion ensures the eager client contains no Three, stadium or model module. The illustrated entry and its shared JavaScript are approximately 49 KB uncompressed, versus the previously combined approximately 680 KB bundle; each still background is approximately 545 KB and loads only when selected. This is a payload/rendering-work reduction, not a measured Fire Stick FPS claim.

Validation: 22 targeted renderer, lifecycle, motion, species-size, missing-art, public gym/phone/TV, rematch, league and difficulty tests pass locally. The production TV build passes its dependency-graph guard. Current browser inventory again reports a closed native pipe; no alternative headless browser automation or physical Silk playtest is claimed. Check 720p text/portrait spacing, remote selection, sprite alignment and battle smoothness on the Fire Stick.

Browser-only release `20261224T-illustrated-brock` is live. All 22 targeted checks also pass in an isolated, read-only Linux container. Every public JS/chunk/map/CSS/background asset and the local Brock portrait matched the staged hashes; TV entry SHA-256 is `09c2877c1e6194d224e3acd76f3e0b649dcff99a6d966f624e2bda496ef800d4`. The existing Arena container remained healthy with PID `1191780`; no restart, production room reset, database migration, collection change or iPhone OTA occurred. The previous browser release is recorded in the new release’s `.verification/previous-browser` for rollback. Apply by refreshing `/tv?quality=illustrated` or selecting Display → Graphics → Illustrated arena. Explicit saved/query 3D selections are respected.

At the user’s request, direct ChatGPT in-app browser creation was attempted as well as browser inventory. Both failed with `native pipe closed before response` before a preview opened. The actual 720p Silk visual/performance check remains pending; automated tests are not presented as a browser playtest.
