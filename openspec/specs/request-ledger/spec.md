# request-ledger Specification

## Purpose

How the server plugin records the usage of each OpenRouter response in a per-session ledger, and which part of that ledger the TUI and the desktop GUI show.

## Requirements

### Requirement: Capturing usage does not change the model response

For every response from the `openrouter` provider, the server SHALL hand OpenCode a response with the same status, status text, headers and body bytes, and SHALL read its own copy of the body in the background, so OpenCode does not wait for the capture. When the response has no body or the body cannot be copied, the server SHALL leave the response as it is and record nothing.

#### Scenario: Streamed response

- **WHEN** OpenRouter answers with an event stream
- **THEN** OpenCode receives a response with the same status, status text, headers and body bytes
- **AND** the plugin reads its own copy without delaying OpenCode's copy

#### Scenario: Malformed stream data

- **WHEN** a response contains a data line that is not valid JSON
- **THEN** the plugin takes no usage from that line
- **AND** the capture does not fail

### Requirement: Usage is read from streamed and plain responses

The server SHALL read usage from the last `data:` line of an event stream whose JSON carries a `usage` object, and from a plain JSON body. A body whose content type is not `text/event-stream` SHALL be read as JSON when it starts with `{`, and as an event stream otherwise. Lines without `usage`, and `data: [DONE]`, SHALL be ignored. Usage without a numeric `cost` SHALL keep its token counts and record the cost as unknown. A response without usage SHALL record nothing.

#### Scenario: Event stream with usage in the final chunk

- **WHEN** an event stream ends with a chunk that carries `usage`
- **THEN** the plugin takes the generation ID, model, cost and token counts from that chunk

#### Scenario: Plain JSON body

- **WHEN** a non-streamed response has a JSON body with `usage`
- **THEN** the plugin takes the model and cost from that body

#### Scenario: Usage without a cost

- **WHEN** a chunk carries token counts but no `cost`
- **THEN** the captured usage keeps its token counts
- **AND** its cost is unknown

#### Scenario: Stream without usage

- **WHEN** no chunk of an event stream carries `usage`
- **THEN** the plugin captures nothing

### Requirement: Aborted responses record nothing

The server SHALL record no request and report no error when reading its copy of a response fails, for example because the request was aborted.

#### Scenario: User cancels a request mid-stream

- **WHEN** the response stream is aborted before it ends
- **THEN** no request is recorded for it

### Requirement: Each capture updates the ledger and is announced

For each captured response, the server SHALL record a request (time, role, model, cost, BYOK cost, input and output tokens, generation ID) in the session's ledger, update the session's OpenRouter spend, BYOK spend, unknown BYOK count and request count, and send a live update to the connected TUI and desktop GUI. The update SHALL carry the session, the new totals, the model, cost and BYOK cost of the new request, and the request count.

#### Scenario: Request captured

- **WHEN** the server captures usage for a session
- **THEN** the connected clients receive a live update with the session's new totals and the new request's BYOK cost

### Requirement: Spend totals cover every request

The ledger SHALL keep the newest 1000 requests of a session. The session's OpenRouter spend, BYOK spend, unknown BYOK count and request count SHALL include every captured request, including requests the ledger no longer keeps. The session's totals and the live update SHALL report that request count, not the number of requests the ledger keeps.

#### Scenario: Session past 1000 requests

- **WHEN** a session records its 1001st request
- **THEN** the ledger no longer keeps the oldest request
- **AND** the totals still include that request's cost
- **AND** the session reports 1001 requests

#### Scenario: Stored request count keeps growing

- **WHEN** a session's stored request count is 1500 and the server captures one more request
- **THEN** the live update reports 1501 requests, not marked as a lower bound

### Requirement: The ledger survives a server restart

The server SHALL store a session's ledger, with its requests and its totals, after each captured request, and SHALL read it the first time the session is used after the server starts. A failed storage read or write SHALL NOT stop the capture.

#### Scenario: Server restart

- **WHEN** the server restarts and a client asks for a session with stored spend
- **THEN** the client receives the stored totals and request count

### Requirement: Server warnings are rate-limited

The server SHALL log a failed ledger storage read or write, a failed credential lookup, a response body it cannot copy and a live spend update it cannot send as a warning. It SHALL log at most one warning a day in total, whatever the cause.

#### Scenario: Two failures in one day

- **WHEN** a ledger storage write fails and, an hour later, a live spend update cannot be sent
- **THEN** the server logs only the first warning

### Requirement: Clients list the newest 200 requests

The TUI dialog and the desktop panel SHALL list at most the newest 200 requests of a session, together with the session's totals and request count.

#### Scenario: Session with more than 200 requests

- **WHEN** a client opens a session whose ledger keeps 450 requests
- **THEN** it lists the newest 200 requests
- **AND** it reports 450 requests

### Requirement: A partial list of requests is labelled

When the TUI dialog or the desktop panel lists fewer requests than the session has, it SHALL say how many of the requests it shows.

#### Scenario: TUI dialog with a partial list

- **WHEN** the dialog lists 3 requests of a session that reports 450
- **THEN** the dialog heading reads `Requests · 3 of 450 shown · newest first`

#### Scenario: Desktop panel with a partial list

- **WHEN** the panel lists 200 requests of a session that reports 450
- **THEN** the panel heading reads `Requests (200 of 450 shown, newest first)`

### Requirement: Request counts that cannot be rebuilt are lower bounds

The server SHALL load a session stored before the plugin counted every request, and start its request count at the number of requests stored with it. Below 1000 stored requests that count SHALL be exact. At 1000 stored requests older requests may have been dropped, so the server SHALL mark the count as a lower bound, keep the mark across server restarts and keep it after new requests arrive. A session's totals or a live update without the mark SHALL mean an exact count.

#### Scenario: Old session below the cap

- **WHEN** a session stored before the plugin counted every request has one stored request
- **THEN** the session reports 1 request, not marked as a lower bound

#### Scenario: Old session at the cap

- **WHEN** a session stored before the plugin counted every request has 1000 stored requests
- **THEN** the session reports 1000 requests, marked as a lower bound
- **AND** after one more captured request the live update reports 1001 requests, still marked as a lower bound

### Requirement: Lower-bound request counts are shown with a ≥ prefix

The TUI and the desktop GUI SHALL show a request count that is marked as a lower bound with a `≥` prefix.

#### Scenario: Lower-bound request count in the pill and the session line

- **WHEN** a session has 1000 requests marked as a lower bound and a total of $0.1932
- **THEN** the pill reads `$0.1932 · ≥1000 req`
- **AND** the session line reads `Session total $0.1932 · ≥1000 req`

#### Scenario: Lower-bound request count in the TUI dialog

- **WHEN** the dialog lists 3 requests of a session that reports 1000 requests marked as a lower bound
- **THEN** the dialog's `Session total` row ends with `≥1,000 requests`
- **AND** the dialog heading reads `Requests · 3 of ≥1,000 shown · newest first`

#### Scenario: Lower-bound request count in the desktop panel

- **WHEN** the panel lists 200 requests of a session that reports 1000 requests marked as a lower bound
- **THEN** the panel heading reads `Requests (200 of ≥1,000 shown, newest first)`
