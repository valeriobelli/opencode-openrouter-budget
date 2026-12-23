# desktop-gui Specification

## Purpose

The OpenRouter composer pill, side panel and command in OpenCode Desktop: what they show, for which sessions, and when they stay hidden.

## Requirements

### Requirement: The pill shows only for sessions the plugin can track

The composer pill SHALL show only when the composer's model is an OpenRouter model and the session runs on the app's own (built-in) server, because the desktop GUI reads spend from that server only.

#### Scenario: OpenRouter model on the built-in server

- **WHEN** the composer uses an OpenRouter model in a session on the built-in server
- **THEN** the pill shows

#### Scenario: Other provider

- **WHEN** the composer uses a model from another provider
- **THEN** no pill shows

#### Scenario: Session on another server

- **WHEN** the session runs on a server other than the built-in one
- **THEN** no pill shows

### Requirement: The pill hides without the server plugin

When the desktop GUI has no totals for the session and has marked the budget unavailable, the pill SHALL stay hidden instead of showing `waiting…`. When it has no totals for the session but the budget is available, the pill label SHALL read `waiting…`.

#### Scenario: Server plugin not installed

- **WHEN** the wallet request fails and the session has no totals
- **THEN** no pill shows

#### Scenario: Pill label before the first request

- **WHEN** the pill shows for a session without totals
- **THEN** its label reads `waiting…`

### Requirement: The pill label shows the session total

The pill label SHALL read `<session total> · <N> req`, where the session total is the OpenRouter spend plus the BYOK spend. The pill icon SHALL take the budget tone (see the wallet spec).

#### Scenario: Session with three requests

- **WHEN** a session has an OpenRouter spend of 0.18324, a BYOK spend of 0.01 and 3 requests
- **THEN** the pill reads `$0.1932 · 3 req`

#### Scenario: Pill icon tone

- **WHEN** the tightest budget has less than 20% left
- **THEN** the pill icon uses the warning tone

### Requirement: The pill menu lists what the desktop GUI knows

The pill menu SHALL list, each only when known: the last request (`Last <model>`, with its cost as detail), the spend split, the key balance (`Key <amount> left`, with the reset period as detail and the key tone), the effective budget (`Budget <amount> left`, with its scope as detail and the effective budget tone) and the global balance (`Global <amount> left`). It SHALL always end with `Refresh wallet` and `Open details…`, which opens the panel.

#### Scenario: Menu of a session with a key limit

- **WHEN** the session has totals with a last model and the wallet has a weekly key limit with $70.31 left
- **THEN** the menu lists the last request, the spend split, `Key $70.31 left` with detail `weekly`, `Refresh wallet` and `Open details…`

### Requirement: The command toggles the panel

The `/openrouter-budget` command (title `OpenRouter budget`) SHALL close the `OpenRouter` side panel for the current session when it is visible, and show it otherwise. The command SHALL be offered only while a session is open. The session panel menu SHALL offer `OpenRouter budget`, which opens the panel.

#### Scenario: Run the command twice

- **WHEN** the user runs `/openrouter-budget` twice in a session
- **THEN** the panel opens, then closes

#### Scenario: No session open

- **WHEN** no session is open
- **THEN** the command palette and the slash list do not offer `/openrouter-budget`

### Requirement: The panel covers built-in server sessions only

The side panel SHALL show the budget only for sessions on the app's own server. For any other session it SHALL read `The OpenRouter budget covers sessions on this app’s own server only.`

#### Scenario: Panel open on a remote session

- **WHEN** the panel is open for a session on another server
- **THEN** it shows that message and no figures

### Requirement: The panel never mixes sessions

The panel SHALL show only the data of the session it is open on. Switching sessions SHALL NOT show one session's figures or requests under another.

#### Scenario: User switches session with the panel open

- **WHEN** the user switches from session A to session B while A's requests are still loading
- **THEN** the panel shows only session B's data

### Requirement: The panel shows the session and the budgets

The panel SHALL show the session line and the split line with a refresh button, then the key balance and the effective budget (each with its `BYOK counted` note), a bar for the tightest budget in the budget tone and the global balance, each when known, and the wallet details. It SHALL show the newest wallet the desktop GUI has loaded or, when none is loaded, the wallet sent with the session's requests. It SHALL end with a link to `https://openrouter.ai/activity`.

#### Scenario: Wallet details

- **WHEN** the wallet has a key label, key usage, account credits and a note
- **THEN** the details read `Key: <label> · lifetime usage <amount>`, `Credits: <remaining> remaining (<used> used of <total>)`, `Note: <note>` and the fetch time last

### Requirement: The panel lists the requests

The panel SHALL list the requests newest first. Each row SHALL show its time (`HH:MM:SS`), `<model> · <role>` with the generation ID as tooltip, its cost, its input and output tokens, and its BYOK cost when it is not 0. Without requests the panel SHALL read `No OpenRouter requests captured in this session yet.`

#### Scenario: Request row with a BYOK cost

- **WHEN** a request has a BYOK cost of 0.0123
- **THEN** its detail line ends with `BYOK $0.0123`

#### Scenario: Request row without a BYOK cost

- **WHEN** a request has a BYOK cost of 0
- **THEN** its detail line shows no BYOK part

### Requirement: The panel's request list follows new requests

The panel SHALL load its request list again when its session records a new request, and when the app connects to a new server.

#### Scenario: New request in the open session

- **WHEN** the session shown in the panel records a request
- **THEN** the new request appears at the top of the list

### Requirement: The panel explains failures and offers a retry

When the first load of the session's requests fails, the panel SHALL read `OpenRouter budget unavailable` with a Retry button. When a later reload fails, it SHALL keep the last data and read `Could not update the requests` with a Retry button.

#### Scenario: First load fails

- **WHEN** the panel opens and the session's requests cannot be loaded
- **THEN** it shows `OpenRouter budget unavailable` and Retry

#### Scenario: Reload fails after data was shown

- **WHEN** the panel has shown a session's requests and the next reload fails
- **THEN** the panel keeps the earlier figures
- **AND** it shows `Could not update the requests` and Retry

### Requirement: OpenCode Desktop loads the GUI from its plugin folder

The package's `./gui-experimental` entry point SHALL resolve to a `plugin.toml` manifest inside a folder the package publishes. The manifest SHALL name a window entry that exists in that folder and SHALL ask only for the capability to call server plugin RPC. The GUI SHALL call the RPC that the server part registers, and SHALL use an icon from its own folder.

#### Scenario: Desktop resolves the GUI part

- **WHEN** OpenCode Desktop resolves the package's `./gui-experimental` entry point
- **THEN** it gets a `plugin.toml` manifest whose window entry exists in the published folder

#### Scenario: Capabilities the GUI asks for

- **WHEN** OpenCode Desktop asks the user to enable the GUI
- **THEN** the only capability it lists is calling server plugin RPC

### Requirement: The panel shows that it is loading

When the side panel opens on a built-in server session before that session's requests have loaded, it SHALL read `Loading the session's requests…`.

#### Scenario: Panel opens before the requests arrive

- **WHEN** the panel opens on a built-in server session whose requests are still loading
- **THEN** it reads `Loading the session's requests…`
