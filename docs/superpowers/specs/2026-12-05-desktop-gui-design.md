# Desktop GUI integration — design

Date: 2026-12-05
Status: implemented in PR #14; see the amendments at the end

## Goal

Show the plugin's OpenRouter spend data in OpenCode Desktop, with the same
information as the TUI sidebar block and `/openrouter-budget` dialog, using the
experimental GUI plugin API (`./gui-experimental`,
<https://opencode.ai/docs/build/plugins/gui/>).

## Scope

In scope:

- **Composer pill** — glanceable, per-session spend with a budget tone.
- **Side panel tab "OpenRouter"** — full detail, replaces the TUI dialog on desktop.
- **Command** `/openrouter-budget` plus a `session.panel` **+** menu item, both
  opening the side tab.

Out of scope: session header slot, titlebar item, dialog, settings page,
configurable thresholds, `main` (Electron) process code. Server part and RPC
contract are unchanged.

## Constraints and facts

- The GUI API is experimental and may change between releases.
- Installed `@opencode/plugin` is 2.0.32 and has no `./gui` export; 2.4.5
  (latest, and the installed OpenCode.app version) exports `./gui`,
  `./gui/main`, `./gui/vite`. The devDependency must be bumped to `^2.4.5`.
  Peer range stays as is for server/TUI.
- `./gui-experimental` must be one prebuilt CommonJS file built with the
  `gui()` Vite preset. The package currently ships raw source with no build.
- The GUI takes the server part's id, `openrouter-budget` (`src/index.ts`).
- `tsconfig.json` sets `jsxImportSource: @opentui/solid`; GUI `.tsx` files need
  a `// @jsxImportSource solid-js` pragma (single-line, as `tui.tsx` does).
- Desktop reads plugins only from `opencode.json(c)`; the README already
  documents that location.

## Files

```
src/
├── index.ts           unchanged
├── rpc.ts             unchanged
├── budget.ts          NEW  pure helpers shared by TUI and GUI
├── tui.tsx            imports helpers from budget.ts
├── gui.tsx            NEW  ./gui-experimental entry: Plugin.define({ ...definition, setup })
└── gui/
    ├── definition.ts  NEW  i18n (en), icons: { logo }
    ├── store.ts       NEW  window state + RPC wiring + hydration
    ├── pill.ts        NEW  ComposerPill contribution
    ├── panel.tsx      NEW  Panel contribution and view components
    ├── commands.ts    NEW  Command + session.panel MenuItem
    └── icons/logo.svg NEW  16px grid, currentColor
vite.config.ts         NEW  gui({ entry: "src/gui.tsx" }) → dist/gui-experimental.cjs
```

`budget.ts` holds: `keyRemaining`, `budgetTone`, money/count formatting, the
pill label, key/global/credits lines, and wallet detail lines. The TUI is
refactored to import them; its rendered output stays the same except for the
zero-balance fix below.

## Data flow

Window process only.

```
server (index.ts) ──RPC events: updated, wallet.updated──▶ gui/store.ts (solid store)
                  ◀──RPC: summary / wallet / refresh────── │
                                                           ├─▶ pill.ts
                                                           └─▶ panel.tsx
```

- On setup: fetch `wallet` once; subscribe to `updated` (apply session totals)
  and `wallet.updated` (re-fetch `wallet`).
- Lazy hydration: the first time a pill or panel needs a session missing from
  the store, call `summary` once for it (deduplicated, like the TUI hydrator).
- `ctx.client` is read at each call site (it changes after a server restart).
- Visibility: the pill shows only when
  `screen.composer.model()?.providerID === 'openrouter'`.

## Composer pill

`id: "spend"`, icon `ctx.icons.logo`.

| State                                       | Label              | Tone        |
| ------------------------------------------- | ------------------ | ----------- |
| Model not `openrouter`, or subagent session | hidden (undefined) | —           |
| No requests captured yet                    | `waiting…`         | none        |
| Normal                                      | `$0.1832 · 3 req`  | budget tone |

Budget tone, from `remaining / keyLimit`:

- `< 5%` → `danger`
- `< 20%` → `warning`
- otherwise, or no numeric `keyLimit > 0` → none

`remaining` is `keyLimitRemaining`, else `max(0, keyLimit − keyUsage)`.
Thresholds are fixed constants.

Rows (menu titled "OpenRouter"):

1. `Last <model>`, detail = cost. Omitted when no request yet.
2. `Key $X.XX left`, detail = reset period, row tone = budget tone. Omitted
   when remaining is unknown.
3. `Global $X.XX left`. Only when `creditsRemaining` is a number.
4. `Refresh wallet` → `refresh` RPC, success or error toast.
5. `Open details…` → opens the side tab for this session.

## Side panel

`Panel` `id: "main"`, `region: "side"`, `width: "narrow"`, one closable tab
titled "OpenRouter" (title via getter). Tab is listed when `"main"` is in
`input.open`.

Content, top to bottom:

- Header: session total and request count; refresh `IconButton` with `busy`
  while running.
- Budget: key left and reset period; progress bar `remaining / keyLimit` when
  a limit exists; global line when readable; "Credits: not readable with this
  key (management key required)" when `creditsUnavailable`; wallet `reason`
  as a note; "Wallet: no data yet" when wallet is null.
- Requests, newest first: time, routed model, kind, cost; muted second line
  `in N → out M`; generation ID as tooltip when present. Empty state: "No
  OpenRouter requests captured in this session yet."
- Footer: "Fetched HH:MM" and an "openrouter.ai/activity ↗" link through
  `ctx.system.openExternal`.

Liveness: read `props.session` reactively (never destructure). Pull `summary`
on mount and on session change, and again on each `updated` event whose
`sessionID` matches, because events carry totals only.

## Command and menu item

- `Command` `id: "show"` → published as `openrouter-budget.show`; title
  "OpenRouter budget", group "OpenRouter", `slash: { name: "openrouter-budget" }`,
  no default keybind, `enabled` only with a current session. `run` toggles
  `${ctx.id}:main` for the current session.
- `MenuItem` `menu: "session.panel"`, same title and icon, `keybind` set to the
  command id, `opened` when the tab is open; `run` opens the tab.

## Error handling

Fail-open, matching the TUI:

- RPC failure (server part not loaded or unreachable): pill keeps the last
  snapshot or stays hidden; panel shows "OpenRouter budget unavailable" with a
  Retry button. `show` and `render` never throw.
- Refresh failure: error toast; last wallet snapshot kept.
- Host isolation already confines a throwing contribution to that contribution.

## Bug fix carried in

TUI `keyBudgetLine` uses `if (!remaining)`, which hides a key at exactly
`$0.00`. The shared helper treats only `null` as unknown, so an exhausted key
shows `$0.00 key left` (and `danger` on desktop). Noted in the changeset.

## Packaging and release

- `package.json`: `exports["./gui-experimental"] = "./dist/gui-experimental.cjs"`;
  add `dist` to `files`; `"build": "vite build"`; devDependencies `vite`,
  `vite-plugin-solid`, `@opencode/plugin@^2.4.5`.
- `.gitignore`: `dist`.
- CI `check` job: add `pnpm run build` and the bundle check.
- Release workflow: run `pnpm build` in the pack job, before
  `changesets/action/pack` (pack and publish are separate jobs in
  `release.yml`; the tarball is built at pack time).
- `.fallowrc.jsonc`: add `src/gui.tsx` and `vite.config.ts` as entries if
  fallow flags them.
- README: new "Desktop" section (pill, panel, command; experimental API note).
- Changeset: minor bump.

## Testing

Automated (`pnpm run check`, CI):

- `test/budget.check.ts`: tone at no limit, exactly 20%, just under 20%,
  exactly 5%, just under 5%, 0; remaining derived from limit − usage; pill
  label waiting and normal; budget lines for null wallet, credits unavailable,
  and remaining `0`.
- `test/gui-bundle.check.ts` (after build): `dist/gui-experimental.cjs` exists,
  can be required in Node, and its default export has a `setup` function. If
  host-only modules make requiring impossible outside the app, fall back to
  asserting the build succeeds and the file is valid CJS, and record which.

Manual screenshot pass (once, at the end, on the developer Mac):

1. Scratch project with `.opencode/opencode.jsonc` pointing `plugins` at the
   checkout; `vite build --watch`. If the app only loads GUI parts from the
   global config, back up `~/.config/opencode/opencode.json(c)`, add the entry,
   restore afterwards.
2. Open it in OpenCode.app with an OpenRouter model; send one or two cheap
   prompts (spends a few cents).
3. `screencapture` the window; check pill (waiting, then totals), pill menu,
   side tab, `/openrouter-budget` toggle, **+** launcher item, light and dark
   themes. Interaction via computer use or AppleScript.
4. Warning and danger tones: temporary, uncommitted local wallet patch;
   screenshot; revert.
5. Report matches and differences against this spec; keep screenshots in the
   session scratchpad.

If macOS Screen Recording or computer-use permission prompts block the pass,
stop after the automated checks and report that.

## Risks

- Experimental API: names and shapes may change in a later OpenCode release.
- First build step in the package: the release pack job must build first,
  or the `./gui-experimental` export points to a missing file.
- `summary` re-pulls on every `updated` event while the panel is open; fine at
  human request rates, revisit if sessions grow very large.

## Amendment: rebase onto main with BYOK parity

Date: 2026-12-05. Approved by the user ("Rebase + BYOK parity").

The first implementation was cut from a stale local `main`. `origin/main`
has since merged the wallet poll fix (#7), BYOK cost tracking (#9), a TUI
dialog rewrite with `src/format.ts` and `src/dialog-layout.ts` (#11), the
summary error toast (#12) and `actions.lock` CI (#10). The work is rebuilt on
`origin/main` with these changes to the sections above.

### Shared helpers

- The TUI is not refactored. Upstream already shares `money`, `balance`,
  `count` and `clock` (`src/format.ts`) and `keyRemaining`
  (`src/dialog-layout.ts`). The GUI reuses them.
- GUI-only pure helpers live in `src/gui/budget.ts`, tested by
  `test/gui-budget.check.ts`. Strings that also appear in the TUI
  (`Session total …`, `OpenRouter $x + BYOK $y (N unknown)`, `… key left
  (reset)`, `Global: … left`) are formatted exactly as the TUI does.
- The TUI keeps one change: `keyBudgetLine` shows an exhausted key as
  `$0.00 key left` (`remaining === null` instead of `!remaining`).

### BYOK in the pill

- Label: `$<OpenRouter + BYOK> · N req`, the TUI's session total.
- Tone: from the budget that blocks first, the smaller remaining share of
  the key limit and of `effectiveBudget` (`remainingUSD / limitUSD`). Same
  thresholds: below 20% warning, below 5% danger, neutral when neither
  budget has a positive limit.
- Rows, in order: Last (detail: `total $x`, or `$x + BYOK unknown` when the
  BYOK part is unknown); Spend (`OpenRouter $x + BYOK $y`, detail
  `N unknown` with warning tone when unknown requests exist); Key (tone from
  the key share); Budget (`effectiveBudget` left, detail its scope, tone from
  its share; only when present); Global; Refresh wallet; Open details….

### BYOK in the panel

- Header: `Session total $x · N req`; under it, muted, the split line.
- Budget section: key line, effective budget line
  (`Effective budget (<scope>): $x left`) when present, progress bar on the
  tightest budget with its tone, global line, wallet detail lines.
- Requests: cost shows OpenRouter + BYOK, suffixed `?` when the BYOK part is
  unknown; the token line adds `· BYOK $y` when the BYOK part is non-zero,
  or `· BYOK unknown` when unknown.

## Amendment: PR review fixes

These override the sections above where they disagree.

- Versions: the devDependency is `@opencode/plugin@^2.4.4` (the user's
  choice; 2.4.4 already has `./gui`). The peer range stays `^2.0.29`: older
  hosts never load `./gui-experimental`. The README states the Desktop minimum.
- Pragma: GUI `.ts`/`.tsx` files use the block form
  `/** @jsxImportSource solid-js */`.
- Wallet: "Fetched: HH:MM:SS" is the last wallet detail line, not a footer.
  A wallet refresh replaces the stored snapshot, so a cleared `reason` does
  not linger. When OpenRouter fails, the server itself replaces its wallet
  with one that carries `reason`, as the TUI sees it; "last snapshot kept"
  applies only to a failed RPC.
- Requests: the server sends the newest 200 entries. When the session has
  more, the heading reads "Requests (N of M shown, newest first)". Unknown
  token counts show as `—`, as in the TUI dialog. A failed refetch keeps the
  last result and shows an inline "Could not update the requests" with Retry.
- Servers: the store talks to the app's own server (`ctx.client`). For a
  session on another server (`session.server.builtin === false`) the pill is
  hidden and the panel says the budget covers the app's own server only.
- Store: every call keeps the client it started with and writes state only
  while that client is current; out-of-order wallet replies are dropped by
  a sequence counter; the panel passes its abort signal to `summary`, and an
  aborted call never marks the server unavailable. `shouldHydrate` lets a
  summary replace stored totals only when the server has strictly more
  requests. The store exposes `clientGeneration()` so an open panel
  re-fetches automatically after a server restart.
- Shared helpers: the pure budget and formatting helpers live in
  `src/budget.ts`, shared by `src/tui.tsx`, `src/dialog-layout.ts` and the
  GUI (`ACTIVITY_URL`, `keyRemaining`, `byokCountedNote`, `keyBudgetLine`,
  `globalBudgetLine`, `sessionLine`, `splitLine`, `lastCostDetail`,
  `totalsFromSummary`).
- Pill and panel parity: the pill icon follows `budgetTone(wallet)` even
  before the first request (`waiting…`), so a low or exhausted budget warns
  up front. The panel's key and effective-budget lines append muted
  `· BYOK counted: yes/no/unknown`, matching the TUI dialog.
- Tests: `test/gui-store.check.ts` exercises `createBudgetStore` and
  `refreshWithToast` under Solid's browser runtime; `test/gui-bundle.check.ts`
  binds `@opencode/plugin/gui` to `@opencode/plugin/gui/main` with no inert
  fallback, so window-only calls at module scope fail in CI.
