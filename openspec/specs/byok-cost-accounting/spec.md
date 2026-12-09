# byok-cost-accounting Specification

## Purpose

How the plugin counts the cost of a request that OpenRouter routes through the user's own provider key (BYOK), so that spend is never reported as lower than it is.

## Requirements

### Requirement: OpenRouter cost and BYOK cost are separate amounts

The plugin SHALL report what OpenRouter charged (`usage.cost`) and what the upstream provider charged on the user's own key (BYOK) as two amounts. The session total SHALL be their sum. Covered by `test/parse.check.ts` and `test/ledger.check.ts`.

#### Scenario: BYOK request

- **WHEN** a response reports `is_byok: true`, `cost: 0` and `cost_details.upstream_inference_cost: 0.25`
- **THEN** the OpenRouter amount stays the same
- **AND** the session BYOK amount grows by $0.25

#### Scenario: Session line shows both amounts

- **WHEN** a session has $0.1832 of OpenRouter cost and $0.0100 of BYOK cost
- **THEN** the split line reads `OpenRouter $0.1832 + BYOK $0.0100`
- **AND** the session total reads `$0.1932`

### Requirement: Upstream cost of a non-BYOK request is not added

The plugin SHALL NOT add `upstream_inference_cost` as a separate charge when `is_byok` is `false`, because OpenRouter already includes it in `cost`. Covered by `test/parse.check.ts` and `test/ledger.check.ts`.

#### Scenario: Non-BYOK request with an upstream figure

- **WHEN** a response reports `is_byok: false`, `cost: 0.01` and `upstream_inference_cost: 0.009`
- **THEN** the request's BYOK cost is $0
- **AND** the session BYOK amount does not change

### Requirement: A missing BYOK cost is unknown, never $0

The plugin SHALL treat the BYOK cost as unknown when `is_byok` is missing, and when `is_byok` is `true` but no upstream cost is reported. It SHALL NOT record an unknown BYOK cost as $0. Covered by `test/parse.check.ts` and `test/ledger.check.ts`.

#### Scenario: Usage without is_byok

- **WHEN** a response reports usage without an `is_byok` field
- **THEN** the request's BYOK cost is unknown

#### Scenario: BYOK request without an upstream figure

- **WHEN** a response reports `is_byok: true` and no `upstream_inference_cost`
- **THEN** the request's BYOK cost is unknown

### Requirement: Unknown BYOK requests are counted, not guessed

The plugin SHALL count the requests whose BYOK cost is unknown and show that count next to the BYOK amount, in the warning tone. It SHALL NOT estimate an amount for them. Covered by `test/ledger.check.ts`, `test/gui-budget.check.ts` and `test/dialog-layout.check.ts` (`#unknown-marked`).

#### Scenario: Session with unknown BYOK requests

- **WHEN** two requests in a session have an unknown BYOK cost
- **THEN** the sidebar split line ends with `(2 unknown)`
- **AND** the desktop pill marks the spend row with the warning tone and `2 unknown`

#### Scenario: Request rows in the budget dialog

- **WHEN** the dialog shows a request whose BYOK cost is unknown
- **THEN** the compact table shows its OpenRouter + BYOK cost with a trailing `?` in the warning tone
- **AND** the footer explains `? = BYOK cost unknown`
- **AND** the wide table shows `unknown` in the BYOK column, in the warning tone

### Requirement: Ledgers stored before BYOK tracking

The plugin SHALL load a session ledger saved before BYOK tracking existed. It SHALL count every retained entry of that ledger as unknown BYOK and start its BYOK amount at $0. Covered by `test/ledger.check.ts`. Known limit: the issue "Legacy ledgers undercount unknown BYOK".

#### Scenario: Legacy ledger after an upgrade

- **WHEN** the stored ledger has one entry and no BYOK fields
- **THEN** the session summary reports a BYOK amount of $0 and 1 unknown BYOK request
- **AND** the OpenRouter amount is the stored total
