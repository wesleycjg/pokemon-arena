# Active Pokémon moves after Energy attachment — 28 December 2026

Fixed two timing races in `BattleBoard.tsx` without changing battle rules or server behaviour:

- An Energy presentation acknowledgement increments the room revision. The card inspector previously treated this as a stale selection, disabling attacks even though the same Pokémon remained Active. Own played-Pokémon inspectors now follow current Energy, HP and legal moves while the same card print remains in the selected slot. Commands use the latest revision. Hand/setup selections and replaced/evolved Pokémon retain their stale-selection protections.
- A delayed Energy-play response could close a newly opened Active Pokémon inspector. Completing the play now closes only the sheet which initiated it.

While a presentation receipt is pending, the panel explains that the attachment or animation is finishing. It unlocks automatically when server-confirmed legal attacks are available. Turn, connection, pending-choice, presentation and server legality checks still apply.

## Verification

- 184 mobile tests passed.
- Real React component regression (`mobile/test/active-energy-render.cjs`) passed in both phone-only and TV-controller layouts: Energy attachment, one/two phone acknowledgements, automatic attack unlocking, latest-revision payload, delayed RPC, reconnect, changed legality, replaced Pokémon and strict hand selection. It fails against the pre-fix `BattleBoard.tsx`, reproducing the stale panel.
- Existing opponent-inspector component regression passed.
- TypeScript, Expo lint and production iOS exports passed. Both installed runtime fingerprints remain unchanged. Exported art/font references were verified against the last published files.

Component tests mock native hosts and animation bridges. Physical iPhone rapid tapping after a drag, animation timing and haptics still need a device check.

Run the component test with `esbuild`, `react` and `react-test-renderer` available on `NODE_PATH`; the verification environment used `/private/tmp/arena-inspector-tests/node_modules`. No household points, cards or rooms were changed.

## Published OTA

**Correction from subsequent step-sync verification:** these initial update manifests were delivered, but their exports contained the earlier inspector source because Metro reused a cached Expo Router root. They did not yet include the Energy fix. The corrected step-status OTA includes the fix and is checked byte-for-byte against all staged app sources. See [the export-cache correction](step-sync-diagnosis-20261228.md). Source-map verification is now required in addition to runtime and asset checks.

Project `@wesleycjgpreview/pokemon-arena`, preview branch/channel. Both preview manifests were fetched and their IDs/runtime versions verified after publishing.

| Installed runtime | Update ID | Update group |
| --- | --- | --- |
| `f04786bd85b81214ea198c062bc264f102c811d0` (build 3) | `01a2bdac-f37c-7693-ba3e-6a10b74f702c` | `1b4dacd0-6e4f-4b7a-9a9a-40b38c04051d` |
| `e388621163c155240fe0af9bfcdcb504c98c7d62` (build 4) | `01a2bdae-e90f-7a56-a58b-c6a5126c085f` | `524283f8-1ebf-4a78-b2c0-f9ebdd8de794` |

Each export used an isolated copy of its last published inspector update, with only the tested BattleBoard change. Unrelated in-progress PiP/expedition changes in the working tree were excluded. No native iOS rebuild or server restart is required. In-app **Check for app updates** downloads the update and offers **Restart**.
