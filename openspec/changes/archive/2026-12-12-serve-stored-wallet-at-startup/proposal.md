# Proposal

## Why

The server registers its RPC handlers before it reads the stored wallet. A client that asks for the wallet while the server starts (for example the TUI's first load) gets no wallet, even though the spec says the server keeps the last wallet across restarts. A refresh that finishes during that window can also be overwritten by the stored wallet once the read completes.

## What Changes

- The server reads the stored wallet before it starts answering wallet, summary and refresh requests, so the first answer already carries the stored wallet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `wallet`: adds "Clients get the stored wallet from the start".

## Impact

- `src/index.ts`: `setup` loads the stored wallet before `ctx.rpc.register`.
- `test/wallet-startup.check.ts` (new).
