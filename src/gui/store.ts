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
  /** Loads an unknown session from the server on first read. */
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

// Call it in setup: createKeyed needs the plugin's owner.
export function createBudgetStore(ctx: GuiContext): BudgetStore {
  const [state, setState] = createStore<State>({ sessions: {}, wallet: null, unavailable: false })
  const [clientGeneration, setClientGeneration] = createSignal(0)
  const listeners = new Set<(event: UpdatedEvent) => void>()
  const hydrated = new Set<string>()
  let walletVersion = 0
  // ctx.client changes after a server restart, and replies from a replaced
  // client are stale: each call keeps its client and writes only while current.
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

  // An aborted call was superseded: it says nothing about the server.
  const markUnavailable = (client: Client, signal?: AbortSignal) => {
    if (!isCurrent(client) || signal?.aborted === true) {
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

  // Re-subscribes for each client, so events survive a server restart.
  createKeyed(
    () => ctx.client,
    (client) => {
      // A new client may reach a server that failed before: hydrate again.
      hydrated.clear()
      setClientGeneration((value) => value + 1)

      const contract = contractOf(client)

      const stopUpdated = contract.events.on('updated', (event) => {
        const { sessionID, ...totals } = event.data

        setState('sessions', sessionID, totals)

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

      // Replace the snapshot: a path setter would merge it and keep a stale `reason`.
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

// The server's refresh never throws for OpenRouter failures: it returns a
// wallet whose `reason` says what went wrong.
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
