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

The first version of this record moved every decision record into `docs/adr/`. The ADRs then mixed three kinds of content: architecture decisions, product rules, and notes on host or upstream quirks. Product rules need scenarios a test can check, and a quirk is only useful next to the line it explains.

## Decision

- Source files carry no comments. Write the _what_ as names: extract a function, name a constant, split a branch.
- Put each _why_ where it belongs:
  - **Architecture decision** → an ADR in `docs/adr/`. Each ADR names the files and symbols it covers.
  - **Product behaviour** → an OpenSpec spec in `openspec/specs/<capability>/spec.md`, with scenarios. A scenario names the test that covers it.
  - **Host or upstream quirk** → a test that fails when the quirk changes. Where no test can reach it, one line directly above the code: `// upstream: https://<link> <reason>`. The link points at the upstream source, issue or docs, pinned to a tag where possible.
- ADRs are append-only. To change a decision, add a new ADR with `- Supersedes: 000N` and set the old one to `Status: Superseded by 000M`. Only the status line of an old ADR changes. Records whose content moved elsewhere keep their number as a short `Status: Moved` stub. The rule applies from this version on; this version and the split of ADRs 2–8 rewrote records in place, once.
- Fix a shortcut, or file an issue for it. Never excuse it in a comment.
- Allowed exceptions: `upstream:` notes, tool directives that change behaviour, such as `/** @jsxImportSource solid-js */` and `// oxlint-disable-next-line <rule>`, and the inline `permissions` notes in `.github/workflows/*.yml`. zizmor's `undocumented-permissions` audit expects those notes, and they sit next to a security grant.
- The `local/no-comments` oxlint rule (`lint/no-comments.ts`) enforces this for JS and TS. It reports an `upstream:` note without an https link or a reason, or one that is not a line comment directly above code. Files that still have comments are listed in `lint/comment-baseline.json` with their count. The rule fails when a file goes above its count, and also when a file drops below it, so the baseline only shrinks.

## Considered options

- **Keep _why_ comments next to the code.** Rejected by the audit above: they are hard to find, unreviewed as a set, and go stale silently.
- **Move every _why_ into ADRs** (the first version of this record, PR #23). Superseded by this version: product rules had no testable form, and quirk notes lost their link to the line they explain.
- **ADRs for decisions, OpenSpec for behaviour, tests or `upstream:` notes for quirks.** Chosen.

## Consequences

- When you change a symbol, `grep` for it in `docs/adr/` and `openspec/specs/`, as `AGENTS.md` says.
- `pnpm run specs` validates the specs with the pinned OpenSpec CLI, in `pnpm run check` and in CI.
- The oxlint rule does not reach CSS, JSONC or YAML. Those files are kept free of comments by review. A quirk that only lives in such a file goes in an ADR, as in ADR 9.
