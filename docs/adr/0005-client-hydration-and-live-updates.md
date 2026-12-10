# 5. Client hydration and live updates

- Status: Accepted
- Date: 2026-12-09

## Context

The TUI and the desktop GUI keep session totals in memory. They get them in two ways: live `updated` events, and `summary` RPC calls that read the stored ledger. Clients restart, servers restart, and replies arrive out of order.

## Decision

- **Load on first read.** The TUI (`createHydrator` in `src/tui.tsx`) and the desktop store (`session()` in `src/gui/store.ts`) load a session's summary the first time they read a session they hold no totals for.
- **In the desktop GUI, live totals win.** `shouldHydrate` (`src/budget.ts`) is the rule for when a summary may replace stored totals, and `src/gui/store.ts` is its only caller. The TUI does not call it yet (issue #30).
- **Events carry totals only.** The `updated` event has no entries. A view that lists entries loads the summary again when its session gets an event (`SessionView` in `src/gui/panel.tsx`).
- **A desktop client is bound to one server connection.** `ctx.client` changes after a server restart. In `src/gui/store.ts`:
  - each call keeps the client it started with, and writes to the store only while that client is still current (`isCurrent`, `isLatestWallet`);
  - `createKeyed` subscribes again for each client and clears `hydrated`, because the new client may reach a server that failed before;
  - an aborted call has been replaced by a newer one, so it never marks the store unavailable (`markUnavailable`).

## Considered options

- **Set the wallet through a Solid store path setter.** Rejected: it merges into the old snapshot and keeps a stale `reason`, so `refresh` replaces the snapshot with `setState({ wallet, unavailable: false })`. `testRefreshClearsStaleReason` in `test/gui-store.check.ts` pins this.
- Other options were not recorded.

## Consequences

- The behaviour users see is in `openspec/specs/session-totals-sync/spec.md`.
