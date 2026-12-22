# Pokémon Arena

A personal couch-play fork of [RyuuPlay](https://github.com/keeshii/ryuu-play): a React Native iPhone app for each private hand, and a shared TV arena hosted on a BC-250 running CachyOS with Steam.

## What this preview implements

- Two players join a six-character room. Scanning its QR code inside the iOS app fills both the local server address and room code.
- Native React Native controls for hands, opening Pokémon, playing cards, attacks, evolution, energy payments, retreat, Trainer cards, prize choices and post-knockout promotion.
- A personal phone playmat for your own Active Pokémon, Bench, piles and hand; the opponent's board is on the TV. The larger fanned hand spreads as you scroll, raising and straightening the centre card in front of its neighbours so its whole face is visible. The first and last cards can also be centred. Tap a side card to bring it forward, or tap the centre card to inspect it.
- Playable cards glow; drag a Basic Pokémon into the Active Spot during setup and then onto the Bench, drag Energy onto a Pokémon, or drag an evolution onto its matching Pokémon. Trainers can be dropped onto the playmat. Inspection provides alternative play controls; tap your Active Pokémon to attack or retreat. Required rule prompts still show any cards needed to make a choice.
- Drops infer a single legal target after a deliberate forward lift; when several targets are available, the nearest highlights as the card approaches. Failed or cancelled drags stay visible and spring back to their measured hand position. Blocked evolutions explain the missing base or timing rule.
- Active and Bench slots reserve space for Energy count badges. A dedicated Moves panel shows readable attack names, costs and descriptions. Pop-ups have a fixed top-right close button. End Turn only warns about actions the engine currently allows.
- Phone attacks show directional type-coloured effects, an Active-card lunge or impact, named attack banners, observed HP loss and knockout cues. Other opponent plays show short notices. Initial joins and reconnections skip old animations; attacks with Energy-payment prompts wait for resolution. Effects respect Reduce Motion.
- Victory, defeat and draw screens offer Replay, Exit and final-board review. Both seated players must vote Replay before a fresh match starts; the demo player automatically accepts.
- Playable-card and target highlights come from private server projections. The server probes isolated copies through its existing rules engine, including Energy limits, evolution timing and Trainer requirements. Probes do not change the real match or settle random choices. Gestures carry the board revision they began with, so an interrupted or stale drag cannot play a different hand card.
- The existing RyuuPlay engine owns rules and card effects. Clients cannot choose coin-flip outcomes or deck order. The TV and other player never receive private hands or prompts.
- Two 60-card **classic practice decks**, Ember Club and Tidal Club. Both players can choose either. These are starter fixtures, not competitively balanced decks or current Standard format. In particular, the Water deck has a type advantage over Fire.
- The TV shows public active Pokémon, HP, energies, conditions, benches, prize/hand/deck counts, a battle feed and simple attack effects.
- Phone sleep/disconnection preserves the seat, with a saved session token and reconnect on foreground. Both phones can request Replay after the game ends; the TV can also reset to the lobby.
- Preview EAS builds and compatible OTA updates use account `wesleycjgpreview`, channel `preview`, fingerprint runtime policy and remote build numbers, following the existing PiP setup.

This is a first playable preview, with a 2D TV arena. It does not yet implement 3D animated battles, arbitrary deck imports, personal card-collection management, persistent matches across server restarts, or the whole modern card pool. A card image alone does not implement its effects.

## Start locally (Node 22)

From the repository root:

```sh
npm ci --ignore-scripts --workspace=@ptcg/common --workspace=@ptcg/sets --workspace=@ptcg/server --workspace=@ptcg/simple-bot
npm run arena:build
npm ci --prefix arena --workspaces=false
npm run arena:art
npm run arena:start
```

The separate Arena server does not use the upstream account database or native SQLite module; ignoring upstream install scripts is intentional. The original simulator remains in `packages/`.

Open `http://localhost:3000/tv` on the TV host and create a room. In the iPhone app, tap **Scan the TV’s room code**. Alternatively, enter the host's LAN address (for example `http://192.168.1.100:3000`) and the six-character code. Pick a deck on each phone and tap **I’m ready**. Each player selects their opening Active Pokémon first, then any Bench Pokémon.

Keep both iPhones on the same home network as the host. Ethernet from the BC-250 to the Wi-Fi router is fine. Guest-network isolation can block the connection. Allow the app's iOS **Local Network** permission; Camera access is only needed for QR scanning. There is no Safari phone client.

`PORT` and `HOST` configure the server. `ARENA_ORIGIN=http://<BC250-LAN-IP>:3000` overrides the address advertised by the TV. Use it when multiple network interfaces are present or when running in a container. A join code identifies a room on that server; it cannot locate an unknown computer by itself.

The preview is designed for a trusted home LAN. Keep port 3000 off the public internet. The local connection is HTTP/WebSocket, with server-issued private seat tokens. Server restarts clear all rooms; the app then returns to Join. Disconnected rooms expire after 12 hours. App updates need internet; matches and downloaded artwork work locally.

## Solo practice with Arena Demo

Create a room on the TV and join it from one iPhone. With the second seat still empty, run this from the repository root on the arena host, replacing the code with the one on the TV:

```sh
npm run arena:demo -- --room ABC234
```

Arena Demo joins the second seat and marks itself ready. Tap **I'm ready to battle** on the phone. The demo chooses opening Pokémon, plays cards, attaches Energy, attacks and resolves its own prompts automatically, with a short pause between moves. It uses only its private player projection and follows the same server validation as a phone. It is a simple practice opponent for the two supported decks, not a competitive AI.

Optional flags: `--deck tide` selects Tidal Club instead of Ember Club; `--server http://<BC250-LAN-IP>:3000` connects to a different host. Keep the launcher running. It reconnects to its own seat after a network interruption, accepts phone Replay requests after the match finishes, and readies itself for TV rematches. Stop it with Ctrl-C. To play with Taryn afterwards, create a new room so both human seats are free. This does not require an iOS update or a server restart.

## BC-250 / CachyOS container

With Docker and Compose installed:

```sh
ARENA_ORIGIN=http://<BC250-LAN-IP>:3000 docker compose up -d --build
docker compose exec arena node arena/fetch-art.cjs
```

Downloaded artwork is kept in the `arena-art` volume. The server restarts automatically with Docker, but active matches are currently memory-only. The default `.local` address in Compose is only a placeholder: set `ARENA_ORIGIN` to your actual LAN address.

For the TV, add a non-Steam game in Steam with executable `/usr/bin/bash` and launch options containing the absolute path to `arena/launch-tv.sh`. The script opens Chromium or Firefox in kiosk mode. Keep the server running separately. No BC-250 firmware changes or GPU-specific code are needed for this browser-based TV view.

The container and Steam launch scripts are supplied for deployment; they still require verification on the actual BC-250.

The interactive phone board needs the updated Arena server for playable-card highlights. Older servers still accept tap/drag actions with normal server validation, but the app shows an update notice and does not claim those cards are playable. Restarting the memory-only server clears existing rooms; create a new room from the TV afterwards.

## iOS app / EAS

```sh
cd mobile
npm ci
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

[Install iOS preview 0.1.0, build 3](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/builds/3f242996-c08b-43b1-bf7e-2edd604a6be4) on each registered iPhone. The signed build completed on 22 December 2026. Its embedded configuration was inspected: updates are enabled, launch checks are `ALWAYS`, and the channel is `preview`.

The [initial OTA release](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/89f841eb-e943-4eee-8ea2-cd8f88056df3) was published and its delivery was verified for the build's runtime, `f04786bd85b81214ea198c062bc264f102c811d0`. Compatible JavaScript and asset changes download at launch and apply on a subsequent launch. **Check for app updates** can download and restart into an update immediately; finish your match before choosing to restart. Adding native modules, changing native permissions or otherwise changing the native runtime requires another signed build.

The [interactive playmat OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/3753eddb-6d0e-465a-9a60-c10b532d329e) was published on 22 December 2026 with the same build-3 runtime. The preview endpoint was verified to serve update `01a29fdf-6038-79a0-9e76-83f78670d8e5`. It adds the fanned hand and drag-and-drop board without adding native dependencies. The server must also run the updated legal-move projection for accurate highlights. Wesley subsequently played with this interface and supplied feedback for the interaction updates below.

The [personal playmat and expanding-hand OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/4af14834-12cd-4c18-ad7f-4323a8192fff) was published on 22 December 2026. Update `01a29ff1-5914-72df-b320-18bfbd9f53f3` retains the build-3 runtime and was verified at the delivery endpoint. It dedicates the phone to your own side and spreads the hand around the focused card as you scroll. Apply it from **Match menu → Check for app updates → Restart**; the saved seat reconnects to the existing match. This release requires no server changes.

The latest [attack feedback, match results and interaction OTA](https://expo.dev/accounts/wesleycjgpreview/projects/pokemon-arena/updates/ea333da8-6464-4a9d-8707-758097007194) was published on 22 December 2026. Update `01a2a008-5ef2-7703-a41d-cbe8bca12dbb` was verified at the preview delivery endpoint with the same build-3 runtime. It includes smart drops, visible spring returns, readable Moves, Energy spacing, close buttons, attack effects and animated match results. No reinstall is required. Apply it with **Match menu → Check for app updates → Restart**.

Phone-controlled Replay requires this revision of `arena/rooms.cjs` and the updated demo launcher; the app detects older servers and explains how to use TV rematches until the server is updated. Deploying that server update requires a restart, which clears current rooms. The mobile interaction fixes and attack/result animations work with the existing legal-move server without a restart.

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

```sh
npm run arena:verify
cd mobile
npm run check
npm run lint
npm run export:ios
node --experimental-strip-types --test test/*.test.mjs
```

The Arena tests exercise private-state projections, prompt ownership, duplicate-selection rejection, turn and energy rules, seat credentials, revision guards, duplicate action retries, four complete matches, and real Socket.IO clients reconnecting to the same private hand. Legal-move tests verify that probing leaves the full live state unchanged and that highlights follow Energy attachment, evolution and Bench requirements. The latest checks passed 18 mobile tests and 12 Arena tests, plus native TypeScript, lint and iOS export. Mobile tests cover setup, legal/smart drop targets, compact Energy layout, accurate End Turn notices, the expanding fan, attack deduplication, reconnect/rematch resets, delayed attack payments, knockout feedback and win/loss/draw outcomes. Two complete engine matches exercise the mobile attack feed. Socket tests verify demo Replay acceptance and preserved seats; server tests require both votes and reject rematches during play. Passing these does not replace a two-iPhone/TV hardware playtest; new gesture and animation changes still require physical-device verification.

## Credits

The game engine and original card implementations are from RyuuPlay, copyright Keeshii, retained under its MIT licence in `LICENSE`. Card scans are downloaded from RyuuPlay's configured image host; Pokémon artwork is downloaded from [PokeAPI/sprites](https://github.com/PokeAPI/sprites). Downloaded images are not committed to this fork. Pokémon names and artwork belong to their respective owners; this is an unofficial personal project.
