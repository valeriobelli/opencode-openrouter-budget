# Proposal

## Why

A session ledger keeps at most 1000 entries, and the request count was the number of retained entries. A long session reported too few requests, and a long session stored before BYOK tracking reported too few unknown BYOK requests (#16).

## What Changes

- The server counts every captured request in a stored counter that is not capped. The summary and the `updated` event report that counter as the request count.
- A ledger stored before the counter existed starts its count at its number of entries. Below 1000 entries that count is exact, because the cap has always been 1000. At 1000 entries older requests may have been dropped, so the count is marked as a lower bound, and the mark is stored.
- A ledger stored before BYOK tracking that has 1000 entries marks its unknown BYOK count as a lower bound in the same way. So does a ledger whose unknown BYOK count an earlier version took from its 1000 pre-BYOK entries: that count is at least 1000 higher than the unknown BYOK entries it still keeps.
- The summary and the `updated` event carry the optional flags `requestsLowerBound` and `unknownBYOKLowerBound`. Payloads without them stay valid.
- The TUI and the desktop GUI show a count that is a lower bound with a `≥` prefix: `≥1000 req`, `≥1,000 requests`, `3 of ≥1,000 shown`, `(≥1000 unknown)`, `≥1,000 unknown`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `request-ledger`: the request count covers every captured request, and a count that cannot be rebuilt is marked as a lower bound.
- `byok-cost-accounting`: a ledger stored before BYOK tracking that reached the cap, or whose unknown BYOK count was taken from such a ledger, marks its unknown BYOK count as a lower bound.

## Impact

- `src/index.ts` (ledger loading, `recordEntry`, `summaryFor`, the `updated` event), `src/rpc.ts` (schemas), `src/budget.ts`, `src/dialog-layout.ts`, `src/gui/panel.tsx`, `src/gui/pill.ts`, `src/gui/store.ts`, `src/tui.tsx`.
- Stored ledgers gain the fields `requests`, `requestsLowerBound` and `unknownBYOKLowerBound`. Older ledgers still load.
