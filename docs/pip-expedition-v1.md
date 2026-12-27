# Arena ↔ PiP Expedition contract, version 1

Status: Arena vertical slice with an **isolated synthetic provider only**. No live activity receiver, polling task, HealthKit permission or extra chore feed is enabled. The existing PiP chore-points connection is untouched. This document is the handoff for the separately developed PiP service, not permission to enable live syncing.

## Ownership and privacy

PiP is the sole authority for activity eligibility, identity mapping, opt-in periods, device/source overlap and manual/non-step completion. Arena owns the route catalog, fixed journey target, checkpoint eligibility, reward receipts and normal TCG gym results. Arena never accepts activity from an iPhone controller session. It never needs raw HealthKit samples, dates of individual activities, GPS, distance, heart rate, exercise type, unrelated health records or device identifiers. Extra input fields are rejected.

Each trainer opts in separately through their authenticated Arena profile. Owning Boulder unlocks the option; it does not opt anybody in. A journey begins at that opt-in, with a new opaque journey ID. Pausing retains progress/rewards and invalidates older consent versions. Resuming or changing to the non-step route increments the consent version without resetting the total. PiP must establish a fresh authorised measurement baseline for the new consent version and must not count activity during a pause or before enrollment.

Expedition snapshots and journals appear only in the authenticated trainer's collection response and offline cache. They are absent from room, opponent, TV and native projections. The first slice does not broadcast progress; an explicit, scoped sharing feature would need separate work. Public gym challenge details reveal only the opponent and venue already required to play.

## Enrollment

Trainer action: `POST /api/expedition/consent`, with the existing trainer Bearer token.

```json
{"routeId":"pewter-cerulean","mode":"steps","optedIn":true,"expectedVersion":0,"requestId":"a-new-opaque-request-id"}
```

`mode` is `steps` or `manual`. The latter is an equal-access, five-stage non-step journey: the same target-equivalent checkpoints, single card reward and gym access, with no walking requirement. PiP defines and authorises accessible manual/non-step activities with the trainer; Arena does not invent a health/activity prescription or treat a tap as completed activity. The mock provider can complete either mode for testing. Live manual activities require the PiP-side workflow, just as live step totals do.

The response contains an immutable preference receipt and refreshed private profile. Retrying the same request/body returns the original receipt. Reusing its ID with another body fails. `expectedVersion` prevents one device overwriting a changed consent preference. Pausing uses `optedIn:false`. It does not withdraw an already reached destination or earned badge.

Proposed PiP enrollment discovery: `GET /api/v1/expedition/enrollments`, authenticated using a **separate server credential**, scoped to explicitly mapped trainers. The synthetic receiver already exercises this interface. Each record contains only `journeyId`, `trainerId` (the agreed pseudonymous account mapping), `routeId`, `target`, `totalUnits`, `mode`, `optedIn`, `consentVersion` and the latest canonical `revision`. Credentials must stay on the two servers, over HTTPS, never in an app bundle, browser, query string or logs. No provider may choose a trainer by display name.

## Canonical progress receipts

`POST /api/v1/expedition/progress`, provider Bearer token:

```json
{
  "version": 1,
  "receiptId": "a-stable-opaque-pip-receipt-id",
  "journeyId": "the-arena-issued-journey-id",
  "consentVersion": 1,
  "revision": 1,
  "totalUnits": 10000
}
```

`totalUnits` is an **absolute cumulative game total**, not a delta or a device total. In step mode one unit represents one authorised step. In manual mode PiP sends one of five equivalent checkpoint totals (or zero): 10,000, 20,000, 30,000, 40,000, 50,000 for the default route. A configured target uses the ceiling of 20/40/60/80/100 percent. Switching modes continues one canonical journey total; never add a second mode/source total onto previously credited activity.

