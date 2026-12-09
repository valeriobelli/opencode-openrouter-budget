# session-totals-sync Specification

## Purpose

Keep the session totals in the TUI sidebar, the desktop pill and the desktop panel correct after client restarts, server restarts and replies that arrive out of order.

## Requirements

### Requirement: Totals are back right after a client restart

After a client restart, the first time a session's totals are read the client SHALL load that session's stored summary once, so the sidebar and the pill show the stored totals without waiting for a new request.

#### Scenario: TUI restarted in a session with spend

- **WHEN** the TUI restarts and the user opens a session with stored spend
- **THEN** the sidebar shows the stored session total before any new request

### Requirement: A late summary never overwrites newer totals

A client SHALL apply a loaded summary only when it has entries and reports more requests than the totals the client already holds. Covered by `test/gui-budget.check.ts` (`shouldHydrate`: unknown session, nothing captured, server is ahead, events already caught up, late reply).

#### Scenario: Summary arrives after a live update

- **WHEN** a live update has moved a session to 3 requests and a summary for 2 requests arrives later
- **THEN** the client keeps the totals for 3 requests

### Requirement: Updates keep arriving after a server restart

After the server restarts, the desktop GUI SHALL receive live updates again and SHALL ignore replies that belong to the connection from before the restart. Covered by `test/gui-store.check.ts` (`testStaleClientRejectionAndGenerationBump`).

#### Scenario: Server restarts while a call is pending

- **WHEN** a call sent before a server restart fails after the restart
- **THEN** the GUI does not mark the budget unavailable
- **AND** live updates from the restarted server reach the pill and the panel

### Requirement: An older wallet reply never replaces a newer one

The desktop GUI SHALL keep the newest wallet it requested and drop any reply to an older wallet request. Covered by `test/gui-store.check.ts` (`testOutOfOrderWalletReplyIsDropped`).

#### Scenario: Refresh finishes before an earlier load

- **WHEN** a wallet refresh answers before an earlier wallet load
- **THEN** the GUI keeps the refreshed wallet

### Requirement: A cancelled call does not mark the budget unavailable

When a newer call replaces a pending summary call, the desktop GUI SHALL NOT mark the budget unavailable because of the cancelled call. Covered by `test/gui-store.check.ts` (`testAbortedSummaryDoesNotMarkUnavailable`).

#### Scenario: User switches session quickly

- **WHEN** a summary call is cancelled because the panel moved to another session
- **THEN** the panel does not show `OpenRouter budget unavailable`
