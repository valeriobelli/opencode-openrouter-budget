# Design

## Context

See proposal.md - Why. `MAX_ENTRIES` has been 1000 since the first commit (`00cddf9`), so a stored ledger with fewer than 1000 entries never dropped one.

## Goals / Non-Goals

**Goals:**

- An exact request count for every session from this version on.
- An honest count for stored sessions whose history was cut.

**Non-Goals:**

- Recovering the true count of a stored session that reached the cap. The dropped entries are gone.

## Decisions

- **Store an uncapped `requests` counter on the ledger.** `recordEntry` increments it. The alternative, keeping every entry, makes the stored ledger grow without limit.
- **Mark a lower bound only at the cap.** A legacy ledger below 1000 entries kept every request, so its entry count is exact and gets no mark. The issue asked to mark the count "where the count can't be rebuilt"; this narrows that to the one case where it cannot.
- **Recognise an unknown BYOK count taken from a capped ledger.** Versions 0.4.0 and 0.5.0 set `unknownBYOK` to the entry count when they loaded a pre-BYOK ledger, and saved it with the next capture, so such a ledger has BYOK totals but no `requests`. Pre-BYOK entries have no `byokCost`, while later unknown entries store `null`. When `requests` is missing and the ledger is at the cap, `unknownBYOK` minus the kept `null` entries is at least 1000 only if the count started from the 1000 capped entries. Past 1000 later requests the rule may mark an exact count, which is still a true lower bound.
- **Store the flags.** `requestsLowerBound` and `unknownBYOKLowerBound` are saved with the ledger, so the mark stays after new requests arrive and the entry count no longer shows that the history was cut.
- **Optional flags on the wire.** The summary and the `updated` event carry the flags as optional fields, so an older server or client still decodes the payload. A missing flag means exact, so the desktop store writes a missing flag as `false` instead of keeping the previous value.

## Risks / Trade-offs

- [A session that reached the cap before this version shows `≥` for good] → This is true: the plugin cannot know the real count.
