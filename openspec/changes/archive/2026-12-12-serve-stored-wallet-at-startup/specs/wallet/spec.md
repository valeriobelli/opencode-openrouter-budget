## ADDED Requirements

### Requirement: Clients get the stored wallet from the start

The server SHALL read the stored wallet before it answers any wallet request, so a client that loads the wallet while the server starts gets the stored wallet.

#### Scenario: Wallet load while the server starts

- **WHEN** a wallet with the expected shape is stored and a client loads the wallet as soon as the server accepts requests
- **THEN** the client gets the stored wallet
