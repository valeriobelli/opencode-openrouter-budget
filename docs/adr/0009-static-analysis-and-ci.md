# 9. Static analysis and CI settings

- Status: Accepted
- Date: 2026-12-09

## Context

Fallow finds dead code from the module graph, starting at entry points. Some entry points of this package are not declared in `package.json`.

## Decision

- **Fallow entries** (`.fallowrc.jsonc`).
  - OpenCode loads a locally checked-out plugin directory by trying `<root>/server` and `<root>/tui` and inferring the extension. The root shims `server.ts` and `tui.ts` are therefore real runtime entry points, even though `package.json` never mentions them.
  - `package.json` exports the built GUI bundle, so its source entry `src/gui.tsx` is declared here.
  - Declaring these entries keeps the dead-code analysis accurate.
- **History for changed-file scoping.** The `fallow` job checks out with `fetch-depth: 0`, because it compares changed files against the PR base.
- **SARIF upload is off** (`sarif: false`). fallow 3.34 emits a SARIF file with several runs, and code scanning rejects it ("multiple SARIF runs with the same category", [GitHub changelog 2025-07-21](https://github.blog/changelog/2025-07-21-code-scanning-will-stop-combining-multiple-sarif-runs-uploaded-in-the-same-sarif-file/)). Annotations and the job summary still show the findings. Turn SARIF on again once fallow emits a single run.
- **Least privilege.** Both workflows set `permissions: {}` at the top, and each job asks only for what it needs.

## Considered options

- **Leave the root shims undeclared.** Rejected: fallow would report `server.ts` and `tui.ts` as unused files, although OpenCode loads them.
- **Keep the SARIF upload on.** Rejected while fallow emits several runs: the upload fails (commit `7b60532`).
- Other options were not recorded.

## Consequences

- When you upgrade fallow, check the SARIF output again.
