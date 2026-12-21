# 3. Decode OpenRouter leniently and report failures as data

- Status: Accepted
- Date: 2026-12-09

## Context

The wallet snapshot combines three OpenRouter endpoints: `GET /api/v1/key`, the older `GET /api/v1/auth/key` and `GET /api/v1/credits`. Their responses contain many fields the plugin does not model, and the shapes change over time. The clients call the server over RPC and may run without it, for example against a remote server.

## Decision

- **Lenient decoders.** The decoders in `src/server/decode.ts` ignore unknown fields and make every field optional. A changed shape gives missing data, not a failure.
- **The wallet carries the failure.** The server's `refresh` never throws for an OpenRouter failure. It returns a wallet whose `reason` says what went wrong.
- **The TUI reports a failed summary in a toast.** The command runs `openCostDialog` with `void`, so no caller sees its errors. `summaryOrErrorToast` (`src/tui/tui-dialog.tsx`) therefore shows the error toast itself and returns `null`, and the opener stops.

## Considered options

- **Hand-written `typeof` checks behind `as` casts.** Used before commit `99822e7`. Replaced: the casts hid the expected shape, and each field needed its own check.
- **Effect schemas with optional fields.** Chosen in `99822e7`.
- Other options were not recorded.

## Consequences

- A change in OpenRouter's response shape makes the wallet show less data. It does not make the plugin fail.
- What the wallet shows in each case is in `openspec/specs/wallet/spec.md`.
- How failed wallet storage and failed TUI wallet loads are reported is also in `openspec/specs/wallet/spec.md`.
