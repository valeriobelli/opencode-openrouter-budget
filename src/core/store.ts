import type { CostContract, SummaryResult, UpdatedEvent, WalletSnapshot } from '../server/rpc.ts'
import { shouldHydrate, totalsFromSummary, type SessionTotals } from './session-lines.ts'

type Kind = 'number' | 'string' | 'boolean' | 'null' | 'undefined' | 'object'
type Shape = Readonly<Record<string, readonly Kind[]>>

const NUMBER: readonly Kind[] = ['number']
const STRING: readonly Kind[] = ['string']
const OPTIONAL_NUMBER: readonly Kind[] = ['number', 'undefined']
const OPTIONAL_STRING: readonly Kind[] = ['string', 'undefined']
const OPTIONAL_BOOLEAN: readonly Kind[] = ['boolean', 'undefined']
const NULLABLE_NUMBER: readonly Kind[] = ['number', 'null']
const NULLABLE_STRING: readonly Kind[] = ['string', 'null']
const OPTIONAL_NULLABLE_NUMBER: readonly Kind[] = ['number', 'null', 'undefined']

const EFFECTIVE_BUDGET: Shape = {
  scope: OPTIONAL_STRING,
  includeByok: OPTIONAL_BOOLEAN,
  limitUSD: OPTIONAL_NUMBER,
  remainingUSD: OPTIONAL_NUMBER,
}

const WALLET: Shape = {
  at: NUMBER,
  label: OPTIONAL_STRING,
  keyUsage: OPTIONAL_NUMBER,
  keyLimit: OPTIONAL_NULLABLE_NUMBER,
  keyLimitRemaining: OPTIONAL_NULLABLE_NUMBER,
  keyLimitReset: ['string', 'null', 'undefined'],
  includeByokInLimit: OPTIONAL_BOOLEAN,
  effectiveBudget: ['object', 'null', 'undefined'],
  creditsTotal: OPTIONAL_NUMBER,
  creditsUsage: OPTIONAL_NUMBER,
  creditsRemaining: OPTIONAL_NUMBER,
  creditsUnavailable: OPTIONAL_BOOLEAN,
  reason: OPTIONAL_STRING,
}

const ENTRY: Shape = {
  ts: NUMBER,
  kind: STRING,
  model: NULLABLE_STRING,
  cost: NULLABLE_NUMBER,
  byokCost: OPTIONAL_NULLABLE_NUMBER,
  promptTokens: NULLABLE_NUMBER,
  completionTokens: NULLABLE_NUMBER,
  generationID: NULLABLE_STRING,
}

const SESSION: Shape = {
  sessionID: STRING,
  startedAt: NUMBER,
  totalUSD: NUMBER,
  byokUSD: NUMBER,
  unknownBYOK: NUMBER,
  unknownBYOKLowerBound: OPTIONAL_BOOLEAN,
  requests: NUMBER,
  requestsLowerBound: OPTIONAL_BOOLEAN,
}

