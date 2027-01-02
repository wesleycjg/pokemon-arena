# Isolated expedition preview

This harness uses the actual mobile screen components, server, room protocol and TCG engine, with two explicitly synthetic trainers in an in-memory database. It never loads the household database or PiP chore feed. It binds only to `127.0.0.1`, generates a private local preview link and registers no production mock routes. Stop it to discard the test data.

The browser bridges SecureStore/offline storage to trainer-scoped local storage and stubs native camera, updates and safe areas. This is a layout/flow preview, not a replacement for iPhone device testing.

Use an isolated temporary folder for the preview's build dependencies (`esbuild` 0.25.12, `react`/`react-dom` 19.3.0, `react-native-web` 0.21.2 were used for verification). Keep the project's existing mobile dependencies and bundled artwork available. No preview dependency needs to be added to the production app or server.

```sh
export ARENA_PREVIEW_DIR=/private/tmp/arena-phone-ui
node arena/dev/build-mobile-preview.cjs
node arena/dev/expedition-mock.cjs
```

Open the printed link. Choose Test Wes or Test Taryn. Enter Brock's challenge from the phone UI, start the battle, and use **Resolve test gym victory** to arrange and resolve a real final attack through the engine. This is explicitly a synthetic final-turn fixture, not evidence of a whole match played by a human.

Return to **Gym map & badges**, opt in, then use the five synthetic-progress controls and **Refresh journey progress**. Each control sends a canonical cumulative receipt through the authenticated mock PiP endpoint. Claim the encounter, Moonstone fragment, one curated card and crest; arrive in Cerulean, then enter Misty's normal battle. Use the final-turn fixture again to inspect the resulting Cascade award. You can also play either battle normally. Another trainer begins independently at zero. Requesting a lower total is rejected, not treated as a reset.

The full automated suite additionally runs complete legal-move gym games and checks persistence on isolated disk databases, retry/conflict behaviour, inventory atomicity, provider authentication, privacy and entry guards. See [the PiP handoff](../../docs/pip-expedition-v1.md) for the disabled live integration contract.
