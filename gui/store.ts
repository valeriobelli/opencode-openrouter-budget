import type { SummaryResult, UpdatedEvent, WalletSnapshot } from '../src/rpc.ts'

type Entry = SummaryResult['entries'][number]

export interface SessionTotals {
  readonly totalUSD: number
  readonly byokUSD: number
  readonly unknownBYOK: number
  readonly unknownBYOKLowerBound?: boolean
  readonly lastModel: string | null
  readonly lastCost: number | null
  readonly lastByokCost: number | null
  readonly requests: number
  readonly requestsLowerBound?: boolean
}

function lastFields(last: Entry | undefined) {
  if (!last) {
    return { lastModel: null, lastCost: null, lastByokCost: null }
  }

  return { lastModel: last.model, lastCost: last.cost, lastByokCost: last.byokCost ?? null }
}

export function shouldHydrate(stored: SessionTotals | undefined, result: SummaryResult): boolean {
  return result.entries.length > 0 && (!stored || stored.requests < result.session.requests)
}

export function totalsFromSummary(summary: SummaryResult): SessionTotals {
  const { session } = summary

  return {
    totalUSD: session.totalUSD,
    byokUSD: session.byokUSD,
    unknownBYOK: session.unknownBYOK,
    unknownBYOKLowerBound: session.unknownBYOKLowerBound ?? false,
    ...lastFields(summary.entries[summary.entries.length - 1]),
    requests: session.requests,
    requestsLowerBound: session.requestsLowerBound ?? false,
  }
}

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

export type BudgetMethod = 'summary' | 'wallet' | 'refresh'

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

export function createBudgetStore(host: StoreHost) {
  const totals = new Map<string, SessionTotals>()
  const hydrated = new Set<string>()
  const requests = new Map<string, RequestsState>()
  let wallet: WalletSnapshot | null = null
  let unavailable = false
  let walletVersion = 0

  const call = (method: BudgetMethod, input: Readonly<Record<string, string>> = {}) =>
    host.call(method, input).catch((error: unknown) => ({ ok: false, error: String(error) }))

  async function fetchSummary(sessionID: string): Promise<SummaryResult | null> {
    const output = outputOf(await call('summary', { sessionID }))
    const summary = isSummary(output) ? output : null

    unavailable = summary === null

    if (summary && shouldHydrate(totals.get(sessionID), summary)) {
      totals.set(sessionID, totalsFromSummary(summary))
    }

    return summary
  }

  function hydrate(sessionID: string): void {
    if (totals.has(sessionID) || hydrated.has(sessionID)) {
      return
    }

    hydrated.add(sessionID)

    host.spawn(async () => {
      await fetchSummary(sessionID)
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
    const attempt = (previous?.attempt ?? 0) + 1
    const summary = previous?.summary ?? null

    requests.set(sessionID, {
      attempt,
      status: summary ? 'ready' : 'loading',
      summary,
      stale: previous?.stale ?? false,
    })
    host.changed()

    host.spawn(async () => {
      const next = await fetchSummary(sessionID)
      const current = requests.get(sessionID)

      if (current?.attempt !== attempt) {
        return
      }

      requests.set(sessionID, settledRequests(current, next))
      host.changed()
    })
  }

  function loadWallet(): void {
    const version = ++walletVersion

    host.spawn(async () => {
      const loaded = walletOf(await call('wallet'))

      if (version !== walletVersion) {
        return
      }

      unavailable = loaded === null
      wallet = loaded ? loaded.wallet : wallet
      host.changed()
    })
  }

  async function refreshWallet(): Promise<WalletSnapshot> {
    const version = ++walletVersion
    const reply = await call('refresh')
    const refreshed = walletOf(reply)?.wallet ?? null

    if (!reply.ok && version === walletVersion) {
      unavailable = true
      host.changed()
    }

    if (!refreshed) {
      throw new Error(reply.ok ? 'OpenRouter returned no wallet data' : (reply.error ?? 'failed'))
    }

    if (version === walletVersion) {
      wallet = refreshed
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
    unavailable = false

    if (requests.has(sessionID)) {
      loadRequests(sessionID)
    }

    host.changed()
  }

  return {
    session: (sessionID: string) => totals.get(sessionID),
    requests: (sessionID: string) => requests.get(sessionID),
    wallet: () => wallet,
    unavailable: () => unavailable,
    hidesPill: (sessionID: string) => !totals.has(sessionID) && unavailable,
    hydrate,
    follow,
    loadRequests,
    loadWallet,
    refreshWallet,
    reload,
    applyUpdated,
  }
}
