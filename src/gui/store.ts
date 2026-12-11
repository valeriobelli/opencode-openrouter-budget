import { createKeyed } from '@opencode/plugin/gui'
import { createSignal, onCleanup } from 'solid-js'
import { createStore } from 'solid-js/store'
import { hasText, shouldHydrate, totalsFromSummary, type SessionTotals } from '../budget.ts'
import { CostContract, type SummaryResult, type UpdatedEvent, type WalletSnapshot } from '../rpc.ts'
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

export function createBudgetStore(ctx: GuiContext): BudgetStore {
  const [state, setState] = createStore<State>({ sessions: {}, wallet: null, unavailable: false })
  const [clientGeneration, setClientGeneration] = createSignal(0)
  const listeners = new Set<(event: UpdatedEvent) => void>()
  const hydrated = new Set<string>()
  let walletVersion = 0
  const isCurrent = (client: Client) => client === ctx.client
  const isLatestWallet = (client: Client, version: number) =>
    isCurrent(client) && version === walletVersion

  const loadWallet = async (client: Client): Promise<void> => {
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

    setState(next)
  }

  const markUnavailable = (client: Client, signal?: AbortSignal) => {
    if (!isCurrent(client) || signal?.aborted) {
      return
    }

    setState('unavailable', true)
  }

  const applySummary = (sessionID: string, result: SummaryResult) => {
    setState('unavailable', false)

    if (!shouldHydrate(state.sessions[sessionID], result)) {
      return
    }

    setState('sessions', sessionID, totalsFromSummary(result))
  }

  const summary = async (sessionID: string, signal?: AbortSignal): Promise<SummaryResult> => {
    const client = ctx.client
    const result = await contractOf(client)
      .summary({ sessionID }, { signal })
      .catch((error: unknown) => {
        markUnavailable(client, signal)

        throw error
      })

    if (isCurrent(client)) {
      applySummary(sessionID, result)
    }

    return result
  }

  createKeyed(
    () => ctx.client,
    (client) => {
      hydrated.clear()
      setClientGeneration((value) => value + 1)

      const contract = contractOf(client)

      const stopUpdated = contract.events.on('updated', (event) => {
        const { sessionID, ...totals } = event.data

        setState('sessions', sessionID, {
          ...totals,
          requestsLowerBound: totals.requestsLowerBound ?? false,
          unknownBYOKLowerBound: totals.unknownBYOKLowerBound ?? false,
        })

        for (const listener of listeners) {
          listener(event.data)
        }
      })

      const stopWallet = contract.events.on('wallet.updated', () => void loadWallet(client))

      onCleanup(() => {
        stopUpdated()
        stopWallet()
      })

      void loadWallet(client)
    },
  )

  return {
    session: (sessionID) => {
      const totals = state.sessions[sessionID]

      if (!totals && !hydrated.has(sessionID)) {
        const client = ctx.client

        hydrated.add(sessionID)

        void summary(sessionID).catch(() => {
          if (!isCurrent(client)) {
            return
          }

          hydrated.delete(sessionID)
        })
      }

      return totals
    },
    wallet: () => state.wallet,
    unavailable: () => state.unavailable,
    clientGeneration,
    summary,
    refresh: async () => {
      const client = ctx.client
      const version = ++walletVersion
      const { wallet } = await contractOf(client)
        .refresh({})
        .catch((error: unknown) => {
          if (version === walletVersion) {
            markUnavailable(client)
          }

          throw error
        })

      if (!wallet) {
        throw new Error('OpenRouter returned no wallet data')
      }

      if (isLatestWallet(client, version)) {
        setState({ wallet, unavailable: false })
      }

      return wallet
    },
    onUpdated: (listener) => {
      listeners.add(listener)

      return () => listeners.delete(listener)
    },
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
