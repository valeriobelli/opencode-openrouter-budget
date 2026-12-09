import { Plugin, usePlugin } from '@opencode/plugin/tui'
import { useTerminalDimensions } from '@opentui/solid'
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js'
import {
  globalBudgetLine,
  keyBudgetLine,
  lastCostDetail,
  sessionLine,
  splitLine,
  totalsFromSummary,
  type SessionTotals,
} from './budget.ts'
import { type Cell, type Line, layoutDialog, listHeight } from './dialog-layout.ts'
import { CostContract, type SummaryResult, type UpdatedEvent, type WalletSnapshot } from './rpc.ts'
import { isServerPluginUnreachable, rpcFailureMessage } from './rpc-failure.ts'

type TuiContext = ReturnType<typeof usePlugin>

interface StoreState {
  sessions: Record<string, SessionTotals>
  wallet: WalletSnapshot | null
}

type Mutate = (mutation: (draft: StoreState) => void) => void

interface BudgetRpc {
  summary(input: { sessionID: string }): Promise<SummaryResult>
  wallet(input: Readonly<Record<string, never>>): Promise<{ wallet: WalletSnapshot | null }>
  refresh(input: Readonly<Record<string, never>>): Promise<{ wallet: WalletSnapshot | null }>
}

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

type ReportFailure = (error: unknown) => void

function createWalletFailureReporter(context: TuiContext): ReportFailure {
  return (error) => {
    if (isServerPluginUnreachable(error)) {
      return
    }

    context.ui.toast.show({
      message: `OpenRouter wallet unavailable: ${rpcFailureMessage(error)}`,
      variant: 'warning',
    })
  }
}

async function fetchWallet(
  rpc: BudgetRpc,
  mutate: Mutate,
  reportFailure: ReportFailure,
): Promise<void> {
  try {
    const result = await rpc.wallet({})

    applyWallet(mutate, result.wallet)
  } catch (error) {
    reportFailure(error)
  }
}

function createWalletSubscriber(
  rpc: BudgetRpc,
  mutate: Mutate,
  reportFailure: ReportFailure,
): () => Promise<void> {
  return () => fetchWallet(rpc, mutate, reportFailure)
}

