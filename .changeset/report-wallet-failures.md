---
'opencode-openrouter-budget': patch
---

Report wallet failures instead of hiding them. The server now logs a warning when it cannot read or save the cached wallet, or when the stored wallet does not decode. The TUI shows a warning toast when loading the wallet fails for a reason other than the server plugin not being loaded, and keeps the last wallet it had.
