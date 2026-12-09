# 4. Wallet data from OpenRouter

- Status: Accepted
- Date: 2026-12-09

## Context

The wallet snapshot combines three OpenRouter endpoints: `GET /api/v1/key`, the older `GET /api/v1/auth/key` and `GET /api/v1/credits`. Their responses contain many fields we do not model, and the shapes change over time.

## Decision

- **Lenient decoding.** The decoders in `src/decode.ts` ignore unknown fields and make every field optional. When a response shape changes, the result is missing data, not a hard failure. A response that does not match at all decodes to `null`, and the caller falls back.
- **Key info fallback.** When `/api/v1/key` fails, `applyKeyInfoFallback` (`src/index.ts`) tries the older key endpoint.
- **Effective budget.** `effective_budget` is the budget that blocks requests first. It has its own `include_byok` setting, separate from the key's `include_byok_in_limit`.
- **Credits need a management key.** Only keys that can read account credits, such as the workspace admin key, get them. `globalLeft` (`src/budget.ts`) shows nothing when credits are unknown, and the dialog explains why (`UNREADABLE_CREDITS`).
- **Refresh does not throw for OpenRouter failures.** The server's `refresh` returns a wallet whose `reason` says what went wrong. `refreshWithToast` (`src/gui/store.ts`) shows that reason as the failure toast, and keeps the catch only for transport errors.

## Consequences

- A change in OpenRouter's response shape makes the wallet show less data. It does not make the plugin fail.
