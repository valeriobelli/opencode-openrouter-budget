# 5. Client hydration and live updates

- Status: Accepted; the desktop GUI parts are superseded by 0010
- Date: 2026-12-09

## Context

The TUI and the desktop GUI keep session totals in memory. They get them in two ways: live `updated` events, and `summary` RPC calls that read the stored ledger. Clients restart, servers restart, and replies arrive out of order.

## Decision

- **Events carry totals only.** The `updated` event has no entries. A view that lists entries loads the summary again when its session gets an event.
- **A desktop client is bound to one server connection.** `ctx.client` changes after a server restart, and the new client may reach a server that failed before. So `src/gui/store.ts` ties each call to the client it started with, ignores replies from an older client, and subscribes and hydrates again for each new client. An aborted call has been replaced by a newer one, so it never marks the store unavailable.

## Considered options

- **Set the wallet through a Solid store path setter.** Rejected: it merges into the old snapshot and keeps a stale `reason`, so `refresh` replaces the snapshot with `setState({ wallet, unavailable: false })`. `testRefreshClearsStaleReason` in `test/gui-store.check.ts` pins this.
- Other options were not recorded.

## Consequences

- The behaviour users see, including when a loaded summary may replace live totals, is in `openspec/specs/session-totals-sync/spec.md`.
