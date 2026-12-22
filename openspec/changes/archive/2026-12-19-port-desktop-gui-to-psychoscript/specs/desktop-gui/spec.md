## REMOVED Requirements

### Requirement: The desktop entry point loads in the desktop main process

**Reason**: OpenCode Desktop 2.6 no longer loads Electron GUI bundles in a main process.

**Migration**: The GUI is a plugin folder that OpenCode Desktop loads from its manifest; see "OpenCode Desktop loads the GUI from its plugin folder".

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: The command toggles the panel

The `/openrouter-budget` command (title `OpenRouter budget`) SHALL close the `OpenRouter` side panel for the current session when it is visible, and show it otherwise. The command SHALL be offered only while a session is open. The session panel menu SHALL offer `OpenRouter budget`, which opens the panel.

#### Scenario: Run the command twice

- **WHEN** the user runs `/openrouter-budget` twice in a session
- **THEN** the panel opens, then closes

#### Scenario: No session open

- **WHEN** no session is open
- **THEN** the command palette and the slash list do not offer `/openrouter-budget`
