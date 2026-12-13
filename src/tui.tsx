import { Plugin, usePlugin } from '@opencode/plugin/tui'
import { Show, createEffect } from 'solid-js'
import { CostContract, type UpdatedEvent, type WalletSnapshot } from './rpc.ts'
import {
  lastCostDetail,
  sessionLine,
  splitLine,
  totalsFromSummary,
  type SessionTotals,
} from './session-lines.ts'
import { createDialogOpener } from './tui-dialog.tsx'
import { globalBudgetLine, keyBudgetLine } from './wallet-budget.ts'
import { createWalletLoader } from './wallet-loader.ts'

type TuiContext = ReturnType<typeof usePlugin>

interface StoreState {
  sessions: Record<string, SessionTotals>
  wallet: WalletSnapshot | null
}

type Mutate = (mutation: (draft: StoreState) => void) => void

const budgetRpcOf = (context: TuiContext) => context.client.rpc(CostContract)

type BudgetRpc = ReturnType<typeof budgetRpcOf>

function lastRequestLine(session: SessionTotals): string | null {
  if (session.lastModel === null) {
    return null
  }

  const detail = lastCostDetail(session.lastCost, session.lastByokCost)

  return detail !== undefined
    ? `Last: ${session.lastModel} · ${detail}`
    : `Last: ${session.lastModel}`
}

function applySpendUpdate(mutate: Mutate, data: UpdatedEvent): void {
  mutate((draft) => {
    draft.sessions[data.sessionID] = {
      totalUSD: data.totalUSD,
      byokUSD: data.byokUSD,
      unknownBYOK: data.unknownBYOK,
      unknownBYOKLowerBound: data.unknownBYOKLowerBound,
      lastModel: data.lastModel,
      lastCost: data.lastCost,
      lastByokCost: data.lastByokCost,
      requests: data.requests,
      requestsLowerBound: data.requestsLowerBound,
    }
  })
}

function applyWallet(mutate: Mutate, wallet: WalletSnapshot | null): void {
  mutate((draft) => {
    draft.wallet = wallet
  })
}

function createHydrator(rpc: BudgetRpc, mutate: Mutate): (sessionID: string) => void {
  const hydrated = new Set<string>()
  const hydrating = new Set<string>()

  const loadSession = async (sessionID: string): Promise<void> => {
    try {
      const summary = await rpc.summary({ sessionID })

      if (!summary.entries.length) {
        return
      }

      const session = totalsFromSummary(summary)

      mutate((draft) => {
        draft.sessions[sessionID] = session
      })
    } catch {
    } finally {
      hydrated.add(sessionID)
      hydrating.delete(sessionID)
    }
  }

  return (sessionID) => {
    if (!sessionID || hydrated.has(sessionID) || hydrating.has(sessionID)) {
      return
    }

    hydrating.add(sessionID)
    void loadSession(sessionID)
  }
}

function SidebarBlock(props: {
  session: SessionTotals | undefined
  wallet: WalletSnapshot | null
}) {
  const context = usePlugin()
  const fg = () => context.theme.text.base
  const keyLine = () => keyBudgetLine(props.wallet)
  const globalLine = () => globalBudgetLine(props.wallet)

  return (
    <box>
      <text fg={fg()}>OpenRouter</text>
      <SessionLine session={props.session} fg={fg()} />
      <Show when={props.session}>
        {(session) => <SessionDetails session={session()} fg={fg()} />}
      </Show>
      <Show when={keyLine()}>{(line) => <text fg={fg()}>{line()}</text>}</Show>
      <Show when={globalLine()}>{(line) => <text fg={fg()}>{line()}</text>}</Show>
    </box>
  )
}

function SessionLine(props: { session: SessionTotals | undefined; fg: string }) {
  return (
    <text fg={props.fg}>
      {props.session ? sessionLine(props.session) : 'waiting for first request…'}
    </text>
  )
}

function SessionDetails(props: { session: SessionTotals; fg: string }) {
  return (
    <>
      <text fg={props.fg}>{splitLine(props.session)}</text>
      <LastLine session={props.session} fg={props.fg} />
    </>
  )
}

function LastLine(props: { session: SessionTotals; fg: string }) {
  return (
    <Show when={lastRequestLine(props.session)}>
      {(line) => <text fg={props.fg}>{line()}</text>}
    </Show>
  )
}

function addSidebarSlot(
  context: TuiContext,
  state: StoreState,
  hydrate: (sessionID: string) => void,
): () => void {
  const isOpenRouter = () => context.ui.model.current()?.providerID === 'openrouter'

  return context.ui.slot({
    append: 'sidebar.content',
    render: (props) => {
      const session = () => state.sessions[props.sessionID]

      createEffect(() => {
        if (!isOpenRouter() || session()) {
          return
        }

        hydrate(props.sessionID)
      })

      return (
        <Show when={isOpenRouter()} fallback={<box />}>
          <SidebarBlock session={session()} wallet={state.wallet} />
        </Show>
      )
    },
  })
}

function addBudgetCommand(context: TuiContext, openCostDialog: () => Promise<void>): void {
  context.keymap.layer(() => ({
    mode: 'global',
    commands: [
      {
        id: 'openrouter-budget.show',
        title: 'OpenRouter budget',
        group: 'OpenRouter',
        palette: true,
        slash: { name: 'openrouter-budget' },
        suggested: true,
        run: () => void openCostDialog(),
      },
    ],
    bindings: ['openrouter-budget.show'],
  }))
}

export default Plugin.define({
  id: 'openrouter-budget.tui',
  setup(context) {
    const rpc = budgetRpcOf(context)

    const [state, mutate] = context.storage.memory<StoreState>('openrouter-budget', {
      initial: { sessions: {}, wallet: null },
    })

    const hydrate = createHydrator(rpc, mutate)
    const stopUpdated = rpc.events.on('updated', (event) => applySpendUpdate(mutate, event.data))
    const loadWallet = createWalletLoader({
      readWallet: () => rpc.wallet({}),
      setWallet: (wallet) => applyWallet(mutate, wallet),
      showToast: (toast) => context.ui.toast.show(toast),
    })
    const stopWallet = rpc.events.on('wallet.updated', loadWallet)

    void loadWallet()

    const stopSlot = addSidebarSlot(context, state, hydrate)

    const openCostDialog = createDialogOpener({ rpc, context })

    addBudgetCommand(context, openCostDialog)

    return () => {
      stopUpdated()
      stopWallet()
      stopSlot()
    }
  },
})
