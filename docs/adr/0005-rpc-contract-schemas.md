# 5. Effect schemas as the RPC contract

- Status: Accepted
- Date: 2026-12-09

## Context

The server (`src/index.ts`), the TUI (`src/tui.tsx`) and the desktop GUI (`src/gui/store.ts`) all use `CostContract` (`src/rpc.ts`).

## Decision

- The Effect schemas in `src/rpc.ts` are the single source of truth. The RPC contract validates against them, and the exported types are derived from them.
- The contract wraps each schema in `Schema.toStandardSchemaV1`. OpenCode's RPC accepts Standard Schema v1 (or JSON Schema) for portable contracts, and this wrapper keeps the full Effect type, so `Rpc.Input` and `Rpc.Output` still resolve through `Schema.Top` and do not become `unknown`.

## Consequences

- To change the wire format, edit the schema. Types follow automatically. Exception: the TUI still declares its own `BudgetRpc` type (see issue "Derive the TUI RPC type from CostContract").
