# 2. BYOK cost accounting

- Status: Accepted
- Date: 2026-12-09

## Context

OpenRouter can route a request through the user's own provider key (BYOK). For a BYOK request it reports two figures: `cost`, which is what OpenRouter charged, and `upstream_inference_cost`, which is what the upstream provider charged on the user's key. OpenRouter also sends `upstream_inference_cost` on non-BYOK requests, where that amount is already inside `cost`.

## Decision

- `SessionTotals.totalUSD` (`src/budget.ts`) is what OpenRouter charged. `byokUSD` is what the upstream provider charged on the user's own key.
- `byokCostOf` (`src/parse.ts`) treats an upstream cost as a separate charge only when `is_byok === true`. `is_byok === false` gives 0. When `is_byok` is missing, the cost is unknown (`null`), never zero.
- Unknown BYOK is tracked as a count (`unknownBYOK`), not as a guessed amount. The TUI shows it with `?` or `unknown` in the warning tone.
- In the compact dialog table (`combinedCost` in `src/dialog-layout.ts`), the cost column shows OpenRouter + BYOK. A trailing `?` marks an entry whose BYOK cost is unknown.
- Ledgers stored before BYOK tracking have no `byokCost` on their entries and no `byokUSD` or `unknownBYOK` on the ledger. That is why these fields are optional in `CostEntrySchema` and `SessionLedgerSchema` (`src/rpc.ts`). `loadLedger` (`src/index.ts`) fills them in by counting every retained entry as unknown BYOK. See issue "Legacy ledgers undercount unknown BYOK" for the limits of that migration.

## Consequences

- A cost that is missing is shown as unknown, not as $0. A budget plugin that guesses $0 would report too little spend.
- `test/parse.check.ts` and `test/ledger.check.ts` cover the BYOK, non-BYOK, missing-flag and legacy-ledger cases.
