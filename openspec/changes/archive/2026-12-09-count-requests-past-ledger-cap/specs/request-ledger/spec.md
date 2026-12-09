## MODIFIED Requirements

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

## ADDED Requirements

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

#### Scenario: Lower-bound request count in the TUI sidebar and the desktop pill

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
