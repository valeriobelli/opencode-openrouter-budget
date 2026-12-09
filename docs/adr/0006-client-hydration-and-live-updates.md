# 6. Client hydration and live updates

- Status: Accepted
- Date: 2026-12-09

## Context

The TUI and the desktop GUI keep session totals in memory. They get them in two ways: live `updated` events, and `summary` RPC calls that read the stored ledger. Clients restart, servers restart, and replies arrive out of order.

## Decision

- **Hydrate on first read.** After a client restart its memory store is empty, even though the server has a ledger. The TUI (`createHydrator` in `src/tui.tsx`) and the GUI store (`session()` in `src/gui/store.ts`) pull each session's summary once, the first time it is read.
- **Live totals win over late summaries.** `shouldHydrate` (`src/budget.ts`) applies a summary only when it has entries and is ahead of the stored totals. A summary that arrives late must not overwrite totals that live events have already advanced.
- **Events carry totals only.** The GUI entries list fetches entries again when its session receives an `updated` event (`SessionView` in `src/gui/panel.tsx`).
- **A server restart gives a new client.** `ctx.client` changes after a server restart, and replies from a replaced client are stale. In `src/gui/store.ts`:
  - each call keeps the client it started with, and writes to the store only while that client is still current (`isCurrent`, `isLatestWallet`);
  - `createKeyed` subscribes again for each client, so events still arrive after a restart. It also clears `hydrated`, because the new client may reach a server that failed before;
  - a call that was aborted has been replaced by a newer one. It says nothing about the server, so it never marks the store unavailable.
- **Replace the wallet snapshot as a whole.** `setState({ wallet })` replaces it. A Solid store path setter would merge it into the old snapshot and keep a stale `reason`.

## Consequences

- The sidebar and the panel are correct immediately after a restart, and an old reply never overwrites newer data.
