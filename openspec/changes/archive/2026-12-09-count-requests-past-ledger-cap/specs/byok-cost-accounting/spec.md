## MODIFIED Requirements

### Requirement: Ledgers stored before BYOK tracking

The server SHALL load a session's spend that was stored before BYOK tracking existed. It SHALL report that session's BYOK spend as 0 and count each request stored with it as a request with an unknown BYOK cost. A stored request without a BYOK cost SHALL count as an unknown BYOK cost wherever it is shown.

#### Scenario: Stored spend after an upgrade

- **WHEN** a session's stored spend has an OpenRouter spend of 0.5, one request and no BYOK data
- **THEN** the session reports an OpenRouter spend of 0.5, a BYOK spend of 0 and 1 request with an unknown BYOK cost
- **AND** the unknown BYOK count is not marked as a lower bound

#### Scenario: Old request in the desktop panel

- **WHEN** the panel shows a request with `cost` 0.05 that was stored without a BYOK cost
- **THEN** its cost reads `$0.0500?`

## ADDED Requirements

### Requirement: Unknown BYOK counts that cannot be rebuilt are lower bounds

When a session's spend stored before BYOK tracking holds 1000 requests, older requests may have been dropped. The same holds for a session whose unknown BYOK count was first taken from those 1000 stored requests before the plugin counted every request. The server SHALL mark that session's unknown BYOK count as a lower bound, keep the mark across server restarts and keep it after new requests arrive. A session's totals or a live update without the mark SHALL mean an exact count.

#### Scenario: Old session at the cap

- **WHEN** a session's stored spend has 1000 requests and no BYOK data
- **THEN** the session reports 1000 requests with an unknown BYOK cost, marked as a lower bound
- **AND** after one more captured request the live update still marks that count as a lower bound

#### Scenario: Session from the BYOK era at the cap

- **WHEN** a session's stored spend has no request count, 1000 requests, all stored with BYOK data, and 7 requests with an unknown BYOK cost
- **THEN** the session reports 7 requests with an unknown BYOK cost, not marked as a lower bound

#### Scenario: Old session at the cap whose unknown BYOK count was already taken

- **WHEN** a session's stored spend has no request count, 999 requests stored without BYOK data, 1 newer request with an unknown BYOK cost and an unknown BYOK count of 1001
- **THEN** the session reports 1001 requests with an unknown BYOK cost, marked as a lower bound

### Requirement: Lower-bound unknown BYOK counts are shown with a ≥ prefix

The TUI and the desktop GUI SHALL show an unknown BYOK count that is marked as a lower bound with a `≥` prefix.

#### Scenario: Lower-bound unknown BYOK count on screen

- **WHEN** a session has an OpenRouter spend of 0.18324, a BYOK spend of 0.01 and 1000 requests with an unknown BYOK cost, marked as a lower bound
- **THEN** the TUI sidebar and the desktop panel's split line read `OpenRouter $0.1832 + BYOK $0.0100 (≥1000 unknown)`
- **AND** the TUI dialog's `BYOK upstream` row ends with `≥1,000 unknown`
- **AND** the desktop pill's spend row detail reads `≥1000 unknown`
