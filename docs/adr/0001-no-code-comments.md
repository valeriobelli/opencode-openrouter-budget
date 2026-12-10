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

- Source files carry no comments. Write the _what_ as names: extract a function, name a constant, split a branch.
- Each reason has exactly one home:
  - **Architecture decision** → an ADR in `docs/adr/`, with the sections Context, Decision, Considered options and Consequences. It records the choice and the reason a reader cannot get from the code, its tests or the specs. It names the files it covers, and only the symbols a reader needs to find the decision; it does not walk through helpers. Considered options list only options that a commit, PR, issue or removed comment records; otherwise the section says "Other options were not recorded."
  - **Product behaviour** → a requirement in `openspec/specs/<capability>/spec.md`, written as a behaviour contract ([OpenSpec concepts, "What a Spec Is (and Is Not)"](https://github.com/Fission-AI/OpenSpec/blob/v2.3.0/docs/concepts.md#what-a-spec-is-and-is-not)): observable behaviour, inputs, outputs and error conditions. A spec does not name tests, code symbols, files or issues. A known defect lives in a GitHub issue, not in the spec. A behaviour change updates the spec through an OpenSpec change.
    - Test names describe the behaviour they check, in plain words. Before archiving an OpenSpec change, run the `openspec-verify-change` skill to check that the implementation and its tests match the change's scenarios.
  - **Host or upstream quirk** → a test that fails when the quirk changes. Where no test can reach it, one line directly above the code: `// upstream: <https link> <reason>`. A GitHub file link is pinned to a tag or a commit SHA. A link into `anomalyco/opencode` uses the tag of the installed `@opencode/plugin`; `test/upstream-links.check.ts` checks this, and `pnpm run upstream:recheck` moves each note to a new tag only when its cited lines are unchanged.
  - **JSX, CSS, JSONC or YAML quirk** that cannot hold an `upstream:` note above a line of code → an ADR.
- ADRs are append-only. To change a decision, add a new ADR with the line `- Supersedes: 000N` and set the old one to `Status: Superseded by 000M`. The decision text of an accepted ADR never changes. Only three kinds of edit are allowed in place:
  - the status line;
  - a reference to an issue, PR, spec or other ADR that has gone stale, such as a gap that a closed issue tracked. Point it at where the fact lives now, or say which issue resolved it;
  - a file path or symbol name that a rename or move changed, when the decision itself still holds.
- An ADR does not link host code at a tag. The host fact it rests on lives in the `upstream:` note on the code that relies on it, which moves with `@opencode/plugin`; the ADR points to that code. `test/upstream-links.check.ts` checks this. When a re-check shows that the fact changed, the decision is revisited in a new ADR.
- Fix a shortcut, or open a GitHub issue for it. Never excuse it in a comment.
- Allowed comments, and no others:
  - `upstream:` notes;
  - `@jsxImportSource` pragmas;
  - `oxlint-disable` and `oxlint-enable` directives that name their rules, carry no `--` description, and never name `local/no-comments`. The reason for a disable goes in an `upstream:` note above it;
  - the `permissions` notes in `.github/workflows/*.yml`, which zizmor's `undocumented-permissions` audit expects next to each grant.
- `@ts-expect-error`, `@ts-ignore` and bundler annotations such as `/*#__PURE__*/` are not allowed: each one carries prose or hides a type hole. Fix the type, or disable a named lint rule.
- The `local/no-comments` oxlint rule (`lint/no-comments.ts`) enforces this for JS and TS. A rule cannot report a directive that switches it off for a whole file, so `test/no-comments-repo.check.ts` checks for those.
- `lint/comment-baseline.json` lists the files that still have comments, with their count. The rule fails when a file has more comments than its count, and when it has fewer, so the baseline only shrinks.

## Considered options

- **Keep _why_ comments next to the code.** Rejected by the audit above.
- **Move every reason into ADRs** (the first draft of this change, commit `ef82d8a`). Rejected: product rules had no testable form, and quirk notes lost their link to the line they explain.
- **Each scenario names the test that covers it.** Rejected: it couples the specs to the implementation, every test rename or move breaks a spec, and OpenSpec advises keeping test locations and internal names out of specs.
- **Each test names the scenario it covers, and a check in `pnpm run check` fails on unknown scenario names.** Rejected for now: it needs a spec parser, a naming convention on every test and a second rename whenever a scenario title changes. OpenSpec's verify step already checks a change against its scenarios before archive, which is when tests are added or changed.
- **ADRs for decisions, OpenSpec for behaviour, tests or `upstream:` notes for quirks.** Chosen.

## Consequences

- Before changing a symbol, `grep` for it in `docs/adr/`, and keep what you find true. Specs name no symbols.
- When `@opencode/plugin` is upgraded, `test/upstream-links.check.ts` fails until every OpenCode `upstream:` note links the new tag. `pnpm run upstream:recheck` moves the notes whose cited lines are unchanged, with their new line numbers, and lists the rest to be read and rewritten by hand.
- The notes describe the host at the tag of the installed `@opencode/plugin`. Users may run another OpenCode version; nothing checks that.
- The oxlint rule does not reach CSS, JSONC or YAML. Review keeps those files free of comments.
- Test files still carry comments; `lint/comment-baseline.json` lists them until issue #20 turns them into named tests.
