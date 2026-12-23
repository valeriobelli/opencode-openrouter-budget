import assert from 'node:assert/strict'
import type { SummaryResult, WalletSnapshot } from '../src/server/rpc.ts'
import {
  entryByok,
  entryCost,
  lastCostDetail,
  pillLabel,
  sessionLine,
  shouldHydrate,
  splitLine,
  totalsFromSummary,
  unknownByokCount,
  type SessionTotals,
} from '../src/core/session-lines.ts'
import {
  budgetTone,
  byokCountedNote,
  effectiveBudgetLine,
  effectiveLeft,
  effectiveShare,
  effectiveTone,
  globalBudgetLine,
  globalLeft,
  keyBudgetLine,
  keyLeft,
  keyShare,
  keyTone,
  tightestBudgetShare,
  toneFor,
  walletDetailLines,
} from '../src/core/wallet-budget.ts'

type Entry = SummaryResult['entries'][number]

const wallet = (fields: Partial<WalletSnapshot>): WalletSnapshot => ({ at: 0, ...fields })

const budget = (limitUSD: number | undefined, remainingUSD: number | undefined) =>
  wallet({ effectiveBudget: { scope: 'workspace', limitUSD, remainingUSD } })

assert.equal(toneFor(null), undefined)
assert.equal(toneFor(0.2), undefined, '20% is not below 20%')
assert.equal(toneFor(0.1999), 'warning')
assert.equal(toneFor(0.05), 'warning', '5% is not below 5%')
assert.equal(toneFor(0.0499), 'danger')

assert.equal(keyTone(null), undefined, 'no wallet → neutral')
assert.equal(keyTone(wallet({ keyLimit: null, keyLimitRemaining: 3 })), undefined, 'no limit')
assert.equal(keyTone(wallet({ keyLimit: 0, keyLimitRemaining: 0 })), undefined, 'zero limit')
assert.equal(keyTone(wallet({ keyLimit: 100, keyLimitRemaining: 50 })), undefined)
assert.equal(keyTone(wallet({ keyLimit: 100, keyLimitRemaining: 20 })), undefined)
assert.equal(keyTone(wallet({ keyLimit: 100, keyLimitRemaining: 19.99 })), 'warning')
assert.equal(keyTone(wallet({ keyLimit: 100, keyLimitRemaining: 5 })), 'warning')
assert.equal(keyTone(wallet({ keyLimit: 100, keyLimitRemaining: 4.99 })), 'danger')
assert.equal(keyTone(wallet({ keyLimit: 100, keyLimitRemaining: 0 })), 'danger')
assert.equal(keyShare(wallet({ keyLimit: 100, keyUsage: 90 })), 0.1, 'limit − usage fallback')
assert.equal(keyShare(wallet({ keyLimit: 100, keyUsage: 150 })), 0, 'overspent clamps to 0')
assert.equal(keyShare(wallet({ keyLimit: 100, keyLimitRemaining: -3 })), 0, 'negative clamps')

assert.equal(effectiveTone(null), undefined)
assert.equal(effectiveTone(wallet({ effectiveBudget: null })), undefined, 'no effective budget')
assert.equal(effectiveTone(budget(undefined, 3)), undefined, 'no limit')
assert.equal(effectiveTone(budget(0, 0)), undefined, 'zero limit')
assert.equal(effectiveTone(budget(50, undefined)), undefined, 'unknown remaining')
assert.equal(effectiveTone(budget(50, 10)), undefined, '20% is not below 20%')
assert.equal(effectiveTone(budget(50, 9.99)), 'warning')
assert.equal(effectiveTone(budget(50, 2.5)), 'warning', '5% is not below 5%')
assert.equal(effectiveTone(budget(50, 2.49)), 'danger')
assert.equal(effectiveShare(budget(50, 60)), 1, 'clamps to 1')

const both = (keyLimitRemaining: number, remainingUSD: number) =>
  wallet({
    keyLimit: 100,
    keyLimitRemaining,
    effectiveBudget: { limitUSD: 100, remainingUSD },
  })

