# Tasks

## 1. Server

- [x] 1.1 Add `test/wallet-startup.check.ts` and verify it fails while `setup` registers the RPC handlers before loading the stored wallet
- [x] 1.2 Load the stored wallet before `ctx.rpc.register` in `setup` (`src/index.ts`) and verify the test passes

## Workflow follow-up

- Archive the change in the same PR and run `pnpm run format`.
