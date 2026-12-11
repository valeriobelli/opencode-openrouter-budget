import assert from 'node:assert/strict'
import { createRoot, createSignal } from 'solid-js'
import type { GuiContext } from '../src/gui/definition.ts'
import { createBudgetStore, refreshWithToast, type BudgetStore } from '../src/gui/store.ts'
import type { SummaryResult, UpdatedEvent, WalletSnapshot } from '../src/rpc.ts'

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (error: unknown) => void
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

interface FakeContract {
  wallet: () => Promise<{ wallet: WalletSnapshot | null }>
  refresh: () => Promise<{ wallet: WalletSnapshot | null }>
  summary: (
    input: { sessionID: string },
    options?: { signal?: AbortSignal },
  ) => Promise<SummaryResult>
  emit: (name: 'updated' | 'wallet.updated', data: unknown) => void
  events: {
    on: (name: string, listener: (event: { data: unknown }) => void) => () => void
  }
}

function fakeClient(overrides: Partial<FakeContract> = {}) {
  const listeners = new Map<string, Set<(event: { data: unknown }) => void>>()

  const contract: FakeContract = {
    wallet: () => Promise.resolve({ wallet: null }),
    refresh: () => Promise.resolve({ wallet: null }),
    summary: () => Promise.reject(new Error('summary not stubbed')),
    ...overrides,
    emit: (name, data) => {
      for (const listener of listeners.get(name) ?? []) {
        listener({ data })
      }
    },
    events: {
      on: (name, listener) => {
        const set = listeners.get(name) ?? new Set()

        set.add(listener)
        listeners.set(name, set)

        return () => set.delete(listener)
      },
    },
  }

  return { contract, client: { rpc: () => contract } }
}

interface ToastCall {
  variant: string
  title: string
  description?: string
}

function createHarness(initial: ReturnType<typeof fakeClient>) {
  const [client, setClient] = createSignal(initial.client)
  const toasts: ToastCall[] = []
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const ctx = {
    get client() {
      return client()
    },
    t: (key: string) => key,
    toast: {
      show: (toast: ToastCall) => toasts.push(toast),
    },
  } as unknown as GuiContext

  let store!: BudgetStore
  let dispose!: () => void

  createRoot((cleanup) => {
    dispose = cleanup
    store = createBudgetStore(ctx)
  })

  return { ctx, store, setClient, toasts, dispose }
}

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

const emptySummary: SummaryResult = {
  session: {
    sessionID: 's1',
    startedAt: 0,
    totalUSD: 0,
    byokUSD: 0,
    unknownBYOK: 0,
    requests: 0,
  },
  entries: [],
  wallet: null,
}

async function testRefreshClearsStaleReason() {
  let walletReply: WalletSnapshot = { at: 1, reason: 'No OpenRouter credential' }
  const initial = fakeClient({
    wallet: () => Promise.resolve({ wallet: walletReply }),
    refresh: () => Promise.resolve({ wallet: walletReply }),
  })
  const harness = createHarness(initial)

  await flush()
  assert.equal(harness.store.wallet()?.reason, 'No OpenRouter credential')

  walletReply = { at: 2, keyLimit: 100, keyLimitRemaining: 90 }
  await refreshWithToast(harness.ctx, harness.store)

  assert.equal(harness.store.wallet()?.reason, undefined)
  assert.equal(harness.store.wallet()?.keyLimitRemaining, 90)
  assert.deepEqual(harness.toasts, [{ variant: 'success', title: 'wallet.refreshed' }])

  walletReply = { at: 3, reason: 'key info failed: 500' }
  await refreshWithToast(harness.ctx, harness.store)

  assert.deepEqual(harness.toasts.at(-1), {
    variant: 'error',
    title: 'wallet.failed',
    description: 'key info failed: 500',
  })

  harness.dispose()
}