assert.equal(tightestBudgetShare(both(50, 10)), 0.1)
assert.equal(budgetTone(both(50, 10)), 'warning', 'effective budget is tighter')
assert.equal(budgetTone(both(3, 50)), 'danger', 'key is tighter')
assert.equal(budgetTone(both(50, 50)), undefined)
assert.equal(tightestBudgetShare(wallet({ keyLimit: 100, keyLimitRemaining: 30 })), 0.3, 'key only')
assert.equal(tightestBudgetShare(budget(50, 5)), 0.1, 'effective budget only')
assert.equal(tightestBudgetShare(wallet({ keyLimitRemaining: 30 })), null, 'neither has a limit')
assert.equal(budgetTone(null), undefined)

assert.equal(keyBudgetLine(null), '')
assert.equal(keyBudgetLine(wallet({})), '', 'unknown remaining')
assert.equal(keyBudgetLine(wallet({ keyLimitRemaining: 0 })), '$0.00 key left')

assert.equal(
  keyBudgetLine(wallet({ keyLimitRemaining: null, keyLimit: 10, keyUsage: 4 })),
  '$6.00 key left',
  'explicit null falls back to limit − usage',
)

assert.equal(
  keyBudgetLine(wallet({ keyLimitRemaining: 70.31, keyLimitReset: 'weekly' })),
  '$70.31 key left (weekly)',
)

assert.deepEqual(keyLeft(wallet({ keyLimitRemaining: 70.314, keyLimitReset: 'weekly' })), {
  amount: '$70.31 left',
  reset: 'weekly',
})
assert.deepEqual(keyLeft(wallet({ keyLimitRemaining: 0 })), { amount: '$0.00 left', reset: null })
assert.equal(keyLeft(null), null)
assert.equal(keyLeft(wallet({})), null)

assert.equal(effectiveLeft(null), null)
assert.equal(effectiveLeft(wallet({ effectiveBudget: null })), null)
assert.equal(effectiveLeft(budget(50, undefined)), null, 'unknown remaining')
assert.deepEqual(effectiveLeft(budget(50, 12.345)), { amount: '$12.35 left', scope: 'workspace' })
assert.equal(effectiveBudgetLine(budget(50, 12.345)), 'Effective budget (workspace): $12.35 left')

assert.equal(
  effectiveBudgetLine(wallet({ effectiveBudget: { remainingUSD: 0 } })),
  'Effective budget: $0.00 left',
  'no scope → no parens',
)
assert.equal(effectiveBudgetLine(wallet({})), null)

assert.equal(globalLeft(wallet({})), null)
assert.equal(globalLeft(wallet({ creditsRemaining: 392.08 })), '$392.08 left')
assert.equal(globalBudgetLine(null), null)
assert.equal(globalBudgetLine(wallet({ creditsRemaining: 392.08 })), 'Global: $392.08 left')

assert.deepEqual(walletDetailLines(null), ['Wallet: no data yet'])

const fullDetail = walletDetailLines(
  wallet({
    label: 'sk-or-v1-abc',
    keyUsage: 12.5,
    creditsRemaining: 392.08,
    creditsUsage: 617.92,
    creditsTotal: 1010,
    reason: 'stale',
  }),
)

assert.deepEqual(fullDetail.slice(0, -1), [
  'Key: sk-or-v1-abc · lifetime usage $12.50',
  'Credits: $392.08 remaining ($617.92 used of $1010.00)',
  'Note: stale',
])
assert.ok(fullDetail.at(-1)?.startsWith('Fetched: '), 'last line is the fetch time')

assert.ok(
  walletDetailLines(wallet({ creditsUnavailable: true })).includes(
    'Credits: not readable with this key (management key required)',
  ),
)

const totals: SessionTotals = {
  totalUSD: 0.18324,
  byokUSD: 0.01,
  unknownBYOK: 0,
  lastModel: 'z-ai/glm-5.3',
  lastCost: 0.0581,
  lastByokCost: 0,
  requests: 3,
}

