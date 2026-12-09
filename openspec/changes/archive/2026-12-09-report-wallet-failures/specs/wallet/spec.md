## MODIFIED Requirements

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

## ADDED Requirements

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
