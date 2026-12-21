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

- `src/` (new files): `plugin.toml`, `locales/en.json`, `icons/openrouter.svg`, `gui/init.ts`, `gui/tsconfig.json`, and in `core/` the budget store (`store.ts`) and the pill and panel text (`desktop-lines.ts`).
- `src/core/format.ts`: `clock` and `count` no longer use locale APIs, which OpenCode Desktop does not provide.
- `package.json`: the `./gui-experimental` export, a second `tsc` project in `typecheck`, and a `version-packages` script that keeps the manifest version in sync.