assert.equal(pillLabel(undefined), 'waiting…')
assert.equal(pillLabel(totals), '$0.1932 · 3 req')
assert.equal(sessionLine(totals), 'Session total $0.1932 · 3 req')
assert.equal(splitLine(totals), 'OpenRouter $0.1832 + BYOK $0.0100')

assert.equal(
  splitLine({ ...totals, unknownBYOK: 2 }),
  'OpenRouter $0.1832 + BYOK $0.0100 (2 unknown)',
)

const legacyTotals = {
  ...totals,
  unknownBYOK: 1000,
  unknownBYOKLowerBound: true,
  requests: 1000,
  requestsLowerBound: true,
}

assert.equal(pillLabel(legacyTotals), '$0.1932 · ≥1000 req')
assert.equal(sessionLine(legacyTotals), 'Session total $0.1932 · ≥1000 req')
assert.equal(splitLine(legacyTotals), 'OpenRouter $0.1832 + BYOK $0.0100 (≥1000 unknown)')
assert.equal(unknownByokCount(legacyTotals), '≥1000 unknown')

assert.equal(lastCostDetail(null, 0.01), undefined, 'no cost')
assert.equal(lastCostDetail(0.0581, null), '$0.0581 + BYOK unknown')
assert.equal(lastCostDetail(0.0581, 0.01), 'total $0.0681')

const entry = (cost: number | null, byokCost?: number | null): Entry => ({
  ts: 0,
  kind: 'primary',
  model: 'a/m',
  cost,
  byokCost,
  promptTokens: null,
  completionTokens: null,
  generationID: null,
})

assert.equal(entryCost(entry(null, 0)), '—')
assert.equal(entryCost(entry(0.05, 0.01)), '$0.0600')
assert.equal(entryCost(entry(0.05, null)), '$0.0500?', 'unknown BYOK')
assert.equal(entryCost(entry(0.05)), '$0.0500?', 'entries from before BYOK tracking')
assert.equal(entryByok(entry(0.05, 0)), null)
assert.equal(entryByok(entry(0.05, null)), 'BYOK unknown')
assert.equal(entryByok(entry(0.05, 0.0123)), 'BYOK $0.0123')

const summaryOf = (entries: Entry[]): SummaryResult => ({
  session: {
    sessionID: 's1',
    startedAt: 0,
    totalUSD: 0.42,
    byokUSD: 0.08,
    unknownBYOK: 1,
    requests: 2,
  },
  entries,
  wallet: null,
})

assert.deepEqual(totalsFromSummary(summaryOf([])), {
  totalUSD: 0.42,
  byokUSD: 0.08,
  unknownBYOK: 1,
  unknownBYOKLowerBound: false,
  lastModel: null,
  lastCost: null,
  lastByokCost: null,
  requests: 2,
  requestsLowerBound: false,
})

assert.deepEqual(
  totalsFromSummary(summaryOf([{ ...entry(0.1, 0.08), model: 'a/first' }, entry(0.32)])),
  {
    totalUSD: 0.42,
    byokUSD: 0.08,
    unknownBYOK: 1,
    unknownBYOKLowerBound: false,
    lastModel: 'a/m',
    lastCost: 0.32,
    lastByokCost: null,
    requests: 2,
    requestsLowerBound: false,
  },
  'last entry; absent byokCost → null',
)

const twoRequests = summaryOf([entry(0.1), entry(0.32)])
const storedWith = (requests: number) => ({ ...totalsFromSummary(twoRequests), requests })

assert.equal(shouldHydrate(undefined, twoRequests), true, 'unknown session')
assert.equal(shouldHydrate(undefined, summaryOf([])), false, 'nothing captured')
assert.equal(shouldHydrate(storedWith(1), twoRequests), true, 'server is ahead')
assert.equal(shouldHydrate(storedWith(2), twoRequests), false, 'events already caught up')
assert.equal(shouldHydrate(storedWith(3), twoRequests), false, 'late reply')

assert.equal(byokCountedNote(true), 'BYOK counted: yes')
assert.equal(byokCountedNote(false), 'BYOK counted: no')
assert.equal(byokCountedNote(undefined), 'BYOK counted: unknown')

console.log('gui budget tests passed')
