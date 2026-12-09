# desktop-gui Specification

## Purpose

The OpenRouter composer pill and side panel in OpenCode Desktop: what they show, for which sessions, and when they stay hidden.

## Requirements

### Requirement: The pill shows only for sessions the plugin can track

The composer pill SHALL show only when the composer's model is an OpenRouter model and the session runs on the app's own (built-in) server. The budget store reads that server, and a session on another server has no ledger there.

#### Scenario: OpenRouter model on the built-in server

- **WHEN** the composer uses an OpenRouter model in a session on the built-in server
- **THEN** the pill shows

#### Scenario: Other provider

- **WHEN** the composer uses a model from another provider
- **THEN** no pill shows

#### Scenario: Session on another server

- **WHEN** the session runs on a server other than the built-in one
- **THEN** no pill shows

### Requirement: The pill hides without the server plugin

When the session has no totals and the server plugin cannot be reached, the pill SHALL stay hidden instead of showing `waiting…`.

#### Scenario: Server plugin not installed

- **WHEN** the summary and wallet calls fail and the session has no totals
- **THEN** no pill shows

#### Scenario: Server plugin installed, no request yet

- **WHEN** the server plugin answers and the session has no captured request
- **THEN** the pill reads `waiting…`

### Requirement: The pill label shows the session total

The pill label SHALL read `<session total> · <N> req`, where the session total is OpenRouter + BYOK cost. Its menu SHALL list the last request, the spend split, the key, effective budget and global balances it knows, a wallet refresh action and a link to the panel. Covered by `test/gui-budget.check.ts`.

#### Scenario: Session with three requests

- **WHEN** a session has spent $0.1932 over 3 requests
- **THEN** the pill reads `$0.1932 · 3 req`

### Requirement: The panel covers built-in server sessions only

The side panel SHALL show the budget only for sessions on the app's own server. For any other session it SHALL read `The OpenRouter budget covers sessions on this app’s own server only.`

#### Scenario: Panel open on a remote session

- **WHEN** the panel is open for a session on another server
- **THEN** it shows that message and no figures

### Requirement: The panel never mixes sessions

The panel SHALL show only the data of the session it is open on. Switching sessions SHALL NOT show one session's figures or requests under another.

#### Scenario: User switches session with the panel open

- **WHEN** the user switches from session A to session B while A's summary is still loading
- **THEN** the panel shows only session B's data

### Requirement: The panel's request list follows new requests

The panel SHALL load its request list again when its session records a new request.

#### Scenario: New request in the open session

- **WHEN** the session shown in the panel records a request
- **THEN** the new request appears at the top of the list

### Requirement: The panel explains failures and offers a retry

When the first summary fails, the panel SHALL read `OpenRouter budget unavailable` with a Retry button. When a later reload fails, it SHALL keep the last data and read `Could not update the requests` with a Retry button.

#### Scenario: Reload fails after data was shown

- **WHEN** the panel has shown a summary and the next reload fails
- **THEN** the panel keeps the earlier figures
- **AND** it shows `Could not update the requests` and Retry
