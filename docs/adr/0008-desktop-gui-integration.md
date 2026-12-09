# 8. Desktop GUI integration

- Status: Accepted
- Date: 2026-12-09

## Context

The desktop GUI (`src/gui.tsx`, `src/gui/*`) runs inside OpenCode Desktop through `@opencode/plugin/gui`. Its stylesheet is injected into the host document, and its views are Solid components that the host mounts.

## Decision

- **Scoped styles.** `ctx.add(Style, css)` injects `src/gui/panel.css` into the host document without a Shadow DOM. The plugin's scale tokens (`--orb-*`) are therefore declared on `.orb-panel`, not on `:root`. Every class has the `.orb-` prefix. Theme colours come from the host's tokens (`--text-*`, `--border-*`, `--surface-*`, `--icon-*`).
- **Bound UI components.** `ctx.ui` declares its components as methods. `bindUi` (`src/gui/ui.ts`) wraps them so they keep `this` and pass the `unbound-method` lint rule when used in JSX (`<ui.Button>`).
- **Stable tab object.** `addPanel` builds the `PanelTab` object once, because the host remounts a tab trigger whenever the object changes.
- **Reactive props.** `props.session` in the panel's `render` is a reactive getter. Never destructure it.
- **One owner per session.** The panel's render stays mounted when the user switches sessions. Keying the view by session ID gives each session its own owner, so one session's data never shows under another.
- **Store setup.** Call `createBudgetStore` during setup, because `createKeyed` needs the plugin's owner.
- **The pill shows only what it can track.**
  - `tracksSpend` (`src/gui/pill.ts`) shows the composer pill only for OpenRouter models on the app's own (built-in) server. The store reads that server, and a session on another server has no ledger there.
  - Without the server plugin there are no totals to show, so the pill is hidden and does not get stuck on "waiting".

## Consequences

- Fallow's CSS rules (`.fallowrc.jsonc`) keep the stylesheet free of unused, duplicate and complex rules.
