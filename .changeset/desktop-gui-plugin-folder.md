---
'opencode-openrouter-budget': minor
---

Bring back the OpenCode Desktop integration for OpenCode 2.6: the composer pill, the OpenRouter side tab, the `/openrouter-budget` command and the session panel menu item. The GUI is now a plugin folder (`src/plugin.toml`) that OpenCode Desktop runs directly, and it asks only for the capability to call the plugin's own RPC.
