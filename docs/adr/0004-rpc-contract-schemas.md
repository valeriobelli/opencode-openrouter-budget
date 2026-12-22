# 4. Effect schemas as the RPC contract

- Status: Accepted; the desktop GUI parts are superseded by 0010
- Date: 2026-12-09

## Context

The server (`src/server/index.ts`), the TUI (`src/tui/index.tsx`) and the desktop GUI (`src/gui/store.ts`) all talk through `CostContract` (`src/server/rpc.ts`).

## Decision

- The Effect schemas in `src/server/rpc.ts` are the single source of truth. The RPC contract validates against them, and the exported types are derived from them.
- The contract wraps each schema in `Schema.toStandardSchemaV1`. OpenCode's RPC accepts Standard Schema v1 for portable contracts, and the wrapper keeps the full Effect type, so `Rpc.Input` and `Rpc.Output` resolve through `Schema.Top` instead of collapsing to `unknown`.
- The TUI does not declare its own RPC type. `BudgetRpc` in `src/tui/tui-rpc.ts` is `ReturnType<typeof budgetRpcOf>`, where `budgetRpcOf` calls `context.client.rpc(CostContract)`. This is the same approach as `contractOf` in `src/gui/store.ts`. The promise-flavoured `RpcClient` type comes from `@opencode/client`, which is not a direct dependency, and `@opencode/plugin` does not re-export it (only `@opencode/plugin/effect` exports the Effect-flavoured `RpcClient`). So the type is inferred from the call and not imported.

## Considered options

- **TypeScript interfaces next to hand-written JSON Schema objects.** Used before commit `99822e7`. Replaced: the two had to be kept in sync by hand.
- **Effect schemas wrapped in `Schema.toStandardSchemaV1`.** Chosen in `99822e7`.
- **A hand-written `BudgetRpc` interface in the TUI** with only the calls the dialog and hydration use. Replaced for issue #18: it had to be kept in sync with the contract by hand.
- Other options were not recorded.

## Consequences

- To change the wire format, edit the schema; the types follow, including the TUI's `BudgetRpc`.
