# Design

## Context

See proposal.md for motivation. The server already has a throttled `warn` (`src/index.ts`). The TUI has no logger; its plugin context offers `ui.toast`, which the dialog's error paths already use (ADR 0003). OpenCode's promise RPC client rethrows RPC failures as plain `{ type, message }` objects, not `Error` instances.

## Goals / Non-Goals

**Goals:**

- Every wallet failure that was silent is either reported or silent on purpose.

**Non-Goals:**

- Changing the one-warning-a-day throttle of `warn`.
- Changing the `String(error)` text of the existing dialog and refresh toasts.

## Decisions

- **Server: reuse `warn`.** Storage read and write failures and a stored value that does not decode go through the existing throttled `warn`, like the ledger's storage failures. A missing value (`undefined` or `null`) is the normal first start and is not reported.
- **TUI: a warning toast, not `console`.** The plugin cannot tell whether OpenCode's renderer captures console output or lets it reach the terminal, so the TUI reuses the toast mechanism. Alternative considered: `console.warn`, rejected for that reason.
- **"Server plugin not serving" means `rpc.unavailable` or `rpc.method_not_found`.** OpenCode's `Rpc.call` raises `rpc.unavailable` when no plugin registered the contract (or the RPC service is closing) and `rpc.method_not_found` when the method is not registered. `walletFailureToastMessage` (`src/rpc-failure.ts`) decodes the failure with an Effect schema and returns no message for those two types; an `upstream:` note links the OpenCode source. Alternative considered: ignore only `rpc.unavailable`; rejected because `rpc.method_not_found` also means the server side does not serve the wallet (a server/TUI version mismatch).
- **One code path for the first load and `wallet.updated`.** `createWalletLoader` (`src/wallet-loader.ts`) builds one loader that `src/tui.tsx` uses for both, so both report the same way. It takes `readWallet`, `setWallet` and `showToast` as arguments so `node --test` can check it without the TUI runtime, and it sets the wallet outside the `try` so only a failed read is reported as the wallet being unavailable.
- **Server tests load a fresh module per case.** `warn`'s throttle and `walletCache` are module state, so `test/wallet-storage.check.ts` imports `src/index.ts` with a distinct query string for each server it starts.

This does not change an architecture decision, so no ADR is added.

## Risks / Trade-offs

- [The `warn` throttle is shared by all causes, so a startup warning about a corrupt stored wallet hides a later save failure for a day] → Already true before this change; a per-message throttle can follow in its own issue.
- [A wallet RPC that keeps failing with a real error shows a toast on each `wallet.updated` event, about every 5 minutes] → Accepted: a persistent server error is worth seeing.
