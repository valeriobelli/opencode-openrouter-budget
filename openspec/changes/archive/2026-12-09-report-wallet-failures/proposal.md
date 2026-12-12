# Proposal

## Why

Four wallet code paths dropped errors without a trace (#17). A failed save or load of the stored wallet left no log, and the TUI ignored every wallet RPC failure, so a broken server plugin looked the same as one that is not loaded.

## What Changes

- The server logs a warning (at most one warning a day, the existing server throttle) when it cannot save the fetched wallet, cannot read the stored wallet, or reads a stored value that is not a wallet. A missing stored wallet stays silent.
- The TUI stays silent only when the wallet call fails because the server plugin is not serving the wallet (OpenCode's `rpc.unavailable` or `rpc.method_not_found`). Any other failure shows a warning toast `OpenRouter wallet unavailable: <message>`, and the TUI keeps its last wallet.
- The wallet spec's "TUI without the server plugin" scenario is narrowed to the server not serving the wallet, since other load failures now show a toast.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `wallet`: adds "Failed wallet storage is logged" and "The TUI reports wallet load failures", and narrows the silent TUI scenario of "The server keeps the wallet fresh" to the server plugin not serving the wallet.

## Impact

- `src/index.ts`: `pollWallet` and `loadWallet` report storage failures with `warn`.
- `src/tui.tsx`: the first wallet load and each `wallet.updated` load go through one `createWalletLoader`.
- `src/wallet-loader.ts` (new): loads the wallet and reports failures through an injected toast.
- `src/rpc-failure.ts` (new): turns an OpenCode RPC failure into the toast message, or none when the server does not serve the wallet.
- `test/rpc-failure.check.ts` and `test/wallet-storage.check.ts` (new).