async function testOutOfOrderWalletReplyIsDropped() {
  const slowLoad = deferred<{ wallet: WalletSnapshot | null }>()
  const fastRefresh = deferred<{ wallet: WalletSnapshot | null }>()
  const initial = fakeClient({
    wallet: () => slowLoad.promise,
    refresh: () => fastRefresh.promise,
  })
  const harness = createHarness(initial)

  await flush()

  const refreshing = harness.store.refresh()

  fastRefresh.resolve({ wallet: { at: 20, keyLimitRemaining: 50 } })
  await refreshing
  assert.equal(harness.store.wallet()?.at, 20)

  slowLoad.resolve({ wallet: { at: 10, keyLimitRemaining: 99 } })
  await flush()
  assert.equal(harness.store.wallet()?.at, 20, 'older loadWallet must not overwrite newer refresh')

  harness.dispose()
}

async function testStaleClientRejectionAndGenerationBump() {
  const oldSummary = deferred<SummaryResult>()
  const oldRefresh = deferred<{ wallet: WalletSnapshot | null }>()
  const first = fakeClient({
    wallet: () => Promise.resolve({ wallet: { at: 1 } }),
    summary: () => oldSummary.promise,
    refresh: () => oldRefresh.promise,
  })
  const second = fakeClient({
    wallet: () => Promise.resolve({ wallet: { at: 2 } }),
    summary: () => Promise.resolve(emptySummary),
  })
  const harness = createHarness(first)

  await flush()
  assert.equal(harness.store.clientGeneration(), 1)

  const staleSummary = harness.store.summary('s1').catch(() => undefined)
  const staleRefresh = harness.store.refresh().catch(() => undefined)

  harness.setClient(second.client)
  await flush()

  assert.equal(harness.store.clientGeneration(), 2)
  assert.equal(harness.store.unavailable(), false)
  assert.equal(harness.store.wallet()?.at, 2)

  oldSummary.reject(new Error('old server gone'))
  oldRefresh.reject(new Error('old server gone'))
  await Promise.all([staleSummary, staleRefresh])
  await flush()

  assert.equal(
    harness.store.unavailable(),
    false,
    'replaced client error must not flip unavailable',
  )
  assert.equal(harness.store.wallet()?.at, 2)

  const seen: UpdatedEvent[] = []

  harness.store.onUpdated((event) => seen.push(event))

  second.contract.emit('updated', {
    sessionID: 's1',
    totalUSD: 0.12,
    byokUSD: 0,
    unknownBYOK: 0,
    lastModel: 'm',
    lastCost: 0.12,
    lastByokCost: 0,
    requests: 1,
  })
  assert.equal(seen.length, 1)
  assert.equal(harness.store.session('s1')?.requests, 1)

  harness.dispose()
}

async function testAbortedSummaryDoesNotMarkUnavailable() {
  const controller = new AbortController()
  const initial = fakeClient({
    wallet: () => Promise.resolve({ wallet: { at: 1 } }),
    summary: (_input, options) => {
      assert.equal(options?.signal, controller.signal)
      controller.abort()

      return Promise.reject(new DOMException('aborted', 'AbortError'))
    },
  })
  const harness = createHarness(initial)

  await flush()

  await assert.rejects(() => harness.store.summary('s1', controller.signal))
  assert.equal(harness.store.unavailable(), false)

  harness.dispose()
}

async function testUpdateWithoutLowerBoundMarksClearsStaleMarks() {
  const initial = fakeClient()
  const harness = createHarness(initial)

  await flush()

  const update = {
    sessionID: 's1',
    totalUSD: 0.12,
    byokUSD: 0,
    unknownBYOK: 1000,
    lastModel: 'm',
    lastCost: 0.12,
    lastByokCost: null,
    requests: 1000,
  }

  initial.contract.emit('updated', {
    ...update,
    requestsLowerBound: true,
    unknownBYOKLowerBound: true,
  })
  assert.equal(harness.store.session('s1')?.requestsLowerBound, true)

  initial.contract.emit('updated', { ...update, requests: 1001 })

  assert.equal(harness.store.session('s1')?.requestsLowerBound, false)
  assert.equal(harness.store.session('s1')?.unknownBYOKLowerBound, false)

  harness.dispose()
}

await testRefreshClearsStaleReason()
await testUpdateWithoutLowerBoundMarksClearsStaleMarks()
await testOutOfOrderWalletReplyIsDropped()
await testStaleClientRejectionAndGenerationBump()
await testAbortedSummaryDoesNotMarkUnavailable()

console.log('gui store tests passed')
