import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createBudgetStore,
  directoryFor,
  isSummary,
  isWallet,
  type BudgetMethod,
  type RpcReply,
} from '../src/core/store.ts'
import type { SummaryResult, WalletSnapshot } from '../src/server/rpc.ts'

interface Call {
  readonly method: BudgetMethod
  readonly input: Readonly<Record<string, string>>
  readonly reply: PromiseWithResolvers<RpcReply>
}

const settle = () => new Promise<void>((resolve) => setImmediate(resolve))

function fakeHost() {
  const calls: Call[] = []

  const store = createBudgetStore({
    call: (method, input) => {
      const reply = Promise.withResolvers<RpcReply>()

      calls.push({ method, input, reply })

      return reply.promise
    },
    changed: () => {},
    spawn: (job) => {
      void job()
    },
  })

  const answer = async (index: number, output: unknown) => {
    calls[index]?.reply.resolve({ ok: true, json: { output } })
    await settle()
  }

  const fail = async (index: number) => {
    calls[index]?.reply.resolve({ ok: false, error: 'rpc.unavailable' })
    await settle()
  }

  return { store, calls, answer, fail }
}

const entry = (ts: number, model: string): SummaryResult['entries'][number] => ({
  ts,
  kind: 'chat',
  model,
  cost: 0.01,
  byokCost: 0,
  promptTokens: 10,
  completionTokens: 5,
  generationID: `gen-${ts}`,
})

function summaryOf(sessionID: string, models: string[]): SummaryResult {
  return {
    session: {
      sessionID,
      startedAt: 0,
      totalUSD: 0.01 * models.length,
      byokUSD: 0,
      unknownBYOK: 0,
      requests: models.length,
    },
    entries: models.map((model, index) => entry(index, model)),
    wallet: null,
  }
}

const wallet: WalletSnapshot = { at: 1, keyLimit: 100, keyLimitRemaining: 50 }

const fakeFolders = {
  session: (sessionID: string) => (sessionID === 's1' ? { directory: '/sessions/s1' } : null),
  routed: () => ({ directory: '/routed' }),
}

await test("a session request goes to that session's folder", () => {
  assert.equal(directoryFor({ sessionID: 's1' }, fakeFolders), '/sessions/s1')
})

await test("a request without a session goes to the routed session's folder", () => {
  assert.equal(directoryFor({}, fakeFolders), '/routed')
})

await test('a session the app does not know gets no folder rather than the routed one', () => {
  assert.equal(directoryFor({ sessionID: 's2' }, fakeFolders), undefined)
})

await test('hydrates a session once from its summary', async () => {
  const host = fakeHost()

  host.store.hydrate('s1')
  host.store.hydrate('s1')
  await host.answer(0, summaryOf('s1', ['a/one', 'a/two']))

  assert.equal(host.calls.length, 1)
  assert.deepEqual(host.calls[0]?.input, { sessionID: 's1' })
  assert.equal(host.store.session('s1')?.requests, 2)
  assert.equal(host.store.session('s1')?.lastModel, 'a/two')
  assert.equal(host.store.unavailable(), false)
})

await test('asks again for a session whose first summary load failed', async () => {
  const host = fakeHost()

  host.store.hydrate('s1')
  await host.fail(0)
  host.store.hydrate('s1')

  assert.equal(host.store.unavailable(), true)
  assert.equal(host.store.session('s1'), undefined)
  assert.equal(host.calls.length, 2)
  assert.deepEqual(host.calls[1]?.input, { sessionID: 's1' })
})

await test('an updated event sets the session totals and reloads its open request list', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  await host.answer(0, summaryOf('s1', ['a/one']))

  host.store.applyUpdated({
    sessionID: 's1',
    totalUSD: 0.2,
    byokUSD: 0.1,
    unknownBYOK: 0,
    lastModel: 'a/two',
    lastCost: 0.19,
    lastByokCost: 0.1,
    requests: 2,
  })

  assert.equal(host.store.session('s1')?.totalUSD, 0.2)
  assert.equal(host.store.session('s1')?.requestsLowerBound, false)
  assert.equal(host.calls[1]?.method, 'summary')
  await host.answer(1, summaryOf('s1', ['a/one', 'a/two']))
  assert.equal(host.store.requests('s1')?.summary?.entries.length, 2)
})

