# 3. Capture usage from a teed copy of the response

- Status: Accepted
- Date: 2026-12-09

## Context

The server plugin reads usage from OpenRouter responses that OpenCode is already streaming to the model loop. A failure in the plugin must never affect the model's response.

## Decision

- `onResponse` (`src/index.ts`) tees the response body with `splitStream`. It replaces `event.response` with the main branch first, and only then parses the other branch in the background (`consume`). Because of this order, a parsing failure can never break or delay the model stream.
- Nothing in `consume` may throw back into `onResponse`, and `onResponse` never awaits it.

## Considered options

- **Tee the body, replace the response, then parse the copy.** Chosen. It has been in place since the first commit (`00cddf9`).
- Other approaches were not recorded.

## Consequences

- Product rules for what the ledger records live in `openspec/specs/request-ledger/spec.md`.