PiP must deduplicate overlapping devices/data sources upstream and serialize revisions per journey across workers. Arena cannot infer overlap from private aggregate totals. It does not sum feeds: a later revision with the same total credits zero extra units. Stable receipt IDs are retained for retries; the same journey/revision with a different ID and identical body returns a duplicate receipt. Reused IDs or revisions with conflicting bodies fail. Older unseen revisions are acknowledged as stale without changing progress. Higher revisions cannot decrease progress. Totals must be safe non-negative integers and cannot exceed the frozen route target; PiP caps this journey before sending. Excess activity is not banked for the next route. A later route starts only after the previous gym badge and a new opt-in. There are no month-end resets.

Accepted response:

```json
{"version":1,"receiptId":"a-stable-opaque-pip-receipt-id","journeyId":"the-arena-issued-journey-id","status":"accepted","revision":1,"totalUnits":10000,"arrived":false}
```

`status` can also be `duplicate` or `stale`. Replies are durable receipts; retry replies may describe the earlier accepted snapshot. Read enrollment for the newest total. Missing/delayed requests, reconnection and application restarts never subtract or reset progress. There is no automatic calendar expiry. No activity receipt grants points, packs, cards or badges. Arrival is recorded atomically once the target is reached.

## Checkpoints and reward claims

| Default progress | Checkpoint | Effect |
|---|---|---|
| 10,000 | Wild encounter | One randomly selected route species recorded in the journal; no owned card |
| 20,000 | Discovery | Moonstone fragment collectible; no battle effect |
| 30,000 | Route companion | One existing, curated non-shiny card: Clefairy, Zubat, Geodude or Jigglypuff (MEW) |
| 40,000 | Expedition exclusive | Moonlit Pathfinder crest; no battle effect |
| 50,000 | Cerulean arrival | Meet Misty and unlock this trainer's challenge; no badge |

Trainer action: `POST /api/expedition/claim` with their trainer token and `{routeId,milestoneId,requestId}`. IDs are `encounter`, `discovery`, `card`, `collectible`, `arrival`. The server checks the saved total and previous badge. Claim identity is unique by trainer, route and milestone, independent of device, request ID, pause or replay. Responses include an immutable reward receipt and refreshed profile. A failed response can be retried without rerolling or double granting. The single inventory increment and receipt are one database transaction; a failed write grants neither. Reward claims never read/write the points ledger, pack purchases or gym rewards. The 30,000 reward is an ordinary owned card for the unchanged deck rules.

Reaching Cerulean unlocks the challenge even if the trainer leaves a collectible unclaimed. A badge still requires a server-confirmed, non-conceded TCG win. Defeat, draw and either concession grant no badge. Existing badges and rematches are preserved. Gym content readiness, personal arrival and earned badge are separate server facts; selecting or starting a match rechecks access. No client flag can unlock Misty.

## Configuration and rollout

`arena/expedition-config.cjs` describes all seven routes, environments, encounter pools and collection themes. Only Pewter → Cerulean is ready in this slice; later routes remain previews until their content and battles are verified. Targets default to 50,000 and can be supplied through `CollectionStore({expeditionTargets:{'pewter-cerulean':50000}})` by trusted server configuration. A started journey freezes its target. The target is a pacing choice, not a guarantee of a monthly gym or an activity recommendation.

The additive `006-kanto-expedition` migration creates separate journey, progress-receipt, command and milestone-claim tables. Existing household rows and badges are not rewritten. No TCG engine/card data changes are required. Misty uses a validated 60-card Cerulean Current deck and the existing Cerulean venue. Ordinary demo rotation retains its original deck pool.

Production has **no progress/enrollment receiver registered**. `createArena` only accepts an explicitly supplied `kind:'synthetic'` provider, with an in-memory database and `expedition-test-*` profile allowlist. Live provider wiring is intentionally rejected. The current entry/claim APIs cannot manufacture activity. The mock development harness is separate from production and does not run the PiP reward importer.

Before PiP activation: agree account mapping and accessible manual activities; implement canonical overlap resolution and opt-in baselines; provision/rotate a scoped server credential; verify pause/resume, late data, concurrent workers, retries, mode switches and distinct trainers end-to-end; review retention/deletion handling for aggregate receipts; then implement and explicitly enable the live provider wiring. No household backfill or live synthetic credit is authorised by this contract.