await test('an updated event it cannot read reloads the wallet and every open request list', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  await host.answer(0, summaryOf('s1', []))
  host.store.applyUpdated({ data: { sessionID: 's1' } })

  assert.deepEqual(
    host.calls.slice(1).map((call) => call.method),
    ['summary', 'wallet'],
  )
})

await test('the first failed load of the requests shows as failed', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  assert.equal(host.store.requests('s1')?.status, 'loading')
  await host.fail(0)

  assert.equal(host.store.requests('s1')?.status, 'failed')
  assert.equal(host.store.requests('s1')?.summary, null)
})

await test('a failed reload keeps the last requests and marks them stale until a reload succeeds', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  await host.answer(0, summaryOf('s1', ['a/one']))
  host.store.loadRequests('s1')
  await host.fail(1)

  assert.equal(host.store.requests('s1')?.stale, true)
  assert.equal(host.store.requests('s1')?.summary?.entries.length, 1)

  host.store.loadRequests('s1')
  await host.answer(2, summaryOf('s1', ['a/one', 'a/two']))

  assert.equal(host.store.requests('s1')?.stale, false)
  assert.equal(host.store.requests('s1')?.summary?.entries.length, 2)
})

await test('a summary sent before a reconnect cannot mark the budget unavailable or replace the list', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  host.store.reconnect()
  await host.answer(1, summaryOf('s1', ['new']))
  await host.answer(2, { wallet: null })
  await host.fail(0)

  assert.equal(host.store.unavailable(), false)

  assert.deepEqual(
    host.store.requests('s1')?.summary?.entries.map((item) => item.model),
    ['new'],
  )
})

await test('a failed summary sent before a newer one cannot mark the budget unavailable', async () => {
  const host = fakeHost()

  host.store.hydrate('a')
  host.store.hydrate('b')
  await host.answer(1, summaryOf('b', ['b/one']))
  await host.fail(0)

  assert.equal(host.store.unavailable(), false)
})

await test('a live update is newer than the summaries already in flight', async () => {
  const host = fakeHost()

  host.store.hydrate('a')

  host.store.applyUpdated({
    sessionID: 'z',
    totalUSD: 0.2,
    byokUSD: 0,
    unknownBYOK: 0,
    lastModel: null,
    lastCost: 0.19,
    lastByokCost: null,
    requests: 1,
  })
  await host.fail(0)

  assert.equal(host.store.unavailable(), false)
})

await test('a late reply for one session never shows under another, nor over a newer reply', async () => {
  const host = fakeHost()

  host.store.loadRequests('a')
  host.store.loadRequests('b')
  host.store.loadRequests('b')
  await host.answer(2, summaryOf('b', ['b/new']))
  await host.answer(1, summaryOf('b', ['b/old', 'b/older']))
  await host.answer(0, summaryOf('a', ['a/one']))

  assert.deepEqual(
    host.store.requests('b')?.summary?.entries.map((item) => item.model),
    ['b/new'],
  )

  assert.deepEqual(
    host.store.requests('a')?.summary?.entries.map((item) => item.model),
    ['a/one'],
  )
})

await test('a reply to a request made before the list was forgotten is ignored on reopen', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  host.store.forget('s1')
  host.store.loadRequests('s1')
  await host.answer(0, summaryOf('s1', ['old']))

  assert.equal(host.store.requests('s1')?.status, 'loading')
  assert.equal(host.store.requests('s1')?.summary, null)

  await host.answer(1, summaryOf('s1', ['new']))

  assert.deepEqual(
    host.store.requests('s1')?.summary?.entries.map((item) => item.model),
    ['new'],
  )
})

await test('forgetting a session drops its request list', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  await host.answer(0, summaryOf('s1', ['a/one']))
  host.store.forget('s1')

  assert.equal(host.store.requests('s1'), undefined)
})

