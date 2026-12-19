# 10. The desktop GUI is a plugin folder

- Status: Accepted
- Date: 2026-12-19
- Supersedes: 0007

## Context

OpenCode 2.6 removed the Electron GUI API (`@opencode/plugin/gui`). OpenCode Desktop now loads a GUI part as a folder: `./gui-experimental` resolves to a `plugin.toml` manifest, and Desktop runs the folder's `.ts` source directly with no build step. It reads only files inside that folder ([GUI plugin docs](https://opencode.ai/docs/build/plugins/gui)). The host provides `@opencode/plugin` and `@opencode/ui`; Node and the npm packages are not available to the GUI.

## Decision

- **One folder, `gui/`, holds the GUI part and the helpers the TUI shares with it.** `gui/lines.ts` (text and tones) and `gui/store.ts` (decoding RPC replies, session totals and the budget store) have no value imports, only `import type`, which Desktop strips. So they load in Desktop, run under `node --test`, and type-check under both the root `tsconfig.json` and `gui/tsconfig.json`. The TUI imports them from `../gui/`.
- **`gui/init.ts` only wires the host to the store and draws.** It imports its siblings without an extension, the form the GUI docs show. Node never loads it, so the branchy logic lives in `gui/store.ts` and `gui/lines.ts`, where the tests reach it.
- **The GUI talks to the server only through the plugin RPC.** It calls `Server.RpcAsync` with the RPC id and asks for the `server-rpc` capability only. It cannot import `CostContract`, so `gui/store.ts` checks the shape of each reply itself, and `test/gui-manifest.check.ts` fails when the RPC id in `gui/init.ts` drifts from `CostContract.id`.
- **Nothing loads during a render.** Pill and panel renders read the store only. Loads start from setup, `Sessions.RoutedChanged`, `Server.Connected`, the panel's `onFocus`, RPC events and buttons.
- **An `updated` event the GUI cannot read reloads everything open.** The docs do not show how Desktop hands over an RPC event's data, so the store reloads the wallet and every open request list instead of dropping the event.
- **Tool settings for host modules.** `.fallowrc.jsonc` lists `gui/init.ts` as an entry, because `package.json` exports the manifest and not a script, and ignores `@opencode/ui`, which the host provides. `oxlint.config.ts` turns off `import/default` and `solid/reactivity` for `gui/**`: the real `@opencode/plugin` package has no default export, while the host module does, and the GUI does not use Solid.
- **Styling uses the host's semantic tokens on `ui.*` nodes.** Desktop has no CSS injection, so the hand-scoped stylesheet of ADR 7 is gone.

## Considered options

- **Keep the Electron bundle.** Rejected: OpenCode Desktop 2.6 no longer loads it, and `@opencode/plugin` 2.6 no longer ships its API.
- **Pre-bundle the GUI into one CommonJS file with esbuild**, which the docs offer. Not chosen: it would add a build step, and the source runs as it is.
- Other options were not recorded.

## Consequences

- `gui/plugin.toml` has its own `version`, which the release does not bump.
- Runtime behaviour in OpenCode Desktop is not covered by tests: the store and the text are, the host wiring is not.
