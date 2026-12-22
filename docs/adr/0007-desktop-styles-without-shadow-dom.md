# 7. Scope desktop styles by hand

- Status: Superseded by 0010
- Date: 2026-12-09

## Context

`addPanel` (`src/gui/panel.tsx`) adds `src/gui/panel.css` to the host document while the plugin is loaded; the `upstream:` note above `ctx.add(Style, css)` links the host code. There is no Shadow DOM, so the plugin's rules and custom properties share one document with the host's.

## Decision

- Every class in `src/gui/panel.css` starts with `.orb-`.
- The plugin's scale tokens (`--orb-space-*`, `--orb-radius-*`, `--orb-text-*`) are declared on `.orb-panel`, not on `:root`, so they never reach the host document.
- Colours come only from the host's tokens (`--text-*`, `--border-*`, `--surface-*`, `--icon-*`), so the panel follows the host theme.

## Considered options

Other options were not recorded.

## Consequences

- Fallow's CSS rules (`.fallowrc.jsonc`, see ADR 8) keep the stylesheet free of unused, duplicate and over-complex rules.
