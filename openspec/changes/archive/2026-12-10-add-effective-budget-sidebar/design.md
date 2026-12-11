## Context

`SidebarBlock` renders the key limit (`keyBudgetLine`) and the global account credits (`globalBudgetLine`) from `WalletSnapshot`. The server plugin already fills `effectiveBudget` from `effective_budget` in `GET /api/v1/key` and the `/openrouter-budget` dialog renders it, so the data reaches the TUI today; only the sidebar ignores it.

## Goals / Non-Goals

**Goals:**

- Show the budget that blocks requests first whenever the key has no own limit, without a new request or schema change.

**Non-Goals:**

- Listing every budget layer from `budgets`; the dialog remains the detailed view.
- Restyling the sidebar or changing the dialog.

## Decisions

Render the line from the existing `WalletSnapshot.effectiveBudget`, mirroring `keyBudgetLine`, and place it between the key limit and the global credits to match the dialog's Limits order. Return `null` when `remainingUSD` is absent so keys without budgets keep their current output.

## Risks / Trade-offs

- The scope string is a wire value (`api_key`, `workspace_default_member`, …); it is shown verbatim like the dialog does today.