const UPDATED: Shape = {
  sessionID: STRING,
  totalUSD: NUMBER,
  byokUSD: NUMBER,
  unknownBYOK: NUMBER,
  lastModel: NULLABLE_STRING,
  lastCost: NULLABLE_NUMBER,
  lastByokCost: NULLABLE_NUMBER,
  requests: NUMBER,
  requestsLowerBound: OPTIONAL_BOOLEAN,
  unknownBYOKLowerBound: OPTIONAL_BOOLEAN,
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const kindOf = (value: unknown): string => (value === null ? 'null' : typeof value)

const matches = (value: unknown, shape: Shape): value is Record<string, unknown> =>
  isRecord(value) &&
  Object.entries(shape).every(([key, kinds]) => kinds.some((kind) => kind === kindOf(value[key])))

export function isWallet(value: unknown): value is WalletSnapshot {
  if (!matches(value, WALLET)) {
    return false
  }

  const budget = value.effectiveBudget

  return budget === undefined || budget === null || matches(budget, EFFECTIVE_BUDGET)
}

export function isSummary(value: unknown): value is SummaryResult {
  return (
    isRecord(value) &&
    matches(value.session, SESSION) &&
    Array.isArray(value.entries) &&
    value.entries.every((entry) => matches(entry, ENTRY)) &&
    (value.wallet === null || isWallet(value.wallet))
  )
}

const isUpdated = (value: unknown): value is UpdatedEvent => matches(value, UPDATED)

export type BudgetMethod = keyof (typeof CostContract)['methods']

export interface RpcReply {
  readonly ok: boolean
  readonly json?: unknown
  readonly error?: string
}

export interface StoreHost {
  call(method: BudgetMethod, input: Readonly<Record<string, string>>): Promise<RpcReply>
  changed(): void
  spawn(job: () => Promise<void>): void
}

interface RequestsState {
  readonly attempt: number
  readonly status: 'loading' | 'ready' | 'failed'
  readonly summary: SummaryResult | null
  readonly stale: boolean
}

const outputOf = (reply: RpcReply): unknown =>
  reply.ok && isRecord(reply.json) ? reply.json.output : undefined

function walletOf(reply: RpcReply): { wallet: WalletSnapshot | null } | null {
  const output = outputOf(reply)

  if (!isRecord(output)) {
    return null
  }

  const { wallet } = output

  return wallet === null || isWallet(wallet) ? { wallet } : null
}

function settledRequests(current: RequestsState, summary: SummaryResult | null): RequestsState {
  if (summary) {
    return { attempt: current.attempt, status: 'ready', summary, stale: false }
  }

  return current.summary
    ? { ...current, status: 'ready', stale: true }
    : { ...current, status: 'failed', stale: false }
}

export type RequestsView =
  | { readonly kind: 'ready'; readonly summary: SummaryResult; readonly stale: boolean }
  | { readonly kind: 'failed' }
  | { readonly kind: 'loading' }

export function requestsView(state: RequestsState | undefined): RequestsView {
  if (state?.summary) {
    return { kind: 'ready', summary: state.summary, stale: state.stale }
  }

  return state?.status === 'failed' ? { kind: 'failed' } : { kind: 'loading' }
}

export function directoryFor(
  input: Readonly<Record<string, string>>,
  folders: {
    session(sessionID: string): { readonly directory: string } | null
    routed(): { readonly directory: string } | null
  },
): string | undefined {
  const sessionID = input.sessionID

  return sessionID === undefined
    ? folders.routed()?.directory
    : folders.session(sessionID)?.directory
}

export function createBudgetStore(host: StoreHost) {
  const totals = new Map<string, SessionTotals>()
  const hydrated = new Set<string>()
  const requests = new Map<string, RequestsState>()
  const attempts = new Map<string, number>()
  const revisions = new Map<string, number>()
  let wallet: WalletSnapshot | null = null
  let unavailable = false
  let walletVersion = 0
  let walletRevision = 0
  let generation = 0
  let summaryOrder = 0
  let availableOrder = 0

  const setRequests = (sessionID: string, state: RequestsState | undefined) => {
    if (state) {
      requests.set(sessionID, state)
    } else {
      requests.delete(sessionID)
    }

    revisions.set(sessionID, (revisions.get(sessionID) ?? 0) + 1)
  }

  const setWallet = (next: WalletSnapshot | null) => {
    wallet = next
    walletRevision += 1
  }

  const call = (method: BudgetMethod, input: Readonly<Record<string, string>> = {}) =>
    host.call(method, input).catch((error: unknown) => ({ ok: false, error: String(error) }))

  interface SummaryReply {
    readonly summary: SummaryResult | null
    readonly order: number
    readonly current: boolean
  }

  async function requestSummary(sessionID: string): Promise<SummaryReply> {
    const order = ++summaryOrder
    const sentIn = generation
    const output = outputOf(await call('summary', { sessionID }))
    const summary = isSummary(output) ? output : null

    return { summary, order, current: sentIn === generation }
  }

  function commitSummary(sessionID: string, reply: SummaryReply): void {
    if (reply.order > availableOrder) {
      availableOrder = reply.order
      unavailable = reply.summary === null
    }

    if (!reply.summary || !shouldHydrate(totals.get(sessionID), reply.summary)) {
      return
    }

    totals.set(sessionID, totalsFromSummary(reply.summary))
  }

  function hydrate(sessionID: string): void {
    if (totals.has(sessionID) || hydrated.has(sessionID)) {
      return
    }

    hydrated.add(sessionID)

    host.spawn(async () => {
      const reply = await requestSummary(sessionID)

      if (reply.current) {
        commitSummary(sessionID, reply)

        if (reply.summary === null) {
          hydrated.delete(sessionID)
        }
      }

      host.changed()
    })
  }

  function follow(sessionID: string, panelOpen: boolean): void {
    hydrate(sessionID)

    if (!panelOpen || requests.has(sessionID)) {
      return
    }

    loadRequests(sessionID)
  }

  function loadRequests(sessionID: string): void {
    const previous = requests.get(sessionID)
    const attempt = (attempts.get(sessionID) ?? 0) + 1

    attempts.set(sessionID, attempt)

    setRequests(sessionID, {
      attempt,
      status: previous?.summary ? 'ready' : 'loading',
      summary: previous?.summary ?? null,
      stale: previous?.stale ?? false,
    })
    host.changed()

    host.spawn(async () => {
      const reply = await requestSummary(sessionID)

      if (!reply.current) {
        return
      }

      commitSummary(sessionID, reply)

      const current = requests.get(sessionID)

      if (current?.attempt === attempt) {
        setRequests(sessionID, settledRequests(current, reply.summary))
      }

      host.changed()
    })
  }

  function loadWallet(): void {
    const version = ++walletVersion
    const sentIn = generation

    host.spawn(async () => {
      const loaded = walletOf(await call('wallet'))

      if (sentIn !== generation || version !== walletVersion) {
        return
      }

      unavailable = loaded === null

      if (loaded) {
        setWallet(loaded.wallet)
      }

      host.changed()
    })
  }

  async function refreshWallet(): Promise<WalletSnapshot> {
    const version = ++walletVersion
    const sentIn = generation
    const reply = await call('refresh')
    const refreshed = walletOf(reply)?.wallet ?? null
    const newest = sentIn === generation && version === walletVersion

    if (!reply.ok) {
      if (newest) {
        unavailable = true
        host.changed()
      }

      throw new Error(reply.error ?? 'failed')
    }

    if (!refreshed) {
      throw new Error('OpenRouter returned no wallet data')
    }

    if (newest) {
      setWallet(refreshed)
      unavailable = false
      host.changed()
    }

    return refreshed
  }

  function reload(): void {
    hydrated.clear()

    for (const sessionID of requests.keys()) {
      loadRequests(sessionID)
    }

    loadWallet()
  }

  function applyUpdated(data: unknown): void {
    if (!isUpdated(data)) {
      reload()

      return
    }

    const { sessionID, ...rest } = data

    totals.set(sessionID, {
      ...rest,
      requestsLowerBound: rest.requestsLowerBound ?? false,
      unknownBYOKLowerBound: rest.unknownBYOKLowerBound ?? false,
    })
    summaryOrder += 1
    availableOrder = summaryOrder
    unavailable = false

    if (requests.has(sessionID)) {
      loadRequests(sessionID)
    }

    host.changed()
  }

  function forget(sessionID: string): void {
    setRequests(sessionID, undefined)
  }

  function reconnect(): void {
    generation += 1
    reload()
  }

  return {
    session: (sessionID: string) => totals.get(sessionID),
    requests: (sessionID: string) => requests.get(sessionID),
    wallet: () => wallet,
    unavailable: () => unavailable,
    hidesPill: (sessionID: string) => !totals.has(sessionID) && unavailable,
    panelVersion: (sessionID: string) => `${walletRevision}.${revisions.get(sessionID) ?? 0}`,
    hydrate,
    follow,
    loadRequests,
    loadWallet,
    refreshWallet,
    reconnect,
    forget,
    applyUpdated,
  }
}
