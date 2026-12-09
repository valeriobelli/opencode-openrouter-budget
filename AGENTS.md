# Agent instructions

## Self-documenting code, no comments

- Name functions and constants after what they hold or do, so the code reads without comments: `keyBudgetLine`, `WALLET_INTERVAL_MS`.
- Do not write comments. Write the _what_ as a name: extract and name a function, name a constant, or split the branch.
- Put the _why_ where it belongs (`docs/adr/0001-no-code-comments.md`):
  - An architecture decision goes in an ADR in `docs/adr/`. Name the files and symbols it covers.
  - Product behaviour goes in an OpenSpec spec in `openspec/specs/<capability>/spec.md`, with scenarios that name their tests. Run `pnpm run specs` to validate.
  - A host or upstream quirk gets a test first. If no test can pin it, write one line directly above the code: `// upstream: https://<link> <reason>`. Use a real link; never invent one.
- ADRs are append-only. To change a decision, add a new ADR with `Supersedes: 000N` and mark the old one superseded.
- Before changing a symbol, `grep` for it in `docs/adr/` and `openspec/specs/`, and keep what you find true.
- Never use a comment to excuse a shortcut. Fix the shortcut, or open a GitHub issue for it.
- Only `upstream:` notes and tool directives such as `@jsxImportSource` are allowed. The `local/no-comments` oxlint rule enforces this.
- `lint/comment-baseline.json` lists the files that still have comments. When you remove comments from one of them, lower its count, or delete the entry when it reaches 0. Never raise a count or add a file.
- Run OpenSpec with `OPENSPEC_TELEMETRY=0` (the `specs` script does).
