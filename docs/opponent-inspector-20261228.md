# Opponent card inspector — 28 December 2026

Published to both installed iPhone preview runtimes. No server restart or household data changes.

The opponent list and full-card reader now share one stable native modal. Incoming battle animation no longer unmounts the full-screen reader and presents a competing sheet. HP and attachments update in place. Retreats, evolution, removal and knockouts return a missing card to the updated public card list. Pending choices wait until inspection closes; the match result takes priority after its battle animation. Read-only inspection sends no game actions and reveals no private hand, deck or Prize identities.

Validation:

- 184 existing mobile tests passed; TypeScript and Expo lint passed.
- Added `mobile/test/opponent-inspector-render.cjs`: renders the actual BattleBoard, CardFocus and OpponentPanel with mocked native hosts and presentation timing. Verifies native host identity, absence of nested modals, incoming attack/rule/knockout updates, HP refresh, retreat/evolution fallback, disconnect/reconnect, deferred prompts and final-result priority.
- The component test requires esbuild and React Test Renderer on NODE_PATH. This run used isolated `/private/tmp/arena-inspector-tests/node_modules`; no new app dependency or native rebuild.
- Both compatible iOS exports passed TypeScript and fingerprint checks; all 30 bundled artwork/font files matched their sources byte-for-byte. Existing gym, expedition, nursery, mulligan and battle components remain included.
- Verified Expo's actual preview manifests for both runtimes after publication.

| Installed build | Runtime | OTA update |
| --- | --- | --- |
| 3 | `f04786bd85b81214ea198c062bc264f102c811d0` | `01a2bd68-6cb0-7a11-9cfe-c2c10b1f74f3` |
| 4 | `e388621163c155240fe0af9bfcdcb504c98c7d62` | `01a2bd68-7a34-7054-9ff0-6503159babf1` |

Physical iPhone check still required: open the opponent's card, leave it open through an attack and knockout, close/reopen the reader, and confirm the final result appears without a white/blank native screen. Component checks cannot emulate UIKit's presentation compositor.
