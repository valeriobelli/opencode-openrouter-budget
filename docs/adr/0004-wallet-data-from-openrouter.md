# 4. Decode OpenRouter responses leniently

- Status: Accepted
- Date: 2026-12-09

## Context

The wallet snapshot combines three OpenRouter endpoints: `GET /api/v1/key`, the older `GET /api/v1/auth/key` and `GET /api/v1/credits`. Their responses contain many fields we do not model, and the shapes change over time.

## Decision

- The decoders in `src/decode.ts` (`decodeKeyInfo`, `decodeLegacyAuthKey`, `decodeCredits`) ignore unknown fields and make every field optional. When a response shape changes, the result is missing data, not a hard failure.
- A response that does not match at all decodes to `null`, and the caller falls back (`applyKeyInfoFallback` in `src/index.ts`) or leaves the field empty.

## Considered options

- **Hand-written `typeof` checks behind `as` casts.** Used before commit `99822e7`. Replaced: the casts hid the expected shape, and each field needed its own check.
- **Effect schemas with optional fields.** Chosen in `99822e7`. The shape is declared once and the result is typed.
- **Schemas with required fields.** Not recorded.

## Consequences

- A change in OpenRouter's response shape makes the wallet show less data. It does not make the plugin fail.
- What the wallet shows in each case lives in `openspec/specs/wallet/spec.md`.
