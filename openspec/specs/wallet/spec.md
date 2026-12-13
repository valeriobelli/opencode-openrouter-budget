# wallet Specification

## Purpose

What the plugin shows about the user's OpenRouter key, budgets and account credits, and how it behaves when OpenRouter returns partial, changed or no data.

## Requirements

### Requirement: Wallet data comes from the OpenRouter key and credits endpoints

The server SHALL read key data from `GET https://openrouter.ai/api/v1/key` and account credits from `GET https://openrouter.ai/api/v1/credits`, with the credential as a bearer token and a 10-second timeout.

#### Scenario: Wallet fetch

- **WHEN** the server fetches the wallet with a valid key
- **THEN** it calls `/api/v1/key` and then `/api/v1/credits`

### Requirement: The older key endpoint is a fallback for failed requests only

When the request to `/api/v1/key` fails (network error, timeout, a non-2xx status or invalid JSON), the server SHALL read `label`, `usage` and `limit` from the older `GET /api/v1/auth/key` instead. When `/api/v1/key` answers with a JSON body that does not have the expected shape, the server SHALL leave the key data empty, SHALL NOT call `/api/v1/auth/key` and SHALL NOT add a note.

#### Scenario: Key endpoint fails

- **WHEN** `/api/v1/key` returns an error status and `/api/v1/auth/key` succeeds
- **THEN** the wallet has the key label, usage and limit from `/api/v1/auth/key`

#### Scenario: Both key endpoints fail

- **WHEN** the requests to `/api/v1/key` and `/api/v1/auth/key` both fail
- **THEN** the wallet's note starts with `key info failed:`

#### Scenario: Key response with an unexpected shape

- **WHEN** `/api/v1/key` answers with a JSON body that does not have the expected shape
- **THEN** the wallet has no key data and no note

### Requirement: Changed response shapes give less data, not a failure

The plugin SHALL ignore response fields it does not use and treat every field it uses as optional. A JSON response that does not have the expected shape at all SHALL give no data instead of an error.

#### Scenario: Response with extra fields

- **WHEN** `/api/v1/key` returns fields the plugin does not use, such as `is_management_key`
- **THEN** the wallet has the key data the plugin uses and ignores the other fields

#### Scenario: Unlimited key

- **WHEN** `/api/v1/key` returns `limit: null` and `limit_remaining: null`
- **THEN** the wallet has no key limit and no key balance

#### Scenario: Malformed response

- **WHEN** a key or credits JSON response has a field with the wrong type, or is not an object
- **THEN** the plugin takes no data from that response and does not fail

### Requirement: Account credits need a management key

The server SHALL set the account balance to `total_credits` minus `total_usage`, never below 0. When the request to `/api/v1/credits` fails or returns invalid JSON, it SHALL mark the credits unavailable and SHALL NOT add a note; the desktop panel and the TUI dialog SHALL explain that a management key is needed. A JSON credits body without the expected shape SHALL give no balance and SHALL NOT mark the credits unavailable.

#### Scenario: Credits request fails

- **WHEN** `/api/v1/key` succeeds and the request to `/api/v1/credits` fails
- **THEN** the wallet marks the credits unavailable
- **AND** the wallet has no note

#### Scenario: Key without credits access in the desktop panel

- **WHEN** the wallet marks the credits unavailable
- **THEN** the panel's wallet details contain `Credits: not readable with this key (management key required)`

#### Scenario: Key without credits access in the TUI dialog

- **WHEN** the wallet marks the credits unavailable
- **THEN** the dialog's limits section reads `Account credits` with `not readable with this key (needs a management key)`

### Requirement: The global balance needs credits data

No client SHALL show a global balance without an account balance. The TUI sidebar and the desktop panel SHALL show the account balance as `Global: <balance> left`.

#### Scenario: Global balance

- **WHEN** the wallet has an account balance of 392.08
- **THEN** the TUI sidebar and the desktop panel show `Global: $392.08 left`

### Requirement: Missing credential is explained

