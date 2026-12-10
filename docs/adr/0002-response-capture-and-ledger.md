# 2. Capture usage from a teed copy of the response

- Status: Accepted
- Date: 2026-12-09

## Context

The server plugin (`src/index.ts`) reads usage from OpenRouter responses that OpenCode is already streaming to the model loop. A failure in the plugin must never affect the model's response.

## Decision

- `onResponse` tees the response body with `splitStream`. It replaces `event.response` with the main branch first, and only then parses the other branch in the background (`consume`). Because of this order, a parsing failure can never break or delay the model stream.
- Nothing in `consume` throws back into `onResponse`, and `onResponse` never awaits it.
- The summary (`summaryFor`) sends the newest 200 entries but reports the session's request count apart from them. Clients compare `entries.length` with `session.requests` to tell a partial list from a whole one (`requestsHeading` in `src/dialog-layout.ts`, `RequestsSection` in `src/gui/panel.tsx`).

## Considered options

- **Tee the body, replace the response, then parse the copy.** Chosen in the first commit (`00cddf9`).
- Other options were not recorded.

## Consequences

- What the ledger records is in `openspec/specs/request-ledger/spec.md`; its known defects are GitHub issues.
