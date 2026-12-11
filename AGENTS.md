# Agent instructions

## No code comments

Why: `docs/adr/0001-no-code-comments.md`. `pnpm run lint` and `pnpm run test` report any comment, directive or `upstream:` note that breaks the rules, and say how to fix it.

- Name functions and constants after what they hold or do, so the code reads without comments: `keyBudgetLine`, `WALLET_INTERVAL_MS`.
- Put each _why_ in its home: a decision in an ADR, behaviour in a spec, a host quirk in a test. If no test can reach a quirk, write `// upstream: <pinned https link> <reason>` directly above the code. Fetch each link and check it before you use it.
- CSS, JSONC and YAML are not linted. Write no comments there, except the `permissions` notes in `.github/workflows/*.yml`.
- When you bump `@opencode/plugin`, open each OpenCode `upstream:` note's link at the new tag. Check that the cited lines still say what the note claims, then update the tag and line numbers. Rewrite or remove a note whose claim no longer holds.
- When you remove comments from a file listed in `lint/comment-baseline.json`, lower its count, or delete the entry when it reaches 0.
- Never use a comment to excuse a shortcut. Fix the shortcut, or open a GitHub issue for it.

## Architecture decisions

- An ADR in `docs/adr/` has the sections Context, Decision, Considered options and Consequences. Record the choice and the reason the code, tests and specs do not show. Name its files, and only the symbols a reader needs; do not walk through helpers.
- List only options that a commit, PR, issue or removed comment records. Otherwise write "Other options were not recorded."
- ADRs are append-only. To change a decision, add a new ADR with `- Supersedes: 000N` and set the old one to `Status: Superseded by 000M`.
- In place, only update the status line, a stale reference to an issue, PR, spec or ADR, or a file path or symbol name that a rename changed. Before you rename a symbol or move a file, `grep` for it in `docs/adr/`.

## Product specs

- Product behaviour lives in OpenSpec specs in `openspec/specs/<capability>/spec.md`, written as behaviour contracts: what users and other systems observe. A spec names no tests, code symbols, files or issues; known defects live in GitHub issues.
- Test names describe the behaviour they check. Before archiving an OpenSpec change, run the `openspec-verify-change` skill.
- Change behaviour through an OpenSpec change. A change is usually proposed and reviewed in its own PR, then applied and archived later. It may go through every step in one PR only if the PR shows each step: its description lists the change's spec deltas and how they were applied and verified.
- Archiving merges the deltas into `openspec/specs/`. Then delete the change's folder from `openspec/changes/archive/` in the same PR: the specs hold the behaviour and the PR is the record. Run `pnpm run format` after `archive`.
- Run OpenSpec only as `pnpm openspec …`. Never use a global `openspec` binary: the script pins the version and turns off telemetry, completion tips and update checks. The generated skills call bare `openspec`; run those commands through `pnpm openspec`.
- The repo ships every OpenSpec workflow skill (13 in `.agents/skills/`). `pnpm openspec update` installs the workflows of your global OpenSpec profile, so a `core` profile deletes six of them. After an update, check `git status` and restore any deleted `.agents/skills/` files.
- `pnpm run specs` validates every spec; `pnpm run check` runs it.