The server SHALL use the key of the active OpenRouter connection, and the `OPENROUTER_API_KEY` environment variable when there is no such key. When neither gives a non-empty key, the wallet SHALL carry the note `No OpenRouter credential available. Connect OpenRouter (/connect) or set OPENROUTER_API_KEY.` and no balances.

#### Scenario: No connection and no environment key

- **WHEN** OpenRouter is not connected and `OPENROUTER_API_KEY` is not set
- **THEN** the wallet carries that note and no balances

#### Scenario: Note in the TUI dialog

- **WHEN** the wallet carries that note and the dialog content is 110 columns wide
- **THEN** the limits section shows it in a `Note` row, wrapped under the value column

### Requirement: The server keeps the wallet fresh

The server SHALL fetch the wallet when it starts and every 5 minutes, skipping a timed fetch while the last wallet is less than 1 minute old. It SHALL keep the last wallet across server restarts and SHALL ignore a stored wallet that does not have the expected shape. After each fetch it SHALL tell the connected clients, which SHALL load the wallet again; the TUI keeps its last wallet when that load fails.

#### Scenario: Stored wallet with an unexpected shape

- **WHEN** the server starts and the stored wallet does not have the expected shape
- **THEN** the server does not send that value to clients as the wallet

#### Scenario: Saving the wallet fails

- **WHEN** the server cannot save the fetched wallet to storage
- **THEN** it still tells the connected clients about the fetched wallet
- **AND** clients that load the wallet get the fetched wallet

#### Scenario: TUI without the server plugin

- **WHEN** the TUI cannot load the wallet because the server does not serve it, for example because the server plugin is not loaded on a remote server
- **THEN** the sidebar shows no key or global balance line and no error

#### Scenario: Timed fetch

- **WHEN** the 5-minute timer fires and the last wallet is at least 1 minute old
- **THEN** the server fetches the wallet again and tells the connected clients

### Requirement: Refresh reports key and credential failures as a note

A wallet refresh SHALL always fetch a new wallet and SHALL NOT fail because an OpenRouter request fails. When the key data or the credential cannot be read, the refreshed wallet's note SHALL say what went wrong.

#### Scenario: OpenRouter key endpoints fail during a refresh

- **WHEN** the server refreshes and the OpenRouter key endpoints fail
- **THEN** the refresh returns a wallet with a `key info failed:` note instead of failing

### Requirement: The desktop GUI reports the refresh result in a toast

After a refresh, the desktop GUI SHALL replace its wallet with the refreshed one while it is still the newest wallet request on the current server, and show the wallet's note in a `Wallet refresh failed` toast, or the `OpenRouter wallet refreshed` toast when there is no note. When the refresh fails or returns no wallet, it SHALL show a `Wallet refresh failed` toast with the error.

#### Scenario: Refresh returns a note

- **WHEN** a desktop refresh returns a wallet whose note reads `key info failed: 500`
- **THEN** the desktop GUI shows a `Wallet refresh failed` toast with that note

#### Scenario: Refresh after a failure is fixed

- **WHEN** a refresh returns a wallet without a note after an earlier wallet had one
- **THEN** the old note is gone
- **AND** the desktop GUI shows the `OpenRouter wallet refreshed` toast

#### Scenario: Server unreachable during refresh

- **WHEN** the refresh request itself fails
- **THEN** the desktop GUI shows a `Wallet refresh failed` toast with the error message

#### Scenario: Credits request fails during a refresh

- **WHEN** a desktop refresh succeeds for the key endpoint and the credits request fails
- **THEN** the refreshed wallet marks the credits unavailable and has no note
- **AND** the desktop GUI shows the `OpenRouter wallet refreshed` toast

### Requirement: Each budget says whether it counts BYOK

