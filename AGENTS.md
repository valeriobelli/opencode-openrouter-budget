# Agent instructions

## No code comments

- Name functions and constants after what they hold or do, so the code reads without comments: `keyBudgetLine`, `WALLET_INTERVAL_MS`.
- Do not write comments. Give each _why_ one home (`docs/adr/0001-no-code-comments.md`):
  - An architecture decision goes in an ADR in `docs/adr/` that names its files and symbols.
  - Product behaviour goes in a spec (see below).
  - A host or upstream quirk gets a test. If no test can reach it, write one line directly above the code: `// upstream: <https link> <reason>`. Pin GitHub links to a tag or SHA, and fetch each link to check it before you use it.
  - A quirk in JSX, CSS, JSONC or YAML that cannot hold that note goes in an ADR.
- Allowed comments: `upstream:` notes, tool directives (`@jsxImportSource`, `oxlint-disable…`) and the `permissions` notes in `.github/workflows/*.yml`. The `local/no-comments` oxlint rule enforces this for JS and TS.
- ADRs are append-only. To change a decision, add a new ADR with `- Supersedes: 000N` and set the old one to `Status: Superseded by 000M`. In place, only update the status line or a stale reference to an issue, PR, spec or ADR.
- Before changing a symbol, `grep` for it in `docs/adr/` and keep what you find true. A change in behaviour updates the spec through an OpenSpec change.
- When you bump `@opencode/plugin`, re-check every OpenCode `upstream:` note against the new tag and update its link; `test/upstream-links.check.ts` fails until you do.
- Never use a comment to excuse a shortcut. Fix the shortcut, or open a GitHub issue for it.
- `lint/comment-baseline.json` lists the files that still have comments. When you remove comments from one of them, lower its count, or delete the entry when it reaches 0. Never raise a count or add a file.

## Product specs

- Product behaviour lives in OpenSpec specs in `openspec/specs/<capability>/spec.md`, written as behaviour contracts: what users and other systems observe. A spec names no tests, code symbols, files or issues; known defects live in GitHub issues.
- Traceability runs from tests to specs: each test case names the scenario it covers by capability and scenario title. A check in `pnpm run check` will fail on a test that names a missing scenario and report scenarios no test names; it arrives with the named tests (#20) and is not enforced yet.
- Change behaviour through an OpenSpec change: propose it, apply it, then archive it in the same PR. Run `pnpm run format` after `archive`.
- Run OpenSpec only as `pnpm openspec …`. Never use a global `openspec` binary: the script pins the version and turns off telemetry, completion tips and update checks. The generated skills call bare `openspec`; run those commands through `pnpm openspec`.
- The repo ships every OpenSpec workflow skill (13 in `.agents/skills/`). `pnpm openspec update` installs the workflows of your global OpenSpec profile, so a `core` profile deletes six of them. After an update, check `git status` and restore any deleted `.agents/skills/` files.
- `pnpm run specs` validates every spec; `pnpm run check` runs it.
