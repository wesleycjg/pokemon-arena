# Pokémon Nursery: PiP integration v1

Status: Arena receiver and PiP sender implemented and verified with isolated profiles. **Live egg activity remains disabled by default in new installations.** The household connection uses the same authorised, trainer-scoped PiP Health Steps source as expeditions. Egg receipts and counters stay separate from expedition receipts and chore rewards. See [PiP sender and verification](../integrations/pip-nursery/README.md).

## Game rules

- Pair two owned Pokémon copies (Basic, Stage 1 or Stage 2) of the same Pokédex species: one female, one male. Gender is a permanent Arena attribute assigned independently per copy, including species normally without gender. Evolved Pokémon are eligible; Energy, Trainer fossil cards and loan cards are not. Pairs must share the same species, not merely the same evolution chain.
- Parents remain owned and usable in decks. Each trainer may have one unhatched egg. Every new egg starts at zero and requires 10,000 authorised steps that have not already been consumed by another egg. Progress never expires.
- The reward is fixed at egg creation: an existing shiny print of that species where available; otherwise an explicitly labelled Arena Shiny edition of the female parent's print. The latter uses the existing scan with an Arena foil treatment and the original moves. It is not an official newly released print.
- All shiny Pokémon prints receive +10 maximum HP, including previously owned official shiny cards. A normal evolution on a shiny Pokémon keeps this bonus. Multiple shiny stages give +10 total, never +20/+30. Damage counters remain unchanged on evolution; a replacement Pokémon does not inherit another Pokémon's bonus.
- The authenticated trainer claims the ready egg. A SQLite transaction grants exactly one inventory card and records an immutable hatch receipt. Retries, including different request IDs for the same egg, cannot grant more cards. No points, packs, badges or parent copies are consumed. Custom Arena editions are excluded from booster pools. Normal ownership, card-name limits and deck rules still apply.

## Transport and scope

Use HTTPS at the existing Arena origin. A dedicated server-to-server Bearer token must never enter the phone app or a public URL. Tokens are not interchangeable with trainer, expedition or chore credentials.

Arena deployment configuration:

```text
ARENA_PIP_BREEDING_ENABLED=1
ARENA_PIP_BREEDING_CONFIG=/run/secrets/arena-breeding.json
```

The configuration and token files must be private (`0600`) and mounted read-only. Example structure (placeholders only):

```json
{
  "profiles": ["wesley", "taryn"],
  "publicOrigin": "https://arena.wgdigital.net",
  "tokenFile": "/run/secrets/breeding-token",
  "proxyTokenFile": "/run/secrets/breeding-proxy-token"
}
```

Use distinct 64-character lowercase hex tokens generated with an established secure random library. Trainer scope must refer to existing persistent profiles. The reverse proxy must overwrite `X-Forwarded-Proto` to `https` and `X-Arena-Breeding-HTTPS` to the private proxy token, or terminate TLS directly at the receiver. Never trust a client-supplied proxy header. Do not log either secret, request authorization headers or raw health data. The provider routes set `Cache-Control: no-store`.

## Enrollments

`GET /api/v1/breeding/enrollments`, with `Authorization: Bearer <provider-token>`:

```json
{
  "version": 1,
  "source": "pip",
  "enrollments": [{
    "eggId": "server-generated-uuid",
    "trainerId": "wesley",
    "target": 10000,
    "totalSteps": 2500,
    "revision": 2,
    "consentVersion": 1,
    "optedIn": 1,
    "startedAt": "2026-12-28T12:00:00.000Z"
  }]
}
```

Only scoped, unhatched eggs are returned. No species, parents, collection, locations, HealthKit samples, workout records or points are exposed. `optedIn` is a SQLite integer, 0 or 1. Treat `eggId` as an opaque idempotency boundary, never infer it from a trainer name. An empty response does not revoke saved Arena progress.

The trainer explicitly enables sharing when creating the egg and can pause/resume it in Arena. Every consent change advances `consentVersion`. On first daily enrollment, PiP uses the current household day’s already-synced Health total, excluding steps already consumed by another egg. No prior day is backfilled on connection. A changed consent version or source still establishes a fresh resume floor to exclude paused activity. Retain the already accepted Arena total. The resume floor excludes paused activity; the first daily enrollment deliberately includes earlier steps from today, as requested. When paused, stop collecting/sending egg activity. On resume, retain saved totals and count only newly authorised activity. If PiP cannot safely recover its deduplication ledger, stop and reconcile; do not reconstruct a total by summing device counters.

