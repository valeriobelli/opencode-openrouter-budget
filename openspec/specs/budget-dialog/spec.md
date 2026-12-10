# budget-dialog Specification

## Purpose

The `/openrouter-budget` dialog in the OpenCode TUI: session spend, limits and the list of requests, readable at any terminal width.

## Requirements

### Requirement: The dialog opens from the command

The `/openrouter-budget` slash command and the `OpenRouter budget` palette entry SHALL load the spend and requests of the current session and open the dialog, extra large and centred. Outside a session the dialog SHALL show an empty session. When the session's data cannot be loaded, the TUI SHALL show an error toast `OpenRouter budget unavailable: <error>` and SHALL NOT open the dialog. The dialog SHALL keep the spend and requests it opened with; only its wallet changes while it is open.

#### Scenario: Server plugin not reachable

- **WHEN** the user runs `/openrouter-budget` and the session's data cannot be loaded
- **THEN** an error toast starting with `OpenRouter budget unavailable:` appears
- **AND** no dialog opens

### Requirement: Every line fits inside the dialog

Every line of the dialog SHALL fit inside the dialog's content width, at any terminal width, and each request SHALL take one line. The table SHALL keep one column free for the list's scrollbar.

#### Scenario: 54-column dialog

- **WHEN** the dialog content is 54 columns wide
- **THEN** no line is wider than 54 columns
- **AND** no table line is wider than 53 columns

#### Scenario: Very narrow dialog

- **WHEN** the dialog content is 30 columns wide
- **THEN** no line is wider than 30 columns

### Requirement: The table is wide or compact

When the table is at least 90 columns wide (the content width minus the scrollbar column), the dialog SHALL show the wide table: Time (`HH:MM:SS`), Model, Role, OpenRouter, BYOK, In and Out, with the figures right-aligned. A narrower dialog SHALL show the compact table instead: Time (`HH:MM`), Model, Role and one Cost column, without In and Out.

#### Scenario: Wide table

- **WHEN** the dialog content is 110 columns wide and the list has a compaction request and an unknown BYOK cost
- **THEN** the header reads Time, Model, Role, OpenRouter, BYOK, In, Out
- **AND** times show seconds, and figures are right-aligned

#### Scenario: Compact table

- **WHEN** the dialog content is 54 columns wide and the list has a compaction request
- **THEN** the header reads Time, Model, Role, Cost
- **AND** times show hours and minutes only

### Requirement: The table shows only columns that carry information

The table SHALL leave out the Role column when every request is primary, and SHALL leave the role cell blank for a primary request. When every BYOK cost is 0, the wide table SHALL show one Cost column instead of OpenRouter and BYOK. When the Model column would get fewer than 10 columns, the table SHALL drop the Role column. A model name that does not fit SHALL drop its provider prefix, then be cut with `…`.

#### Scenario: All requests primary with no BYOK cost

- **WHEN** the dialog is 110 columns wide and every request is primary with a BYOK cost of 0
- **THEN** the header is Time, Model, Cost, In, Out

#### Scenario: Model column too narrow for the Role column

- **WHEN** keeping the Role column would leave the Model column fewer than 10 columns
- **THEN** the table has no Role column

#### Scenario: Long model name

- **WHEN** a 54-column dialog shows the model `anthropic/claude-sonnet-5-5-thinking-extended-preview`
- **THEN** the row shows `claude-sonnet-5-5-thinking-extended…`

### Requirement: Older requests are grouped by day

The list SHALL show requests newest first. It SHALL show day rules only when it reaches back before today: `Today`, `Yesterday`, or the weekday and date, with the year when it is not the current year.

#### Scenario: Only today's requests

- **WHEN** every request in the list is from today
- **THEN** the list has no day rules

#### Scenario: Requests from earlier days

- **WHEN** the list has requests from today and yesterday
- **THEN** a `Today` rule and a `Yesterday` rule separate them

#### Scenario: Requests from an earlier year