When shown, the key limit and the effective budget (the budget that blocks requests first, OpenRouter's `effective_budget`) SHALL each state its own BYOK setting: `include_byok_in_limit` for the key, `effective_budget.include_byok` for the effective budget. Each SHALL read `BYOK counted: yes`, `BYOK counted: no` or `BYOK counted: unknown`. The TUI dialog and the desktop panel SHALL show these notes.

#### Scenario: Effective budget counts BYOK, key limit does not, in the TUI dialog

- **WHEN** the key has a balance and `include_byok_in_limit: false`, and the effective budget has `include_byok: true`
- **THEN** the dialog's key limit row ends with `BYOK counted: no`
- **AND** its effective budget row ends with `BYOK counted: yes`

#### Scenario: Effective budget counts BYOK, key limit does not, in the desktop panel

- **WHEN** the key has a balance and `include_byok_in_limit: false`, and the effective budget has a balance (`remaining_usd`) and `include_byok: true`
- **THEN** the panel's key line ends with `BYOK counted: no` and its effective budget line with `BYOK counted: yes`

#### Scenario: Setting not reported

- **WHEN** a shown budget has no BYOK setting reported by OpenRouter
- **THEN** that budget reads `BYOK counted: unknown`

### Requirement: Key balance

The key balance SHALL be `limit_remaining`, or `limit − usage` (never below 0) when `limit_remaining` is missing. An exhausted key SHALL still show its balance, as `$0.00 key left` in the TUI sidebar and the desktop panel.

#### Scenario: Balance from limit and usage

- **WHEN** the key has no `limit_remaining`, a limit of 10 and usage of 4
- **THEN** the key line reads `$6.00 key left`

#### Scenario: Exhausted key

- **WHEN** the key has `limit_remaining: 0`
- **THEN** the key line reads `$0.00 key left`

### Requirement: Budget tone follows the tightest budget

The budget tone SHALL follow the smaller remaining share of the key limit and the effective budget: warning below 20%, danger below 5%, neutral when neither has a limit above 0. The desktop pill's icon and the panel's budget bar SHALL use this tone.

#### Scenario: Effective budget is tighter than the key

- **WHEN** the key has 50% left and the effective budget has 10% left
- **THEN** the budget tone is warning

#### Scenario: Key is tighter than the effective budget

- **WHEN** the key has 3% left and the effective budget has 50% left
- **THEN** the budget tone is danger

#### Scenario: Thresholds

- **WHEN** the tightest share is exactly 20%, or exactly 5%
- **THEN** the tone is neutral at 20% and warning at 5%

### Requirement: Clients get the stored wallet from the start

The server SHALL read the stored wallet before it answers any wallet request, so a client that loads the wallet while the server starts gets the stored wallet.

#### Scenario: Wallet load while the server starts

- **WHEN** a wallet with the expected shape is stored and a client loads the wallet as soon as the server accepts requests
- **THEN** the client gets the stored wallet

### Requirement: Failed wallet storage is logged

The server SHALL log a warning when it cannot save the fetched wallet, cannot read the stored wallet, or finds a stored wallet that does not have the expected shape, at most one warning a day. When no wallet is stored, the server SHALL NOT log anything about it.

#### Scenario: Saving the wallet fails and is logged

- **WHEN** the server cannot save the fetched wallet to storage
- **THEN** it logs a warning

#### Scenario: Loading the stored wallet fails

- **WHEN** the server cannot read the stored wallet when it starts
- **THEN** it starts with no wallet and logs a warning

#### Scenario: Stored wallet with an unexpected shape is logged

- **WHEN** the server starts and the stored wallet does not have the expected shape
- **THEN** it starts with no wallet and logs a warning

#### Scenario: No stored wallet

- **WHEN** the server starts and no wallet is stored
- **THEN** it starts with no wallet and logs nothing

### Requirement: The TUI reports wallet load failures

When the TUI cannot load the wallet for a reason other than the server not serving it (the server plugin is not loaded, or is a version without the wallet), it SHALL show a warning toast that starts with `OpenRouter wallet unavailable:` and SHALL keep its last wallet. This applies to the first load and to each load after the server tells the clients about a new wallet.

#### Scenario: Server fails to return the wallet

- **WHEN** the server plugin is loaded and the TUI's wallet load fails, for example because the server fails while answering it
- **THEN** the TUI shows a warning toast that starts with `OpenRouter wallet unavailable:`
- **AND** it keeps its last wallet