## Progress receipts

`POST /api/v1/breeding/progress`, authenticated as above, JSON:

```json
{
  "version": 1,
  "receiptId": "persisted-unique-request-uuid",
  "eggId": "server-generated-uuid",
  "consentVersion": 1,
  "revision": 3,
  "totalSteps": 4000
}
```

- `totalSteps` is the deduplicated cumulative **per-egg** total, an integer from 0 to 10,000; cap at target. It is not a delta or a lifetime/day total.
- PiP is the authority for overlapping phone/watch sources, source reconciliation, consent, and mapping activity to the correct trainer. Multiple devices must converge on one canonical ledger. Sending different revisions does not legitimise duplicated source activity.
- Persist the receipt body and ID before sending; retry the identical body. Revisions increase per egg across reconnects and consent changes. Lost acknowledgements must not generate new activity.
- The same receipt ID and body returns the original response. Reusing an ID with changed fields conflicts. A different ID with the same revision/body is `duplicate`. A conflicting body for a previously used revision conflicts. Unseen older revisions are `stale`, retain the current total, and never subtract progress. A newer revision cannot reduce the total.
- Unknown fields, fractions, negative totals, totals over target, wrong scope, paused eggs, old consent versions and new credit after hatching are rejected. Previously accepted receipts can still be acknowledged after pause/hatch without mutating progress.
- Missing data and outages retain progress. Do not reset an egg or enroll a replacement automatically. A new egg uses the trainer’s retained daily high-water ledger and cannot reuse previously consumed steps, cap overflow or old receipts.
- Steps may independently advance an opted-in expedition and the active egg. This is not duplicate credit **within** an egg. Do not add chore points, award packs, or send another chore feed.

The PiP sender reads the existing selected Steps summary and paired source under the existing personal Arena-sharing consent. It does not copy an expedition's total: an egg may start later, and eggs continue when there is no active expedition or a city has already been reached. On first daily connection, today’s existing authorised Health total can advance the egg immediately. Prior dates are not backfilled. A trainer-scoped Nursery high-water ledger reserves daily steps across eggs; subsequent increases and later days accumulate without duplicate credit from retries, corrections, another egg or midnight. Migration subtracts progress already reserved today using durable receipt totals and keeps prior-day egg progress. Pauses/source changes still require a fresh resume floor.

Response:

```json
{
  "version": 1,
  "receiptId": "persisted-unique-request-uuid",
  "eggId": "server-generated-uuid",
  "status": "accepted",
  "revision": 3,
  "totalSteps": 4000,
  "ready": false
}
```

Status is `accepted`, `duplicate` or `stale`. HTTP 401 means bad provider authentication; 403 means the authorised HTTPS path was not used; 409 means invalid/conflicting progress or enrollment change. Refresh enrollments and reconcile rather than retrying a changed payload under the same ID. With live syncing disabled, both provider routes are absent (404).

Nursery v1 requires steps, as requested. It does not silently convert non-step expedition progress into egg steps. An equivalent non-step egg route would need an explicit product decision and a separate versioned field/contract.

## Private phone commands

Existing trainer Bearer authentication applies. Clients cannot supply trainer IDs or progress. Each command requires a unique persisted `requestId` (16–100 characters: letters, numbers, colon, underscore, hyphen).

- `POST /api/breeding/create`: `femaleId`, `maleId`, `optedIn:true`, `requestId`.
- `POST /api/breeding/consent`: `eggId`, `optedIn`, `expectedVersion`, `requestId`.
- `POST /api/breeding/hatch`: `eggId`, `requestId`.

Responses contain `receipt` and the authenticated trainer's refreshed `profile`. Reusing a command ID with changed fields is rejected. Cached Nursery state is readable offline; creating, consent changes and hatching require the server. No egg/copy/progress fields are added to public room/TV projections.

## Verification and activation checklist

The local fixture `arena/dev/breeding-mock.cjs` uses in-memory `breeding-test-*` profiles, separate synthetic credentials and the actual mobile React components. It cannot connect synthetic progress to household profiles or persistent storage.

Before enabling live PiP, test its sender against isolated persistent profiles: source overlap; two devices; lost acknowledgement; process restarts; pause/resume; stale consent; first daily total; resume floor; fresh egg after hatch; reaching 10,000; one-time inventory grant; no household mutations. Verify the proxy overwrites headers, the provider is trainer-scoped, raw health records never reach Arena, and logs contain no secrets. Then enable only explicitly opted-in trainers with no fabricated initial steps.
