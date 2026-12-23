# opencode-openrouter-budget

## 0.7.0

### Minor Changes

- [#42](https://github.com/valeriobelli/opencode-openrouter-budget/pull/42) [`19446ac`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/19446ac6d6640b128ac2ba3d8b47653976993bab) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Bring back the OpenCode Desktop integration for OpenCode 2.6: the composer pill, the OpenRouter side tab, the `/openrouter-budget` command and the session panel menu item. The GUI is now a plugin folder (`src/plugin.toml`) that OpenCode Desktop runs directly, and it asks only for the capability to call the plugin's own RPC.

- [#42](https://github.com/valeriobelli/opencode-openrouter-budget/pull/42) [`19446ac`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/19446ac6d6640b128ac2ba3d8b47653976993bab) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Require OpenCode 2.6 or later (`@opencode/plugin` ^2.6.0, `@opentui/solid` >=0.9.18), and remove the desktop GUI built for the old Electron API, which OpenCode 2.6 no longer loads.

## 0.6.0

### Minor Changes

- [#14](https://github.com/valeriobelli/opencode-openrouter-budget/pull/14) [`64dc32c`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/64dc32c26a25834b7cc7b9593aff96d141419ffb) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Add an OpenCode Desktop integration (experimental GUI plugin API): a composer pill with the session total (OpenRouter + BYOK) and an icon coloured by the budget that blocks first, an "OpenRouter" side tab with the session's requests (the newest 200), BYOK-aware costs and the wallet details, and a `/openrouter-budget` command that opens it. The TUI sidebar now shows an exhausted key as `$0.00 key left` instead of hiding the line.

### Patch Changes

- [#24](https://github.com/valeriobelli/opencode-openrouter-budget/pull/24) [`afa0710`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/afa0710dffa4d23e27244f6e07d9532f46498148) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Count every request in a session, not only the newest 1000 that the history keeps. The request count in the TUI sidebar, the budget dialog and the desktop pill and panel no longer stops at 1000. A session from an older version that already filled its 1000-request history shows its request count with a `≥` prefix, because the true number can no longer be recovered. Its unknown BYOK count gets the same prefix when it was counted from that capped history, either now or by an earlier version.

- [#25](https://github.com/valeriobelli/opencode-openrouter-budget/pull/25) [`8337a7c`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/8337a7c53df733397ed9c625602246d40922d7eb) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Report wallet failures instead of hiding them. The server now logs a warning when it cannot read or save the cached wallet, or when the stored wallet does not decode. The TUI shows a warning toast when loading the wallet fails for a reason other than the server not serving the wallet, and keeps the last wallet it had.

- [#39](https://github.com/valeriobelli/opencode-openrouter-budget/pull/39) [`ed10f6c`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/ed10f6c9b7641fe9fad377e98fde23bb76be799c) Thanks [@valeriobelli](https://github.com/valeriobelli)! - The server now reads the stored wallet before it answers any request, so a client that loads the wallet while the server starts gets the stored wallet instead of none.

## 0.5.0

### Minor Changes

- [#11](https://github.com/valeriobelli/opencode-openrouter-budget/pull/11) [`5f7dcf4`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/5f7dcf4259024be7368244cbf7e8881db94682a8) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Make the `/openrouter-budget` dialog readable in narrow terminals:

  - Each request takes one line, in aligned columns that adapt to the dialog's width.
  - Spend and limits sit in two sections, with each figure shown once.
  - The request list scrolls with ↑↓, PgUp/PgDn, Home/End and the mouse wheel, while the summary and the key hints stay on screen.
  - Day headings separate requests made on different days.
  - Unknown BYOK costs are marked with `?` or `unknown`.
  - The dialog opens wide and centred, as intended. Before, it always opened at OpenCode's medium width of 60 columns, because its size was set before the dialog was shown.
  - `r` now refreshes the wallet while the dialog is open.

### Patch Changes

- [#12](https://github.com/valeriobelli/opencode-openrouter-budget/pull/12) [`9889244`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/9889244147b51a769b2bf5c4b847536c7848fdd3) Thanks [@valeriobelli](https://github.com/valeriobelli)! - `/openrouter-budget` now shows its "OpenRouter budget unavailable" error toast when the session summary cannot be loaded. Before, the failure was silent.

## 0.4.0

### Minor Changes

- [#9](https://github.com/valeriobelli/opencode-openrouter-budget/pull/9) [`8ea9ea6`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/8ea9ea6ac4d707cdd33f372fc450b81526f6188a) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Report BYOK spend separately from OpenRouter's own charge. BYOK requests return `usage.cost: 0` with the provider's charge in `cost_details.upstream_inference_cost`, so sessions using your own provider keys showed `$0.00`. The sidebar now shows the session total and its OpenRouter + BYOK split, and `/openrouter-budget` lists both per request and shows whether BYOK counts toward the key limit and the effective budget. Requests without BYOK data are shown as unknown rather than zero.

### Patch Changes

- [#7](https://github.com/valeriobelli/opencode-openrouter-budget/pull/7) [`4d6b146`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/4d6b1465589b75589b0600da933971393ce98db6) Thanks [@suxatcode](https://github.com/suxatcode)! - Fetch the OpenRouter wallet when the cache is empty. The poll returned immediately whenever a refresh was required, so key budget and account credits never loaded.

## 0.3.0

### Minor Changes

- [`de4bfe8`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/de4bfe8421dfdbb35147cafded157e51e8d0873c) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Define dependencies as expected to allow OpenCode to download them

### Patch Changes

- [`8e64cdd`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/8e64cdd14a7c6a00ab408a453d909ab5e89f84d1) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Define peers as expected

## 0.2.0

### Minor Changes

- [`de4bfe8`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/de4bfe8421dfdbb35147cafded157e51e8d0873c) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Define dependencies as expected to allow OpenCode to download them

## 0.1.2

### Patch Changes

- [`c6177cd`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/c6177cd304fa1c9a5e4125e7007436dedfc8f3d6) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Remove some slop from the code

- [`6149929`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/6149929b7e6ae8e4fa842fffcbcc73a99cd94853) Thanks [@valeriobelli](https://github.com/valeriobelli)! - fix: use single-line @jsxImportSource pragma for bun+node_modules—block form triggers newline in import path, breaking the load. This matches all working OpenCode TUI plugins and is proven in Bun upstream tests.

## 0.1.1

### Patch Changes

- [`da60654`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/da6065400c30af45e1d20308d0bab283206673ea) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Fix the TUI entry when installed from npm: Bun ignores tsconfig.json inside node_modules, so the JSX pragma now selects the OpenTUI runtime explicitly.

## 0.1.0

### Minor Changes

- [`00cddf9`](https://github.com/valeriobelli/opencode-openrouter-budget/commit/00cddf975c3aa92d778fa5bd8676b34bdfd42074) Thanks [@valeriobelli](https://github.com/valeriobelli)! - Initial release: live OpenRouter spend in the session sidebar, a `/openrouter-budget` command with per-request details, key budget and account credits.
