import assert from 'node:assert/strict'
import { test } from 'node:test'
import plugin from '../src/index.ts'
import type { SummaryResult, UpdatedEvent } from '../src/rpc.ts'

delete process.env.OPENROUTER_API_KEY
globalThis.fetch = () => Promise.reject(new Error('no network in tests'))

type SetupArg = Parameters<typeof plugin.setup>[0]
type SummaryMethod = (input: { sessionID: string }) => Promise<SummaryResult>
type ResponseEvent = { sessionID: string; kind: string; response: Response }

const sessionID = 'ses_ledger'

const legacy = {
  sessionID,
  startedAt: 1,
  totalUSD: 0.5,
  entries: [legacyEntry],
}
const fullLedgerEntries = Array.from({ length: 1000 }, (_, index) => ({
  ...legacyEntry,
  ts: index,
  generationID: `gen-${index}`,
}))

const byokEraEntries = fullLedgerEntries.map((entry, index) => ({
  ...entry,
  byokCost: index < 7 ? null : 0,
}))
const byokCountSeededAtCapEntries = [
  ...fullLedgerEntries.slice(1),
  { ...legacyEntry, ts: 2000, generationID: 'gen-2000', byokCost: null },
]

const fullLegacyID = 'ses_full_legacy'
const belowCapLegacyID = 'ses_below_cap_legacy'
const fullByokID = 'ses_full_byok'
const byokCountSeededAtCapID = 'ses_byok_count_seeded_at_cap'
const countedID = 'ses_counted'

const store = new Map<string, unknown>([
  [`spend/${sessionID}`, legacy],
  [`spend/${fullLegacyID}`, { ...legacy, sessionID: fullLegacyID, entries: fullLedgerEntries }],
  [
    `spend/${belowCapLegacyID}`,
    { ...legacy, sessionID: belowCapLegacyID, entries: fullLedgerEntries.slice(1) },
  ],
  [
    `spend/${fullByokID}`,
    { ...legacy, sessionID: fullByokID, byokUSD: 0, unknownBYOK: 7, entries: byokEraEntries },
  ],
  [
    `spend/${byokCountSeededAtCapID}`,
    {
      ...legacy,
      sessionID: byokCountSeededAtCapID,
      byokUSD: 0,
      unknownBYOK: 1001,
      entries: byokCountSeededAtCapEntries,
    },
  ],
  [
    `spend/${countedID}`,
    {
      ...legacy,
      sessionID: countedID,
      byokUSD: 0,
      unknownBYOK: 7,
      requests: 1500,
      entries: byokEraEntries,
    },
  ],
  ['wallet', 'corrupt'],
])
const waiting: Array<(event: UpdatedEvent) => void> = []
let readSummary: SummaryMethod | undefined

let onResponse: (event: ResponseEvent) => void = () => {}

let failingSave: (() => void) | undefined

const fakeCtx = {
  rpc: {
    register: async (_contract: unknown, implementation: { summary: SummaryMethod }) => {
      readSummary = implementation.summary

      return {
        events: {
          emit: async (name: string, data: UpdatedEvent) => {
            if (name !== 'updated') {
              return
            }

            waiting.shift()?.(data)
          },
        },
      }
    },
  },
  storage: {
    get: async (key: string) => store.get(key),
    set: async (key: string, value: unknown) => {
      if (failingSave) {
        failingSave()

        throw new Error('storage is full')
      }

      store.set(key, value)
    },
  },
  integration: { connection: { active: async () => undefined, resolve: async () => undefined } },
  session: {
    hook: async (_name: string, handler: (event: ResponseEvent) => void) => {
      onResponse = handler
    },
  },
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const cleanup = await plugin.setup(fakeCtx as unknown as SetupArg)

const summary = (id = sessionID) => {
  assert.ok(readSummary, 'expected summary RPC to be registered')

  return readSummary({ sessionID: id })
}

async function capture(usage: Record<string, unknown>, id = sessionID): Promise<UpdatedEvent> {
  const updated = new Promise<UpdatedEvent>((resolve) => waiting.push(resolve))
  const body = `data: ${JSON.stringify({ id: 'gen-x', model: 'openai/m', usage })}\n\ndata: [DONE]\n\n`

  onResponse({
    sessionID: id,
    kind: 'primary',
    response: new Response(body, { headers: { 'content-type': 'text/event-stream' } }),
  })

  return updated
}

await test('a ledger saved before BYOK tracking reports its old entries as unknown BYOK, never as zero', async () => {
  const initialSummary = await summary()
  const before = initialSummary.session

  assert.notEqual(initialSummary.wallet, 'corrupt')
  assert.equal(before.totalUSD, 0.5)
  assert.equal(before.byokUSD, 0)
  assert.equal(before.unknownBYOK, 1)
})

await test("a BYOK request keeps OpenRouter's cost at 0 and adds the upstream cost separately", async () => {
  const byok = await capture({
    cost: 0,
    is_byok: true,
    cost_details: { upstream_inference_cost: 0.25 },
  })

  assert.equal(byok.totalUSD, 0.5)
  assert.equal(byok.byokUSD, 0.25)
  assert.equal(byok.unknownBYOK, 1)
  assert.equal(byok.lastByokCost, 0.25)
})

await test('a non-BYOK request leaves BYOK alone, since its upstream figure is already inside cost', async () => {
  const plain = await capture({
    cost: 0.01,
    is_byok: false,
    cost_details: { upstream_inference_cost: 0.009 },
  })

  assert.equal(plain.totalUSD, 0.51)
  assert.equal(plain.byokUSD, 0.25)
  assert.equal(plain.unknownBYOK, 1)
  assert.equal(plain.lastByokCost, 0)
})

await test('usage without is_byok is counted separately as unknown BYOK', async () => {
  const unknown = await capture({ cost: 0.01 })

  assert.equal(unknown.unknownBYOK, 2)
  assert.equal(unknown.lastByokCost, null)
})

await test('the stored ledger carries the totals, so a restart reads the same numbers', async () => {
  const after = (await summary()).session

  assert.equal(after.byokUSD, 0.25)
  assert.equal(after.unknownBYOK, 2)
  assert.equal(after.requests, 4)
})

if (typeof cleanup === 'function') {
  await cleanup()
}
