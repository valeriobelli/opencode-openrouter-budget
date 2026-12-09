# budget-dialog Specification

## Purpose

The `/openrouter-budget` dialog in the OpenCode TUI: session spend, limits and the list of requests, readable at any terminal width.

## Requirements

### Requirement: The dialog opens from the command

The `/openrouter-budget` slash command and the `OpenRouter budget` palette entry SHALL open the dialog for the current session. When the summary cannot be loaded, the TUI SHALL show an error toast `OpenRouter budget unavailable: <error>` and SHALL NOT open the dialog. No automated test covers this.

#### Scenario: Server plugin not reachable

- **WHEN** the user runs `/openrouter-budget` and the summary call fails
- **THEN** an error toast starting with `OpenRouter budget unavailable:` appears
- **AND** no dialog opens

### Requirement: Every line fits inside the dialog

Every line of the dialog SHALL fit inside the dialog's content width, at any terminal width, and each request SHALL take one line. The table SHALL keep one column free for the list's scrollbar. Covered by `test/dialog-layout.check.ts` (`#narrow-one-line`).

#### Scenario: 54-column dialog

- **WHEN** the dialog content is 54 columns wide
- **THEN** no line is wider than 54 columns
- **AND** no table line is wider than 53 columns

#### Scenario: Very narrow dialog

- **WHEN** the dialog content is 30 columns wide
- **THEN** no line is wider than 30 columns
- **AND** the Role column is the first column to be dropped

### Requirement: The table shows only columns that carry information

A wide dialog SHALL show OpenRouter, BYOK, In and Out columns, right-aligned. The table SHALL leave out the Role column when every request is primary, and the BYOK column when every BYOK cost is zero. A long model name SHALL drop its provider before it is cut. Covered by `test/dialog-layout.check.ts` (`#wide-columns`).

#### Scenario: All requests are primary

- **WHEN** every request in the list is a primary request
- **THEN** the table has no Role column

### Requirement: Older requests are grouped by day

The list SHALL show day rules only when it reaches back before today. Covered by `test/dialog-layout.check.ts` (`#day-headings`).

#### Scenario: Only today's requests

- **WHEN** every request in the list is from today
- **THEN** the list has no day rules

#### Scenario: Requests from earlier days

- **WHEN** the list has requests from today and from earlier days
- **THEN** a `Today` rule and one rule per earlier day separate them

### Requirement: The list height adapts to the terminal

The request list SHALL take the height the terminal leaves after the rest of the dialog, at least 3 lines and at most its own length. Covered by `test/dialog-layout.check.ts`.

#### Scenario: Short terminal

- **WHEN** the terminal is 10 lines tall
- **THEN** the list is 3 lines tall and scrolls

### Requirement: Numbers use fixed formats

Request costs SHALL show 4 decimals, because a request usually costs a fraction of a cent. Balances SHALL show 2 decimals. Times SHALL use a 24-hour clock with seconds, where the midnight hour reads `00`. Covered by `test/format.check.ts`.

#### Scenario: Request just after midnight

- **WHEN** a request was captured at 00:00:05 local time
- **THEN** its time reads `00:00:05`

#### Scenario: Sub-cent request cost

- **WHEN** a request cost $0.000232
- **THEN** its cost reads `$0.0002`

### Requirement: Keys work while the dialog is open

While the dialog is open, `r` SHALL refresh the wallet, the arrow keys SHALL scroll the list by one line, Page Up and Page Down by one page, Home SHALL jump to the newest request and End to the oldest. When the refresh call fails, the TUI SHALL show an error toast `Wallet refresh failed: <error>`.

#### Scenario: Refresh from the dialog

- **WHEN** the user presses `r` in the dialog
- **THEN** the wallet section shows the refreshed wallet

### Requirement: Empty states are explicit

Without wallet data the limits section SHALL read `no data yet · press r`. Without requests the list SHALL read `No OpenRouter requests captured in this session yet.` Covered by `test/dialog-layout.check.ts`.

#### Scenario: New session before its first request

- **WHEN** the dialog opens for a session with no captured requests and no wallet
- **THEN** the list reads `No OpenRouter requests captured in this session yet.`
- **AND** the limits section reads `no data yet · press r`
