import { createKeyed } from '@opencode/plugin/gui'
import { createSignal, onCleanup } from 'solid-js'
import { createStore, type SetStoreFunction } from 'solid-js/store'
import { hasText } from '../known.ts'
import { CostContract, type SummaryResult, type UpdatedEvent, type WalletSnapshot } from '../rpc.ts'
import { shouldHydrate, totalsFromSummary, type SessionTotals } from '../session-lines.ts'
import type { GuiContext } from './definition.ts'

type Client = GuiContext['client']

interface State {
  sessions: Record<string, SessionTotals>
  wallet: WalletSnapshot | null
  unavailable: boolean
}

export interface BudgetStore {
  session(sessionID: string): SessionTotals | undefined
  wallet(): WalletSnapshot | null
  unavailable(): boolean
  clientGeneration(): number
  summary(sessionID: string, signal?: AbortSignal): Promise<SummaryResult>
  refresh(): Promise<WalletSnapshot>
  onUpdated(listener: (event: UpdatedEvent) => void): () => void
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

const contractOf = (client: Client) => client.rpc(CostContract)

interface StoreCore {
  readonly ctx: GuiContext
  readonly state: State
  readonly setState: SetStoreFunction<State>
  isCurrent(client: Client): boolean
  markUnavailable(client: Client, signal?: AbortSignal): void
}

function createStoreCore(ctx: GuiContext): StoreCore {
  const [state, setState] = createStore<State>({ sessions: {}, wallet: null, unavailable: false })
  const isCurrent = (client: Client) => client === ctx.client

  return {
    ctx,
    state,
    setState,
    isCurrent,
    markUnavailable: (client, signal) => {
      if (!isCurrent(client) || signal?.aborted) {
        return
      }

      setState('unavailable', true)
    },
  }
}

function createWalletSync(core: StoreCore) {
  let walletVersion = 0
  const isLatestWallet = (client: Client, version: number) =>
    core.isCurrent(client) && version === walletVersion

  const load = async (client: Client): Promise<void> => {
    const version = ++walletVersion
    const next: Partial<State> = await contractOf(client)
      .wallet({})
      .then(
        (result) => ({ wallet: result.wallet, unavailable: false }),
        () => ({ unavailable: true }),
      )

    if (!isLatestWallet(client, version)) {
      return
    }

    core.setState(next)
  }

  const refresh = async (): Promise<WalletSnapshot> => {
    const client = core.ctx.client
    const version = ++walletVersion
    const { wallet } = await contractOf(client)
      .refresh({})
      .catch((error: unknown) => {
        if (version === walletVersion) {
          core.markUnavailable(client)
        }

        throw error
      })

    if (!wallet) {
      throw new Error('OpenRouter returned no wallet data')
    }

    if (isLatestWallet(client, version)) {
      core.setState({ wallet, unavailable: false })
    }

    return wallet
  }

  return { load, refresh }
}

function createSessionSummaries(core: StoreCore) {
  const hydrated = new Set<string>()

  const applySummary = (sessionID: string, result: SummaryResult) => {
    core.setState('unavailable', false)

    if (!shouldHydrate(core.state.sessions[sessionID], result)) {
      return
    }

    core.setState('sessions', sessionID, totalsFromSummary(result))
  }

  const summary = async (sessionID: string, signal?: AbortSignal): Promise<SummaryResult> => {
    const client = core.ctx.client
    const result = await contractOf(client)
      .summary({ sessionID }, { signal })
      .catch((error: unknown) => {
        core.markUnavailable(client, signal)

        throw error
      })

    if (core.isCurrent(client)) {
      applySummary(sessionID, result)
    }

    return result
  }

  const session = (sessionID: string): SessionTotals | undefined => {
    const totals = core.state.sessions[sessionID]

    if (!totals && !hydrated.has(sessionID)) {
      const client = core.ctx.client

      hydrated.add(sessionID)

      void summary(sessionID).catch(() => {
        if (!core.isCurrent(client)) {
          return
        }

        hydrated.delete(sessionID)
      })
    }

    return totals
  }

  return { summary, session, forgetHydrated: () => hydrated.clear() }
}

function createUpdateListeners() {
  const listeners = new Set<(event: UpdatedEvent) => void>()

  return {
    onUpdated: (listener: (event: UpdatedEvent) => void) => {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
    emit: (event: UpdatedEvent) => {
      for (const listener of listeners) {
        listener(event)
      }
    },
  }
}

function applyUpdatedTotals(core: StoreCore, event: UpdatedEvent): void {
  const { sessionID, ...totals } = event

  core.setState('sessions', sessionID, {
    ...totals,
    requestsLowerBound: totals.requestsLowerBound ?? false,
    unknownBYOKLowerBound: totals.unknownBYOKLowerBound ?? false,
  })
}

export function createBudgetStore(ctx: GuiContext): BudgetStore {
  const core = createStoreCore(ctx)
  const [clientGeneration, setClientGeneration] = createSignal(0)
  const updates = createUpdateListeners()
  const walletSync = createWalletSync(core)
  const summaries = createSessionSummaries(core)

  createKeyed(
    () => ctx.client,
    (client) => {
      summaries.forgetHydrated()
      setClientGeneration((value) => value + 1)

      const contract = contractOf(client)

      const stopUpdated = contract.events.on('updated', (event) => {
        applyUpdatedTotals(core, event.data)
        updates.emit(event.data)
      })

      const stopWallet = contract.events.on('wallet.updated', () => void walletSync.load(client))

      onCleanup(() => {
        stopUpdated()
        stopWallet()
      })

      void walletSync.load(client)
    },
  )

  return {
    session: summaries.session,
    wallet: () => core.state.wallet,
    unavailable: () => core.state.unavailable,
    clientGeneration,
    summary: summaries.summary,
    refresh: walletSync.refresh,
    onUpdated: updates.onUpdated,
  }
}

function showRefreshFailed(ctx: GuiContext, description: string): void {
  ctx.toast.show({ variant: 'error', title: ctx.t('wallet.failed'), description })
}

export async function refreshWithToast(ctx: GuiContext, store: BudgetStore): Promise<void> {
  const wallet = await store.refresh().catch((error: unknown) => {
    showRefreshFailed(ctx, errorText(error))

    return null
  })

  if (!wallet) {
    return
  }

  if (hasText(wallet.reason)) {
    showRefreshFailed(ctx, wallet.reason)
  } else {
    ctx.toast.show({ variant: 'success', title: ctx.t('wallet.refreshed') })
  }
}
