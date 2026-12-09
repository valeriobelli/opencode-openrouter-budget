# 1. Record decisions in ADRs, not code comments

- Status: Accepted
- Date: 2026-12-09

## Context

An audit of every comment in the repository sorted them into four kinds:

- **Tautologies**, which repeat what the code already says.
- **Stale comments**, which describe code that has since changed. For example, `src/parse.ts` claimed it stayed import-free "so it can run in plain Bun for tests", but the tests run on `node --test`.
- **Excuses**, which justify a shortcut so it can stay and be copied, such as an empty `catch` labelled "Non-fatal" or a ledger migration labelled `shortcut:`.
- **Decision records**, which explain a non-obvious constraint that a later change must respect.

Only decision records carry information. Next to code they are hard to find, nobody reviews them as a set, and they go stale without any warning.

## Decision

- Source files carry no comments. Write the _what_ as names: extract a function, name a constant, split a branch.
- Write the _why_ as an ADR in `docs/adr/`. Each ADR names the files and symbols it covers, so a reader can find it from the code.
- Fix a shortcut, or file an issue for it. Never excuse it in a comment.
- Allowed exceptions: tool directives that change behaviour, such as `/** @jsxImportSource solid-js */` and `// oxlint-disable-next-line <rule>`, and the inline `permissions` notes in `.github/workflows/*.yml`. zizmor's `undocumented-permissions` audit expects those notes, and they sit next to a security grant.
- The `local/no-comments` oxlint rule (`lint/no-comments.ts`) enforces this for JS and TS. Files that still have comments are listed in `lint/comment-baseline.json` with their count. The rule fails when a file goes above its count, and also when a file drops below it, so the baseline only shrinks.

## Consequences

- A reason that used to sit next to the code now lives in a separate file. When you change a symbol, `grep` for it in `docs/adr/`, as `AGENTS.md` says.
- Where possible, back an important constraint with a test, not prose. Tests do not go stale silently.
- The oxlint rule does not reach CSS, JSONC or YAML. Those files are kept free of comments by review.
