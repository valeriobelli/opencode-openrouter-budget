# 10. src/ is the desktop GUI plugin folder

- Status: Accepted
- Date: 2026-12-19
- Supersedes: 0004, 0005, 0007, 0008

## Context

OpenCode 2.6 removed the Electron GUI API (`@opencode/plugin/gui`). OpenCode Desktop now loads a GUI part as a folder: `./gui-experimental` resolves to a `plugin.toml` manifest, and Desktop runs the folder's TypeScript directly, with no build step ([GUI plugin docs](https://opencode.ai/docs/build/plugins/gui)). Tried on OpenCode Desktop 2.6.6, it compiles only the manifest's entry and the modules that entry imports; other files in the folder, such as the TUI's Solid JSX, are never loaded. Relative imports with a `.ts` extension work, and `import type` lines are dropped. The host provides `@opencode/plugin` and `@opencode/ui`, but no other package and no `Intl`.

## Decision

- **`src/` is the plugin folder.** `src/plugin.toml` names `gui/init.ts` as the entry, with `locales/` and `icons/` beside it. `src/` is split by where code runs:
  - `src/server` (the server plugin and the RPC contract `rpc.ts`)
  - `src/tui` (the TUI plugin)
  - `src/gui` (the window half)
  - `src/core` (plain TypeScript the others share)
- **The import rules keep each part loadable where it runs.** `no-restricted-imports` overrides in `oxlint.config.ts` enforce them:
  - `src/core` imports no packages and only types from `src/server`.
  - `src/gui` imports only `@opencode/plugin`, `@opencode/ui`, `src/core`, and types from `src/server`.
  - `src/tui` imports from `src/server` only `rpc.ts`.
  - Nothing imports from `src/tui` or `src/gui`.
- **`src/gui/init.ts` only wires the host to the store and draws.** The logic it relies on lives in `src/core/store.ts` (RPC reply checks, session totals, request lists) and `src/core/desktop-lines.ts` (pill and panel text). There `node --test` reaches it, and both `tsconfig.json` and `src/gui/tsconfig.json` type-check it. The root `tsconfig.json` excludes `src/gui`, which only the contract types describe.
- **`src/core` formats without locale APIs.** `clock` and `count` in `src/core/format.ts` build their text by hand, because Desktop has no `Intl`.
- **The GUI talks to the server only through the plugin RPC.** It calls `Server.RpcAsync` and asks for the `server-rpc` capability only. It cannot load `CostContract`, so `src/core/store.ts` checks the shape of each reply itself, and `test/gui-manifest.check.ts` fails when the RPC id in `src/gui/init.ts` drifts from `CostContract.id`.
- **Nothing loads during a render.** Pill and panel renders read the store only. Loads start from:
  - setup
  - `Sessions.RoutedChanged` and `Server.Connected`
  - the panel's `onFocus`
  - RPC events and buttons
- **An `updated` event the GUI cannot read reloads everything open.** Desktop delivers an RPC event's payload as `ServerEvent.data`, and the live path reads it directly. The reload recovers from a payload that fails the shape check: the store reloads the wallet and every open request list instead of dropping the event.
- **The manifest version follows the package version.** The release's version step runs `pnpm run version-packages`, which runs `changeset version` and then `scripts/sync-plugin-version.ts`. The changesets action commits every changed file, so the Version Packages PR carries both versions, and `test/gui-manifest.check.ts` fails when they differ.
- **Tool settings for host modules.** `.fallowrc.jsonc` lists `src/gui/init.ts` as an entry, because `package.json` exports the manifest and not a script, and it ignores `@opencode/ui`, which the host provides. `oxlint.config.ts` turns off `import/default` and `solid/reactivity` for `src/gui/**`: the npm `@opencode/plugin` has no default export while the host module does, and the GUI does not use Solid.
- **Styling uses the host's semantic tokens on `ui.*` nodes.** Desktop has no CSS injection, so the hand-scoped stylesheet of ADR 7 is gone.
- **Partial supersession.** 0004 and 0005 keep their server and TUI parts, and 0008 keeps everything except its GUI Fallow entry. 0007 is superseded in full.

## Considered options

- **Keep the Electron bundle.** Rejected: OpenCode Desktop 2.6 no longer loads it, and `@opencode/plugin` 2.6 no longer ships its API.
- **A separate `gui/` folder at the package root that holds the shared helpers, imported by the TUI** (the first version of PR #43). Replaced: the TUI imported from the GUI's folder, and every shared helper had to avoid value imports.
- **Pre-bundle the GUI into one CommonJS file with esbuild**, which the docs offer. Not chosen: it adds a build step, and the source runs as it is.
- **A test that fails the Version Packages PR until someone syncs the manifest by hand.** Not chosen: it blocks every release on a manual step.
- Other options were not recorded.

## Consequences

- Host behaviour, such as rendering and refreshes in OpenCode Desktop, is not covered by tests: the store and the text are, the host wiring is not.
- Desktop asks the user to approve the plugin again whenever a file in `src/` changes, because approval is tied to the folder's file hashes.
