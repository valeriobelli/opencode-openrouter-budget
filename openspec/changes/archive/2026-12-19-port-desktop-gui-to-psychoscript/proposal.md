# Proposal

## Why

OpenCode 2.6 removed the Electron GUI plugin API, and OpenCode Desktop no longer loads Electron GUI bundles. The previous release removed the desktop GUI for that reason, so OpenCode Desktop shows no OpenRouter spend. Desktop now loads GUI plugins as a folder with a `plugin.toml` manifest and source it runs directly.

## What Changes

- The `./gui-experimental` entry point resolves to the GUI's `plugin.toml` manifest, and the GUI folder ships with the package.
- The GUI asks only for the capability to call the plugin's own server RPC.
- The composer pill, the `OpenRouter` side panel, the `/openrouter-budget` command and the session panel menu item come back with the behaviour the spec already describes.
- The command is offered only while a session is open, instead of being listed and disabled.
- The panel says that it is loading until the session's requests arrive.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `desktop-gui`: replaces "The desktop entry point loads in the desktop main process" with "OpenCode Desktop loads the GUI from its plugin folder", changes "The command toggles the panel", and adds "The panel shows that it is loading".

## Impact

- `gui/` (new): `plugin.toml`, `init.ts`, `store.ts`, `lines.ts`, `locales/en.json`, `icons/openrouter.svg`, `tsconfig.json`.
- `package.json`: the `./gui-experimental` export, `files`, and a second `tsc` project in `typecheck`.
- The pure formatting and totals helpers move from `src/` to `gui/lines.ts` and `gui/store.ts`, because Desktop reads only files inside the plugin folder. The TUI imports them from there.
