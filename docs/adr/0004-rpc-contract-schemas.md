# 4. Effect schemas as the RPC contract

- Status: Accepted
- Date: 2026-12-09

## Context

The server (`src/index.ts`), the TUI (`src/tui.tsx`) and the desktop GUI (`src/gui/store.ts`) all talk through `CostContract` (`src/rpc.ts`).

## Decision

- The Effect schemas in `src/rpc.ts` are the single source of truth. The RPC contract validates against them, and the exported types are derived from them.
- The contract wraps each schema in `Schema.toStandardSchemaV1`. OpenCode's RPC accepts Standard Schema v1 for portable contracts, and the wrapper keeps the full Effect type, so `Rpc.Input` and `Rpc.Output` resolve through `Schema.Top` instead of collapsing to `unknown`.
- The TUI declares `BudgetRpc`, a structural slice of the generated client with only the calls the dialog and hydration use, so module helpers need no SDK generics.

## Considered options

- **TypeScript interfaces next to hand-written JSON Schema objects.** Used before commit `99822e7`. Replaced: the two had to be kept in sync by hand.
- **Effect schemas wrapped in `Schema.toStandardSchemaV1`.** Chosen in `99822e7`.
- Other options were not recorded.

## Consequences

- To change the wire format, edit the schema; the types follow. `BudgetRpc` does not follow: issue #18 tracks deriving it from `CostContract`.
