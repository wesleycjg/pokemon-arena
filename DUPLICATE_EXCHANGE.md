# Family duplicate exchange — proposal for review

**Design only. No trading, conversion, ownership transfer or economy endpoint is enabled in Phase 2.** PiP rewards, balances, pack prices, contents and rarity odds stay as they are.

## Recommended first version

A voluntary, one-card-for-one-card swap between paired household trainers. Each trainer chooses an exact print from their spare copies. Both phones display both card faces, print identifiers, rarity, shiny status, before/after ownership and whether either card fulfils a wishlist. Both trainers must accept the same final offer while online.

Allow different rarities only with an explicit confirmation on each phone. Rarity does not necessarily mean a stronger battle card, so the app should not invent a numeric trade value or claim the offer is fair. There are no points, fees, packs, random outcomes, dust, crafting or newly created cards in a swap. No automated trading and no public marketplace.

A species or exact-print wishlist can help a trainer choose an offer, but the other trainer's full wishlist and inventory stay private. Only the two selected prints and their tradeable quantities need to be revealed after the offer is sent. The shared family progress screen is not a source of spendable ownership.

## What counts as spare

Always keep at least one copy of each print. Also protect the maximum number of that exact print used in any saved deck or active match. A print is tradeable only when:

`owned count − max(1, highest saved-deck requirement, highest active-match requirement) − pending trade reservations > 0`

Use the maximum requirement, rather than the sum of all saved decks, because trainers can reuse their physical collection across different saved deck lists. Active-match protection requires the arena services to report reservations reliably; if the collection service cannot confirm a trainer's match state, block exchanging those cards until it can. This needs explicit integration before enabling trades. A single energy card is still a physical copy and follows the same protection.

For the first version, trade one copy per side. Changes to either chosen card invalidate both confirmations. A trainer can cancel before final completion; unaccepted offers expire after 24 hours. No offline acceptance or queued ownership transfer.

## Server requirements before shipping

- Authenticate each side independently. Never accept a client-provided recipient confirmation, balance, count or ownership record.
- Version the offer. Confirmation binds to its exact two prints, quantities, trainers and revision.
- In one database transaction, recheck profiles, confirmations, expiry, ownership, saved decks and live-match reservations; debit and credit both inventories; append the immutable trade receipt; mark the offer completed.
- Give each completed offer one unique transaction ID. Retries after a timeout return the same receipt and never transfer again. Competing offers cannot reserve or spend the same spare copy twice.
- Preserve the total household count of every print. A trade cannot write to PiP's ledger, packs, reward settings or badge results. Species progress is derived again from the resulting inventories.
- Record exact before/after counts and a receipt accessible to both participants. A later correction must be an explicit, audited compensating exchange, never an edited receipt or silent reset.
- Refresh both offline collections after confirmation. Older phones still enforce server ownership on deck readiness and pack requests. Revalidate stale offline deck drafts; keep drafts for review instead of deleting them.

## Review decisions

Approve or revise the one-for-one approach, the minimum-one-copy protection, cross-rarity confirmations, and the 24-hour expiry before implementation. If the desired mechanic is instead duplicate conversion into packs or rewards, its rates and effect on the existing pack economy need a separate review.

## Acceptance checks for a later implementation

Use isolated profiles and temporary databases. Test two simultaneous offers on one spare copy, changed decks during confirmation, live-match reservations and disconnected arenas, revoked sessions, cancellation/expiry races, altered offers, duplicate confirmations, a lost completion response, transaction failure between debits and credits, server restart, offline phone resync, and conservation of every card count. Confirm all ledger/pack/badge rows remain identical. Do not test by spending live household cards or points.
