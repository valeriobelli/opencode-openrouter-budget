# Tasks

## 1. Server

- [x] 1.1 Log a failed wallet save in `pollWallet` with `warn` and verify `pnpm run check` passes
- [x] 1.2 Log a failed read and a stored value that does not decode in `loadWallet`, stay silent for a missing value, and verify the `test/ledger.check.ts` corrupt-wallet assertion still passes

## 2. TUI

- [x] 2.1 Add `isServerPluginUnreachable` and `rpcFailureMessage` in `src/rpc-failure.ts` and verify `test/rpc-failure.check.ts` passes
- [x] 2.2 Route `fetchWallet` and the `wallet.updated` subscriber through `createWalletFailureReporter` and verify `pnpm run typecheck` passes

## 3. Docs

- [x] 3.1 Narrow the silent TUI scenario in the wallet spec, update the stale #17 reference in ADR 0003, and verify `pnpm run specs` passes

## Workflow follow-up

- Archive the change in the same PR and run `pnpm run format`.
