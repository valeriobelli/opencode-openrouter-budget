# 6. Lay out the budget dialog as pure data

- Status: Accepted
- Date: 2026-12-09

## Context

The `/openrouter-budget` dialog in the TUI shows a summary, a scrolling list of requests and a footer. Its width depends on the terminal, and OpenCode caps a dialog at the terminal width minus 2.

## Decision

- `layoutDialog` (`src/dialog-layout.ts`) builds every line of the dialog as cells of text and tone, padded and cut to the content width. `listHeight` gives the list the height the rest of the dialog leaves.
- `CostDialog` (`src/tui.tsx`) only draws those cells, with `wrapMode="none"`. It never wraps or measures text.
- `fit` merges neighbouring cells of one tone, so most lines render as a single text node.
- `CHROME_LINES` adds up the lines that `CostDialog` and the host's dialog box draw around the summary, list and footer. When `CostDialog` changes its frame, `COST_DIALOG_CHROME_LINES` changes with it.

## Considered options

- **Lay out in JSX and let OpenTUI wrap.** Used before #11 (commit `5f7dcf4`). Replaced: each request took three lines, the summary wrapped and repeated figures, and the key hints ran off the screen.
- **A pure layout module.** Chosen in #11.

## Consequences

- `test/dialog-layout.check.ts` checks widths, wrapping and list height without a terminal.
- The rules the layout follows are in `openspec/specs/budget-dialog/spec.md`.
