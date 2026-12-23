# Tasks

## 1. Package

- [x] 1.1 Export `./gui-experimental` as `./src/plugin.toml` and type-check `src/gui` against `@opencode/plugin/gui-experimental`
- [x] 1.2 Add `test/gui-manifest.check.ts` for the export, the manifest entry and version, the `server-rpc` capability, the RPC id, the icon and the English catalog
- [x] 1.3 Keep the manifest version equal to the package version in the release's version step

## 2. Shared helpers

- [x] 2.1 Format times and counts in `src/core/format.ts` without locale APIs, with the same output

## 3. GUI

- [x] 3.1 Add the budget store (`src/core/store.ts`) with lenient decoding of RPC replies, per-session request lists and wallet ordering, and cover it in `test/gui-store.check.ts`
- [x] 3.2 Add the pill rows, budget lines and request row text to `src/core/desktop-lines.ts`, and cover them in `test/gui-lines.check.ts`
- [x] 3.3 Add the window half (`src/gui/init.ts`): composer pill, side panel, command, session panel menu item, RPC events and server reconnects

## Workflow follow-up

- Archive the change in the same PR and run `pnpm run format`.
