---
'opencode-openrouter-budget': patch
---

The server now reads the stored wallet before it answers any request, so a client that loads the wallet while the server starts gets the stored wallet instead of none.
