# 3. Response capture and the session ledger

- Status: Accepted
- Date: 2026-12-09

## Context

The server plugin reads usage from OpenRouter responses that OpenCode is already streaming to the model loop. A failure in the plugin must never affect the model's response.

## Decision

- `onResponse` (`src/index.ts`) tees the response body. It replaces `event.response` with the main branch first, and only then parses the clone in the background (`consume`). Because of this order, a parsing failure can never break or delay the model stream.
- `consume` returns quietly when reading the clone throws. An aborted or interrupted request has no usage worth recording.
- `recordEntry` keeps only the newest `MAX_ENTRIES` (1000) entries per session. `totalUSD` and `byokUSD` add up every request, including requests whose entries were dropped.
- `summaryFor` sends only the newest 200 entries. Clients compare `entries.length` with `session.requests`, and say "N of M shown" when the list is partial (`requestsHeading` in `src/dialog-layout.ts`, `RequestsSection` in `src/gui/panel.tsx`).

## Consequences

- Spend totals stay exact after old entries are dropped. The list of requests may be partial, and the UI says so.
- Known gap: `session.requests` is `ledger.entries.length`, so it stops at 1000 while the spend totals keep growing.
