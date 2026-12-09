# wallet Specification

## Purpose

What the plugin shows about the user's OpenRouter key, budgets and account credits, and how it behaves when OpenRouter returns partial, changed or no data.

## Requirements

### Requirement: Wallet data comes from the OpenRouter key and credits endpoints

The plugin SHALL read key data from `GET /api/v1/key` and account credits from `GET /api/v1/credits`. When `/api/v1/key` fails, it SHALL read label, usage and limit from the older `GET /api/v1/auth/key`.

#### Scenario: Key endpoint fails

- **WHEN** `/api/v1/key` returns an error and `/api/v1/auth/key` succeeds
- **THEN** the wallet shows the key label, usage and limit from `/api/v1/auth/key`

#### Scenario: Both key endpoints fail

- **WHEN** `/api/v1/key` and `/api/v1/auth/key` both fail
- **THEN** the wallet carries a note that starts with `key info failed:`

### Requirement: Changed response shapes give less data, not a failure

The plugin SHALL ignore fields it does not model and treat every modelled field as optional. A response that does not match at all SHALL be treated as missing data. Covered by `test/decode.check.ts`.

#### Scenario: Response with extra fields

- **WHEN** `/api/v1/key` returns fields such as `is_management_key` that the plugin does not model
- **THEN** the wallet shows the modelled fields and drops the others

#### Scenario: Malformed response

- **WHEN** `/api/v1/key` returns a field with the wrong type
- **THEN** the plugin treats the key data as missing instead of failing

### Requirement: Account credits need a management key

The plugin SHALL show account credits only when the key can read them. When the credits endpoint fails, it SHALL show no global balance and SHALL explain why. Covered by `test/gui-budget.check.ts`.

#### Scenario: Key without credits access

- **WHEN** `/api/v1/credits` fails for the configured key
- **THEN** no global balance is shown
- **AND** the wallet details read `Credits: not readable with this key (management key required)`

### Requirement: Missing credential is explained

When no OpenRouter credential is available, the wallet SHALL carry the note `No OpenRouter credential available. Connect OpenRouter (/connect) or set OPENROUTER_API_KEY.`

#### Scenario: No connection and no environment key

- **WHEN** OpenRouter is not connected and `OPENROUTER_API_KEY` is not set
- **THEN** the wallet shows that note instead of balances

### Requirement: Refresh reports OpenRouter failures as a reason

The server's wallet refresh SHALL NOT fail because of an OpenRouter error. It SHALL return a wallet whose note says what went wrong. The desktop GUI SHALL show that note in a `Wallet refresh failed` toast, and SHALL show a success toast only when the wallet has no note. Covered by `test/gui-store.check.ts` (`testRefreshClearsStaleReason`).

#### Scenario: Refresh while OpenRouter fails

- **WHEN** the user refreshes the wallet and the key endpoints fail
- **THEN** the desktop GUI shows a `Wallet refresh failed` toast with the note

#### Scenario: Refresh after a failure is fixed

- **WHEN** a refresh returns a wallet without a note after an earlier one had a note
- **THEN** the old note is gone
- **AND** the desktop GUI shows the `OpenRouter wallet refreshed` toast

#### Scenario: Server unreachable during refresh

- **WHEN** the refresh call itself fails
- **THEN** the desktop GUI shows a `Wallet refresh failed` toast with the error

### Requirement: Each budget says whether it counts BYOK

The plugin SHALL show the key limit and the effective budget each with its own BYOK setting: `include_byok_in_limit` for the key, `effective_budget.include_byok` for the effective budget. Each reads `BYOK counted: yes`, `no` or `unknown`. Covered by `test/gui-budget.check.ts`.

#### Scenario: Effective budget counts BYOK, key limit does not

- **WHEN** the key has `include_byok_in_limit: false` and the effective budget has `include_byok: true`
- **THEN** the key line reads `BYOK counted: no`
- **AND** the effective budget line reads `BYOK counted: yes`

### Requirement: Budget tone follows the tightest budget

The budget tone SHALL follow the smaller remaining share of the key limit and the effective budget: warning below 20%, danger below 5%, neutral when neither has a limit. Covered by `test/gui-budget.check.ts`.

#### Scenario: Effective budget is tighter than the key

- **WHEN** the key has 50% left and the effective budget has 4% left
- **THEN** the budget tone is danger
