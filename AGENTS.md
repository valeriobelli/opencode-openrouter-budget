# Agent instructions

## Self-documenting code

- Name functions and constants after what they hold or do, so the code reads without comments: `keyBudgetLine`, `WALLET_INTERVAL_MS`.
- Comment only the _why_ the code cannot say: a non-obvious constraint, an upstream quirk, a deliberate trade-off. One or two lines.
- Keep a _what_ comment only when no name can carry it, such as units, a wire format, or an external contract.
- Code that needs a comment to explain what it does is too complicated: simplify it by extracting and naming a function, naming a constant, or splitting the branch.
- In every file you touch, delete comments that restate the code.

## Product specs

- Product behaviour lives in OpenSpec specs in `openspec/specs/<capability>/spec.md`.
- Change behaviour through an OpenSpec change: propose it, apply it, then archive it in the same PR. Run `pnpm run format` after `archive`.
- Run OpenSpec only as `pnpm openspec …`. Never use a global `openspec` binary: the script pins the version and turns off telemetry, completion tips and update checks. The generated skills call bare `openspec`; run those commands through `pnpm openspec`.
- The repo ships every OpenSpec workflow skill (13 in `.agents/skills/`). `pnpm openspec update` installs the workflows of your global OpenSpec profile, so a `core` profile deletes six of them. After an update, check `git status` and restore any deleted `.agents/skills/` files.
- `pnpm run specs` validates every spec; `pnpm run check` runs it.