function createHydrator(
  rpc: Pick<BudgetRpc, 'summary'>,
  mutate: Mutate,
): (sessionID: string) => void {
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

function createRefresher(
  deps: { rpc: BudgetRpc; context: TuiContext },
  setSummary: (update: (prev: SummaryResult) => SummaryResult) => SummaryResult,
): () => Promise<void> {
  return async () => {
    try {
      const result = await deps.rpc.refresh({})

      setSummary((prev) => ({ ...prev, wallet: result.wallet }))
    } catch (error) {
      deps.context.ui.toast.show({
        message: `Wallet refresh failed: ${String(error)}`,
        variant: 'error',
      })
    }
  }
}

async function summaryOrErrorToast(
  deps: { rpc: BudgetRpc; context: TuiContext },
  sessionID?: string,
): Promise<SummaryResult | null> {
  try {
    return await deps.rpc.summary({ sessionID: sessionID ?? '' })
  } catch (error) {
    deps.context.ui.toast.show({
      message: `OpenRouter budget unavailable: ${String(error)}`,
      variant: 'error',
    })

    return null
  }
}

function createDialogOpener(deps: { rpc: BudgetRpc; context: TuiContext }): () => Promise<void> {
  return async () => {
    const route = deps.context.ui.router.current()
    const sessionID = route.type === 'session' ? route.sessionID : undefined
    const initial = await summaryOrErrorToast(deps, sessionID)

    if (!initial) {
      return
    }

    const [summary, setSummary] = createSignal<SummaryResult>(initial)
    const refresh = createRefresher(deps, setSummary)

    deps.context.ui.dialog.show(
      () => (
        <CostDialog
          summary={summary()}
          onRefresh={() => void refresh()}
          onClose={() => deps.context.ui.dialog.clear()}
        />
      ),
      () => {},
    )
    // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/tui/src/plugin/api.tsx#L352-L353 show() calls replace()
    // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/tui/src/ui/dialog.tsx#L477-L478 replace() resets size and centring
    deps.context.ui.dialog.set({ size: 'xlarge', centered: true })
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

// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/tui/src/ui/dialog.tsx#L26 side padding of OpenCode's own dialogs
const DIALOG_PADDING = 3
// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/tui/src/ui/dialog.tsx#L31 xlarge width, used until the dialog measures itself
const XLARGE_WIDTH = 116

interface ScrollBoxSlice {
  scrollBy(delta: number): void
  scrollTo(position: number): void
}

function tonePalette(theme: TuiContext['theme']) {
  return {
    heading: theme.text.muted,
    base: theme.text.base,
    muted: theme.text.muted,
    faint: theme.text.faint,
    warning: theme.text.feedback.warning.base,
  }
}

type Palette = ReturnType<typeof tonePalette>

function CellText(props: { cell: Cell; palette: Palette }) {
  return (
    <text fg={props.palette[props.cell.tone]} wrapMode="none">
      {props.cell.tone === 'heading' ? <strong>{props.cell.text}</strong> : props.cell.text}
    </text>
  )
}

function LineView(props: { line: Line; palette: Palette }) {
  return (
    <box flexDirection="row" height={1}>
      <For each={props.line}>{(cell) => <CellText cell={cell} palette={props.palette} />}</For>
    </box>
  )
}

function Lines(props: { lines: readonly Line[]; palette: Palette }) {
  return <For each={props.lines}>{(line) => <LineView line={line} palette={props.palette} />}</For>
}

function CostDialog(props: { summary: SummaryResult; onRefresh: () => void; onClose: () => void }) {
  const context = usePlugin()
  const terminal = useTerminalDimensions()
  const palette = tonePalette(context.theme)
  const [measured, setMeasured] = createSignal<number | null>(null)
  const dialogWidth = () => measured() ?? Math.min(XLARGE_WIDTH, terminal().width - 2)
  const layout = createMemo(() =>
    layoutDialog(props.summary, {
      width: dialogWidth() - DIALOG_PADDING * 2,
      now: Date.now(),
    }),
  )
  const height = () => listHeight(layout(), terminal().height)
  let list: ScrollBoxSlice | undefined

  context.keymap.layer(() => ({
    // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/tui/src/ui/dialog.tsx#L390 an open dialog switches input to modal mode
    // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/src/tui/context.ts#L441 a layer without a mode runs only in base
    mode: 'modal',
    commands: [
      {
        id: 'openrouter-budget.dialog.refresh',
        title: 'Refresh wallet',
        bind: 'r',
        run: () => props.onRefresh(),
      },
      { title: 'Scroll requests up', bind: 'up', run: () => list?.scrollBy(-1) },
      { title: 'Scroll requests down', bind: 'down', run: () => list?.scrollBy(1) },
      { title: 'Previous page of requests', bind: 'pageup', run: () => list?.scrollBy(-height()) },
      { title: 'Next page of requests', bind: 'pagedown', run: () => list?.scrollBy(height()) },
      { title: 'Newest request', bind: 'home', run: () => list?.scrollTo(0) },
      {
        title: 'Oldest request',
        bind: 'end',
        run: () => list?.scrollTo(Number.POSITIVE_INFINITY),
      },
    ],
  }))

  return (
    <box
      paddingLeft={DIALOG_PADDING}
      paddingRight={DIALOG_PADDING}
      paddingBottom={1}
      onSizeChange={function () {
        setMeasured(this.width)
      }}
    >
      <box flexDirection="row" justifyContent="space-between">
        <text fg={palette.base} wrapMode="none">
          <strong>OpenRouter budget</strong>
        </text>
        <text fg={palette.muted} wrapMode="none" onMouseUp={() => props.onClose()}>
          esc
        </text>
      </box>
      <text> </text>
      <Lines lines={layout().summary} palette={palette} />
      <text> </text>
      <LineView line={layout().requestsHeading} palette={palette} />
      <Show when={layout().tableHeader}>
        {(header) => <LineView line={header()} palette={palette} />}
      </Show>
      <scrollbox
        ref={(element) => {
          list = element
        }}
        height={height()}
      >
        <Lines lines={layout().requests} palette={palette} />
      </scrollbox>
      <text> </text>
      <Lines lines={layout().footer} palette={palette} />
    </box>
  )
}

export default Plugin.define({
  id: 'openrouter-budget.tui',
  setup(context) {
    const rpc = context.client.rpc(CostContract)

    const [state, mutate] = context.storage.memory<StoreState>('openrouter-budget', {
      initial: { sessions: {}, wallet: null },
    })

    const hydrate = createHydrator(rpc, mutate)
    const stopUpdated = rpc.events.on('updated', (event) => applySpendUpdate(mutate, event.data))
    const reportWalletFailure = createWalletFailureReporter(context)
    const stopWallet = rpc.events.on(
      'wallet.updated',
      createWalletSubscriber(rpc, mutate, reportWalletFailure),
    )

    void fetchWallet(rpc, mutate, reportWalletFailure)

    const isOpenRouter = () => context.ui.model.current()?.providerID === 'openrouter'

    const stopSlot = context.ui.slot({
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

    const openCostDialog = createDialogOpener({ rpc, context })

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

    return () => {
      stopUpdated()
      stopWallet()
      stopSlot()
    }
  },
})
