# 8. Static analysis and CI settings

- Status: Accepted; the GUI Fallow entry is superseded by 0010
- Date: 2026-12-09

## Context

Fallow finds dead code from the module graph, starting at entry points. Some entry points of this package are not declared in `package.json`. JSONC and YAML cannot hold an `upstream:` note (ADR 1), so their reasons are recorded here.

## Decision

- **Fallow entries** (`entry` in `.fallowrc.jsonc`).
  - OpenCode loads a locally checked-out plugin directory by trying `<root>/server` and `<root>/tui` and inferring the extension. The root shims `server.ts` and `tui.ts` are therefore runtime entry points, although `package.json` never names them.
  - `package.json` exports the built GUI bundle, so its source entry `src/gui.tsx` is declared here.
- **History for changed-file scoping.** The `fallow` job in `.github/workflows/ci.yml` checks out with `fetch-depth: 0`, because it compares changed files against the PR base.
- **SARIF upload is off** (`sarif: false` in the `fallow` job). fallow 3.34 emits a SARIF file with several runs, and since 22 July 2025 code scanning rejects a file in which a tool "generates multiple runs with the same category in a single SARIF file" ([GitHub changelog](https://github.blog/changelog/2025-07-21-code-scanning-will-stop-combining-multiple-sarif-runs-uploaded-in-the-same-sarif-file/)). Annotations and the job summary still show the findings.

## Considered options

- **Keep the SARIF upload on.** Rejected while fallow emits several runs: the upload fails (commit `7b60532`).
- Other options were not recorded.

## Consequences

- When you upgrade fallow, check its SARIF output; turn the upload on again once it emits a single run.
