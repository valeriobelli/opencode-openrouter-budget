## Why

The sidebar block shows the key's own limit and the account credits, but not the effective budget: the layer that blocks requests first. A key without a per-key limit therefore shows no budget line at all, even when a guardrail, workspace budget or member budget caps its spend. Those users only see the figure inside the `/openrouter-budget` dialog.

## What Changes

- The sidebar block renders one extra line for the effective budget, taken from `effective_budget` in `GET /api/v1/key`: remaining USD plus the budget scope.
- The line stays hidden when the wallet has no effective budget or no remaining amount, so behaviour is unchanged for keys without budgets.

## Capabilities

### New Capabilities

- `session-sidebar`: what the OpenRouter block in the session sidebar renders.

### Modified Capabilities

None.

## Impact

- `src/tui.tsx`: one helper and one rendered line in `SidebarBlock`.
- `README.md`: sidebar example gains the new line.
- No server, RPC or schema change: `WalletSnapshot.effectiveBudget` already carries the data.
