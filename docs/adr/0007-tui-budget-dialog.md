# 7. TUI budget dialog layout

- Status: Accepted
- Date: 2026-12-09

## Context

The `/openrouter-budget` dialog draws a summary, a list of requests that scrolls, and a footer, inside an OpenTUI dialog whose width depends on the terminal.

## Decision

- **Theme type shim.** `@opencode/plugin/tui` imports `ResolvedTheme` from its optional `@opencode/theme` peer, which this package does not install. `src/opencode-theme.d.ts` declares the slice of `ResolvedTheme` the plugin reads, so typecheck passes without that peer.
- **Pure layout.** `layoutDialog` (`src/dialog-layout.ts`) pads and cuts every line to the content width, so the TUI only draws cells and never wraps them. `fit` merges neighbouring cells that have the same tone, so most lines render as a single text node.
- **Wrapping.** `wrapParts` is a greedy wrap that keeps each part whole unless the part alone is too wide. A word wider than the line keeps a line of its own, and `fit` cuts it later. A row marked `prose` is free text that is expected to wrap, so it never decides the arrangement.
- **Widths.**
  - `FULL_TABLE_WIDTH` (90) is the room the model column needs next to the six fixed columns.
  - `SCROLLBAR_GUTTER` keeps one column free for the list's scrollbar.
  - The table header sits outside the scroll box but keeps the rows' width, so the columns line up.
  - In a very narrow dialog the Role column is the first to give up its place.
  - In the stacked summary both sections share one label column, which is never more than half the width.
- **Height.** `CHROME_LINES` (8) counts the lines the dialog draws around the summary, the list and the footer: the host's top padding, the header and its blank line, the blank line after the summary, the requests heading, the table header, the blank line before the footer, and the bottom padding. The list gets whatever height is left, but at least `MIN_LIST_LINES`.
- **Number formats** (`src/format.ts`). Spend per request is a fraction of a cent, so `money` keeps 4 decimals. `balance` keeps 2. `clock` uses `hourCycle: 'h23'` and not `hour12: false`, because V8 prints midnight as `24:00` with `hour12: false`.
- **Host integration** (`src/tui.tsx`).
  - `DIALOG_PADDING` (3) matches the padding of OpenCode's own dialogs.
  - `XLARGE_WIDTH` (116) is OpenCode 2.4.1's `xlarge` dialog width. It is used only until the dialog measures itself. Check it when you upgrade `@opencode/plugin`.
  - `createDialogOpener` calls `dialog.set({ size: 'xlarge', centered: true })` after `show()`, because showing a dialog resets it to medium size and not centred.
  - The dialog's keymap layer uses `mode: 'modal'`, because OpenCode switches to its `modal` input mode while a dialog is open, and a layer without a mode only runs in `base`. The layer is created and removed with the dialog.
  - `getSummary` returns `null` when the summary cannot be loaded. The toast is the whole error report, because the command runs the opener without awaiting it.

## Consequences

- `test/dialog-layout.check.ts` covers widths, wrapping and list height in a terminal-independent way.
