# Agent instructions

## Self-documenting code, no comments

- Name functions and constants after what they hold or do, so the code reads without comments: `keyBudgetLine`, `WALLET_INTERVAL_MS`.
- Do not write comments. Write the _what_ as a name: extract and name a function, name a constant, or split the branch.
- Record the _why_ (a non-obvious constraint, an upstream quirk, a deliberate trade-off) in an ADR in `docs/adr/`. Name the files and symbols it covers. Before changing a symbol, `grep` for it in `docs/adr/` and keep its ADR true.
- Never use a comment to excuse a shortcut. Fix the shortcut, or open a GitHub issue for it.
- Only tool directives such as `@jsxImportSource` are allowed. The `local/no-comments` oxlint rule enforces this (`docs/adr/0001-no-code-comments.md`).
- `lint/comment-baseline.json` lists the files that still have comments. When you remove comments from one of them, lower its count, or delete the entry when it reaches 0. Never raise a count or add a file.
