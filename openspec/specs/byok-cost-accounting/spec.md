# byok-cost-accounting Specification

## Purpose

How the plugin counts the cost of a request that OpenRouter routes through the user's own provider key (BYOK), so that spend is never reported as lower than it is.

## Requirements

### Requirement: OpenRouter cost and BYOK cost are separate amounts

The plugin SHALL keep two separate amounts per session: the OpenRouter spend, the sum of what OpenRouter charged (`usage.cost`), and the BYOK spend, the sum of what the upstream provider charged on the user's own key. The session total SHALL be the sum of both. The TUI sidebar and the desktop panel SHALL show both amounts on a split line, `OpenRouter <OpenRouter spend> + BYOK <BYOK spend>`.

#### Scenario: BYOK request

- **WHEN** a response reports `is_byok: true`, `cost: 0` and `cost_details.upstream_inference_cost: 0.25`
- **THEN** the session's OpenRouter spend does not change
- **AND** its BYOK spend grows by 0.25

#### Scenario: Session line shows both amounts

- **WHEN** a session has an OpenRouter spend of 0.18324, a BYOK spend of 0.01 and 3 requests
- **THEN** the split line reads `OpenRouter $0.1832 + BYOK $0.0100`
- **AND** the session line reads `Session total $0.1932 · 3 req`

### Requirement: Upstream cost of a non-BYOK request is not added

The plugin SHALL record a BYOK cost of 0 when `is_byok` is `false`, and SHALL NOT add `upstream_inference_cost` as a separate charge, because OpenRouter already includes it in `cost`.

#### Scenario: Non-BYOK request with an upstream figure

- **WHEN** a response reports `is_byok: false`, `cost: 0.01` and `cost_details.upstream_inference_cost: 0.009`
- **THEN** the request's BYOK cost is 0
- **AND** the session's BYOK spend does not change

### Requirement: A missing BYOK cost is unknown, never $0

The plugin SHALL treat the BYOK cost of a request as unknown when `is_byok` is missing, and when `is_byok` is `true` but `cost_details.upstream_inference_cost` is not a number. It SHALL NOT add an unknown BYOK cost to the BYOK spend. It SHALL add 1 to the session's count of requests with an unknown BYOK cost instead.

#### Scenario: Usage without is_byok

- **WHEN** a response reports usage without an `is_byok` field
- **THEN** the request's BYOK cost is unknown
- **AND** the session's unknown BYOK count grows by 1 and its BYOK spend does not change

#### Scenario: BYOK request without an upstream figure

- **WHEN** a response reports `is_byok: true` and no `upstream_inference_cost`
- **THEN** the request's BYOK cost is unknown

### Requirement: Unknown BYOK requests are counted, not guessed

The plugin SHALL show the count of requests with an unknown BYOK cost and SHALL NOT estimate an amount for them. The TUI dialog SHALL show the count in the warning tone; the desktop pill SHALL show it as the spend row's detail and colour that row's icon in the warning tone. The TUI sidebar and the desktop panel SHALL show it next to the BYOK amount in the split line's normal colour.

#### Scenario: Split line with unknown BYOK requests

- **WHEN** a session has an OpenRouter spend of 0.18324, a BYOK spend of 0.01 and 2 requests with an unknown BYOK cost
- **THEN** the split line reads `OpenRouter $0.1832 + BYOK $0.0100 (2 unknown)`

#### Scenario: Sidebar and panel keep their normal colour

- **WHEN** the TUI sidebar or the desktop panel shows a split line with an unknown count
- **THEN** the line uses the sidebar's base text colour or the panel's weak text style, not the warning tone

#### Scenario: Spend row of the budget dialog

- **WHEN** the dialog shows a session with 132 requests whose BYOK cost is unknown
- **THEN** the `BYOK upstream` row ends with `132 unknown` in the warning tone

#### Scenario: Spend row of the desktop pill

- **WHEN** the pill menu shows a session with 2 requests whose BYOK cost is unknown
- **THEN** the spend row reads the split line without the count, with its icon in the warning tone
- **AND** its detail reads `2 unknown`

### Requirement: Dialog request rows mark an unknown BYOK cost

In the TUI dialog's compact table, a request SHALL show OpenRouter cost + BYOK cost when both are known, its OpenRouter cost followed by `?` in the warning tone when only the BYOK cost is unknown, and `—` when its OpenRouter cost is unknown. The compact table's footer SHALL read `? = BYOK cost unknown` whenever a listed request has an unknown BYOK cost. The wide table SHALL show `unknown` in the BYOK column, in the warning tone, and no `?` note.

#### Scenario: Compact and wide dialog tables

- **WHEN** the dialog shows a request with `cost` 0.0164 and an unknown BYOK cost
- **THEN** the compact table shows `$0.0164?` in the warning tone and the footer contains `? = BYOK cost unknown`
- **AND** the wide table shows `unknown` in the warning tone and the footer has no `?` note

#### Scenario: Unknown OpenRouter cost in the compact table

- **WHEN** the compact table shows a request without an OpenRouter cost and with an unknown BYOK cost
- **THEN** its cost cell shows `—`
- **AND** the footer contains `? = BYOK cost unknown`

### Requirement: Desktop panel rows mark an unknown BYOK cost

A desktop panel row SHALL show OpenRouter cost + BYOK cost when both are known, the OpenRouter cost followed by `?` when only the BYOK cost is unknown, and `—` when the OpenRouter cost is unknown. Its detail line SHALL contain `BYOK unknown` when the BYOK cost is unknown.

#### Scenario: Desktop panel row

- **WHEN** the panel shows a request with `cost` 0.05 and an unknown BYOK cost
- **THEN** its cost reads `$0.0500?`
- **AND** its detail line contains `BYOK unknown`

#### Scenario: Desktop panel row with a known BYOK cost

- **WHEN** the panel shows a request with `cost` 0.05 and a BYOK cost of 0.01
- **THEN** its cost reads `$0.0600`

### Requirement: Ledgers stored before BYOK tracking

The server SHALL load a session's spend that was stored before BYOK tracking existed. It SHALL report that session's BYOK spend as 0 and count each request stored with it as a request with an unknown BYOK cost. A stored request without a BYOK cost SHALL count as an unknown BYOK cost wherever it is shown.

#### Scenario: Stored spend after an upgrade

- **WHEN** a session's stored spend has an OpenRouter spend of 0.5, one request and no BYOK data
- **THEN** the session reports an OpenRouter spend of 0.5, a BYOK spend of 0 and 1 request with an unknown BYOK cost
- **AND** the unknown BYOK count is not marked as a lower bound

#### Scenario: Old request in the desktop panel

- **WHEN** the panel shows a request with `cost` 0.05 that was stored without a BYOK cost
- **THEN** its cost reads `$0.0500?`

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
