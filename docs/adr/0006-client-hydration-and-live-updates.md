# 6. Client hydration and live updates

- Status: Accepted
- Date: 2026-12-09

## Context

The TUI and the desktop GUI keep session totals in memory. They get them in two ways: live `updated` events, and `summary` RPC calls that read the stored ledger. Clients restart, servers restart, and replies arrive out of order.

## Decision

- **Hydrate on first read.** The TUI (`createHydrator` in `src/tui.tsx`) and the GUI store (`session()` in `src/gui/store.ts`) pull each session's summary once, the first time it is read.
- **Live totals win.** `shouldHydrate` (`src/budget.ts`) is the single rule for when a summary may replace stored totals.
- **Events carry totals only.** The `updated` event has no entries. A view that lists entries fetches the summary again when its session gets an event (`SessionView` in `src/gui/panel.tsx`).
- **A client is bound to one server connection.** `ctx.client` changes after a server restart. In `src/gui/store.ts`:
  - each call keeps the client it started with, and writes to the store only while that client is still current (`isCurrent`, `isLatestWallet`);
  - `createKeyed` subscribes again for each client and clears `hydrated`, because the new client may reach a server that failed before;
  - an aborted call has been replaced by a newer one, so it never marks the store unavailable.
- **Replace the wallet snapshot as a whole** with `setState({ wallet })`.

## Considered options

- **Solid store path setter for the wallet.** Rejected: it merges into the old snapshot and keeps a stale `reason`. `testRefreshClearsStaleReason` in `test/gui-store.check.ts` pins this.
- **Entries in the `updated` event.** Not recorded.
- Other options were not recorded.

## Consequences

- The behaviour users see lives in `openspec/specs/session-totals-sync/spec.md`.
