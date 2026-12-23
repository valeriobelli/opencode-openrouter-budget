# 9. Change coupling skips bulk commits

- Status: Accepted
- Date: 2026-12-13

## Context

`fallow health` reports hidden change coupling: two files that often change in the same commit without one importing the other. By default it skips only commits that touch more than 30 analyzed files.

Two repository-wide sweeps touched far more of the code than any feature did: the comment ban (`295543f`, 21 analyzed files) and the oxlint hardening (`57f8f98`, 14). The largest feature or fix commit since then is `afa0710` with 11. The project has about 40 analyzed files, so each sweep changed a third or more of it and paired files that share nothing but a lint rule. Smaller lint sweeps touched 4 or 5 files, the same size as many features, so no file limit can tell those apart. Fallow has no setting that ignores a single pair. JSONC cannot hold the reason (ADR 1), so it is recorded here.

## Decision

- `health.changeCoupling.maxFilesPerCommit` in `.fallowrc.jsonc` is `13`. A commit that touches more than 13 analyzed files counts as a sweep and is left out of the coupling analysis. The other `changeCoupling` thresholds keep their defaults.
- `minimumVersion` in `.fallowrc.jsonc` names the pinned fallow version, because older fallow versions reject the `changeCoupling` key.

## Considered options

- **Raise `minDegree` or `minSharedRevisions`.** Rejected in PR #40: it would hide real coupling as well as the sweeps.
- Other options were not recorded.

## Consequences

- The Desktop integration (`64dc32c`, 14 files) is also skipped, because it is the same size as the oxlint sweep.
- `src/server/index.ts` and `src/tui/index.tsx` are still reported as coupled. Five of their nine shared commits are features that change the server and the TUI together through `CostContract` (`src/server/rpc.ts`, ADR 4). The other four are small lint and refactoring sweeps. This is expected, so the pair is not hidden.
- `src/core/parse.ts` and `src/tui/index.tsx` are still reported as coupled too. Two of their six shared commits are features; the other four are small lint and refactoring sweeps, too small for the limit to leave out.
- Keep each repository-wide lint or format sweep in its own commit, so this limit can leave it out.
