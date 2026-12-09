---
'opencode-openrouter-budget': patch
---

Count every request in a session, not only the newest 1000 that the history keeps. The request count in the TUI sidebar, the budget dialog and the desktop pill and panel no longer stops at 1000. A session from an older version that already filled its 1000-request history shows its request count, and its unknown BYOK count when it predates BYOK tracking, with a `≥` prefix, because the true number can no longer be recovered.
