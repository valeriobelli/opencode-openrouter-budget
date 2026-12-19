# Tasks

## 1. Package

- [x] 1.1 Export `./gui-experimental` as `./gui/plugin.toml`, publish `gui`, and type-check `gui` against `@opencode/plugin/gui-experimental`
- [x] 1.2 Add `test/gui-manifest.check.ts` for the export, the manifest entry, the `server-rpc` capability, the RPC id, the icon and the English catalog

## 2. Shared helpers

- [x] 2.1 Move the formatting helpers to `gui/lines.ts` and the totals helpers to `gui/store.ts`, with no value imports, and point the TUI and the tests at them

## 3. GUI

- [x] 3.1 Add the budget store (`gui/store.ts`) with lenient decoding of RPC replies, per-session request lists and wallet ordering, and cover it in `test/gui-store.check.ts`
- [x] 3.2 Add the pill rows, budget lines and request row text to `gui/lines.ts`, and cover them in `test/gui-lines.check.ts`
- [x] 3.3 Add the window half (`gui/init.ts`): composer pill, side panel, command, session panel menu item, RPC events and server reconnects

## Workflow follow-up

- Archive the change in the same PR and run `pnpm run format`.