await test('an updated event does not reload a request list that was forgotten', async () => {
  const host = fakeHost()

  host.store.loadRequests('s1')
  host.store.forget('s1')

  host.store.applyUpdated({
    sessionID: 's1',
    totalUSD: 0.2,
    byokUSD: 0.1,
    unknownBYOK: 0,
    lastModel: 'a/two',
    lastCost: 0.19,
    lastByokCost: 0.1,
    requests: 2,
  })

  assert.equal(host.calls.length, 1)
})

await test('refreshing the wallet stores the new wallet', async () => {
  const host = fakeHost()
  const refreshed = host.store.refreshWallet()

  host.calls[0]?.reply.resolve({ ok: true, json: { output: { wallet } } })

  assert.deepEqual(await refreshed, wallet)
  assert.deepEqual(host.store.wallet(), wallet)
})

await test('a failed wallet refresh throws and marks the budget unavailable', async () => {
  const host = fakeHost()
  const refreshed = host.store.refreshWallet()

  host.calls[0]?.reply.resolve({ ok: false, error: 'rpc.unavailable' })

  await assert.rejects(refreshed, /rpc\.unavailable/)
  assert.equal(host.store.unavailable(), true)
})

await test('an older wallet load does not overwrite a newer one', async () => {
  const host = fakeHost()

  host.store.loadWallet()
  host.store.loadWallet()
  await host.answer(1, { wallet })
  await host.answer(0, { wallet: { at: 0 } })

  assert.deepEqual(host.store.wallet(), wallet)
})

await test("the panel version changes with its own requests and the wallet, not with another session's", async () => {
  const host = fakeHost()

  host.store.loadRequests('a')
  const initial = host.store.panelVersion('a')

  host.store.loadRequests('b')
  assert.equal(host.store.panelVersion('a'), initial)

  host.store.loadRequests('a')
  assert.notEqual(host.store.panelVersion('a'), initial)

  const reloaded = host.store.panelVersion('a')

  host.store.loadWallet()
  await host.answer(3, { wallet })
  assert.notEqual(host.store.panelVersion('a'), reloaded)
})

await test('the panel version keeps changing after a session is forgotten', async () => {
  const host = fakeHost()

  host.store.loadRequests('a')
  const before = host.store.panelVersion('a')

  host.store.forget('a')
  const forgotten = host.store.panelVersion('a')

  host.store.loadRequests('a')

  assert.notEqual(forgotten, before)
  assert.notEqual(host.store.panelVersion('a'), forgotten)
})

await test('reads only the wallet and summary shapes the server sends', () => {
  assert.equal(isWallet(wallet), true)
  assert.equal(isWallet({ at: 1, effectiveBudget: { remainingUSD: '3' } }), false)
  assert.equal(isWallet({ keyLimit: 1 }), false)
  assert.equal(isSummary(summaryOf('s1', ['a/one'])), true)
  assert.equal(isSummary({ ...summaryOf('s1', []), entries: [{ ts: 1 }] }), false)
  assert.equal(isSummary({ ...summaryOf('s1', []), wallet: { at: 'now' } }), false)
})

await test('a summary accepts an entry recorded before BYOK costs', () => {
  const legacyEntry = {
    ts: 1,
    kind: 'primary',
    model: 'a/b',
    cost: 0.5,
    promptTokens: 1,
    completionTokens: 1,
    generationID: 'gen-0',
  }

  assert.equal(isSummary({ ...summaryOf('s1', []), entries: [legacyEntry] }), true)
})

await test('following a session hydrates it, and loads its requests only while the panel is open', async () => {
  const host = fakeHost()

  host.store.follow('closed', false)
  host.store.follow('open', true)
  host.store.follow('open', true)

  assert.deepEqual(
    host.calls.map((call) => call.input.sessionID),
    ['closed', 'open', 'open'],
  )
  await host.answer(2, summaryOf('open', ['a/one']))
  assert.equal(host.store.requests('open')?.status, 'ready')
  assert.equal(host.store.requests('closed'), undefined)
})

await test('the pill hides without totals once the budget is unavailable', async () => {
  const host = fakeHost()

  assert.equal(host.store.hidesPill('s1'), false)
  host.store.hydrate('s1')
  await host.fail(0)
  assert.equal(host.store.hidesPill('s1'), true)
})
