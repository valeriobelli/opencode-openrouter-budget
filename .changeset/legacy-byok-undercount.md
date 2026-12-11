---
'opencode-openrouter-budget': patch
---

Count every request in a session, not only the newest 1000 that the history keeps. The request count in the TUI sidebar, the budget dialog and the desktop pill and panel no longer stops at 1000. A session from an older version that already filled its 1000-request history shows its request count with a `≥` prefix, because the true number can no longer be recovered. Its unknown BYOK count gets the same prefix when it was counted from that capped history, either now or by an earlier version.