- **WHEN** today is in 2026 and the list has requests from 23 November 2026 and 31 December 2025
- **THEN** the rules read `Mon, Nov 23` and `Wed, Dec 31, 2025`

### Requirement: The list height adapts to the terminal

The request list SHALL take the height the terminal leaves after the rest of the dialog, and at least 3 lines; when the list is shorter than that, it SHALL take its own length.

#### Scenario: Short terminal

- **WHEN** the terminal is 10 lines tall and the list has 5 lines
- **THEN** the list is 3 lines tall and scrolls

#### Scenario: Short list

- **WHEN** the terminal is 10 lines tall and the list has 1 line
- **THEN** the list is 1 line tall

### Requirement: Numbers use fixed formats

Costs SHALL show 4 decimals, because a request usually costs a fraction of a cent. Balances SHALL show 2 decimals. Token counts SHALL use thousands separators. Times SHALL use a 24-hour clock, where the midnight hour reads `00`.

#### Scenario: Costs, balances and tokens

- **WHEN** the dialog shows a request that cost 0.089 with 126505 input tokens, and a key balance of 78.42
- **THEN** they read `$0.0890`, `126,505` and `$78.42 left`

#### Scenario: Request just after midnight

- **WHEN** a request was captured at 00:00:05 local time
- **THEN** its time reads `00:00:05` in the wide table

### Requirement: Spend and limits show each figure once

The dialog SHALL show a Spend section (`Session total` with the OpenRouter + BYOK sum and the request count, `OpenRouter`, `BYOK upstream`) and a Limits section (`Key limit`, `Effective budget`, `Account credits`, `Key`, `Note`, each when known), each figure once. The two sections SHALL sit side by side when the Limits section, apart from its wrapping note, fits next to the Spend section, and one above the other otherwise. A wallet that gives none of these rows SHALL read `no limits reported`.

#### Scenario: Narrow dialog

- **WHEN** the dialog content is 54 columns wide and the wallet has a key limit and account credits
- **THEN** Spend sits above Limits and each balance appears once

#### Scenario: Wide dialog

- **WHEN** the dialog content is 110 columns wide and the wallet has a key limit and account credits
- **THEN** Spend and Limits sit side by side

#### Scenario: Wallet without limits

- **WHEN** the wallet reports no key balance, effective budget, account balance, key label, key usage or note
- **AND** it does not mark the credits unavailable
- **THEN** the Limits section reads `Wallet` with `no limits reported`

### Requirement: The footer explains the figures

The footer SHALL read `BYOK costs are reported by OpenRouter, not an invoice`, then `? = BYOK cost unknown` when the compact table lists a request with an unknown BYOK cost, then `Fetched <time>` when there is a wallet, then `https://openrouter.ai/activity`, and on its own line `↑↓ PgUp PgDn scroll · r refresh · esc close`.

#### Scenario: No wallet

- **WHEN** the dialog has no wallet
- **THEN** the footer has no `Fetched` time

### Requirement: Keys work while the dialog is open

While the dialog is open, `r` SHALL refresh the wallet, the arrow keys SHALL scroll the list by one line, Page Up and Page Down by the list's height, Home SHALL jump to the newest request and End to the oldest. Clicking `esc` in the dialog's header SHALL close it. When the refresh fails, the TUI SHALL show an error toast `Wallet refresh failed: <error>`.

#### Scenario: Refresh from the dialog

- **WHEN** the user presses `r` in the dialog
- **THEN** the Limits section shows the refreshed wallet

### Requirement: Empty states are explicit

Without wallet data the Limits section SHALL read `Wallet` with `no data yet · press r`. Without requests the heading SHALL read `Requests`, the table header SHALL be hidden and the list SHALL read `No OpenRouter requests captured in this session yet.`

#### Scenario: New session before its first request

- **WHEN** the dialog opens for a session with no captured requests and no wallet
- **THEN** the list reads `No OpenRouter requests captured in this session yet.`
- **AND** the Limits section reads `no data yet · press r`
