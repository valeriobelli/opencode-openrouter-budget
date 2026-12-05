import { createKeyed } from '@opencode/plugin/gui'
import { onCleanup } from 'solid-js'
import { createStore } from 'solid-js/store'
import { totalsFromSummary, type SessionTotals } from './budget.ts'
import { CostContract, type SummaryResult, type UpdatedEvent, type WalletSnapshot } from '../rpc.ts'
import type { GuiContext } from './definition.ts'

type Client = GuiContext['client']

interface State {
  sessions: Record<string, SessionTotals>
  wallet: WalletSnapshot | null
  unavailable: boolean
}

export interface BudgetStore {
  /** Reactive. Hydrates the session from the server once when it is unknown. */
  session(sessionID: string): SessionTotals | undefined
  wallet(): WalletSnapshot | null
  /** True after an RPC call failed: the server part is missing or unreachable. */
  unavailable(): boolean
  summary(sessionID: string): Promise<SummaryResult>
  /** Re-fetches the wallet from OpenRouter. Rejects on failure. */
  refresh(): Promise<void>
  onUpdated(listener: (event: UpdatedEvent) => void): () => void
}

// A late summary must not overwrite totals that live events already advanced.
function shouldHydrate(stored: SessionTotals | undefined, result: SummaryResult): boolean {
  return result.entries.length > 0 && (!stored || stored.requests <= result.session.requests)
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

// Window state, the GUI twin of the TUI's memory store. Must be called in
// setup: createKeyed needs the plugin's owner.
export function createBudgetStore(ctx: GuiContext): BudgetStore {
  const [state, setState] = createStore<State>({ sessions: {}, wallet: null, unavailable: false })
  const listeners = new Set<(event: UpdatedEvent) => void>()
  const hydrated = new Set<string>()
  // ctx.client changes after a server restart: read it at each call.
  const rpc = () => ctx.client.rpc(CostContract)

  // Results from a replaced client are stale: drop them.
  const loadWallet = async (client: Client = ctx.client): Promise<void> => {
    const next: Partial<State> = await client
      .rpc(CostContract)
      .wallet({})
      .then(
        (result) => ({ wallet: result.wallet, unavailable: false }),
        () => ({ unavailable: true }),
      )

    if (client === ctx.client) {
      setState(next)
    }
  }

  const summary = async (sessionID: string): Promise<SummaryResult> => {
    try {
      const result = await rpc().summary({ sessionID })

      setState('unavailable', false)

      if (shouldHydrate(state.sessions[sessionID], result)) {
        setState('sessions', sessionID, totalsFromSummary(result))
      }

      return result
    } catch (error) {
      setState('unavailable', true)

      throw error
    }
  }

  // Re-subscribes for each client, so events survive a server restart.
  createKeyed(
    () => ctx.client,
    (client) => {
      // A new client may reach a server that failed before: hydrate again.
      hydrated.clear()

      const contract = client.rpc(CostContract)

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
        hydrated.add(sessionID)

        void summary(sessionID).catch(() => {
          hydrated.delete(sessionID)
        })
      }

      return totals
    },
    wallet: () => state.wallet,
    unavailable: () => state.unavailable,
    summary,
    refresh: async () => {
      const wallet = await rpc()
        .refresh({})
        .then(
          (result) => {
            setState('unavailable', false)

            return result.wallet
          },
          (error: unknown) => {
            setState('unavailable', true)

            throw error
          },
        )

      // No data is not an RPC failure: keep the last snapshot, report the error.
      if (!wallet) {
        throw new Error('OpenRouter returned no wallet data')
      }

      // The server also emits wallet.updated, which triggers one more (harmless) fetch.
      setState('wallet', wallet)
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
  try {
    await store.refresh()
  } catch (error) {
    showRefreshFailed(ctx, errorText(error))

    return
  }

  const reason = store.wallet()?.reason

  if (reason) {
    showRefreshFailed(ctx, reason)
  } else {
    ctx.toast.show({ variant: 'success', title: ctx.t('wallet.refreshed') })
  }
}
