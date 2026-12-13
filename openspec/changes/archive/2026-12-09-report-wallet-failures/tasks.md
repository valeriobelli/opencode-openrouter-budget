# Tasks

## 1. Server

- [x] 1.1 Log a failed wallet save in `pollWallet` with `warn` and verify `pnpm run check` passes
- [x] 1.2 Log a failed read and a stored value that does not decode in `loadWallet`, stay silent for a missing value, and verify the `test/ledger.check.ts` corrupt-wallet assertion still passes

## 2. TUI

- [x] 2.1 Add `walletFailureToastMessage` in `src/rpc-failure.ts` and verify `test/rpc-failure.check.ts` passes
- [x] 2.2 Route the first wallet load and the `wallet.updated` subscriber through `createWalletLoader` (`src/wallet-loader.ts`) and verify `pnpm run typecheck` passes

## 3. Tests

- [x] 3.1 Cover the TUI scenarios (silent when the server does not serve the wallet, warning toast and last wallet kept otherwise) in `test/rpc-failure.check.ts`
- [x] 3.2 Cover the four server storage scenarios in `test/wallet-storage.check.ts`

## 4. Docs

- [x] 4.1 Narrow the silent TUI scenario in the wallet spec, update the stale #17 reference in ADR 0003, and verify `pnpm run specs` passes

## Workflow follow-up

- Archive the change in the same PR and run `pnpm run format`.
