import assert from 'node:assert/strict'
import plugin from '../src/index.ts'
import type { SummaryResult, UpdatedEvent } from '../src/rpc.ts'

// Never reach the network or use a real key from a test.
delete process.env.OPENROUTER_API_KEY
globalThis.fetch = () => Promise.reject(new Error('no network in tests'))

type SetupArg = Parameters<typeof plugin.setup>[0]
type SummaryMethod = (input: { sessionID: string }) => Promise<SummaryResult>
type ResponseEvent = { sessionID: string; kind: string; response: Response }

const sessionID = 'ses_ledger'

// A ledger saved before BYOK tracking: no byokUSD / unknownBYOK, no byokCost on its entry.
const legacyEntry = {
  ts: 1,
  kind: 'primary',
  model: 'a/b',
  cost: 0.5,
  promptTokens: 1,
  completionTokens: 1,
  generationID: 'gen-0',
}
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

// A legacy ledger reports its old entries as unknown BYOK, never as a zero.
const initialSummary = await summary()
const before = initialSummary.session

assert.notEqual(initialSummary.wallet, 'corrupt')
assert.equal(before.totalUSD, 0.5)
assert.equal(before.byokUSD, 0)
assert.equal(before.unknownBYOK, 1)

// BYOK request: OpenRouter's cost stays 0, the upstream cost is added separately.
const byok = await capture({
  cost: 0,
  is_byok: true,
  cost_details: { upstream_inference_cost: 0.25 },
})

assert.equal(byok.totalUSD, 0.5)
assert.equal(byok.byokUSD, 0.25)
assert.equal(byok.unknownBYOK, 1)
assert.equal(byok.lastByokCost, 0.25)

// Non-BYOK request: its upstream figure is already inside cost, so BYOK stays put.
const plain = await capture({
  cost: 0.01,
  is_byok: false,
  cost_details: { upstream_inference_cost: 0.009 },
})

assert.equal(plain.totalUSD, 0.51)
assert.equal(plain.byokUSD, 0.25)
assert.equal(plain.unknownBYOK, 1)
assert.equal(plain.lastByokCost, 0)

// No is_byok in the usage: unknown, counted separately.
const unknown = await capture({ cost: 0.01 })

assert.equal(unknown.unknownBYOK, 2)
assert.equal(unknown.lastByokCost, null)

// The stored ledger carries the totals, so a restart reads the same numbers.
const after = (await summary()).session

assert.equal(after.byokUSD, 0.25)
assert.equal(after.unknownBYOK, 2)
assert.equal(after.requests, 4)
assert.equal(after.requestsLowerBound, false)
assert.equal(after.unknownBYOKLowerBound, false)

const fullLegacy = (await summary(fullLegacyID)).session

assert.equal(fullLegacy.requests, 1000)
assert.equal(fullLegacy.requestsLowerBound, true)
assert.equal(fullLegacy.unknownBYOK, 1000)
assert.equal(fullLegacy.unknownBYOKLowerBound, true)

const fullByok = (await summary(fullByokID)).session

assert.equal(fullByok.requests, 1000)
assert.equal(fullByok.requestsLowerBound, true)
assert.equal(fullByok.unknownBYOK, 7)
assert.equal(fullByok.unknownBYOKLowerBound, false)

const byokCountSeededAtCap = (await summary(byokCountSeededAtCapID)).session

assert.equal(byokCountSeededAtCap.requests, 1000)
assert.equal(byokCountSeededAtCap.requestsLowerBound, true)
assert.equal(byokCountSeededAtCap.unknownBYOK, 1001)
assert.equal(byokCountSeededAtCap.unknownBYOKLowerBound, true)

const belowCapLegacy = (await summary(belowCapLegacyID)).session

assert.equal(belowCapLegacy.requests, 999)
assert.equal(belowCapLegacy.requestsLowerBound, false)
assert.equal(belowCapLegacy.unknownBYOK, 999)
assert.equal(belowCapLegacy.unknownBYOKLowerBound, false)

const belowCapReachesCap = await capture({ cost: 0.01, is_byok: false }, belowCapLegacyID)

assert.equal(belowCapReachesCap.requests, 1000)
assert.equal(belowCapReachesCap.requestsLowerBound, false)
assert.equal(belowCapReachesCap.unknownBYOKLowerBound, false)

const afterCap = await capture({ cost: 0.01, is_byok: false }, fullLegacyID)

assert.equal(afterCap.requests, 1001)
assert.equal(afterCap.requestsLowerBound, true)
assert.equal(afterCap.unknownBYOKLowerBound, true)

const storedFullLegacy = store.get(`spend/${fullLegacyID}`)

assert.ok(
  typeof storedFullLegacy === 'object' &&
    storedFullLegacy !== null &&
    'entries' in storedFullLegacy &&
    Array.isArray(storedFullLegacy.entries),
)
assert.equal(storedFullLegacy.entries.length, 1000)

assert.partialDeepStrictEqual(storedFullLegacy, {
  requests: 1001,
  requestsLowerBound: true,
  unknownBYOK: 1000,
  unknownBYOKLowerBound: true,
})

const counted = await capture({ cost: 0.01, is_byok: false }, countedID)

assert.equal(counted.requests, 1501)
assert.equal(counted.requestsLowerBound, false)
assert.equal(counted.unknownBYOK, 7)

const saveAttempted = new Promise<void>((resolve) => {
  failingSave = resolve
})
const failedBody = `data: ${JSON.stringify({ id: 'gen-y', model: 'openai/m', usage: { cost: 0.01 } })}\n\ndata: [DONE]\n\n`
const failedEvent: ResponseEvent = {
  sessionID,
  kind: 'primary',
  response: new Response(failedBody, { headers: { 'content-type': 'text/event-stream' } }),
}

onResponse(failedEvent)

assert.equal(await failedEvent.response.text(), failedBody)

await saveAttempted
await new Promise((resolve) => setImmediate(resolve))

failingSave = undefined

if (typeof cleanup === 'function') {
  await cleanup()
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const cleanupAfterRestart = await plugin.setup(fakeCtx as unknown as SetupArg)

const fullLegacyAfterRestart = (await summary(fullLegacyID)).session

assert.equal(fullLegacyAfterRestart.requests, 1001)
assert.equal(fullLegacyAfterRestart.requestsLowerBound, true)
assert.equal(fullLegacyAfterRestart.unknownBYOKLowerBound, true)

if (typeof cleanupAfterRestart === 'function') {
  await cleanupAfterRestart()
}

console.log('ledger tests passed')
