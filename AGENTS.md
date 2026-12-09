# Agent instructions

## Self-documenting code

- Name functions and constants after what they hold or do, so the code reads without comments: `keyBudgetLine`, `WALLET_INTERVAL_MS`.
- Comment only the _why_ the code cannot say: a non-obvious constraint, an upstream quirk, a deliberate trade-off. One or two lines.
- Keep a _what_ comment only when no name can carry it, such as units, a wire format, or an external contract.
- Code that needs a comment to explain what it does is too complicated: simplify it by extracting and naming a function, naming a constant, or splitting the branch.
- In every file you touch, delete comments that restate the code.
