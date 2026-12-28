# PiP step display — 28 December 2026

Read-only production diagnosis confirmed both live expedition adapters are enabled and PiP can discover Arena enrollments. The trainer with PiP Steps sharing enabled has a recent authorised Apple Health daily summary and an earned Boulder Badge, but Arena has no started expedition journeys. PiP therefore has no journey destination and has issued no progress receipts. The other trainer's sharing remains disabled. Nursery activity is a separate, currently disabled connection.

The existing journey start action remains required. The app now distinguishes an unstarted expedition from zero received steps, waits for the first authoritative receipt, and shows the date and time of the latest received progress. Home-page journey text also says “Expedition not started”. A configured provider is not presented as proof of a person's consent or received Health data. Journey totals are cumulative expedition steps, not a daily Health dashboard. No consent, activity total, badge, collection, point balance or household room was changed during diagnosis.

Verification: seven expedition/status/offline tests passed, TypeScript and lint passed, and both installed iOS runtimes exported successfully. The update retains the existing refresh-on-foreground and 15-second collection refresh. The new status text still needs an iPhone visual check. A live progress receipt cannot be verified until the trainer starts their expedition.

## Export-cache correction

Source-map inspection found that the earlier Energy-fix OTA exports had resolved Expo Router to an older isolated inspector workspace through cached transforms shared by linked `node_modules`. The previous runtime/asset/manifest checks were insufficient: they proved delivery of a compatible bundle, but not the new application source. This was detected before publishing the step-status update.

Re-export with `CI=1 EXPO_ROUTER_APP_ROOT=./src/app expo export --platform ios --source-maps --clear`. The new `mobile/scripts/verify-ota-sources.cjs` gate compares every Arena `src` module in the exported source map byte-for-byte with its staged source and requires key updated modules. It rejected the previous Energy export and passed the corrected exports (88 app files). Keep this check before all future `eas update --skip-bundler` publications. Both corrected bundles include the Energy timing fix and the step-status changes, with unchanged native runtime fingerprints and bundled artwork.

The updates use isolated copies of the last published mobile workspaces. Existing unrelated PiP/server work in the shared worktree is retained; no server restart is needed for this display change.

## Verified preview delivery

- Installed build 3: update `01a2bdd5-33d1-7c2f-976c-dfad60f1c5f9`, group `6e1bfe13-b80b-4031-860d-04138f37af3d`, unchanged runtime `f04786bd85b81214ea198c062bc264f102c811d0`.
- Installed build 4: update `01a2bdd5-7c5e-75dc-87aa-6111ef7ac43c`, group `c5154a53-db49-4720-a6a1-729ac60f9afd`, unchanged runtime `e388621163c155240fe0af9bfcdcb504c98c7d62`.

Both published preview manifests matched the new update IDs. No reinstall is needed; use **Check for app updates → Restart**.
