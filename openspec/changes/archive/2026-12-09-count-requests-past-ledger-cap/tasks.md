# Tasks

## 1. Server

- [x] 1.1 Store an uncapped `requests` counter and the `requestsLowerBound` and `unknownBYOKLowerBound` flags on the ledger, migrate stored ledgers in `withMigratedCounts`, and send them in the summary and the `updated` event (verify: `test/ledger.check.ts`)
- [x] 1.2 Mark an unknown BYOK count that an earlier version took from a capped pre-BYOK ledger as a lower bound (verify: `test/ledger.check.ts`)

## 2. Clients

- [x] 2.1 Show lower-bound counts with a `≥` prefix in the TUI sidebar, the dialog, the desktop pill and the panel (verify: `test/gui-budget.check.ts` and `test/dialog-layout.check.ts`)
- [x] 2.2 Treat a live update without a lower-bound flag as exact in the desktop store (verify: `test/gui-store.check.ts`)
- [x] 2.3 Explain the `≥` prefix in the README and add a patch changeset (verify: review)

## 3. Verification

- [x] 3.1 `pnpm run check` exits 0
