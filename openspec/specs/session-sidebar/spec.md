# session-sidebar Specification

## Purpose
What the OpenRouter block in the session sidebar shows: the session's spend, the budgets that cap the active key, and the model the router picked.
## Requirements
### Requirement: Effective budget line

The session sidebar SHALL show the effective budget — the budget layer that blocks requests first — next to the key limit, so a key without its own limit still displays the cap that applies to it.

#### Scenario: Effective budget available

- **WHEN** the wallet reports `effective_budget` with a numeric `remaining_usd`
- **THEN** the sidebar renders a line with that remaining amount and the budget scope

#### Scenario: No effective budget

- **WHEN** the wallet reports no `effective_budget`, or one without `remaining_usd`
- **THEN** the sidebar renders no effective budget line

#### Scenario: Scope missing

- **WHEN** `effective_budget` carries a remaining amount but no `scope`
- **THEN** the sidebar renders the line without a scope suffix

