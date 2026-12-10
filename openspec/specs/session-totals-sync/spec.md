# session-totals-sync Specification

## Purpose

How the session totals in the TUI sidebar, the desktop pill and the desktop panel stay correct after client restarts, server restarts and replies that arrive out of order.

## Requirements

### Requirement: Live updates replace a session's totals

When the server sends a live update for a session, the TUI sidebar and the desktop pill SHALL replace the totals they show for that session with the totals in the update. A desktop panel open on that session SHALL reload its request list, and show the new figures once that reload finishes.

#### Scenario: Update in the desktop GUI

- **WHEN** the server sends a live update for a session with 1 request
- **THEN** the desktop pill shows 1 request for that session
- **AND** a panel open on that session reloads its request list

#### Scenario: Update in the TUI

- **WHEN** the server sends a live update for a session
- **THEN** the TUI sidebar shows that update's totals

### Requirement: Totals are back after a client restart

A client SHALL load a session's stored totals from the server when it has no totals for that session, so the sidebar and the pill show the stored totals without waiting for a new request. The sidebar and the pill SHALL apply loaded totals only when the session has at least one recorded request.

#### Scenario: Session without recorded requests

- **WHEN** a client loads a session that has no recorded requests
- **THEN** the TUI sidebar and the desktop pill keep showing that they wait for the first request

### Requirement: The TUI loads each session once

The TUI SHALL load a session's stored totals when the sidebar shows an OpenRouter session it has no totals for, at most once per session for the life of the TUI, even when the load fails.

#### Scenario: TUI restarted in a session with spend

- **WHEN** the TUI restarts and the user opens an OpenRouter session with stored spend
- **THEN** the sidebar shows the stored session total before any new request

### Requirement: The desktop GUI loads a session on first read

The desktop GUI SHALL load a session's stored totals the first time it reads that session's totals. When the load from the current server fails, it SHALL try again the next time it reads that session. After the app connects to a new server, it SHALL load a session again the next time it reads a session it has no totals for.

#### Scenario: Desktop app restarted in a session with spend

- **WHEN** the desktop app restarts and the pill shows for a session with stored spend
- **THEN** the pill shows the stored session total before any new request

#### Scenario: Load after connecting to a new server

- **WHEN** the app connects to a new server and later reads a session it has no totals for
- **THEN** the desktop GUI loads that session's totals from the new server at that read

### Requirement: In the desktop GUI, a late reply never overwrites newer totals

The desktop GUI SHALL apply loaded totals to the shared session totals shown by the pill only when they include at least one recorded request and either it has no totals for that session or the loaded totals report more requests than the totals it has. This SHALL apply whether the load came from the pill or from the panel; the open panel shows the figures from its own latest loaded request list.

#### Scenario: Reply arrives after a live update

- **WHEN** a live update has moved a session to 3 requests and loaded totals for 2 requests arrive later
- **THEN** the desktop pill keeps the totals for 3 requests

#### Scenario: Live updates already caught up

- **WHEN** the desktop pill has totals for 2 requests and loaded totals for 2 requests arrive
- **THEN** the desktop pill keeps its totals

#### Scenario: Server is ahead

- **WHEN** the desktop pill has totals for 1 request and loaded totals for 2 requests arrive
- **THEN** the desktop pill applies the loaded totals

### Requirement: Updates keep arriving after a server restart

When the desktop app connects to a new server, the desktop GUI SHALL receive the new server's live updates, load the wallet again and reload the open panel. Its session totals, wallet and availability SHALL ignore replies and errors to requests sent before the switch.

#### Scenario: Server restarts while a request is pending

- **WHEN** a session request and a wallet refresh sent before a server restart fail after the restart
- **THEN** the desktop GUI does not mark the budget unavailable and keeps the new server's wallet
- **AND** live updates from the new server reach the pill and the open panel

### Requirement: An older wallet reply never replaces a newer one

The desktop GUI SHALL keep the wallet from its newest wallet request and drop the reply to any older wallet request.

#### Scenario: Refresh finishes before an earlier load

- **WHEN** a wallet refresh answers before an earlier wallet load
- **THEN** the desktop GUI keeps the refreshed wallet

### Requirement: A cancelled request does not mark the budget unavailable

When a request for a session's data is cancelled, the desktop GUI SHALL NOT mark the budget unavailable because of it. A failed session request to the current server, and a failed wallet load or refresh that is still the newest wallet request, SHALL mark the budget unavailable until a later request succeeds.

#### Scenario: Session request cancelled

- **WHEN** a session request fails because it was cancelled
- **THEN** the desktop GUI does not mark the budget unavailable

#### Scenario: Server plugin missing

- **WHEN** the wallet request to the current server fails
- **THEN** the desktop GUI marks the budget unavailable
