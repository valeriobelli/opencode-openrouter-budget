import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  budgetLines,
  entryDetail,
  entryTitle,
  pillRows,
  requestsShown,
} from '../src/core/desktop-lines.ts'
import type { SessionTotals } from '../src/core/session-lines.ts'
import { requestsView } from '../src/core/store.ts'
import type { SummaryResult } from '../src/server/rpc.ts'

type Entry = SummaryResult['entries'][number]

const totals: SessionTotals = {
  totalUSD: 0.18324,
  byokUSD: 0.01,
  unknownBYOK: 0,
  lastModel: 'z-ai/glm-5.3',
  lastCost: 0.05,
  lastByokCost: 0.0081,
  requests: 3,
}

const entry: Entry = {
  ts: 0,
  kind: 'title',
  model: null,
  cost: 0.01,
  byokCost: 0.0123,
  promptTokens: 1200,
  completionTokens: null,
  generationID: null,
}

const summary = (shown: number, requests: number): SummaryResult => ({
  session: { sessionID: 's', startedAt: 0, totalUSD: 0, byokUSD: 0, unknownBYOK: 0, requests },
  entries: Array.from({ length: shown }, () => entry),
  wallet: null,
})

await test('the pill menu lists the last request, the spend split and the weekly key balance', () => {
  const rows = pillRows(totals, {
    at: 0,
    keyLimit: 100,
    keyLimitRemaining: 70.31,
    keyLimitReset: 'weekly',
  })

  assert.deepEqual(
    rows.map(({ id, label, detail }) => ({ id, label, detail })),
    [
      { id: 'last', label: 'Last z-ai/glm-5.3', detail: 'total $0.0581' },
      { id: 'spend', label: 'OpenRouter $0.1832 + BYOK $0.0100', detail: undefined },
      { id: 'key', label: 'Key $70.31 left', detail: 'weekly' },
    ],
  )
})

await test('the pill menu lists the effective budget and global balance, and flags unknown BYOK', () => {
  const rows = pillRows(
    { ...totals, unknownBYOK: 2 },
    {
      at: 0,
      effectiveBudget: { scope: 'workspace', limitUSD: 10, remainingUSD: 1 },
      creditsRemaining: 5,
    },
  )

  assert.deepEqual(
    rows.map(({ id, tone, detail }) => ({ id, tone, detail })),
    [
      { id: 'last', tone: undefined, detail: 'total $0.0581' },
      { id: 'spend', tone: 'warning', detail: '2 unknown' },
      { id: 'budget', tone: 'warning', detail: 'workspace' },
      { id: 'global', tone: undefined, detail: undefined },
    ],
  )
})

await test('the pill menu lists only what the GUI knows', () => {
  assert.deepEqual(pillRows(undefined, null), [])
})

await test('the panel budget lines carry each budget BYOK note, the tightest share and the global balance', () => {
  const lines = budgetLines({
    at: 0,
    keyLimit: 100,
    keyLimitRemaining: 10,
    includeByokInLimit: false,
    effectiveBudget: { limitUSD: 50, remainingUSD: 40, includeByok: true },
    creditsRemaining: 7,
  })

  assert.deepEqual(lines.limits, [
    '$10.00 key left · BYOK counted: no',
    'Effective budget: $40.00 left · BYOK counted: yes',
  ])
  assert.equal(lines.share, 0.1)
  assert.equal(lines.tone, 'warning')
  assert.deepEqual(lines.global, ['Global: $7.00 left'])
})

await test('the panel budget lines without a wallet show only that there is no data yet', () => {
  assert.deepEqual(budgetLines(null), {
    limits: [],
    share: null,
    tone: undefined,
    global: [],
    details: ['Wallet: no data yet'],
  })
})

await test('a request row names the model and kind, and its detail ends with a non-zero BYOK cost', () => {
  assert.equal(entryTitle(entry), 'unknown · title')
  assert.equal(entryDetail(entry), 'in 1,200 → out — · BYOK $0.0123')
  assert.equal(entryDetail({ ...entry, byokCost: 0 }), 'in 1,200 → out —')
})

await test('the requests heading counts the shown requests only when some are left out', () => {
  assert.equal(requestsShown(summary(2, 2)), null)
  assert.deepEqual(requestsShown(summary(200, 1500)), { shown: '200', total: '1,500' })
})

await test('the panel shows the last requests it has, a failure only before any data, else loading', () => {
  const data = summary(1, 1)

  assert.deepEqual(requestsView(undefined), { kind: 'loading' })

  assert.deepEqual(requestsView({ attempt: 1, status: 'loading', summary: null, stale: false }), {
    kind: 'loading',
  })

  assert.deepEqual(requestsView({ attempt: 1, status: 'failed', summary: null, stale: false }), {
    kind: 'failed',
  })

  assert.deepEqual(requestsView({ attempt: 2, status: 'ready', summary: data, stale: true }), {
    kind: 'ready',
    summary: data,
    stale: true,
  })
})
