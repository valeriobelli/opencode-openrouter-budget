# request-ledger Specification

## Purpose

How the server plugin records the usage of each OpenRouter response in a per-session ledger, and what part of that ledger it sends to the TUI and the desktop GUI.

## Requirements

### Requirement: Capturing usage never affects the model response

The plugin SHALL hand every OpenRouter response to OpenCode's model loop unchanged and without waiting for its own capture. A failure while reading or parsing the plugin's copy SHALL NOT break, delay or change the model's stream. Covered in part by `test/parse.check.ts` (malformed lines never throw).

#### Scenario: Malformed stream data

- **WHEN** a response contains a data line that is not valid JSON
- **THEN** the model receives the response as sent
- **AND** the plugin records nothing for that line and reports no error

### Requirement: Usage is read from streamed and plain responses

The plugin SHALL read usage from the last data chunk of an event stream that carries usage, and from a plain JSON body. Chunks without usage SHALL be ignored. Usage without a cost SHALL keep its token counts and record the cost as unknown. Covered by `test/parse.check.ts`.

#### Scenario: Event stream with usage in the final chunk

- **WHEN** an event stream ends with a chunk that carries `usage`
- **THEN** the plugin records the generation ID, model, cost and token counts of that chunk

#### Scenario: Usage without a cost

- **WHEN** a chunk carries token counts but no `cost`
- **THEN** the entry keeps its token counts
- **AND** its cost is unknown

### Requirement: Aborted responses record nothing

The plugin SHALL record no entry and report no error when reading its copy of a response fails, for example because the request was aborted. No automated test covers this.

#### Scenario: User cancels a request mid-stream

- **WHEN** the response stream is aborted before it ends
- **THEN** no ledger entry is added for that request

### Requirement: Spend totals cover every request

The ledger SHALL keep only the newest 1000 entries of a session. The OpenRouter and BYOK totals SHALL include every captured request, including requests whose entries were dropped. Known gap: the request count is the number of retained entries, so it stops at 1000 while the totals keep growing.

#### Scenario: Session past 1000 requests

- **WHEN** a session records its 1001st request
- **THEN** the oldest entry is dropped
- **AND** the spend totals still include the dropped request's cost

### Requirement: The ledger survives restarts

The plugin SHALL store each session's ledger with its totals, so that a server restart reports the same totals and request count. Covered by `test/ledger.check.ts`.

#### Scenario: Server restart

- **WHEN** the server restarts and a client asks for a session summary
- **THEN** the summary reports the same totals and request count as before the restart

### Requirement: The summary sends the newest 200 entries

A session summary SHALL contain the session totals, the request count and at most the newest 200 entries.

#### Scenario: Session with more than 200 requests

- **WHEN** a client asks for the summary of a session with 450 requests
- **THEN** the summary has 200 entries, the newest ones
- **AND** it reports 450 requests

### Requirement: A partial list of requests is labelled

When a summary has fewer entries than the session has requests, the TUI dialog and the desktop panel SHALL say how many of the requests they show. Covered by `test/dialog-layout.check.ts`.

#### Scenario: TUI dialog with a partial list

- **WHEN** the summary has 3 entries and reports 450 requests
- **THEN** the dialog heading reads `Requests · 3 of 450 shown · newest first`

#### Scenario: Desktop panel with a partial list

- **WHEN** the summary has 200 entries and reports 450 requests
- **THEN** the panel heading reads `Requests (200 of 450 shown, newest first)`
