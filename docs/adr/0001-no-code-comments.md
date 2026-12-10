# 1. Keep the why out of code comments

- Status: Accepted
- Date: 2026-12-09

## Context

An audit of every comment in the repository sorted them into four kinds:

- **Tautologies**, which repeat what the code already says.
- **Stale comments**, which describe code that has since changed. For example, `src/parse.ts` claimed it stayed import-free "so it can run in plain Bun for tests", but the tests run on `node --test`.
- **Excuses**, which justify a shortcut so it can stay and be copied, such as an empty `catch` labelled "Non-fatal" or a ledger migration labelled `shortcut:`.
- **Reasons**, which explain a non-obvious constraint that a later change must respect.

Only reasons carry information. Next to code they are hard to find, nobody reviews them as a set, and they go stale without any warning. The reasons are of three kinds: architecture decisions, product behaviour, and quirks of the host (OpenCode) or another upstream.

## Decision

- Source files carry no comments. The _what_ is written as names: extract a function, name a constant, split a branch.
- Each reason has exactly one home:
  - **Architecture decision** → an ADR in `docs/adr/`.
  - **Product behaviour** → a requirement in `openspec/specs/<capability>/spec.md`, written as a behaviour contract ([OpenSpec concepts, "What a Spec Is (and Is Not)"](https://github.com/Fission-AI/OpenSpec/blob/v2.3.0/docs/concepts.md#what-a-spec-is-and-is-not)). A known defect lives in a GitHub issue, not in the spec.
  - **Host or upstream quirk** → a test that fails when the quirk changes. Where no test can reach it, one line directly above the code: `// upstream: <https link> <reason>`, with the link pinned so it cannot change under the note.
  - **JSX, CSS, JSONC or YAML quirk** that cannot hold an `upstream:` note above a line of code → an ADR.
- The host fact an ADR rests on lives in the `upstream:` note on the code, not in the ADR. A link in an ADR would keep its tag while the installed `@opencode/plugin` moves on, so the version a fact was checked against would have two homes.
- `@ts-expect-error`, `@ts-ignore` and bundler annotations such as `/*#__PURE__*/` are not allowed: each one carries prose or hides a type hole. A lint directive names its rules and carries no description; its reason goes in an `upstream:` note above it.
- `lint/no-comments.ts`, `oxlint.config.ts` and `test/no-comments-repo.check.ts` enforce this for JS and TS, and define the exact shapes allowed.

## Considered options

- **Keep _why_ comments next to the code.** Rejected by the audit above.
- **Move every reason into ADRs** (the first draft of this change, commit `ef82d8a`). Rejected: product rules had no testable form, and quirk notes lost their link to the line they explain.
- **Each scenario names the test that covers it.** Rejected: it couples the specs to the implementation, every test rename or move breaks a spec, and OpenSpec advises keeping test locations and internal names out of specs.
- **Each test names the scenario it covers, and a check in `pnpm run check` fails on unknown scenario names.** Rejected for now: it needs a spec parser, a naming convention on every test and a second rename whenever a scenario title changes. OpenSpec's verify step already checks a change against its scenarios before archive, which is when tests are added or changed.
- **ADRs for decisions, OpenSpec for behaviour, tests or `upstream:` notes for quirks.** Chosen.

## Consequences

- Before changing a symbol, `grep` for it in `docs/adr/`, and keep what you find true. Specs name no symbols.
- When `@opencode/plugin` is upgraded, `test/upstream-links.check.ts` fails until every OpenCode `upstream:` note has been re-checked against the new tag and its link updated.
- The oxlint rule does not reach CSS, JSONC or YAML. Review keeps those files free of comments.
- Test files carried comments at first; issue #20 turned them into named tests, so `lint/comment-baseline.json` is empty.
