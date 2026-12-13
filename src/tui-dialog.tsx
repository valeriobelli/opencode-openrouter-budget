import { usePlugin } from '@opencode/plugin/tui'
import { useTerminalDimensions } from '@opentui/solid'
import { For, Show, createMemo, createSignal } from 'solid-js'
import { type Cell, type Line, layoutDialog, listHeight } from './dialog-layout.ts'
import type { SummaryResult, WalletSnapshot } from './rpc.ts'

type TuiContext = ReturnType<typeof usePlugin>

interface DialogRpc {
  summary(input: { sessionID: string }): Promise<SummaryResult>
  refresh(input: Readonly<Record<string, never>>): Promise<{ wallet: WalletSnapshot | null }>
}

interface DialogDeps {
  readonly rpc: DialogRpc
  readonly context: TuiContext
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

function DialogTitleRow(props: { palette: Palette; onClose: () => void }) {
  return (
    <box flexDirection="row" justifyContent="space-between">
      <text fg={props.palette.base} wrapMode="none">
        <strong>OpenRouter budget</strong>
      </text>
      <text fg={props.palette.muted} wrapMode="none" onMouseUp={() => props.onClose()}>
        esc
      </text>
    </box>
  )
}

function createMeasuredLayout(summary: () => SummaryResult) {
  const terminal = useTerminalDimensions()
  const [measuredWidth, setMeasuredWidth] = createSignal<number | null>(null)
  const dialogWidth = () => measuredWidth() ?? Math.min(XLARGE_WIDTH, terminal().width - 2)
  const layout = createMemo(() =>
    layoutDialog(summary(), {
      width: dialogWidth() - DIALOG_PADDING * 2,
      now: Date.now(),
    }),
  )
  const listRows = () => listHeight(layout(), terminal().height)

  return { layout, listRows, setMeasuredWidth }
}

function dialogCommands(actions: {
  readonly refresh: () => void
  readonly list: () => ScrollBoxSlice | undefined
  readonly pageRows: () => number
}) {
  return [
    {
      id: 'openrouter-budget.dialog.refresh',
      title: 'Refresh wallet',
      bind: 'r',
      run: () => actions.refresh(),
    },
    { title: 'Scroll requests up', bind: 'up', run: () => actions.list()?.scrollBy(-1) },
    { title: 'Scroll requests down', bind: 'down', run: () => actions.list()?.scrollBy(1) },
    {
      title: 'Previous page of requests',
      bind: 'pageup',
      run: () => actions.list()?.scrollBy(-actions.pageRows()),
    },
    {
      title: 'Next page of requests',
      bind: 'pagedown',
      run: () => actions.list()?.scrollBy(actions.pageRows()),
    },
    { title: 'Newest request', bind: 'home', run: () => actions.list()?.scrollTo(0) },
    {
      title: 'Oldest request',
      bind: 'end',
      run: () => actions.list()?.scrollTo(Number.POSITIVE_INFINITY),
    },
  ]
}

function CostDialog(props: { summary: SummaryResult; onRefresh: () => void; onClose: () => void }) {
  const context = usePlugin()
  const palette = tonePalette(context.theme)
  const { layout, listRows, setMeasuredWidth } = createMeasuredLayout(() => props.summary)
  let list: ScrollBoxSlice | undefined

  context.keymap.layer(() => ({
    // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/tui/src/ui/dialog.tsx#L390 an open dialog switches input to modal mode
    // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/src/tui/context.ts#L441 a layer without a mode runs only in base
    mode: 'modal',
    commands: dialogCommands({
      refresh: () => props.onRefresh(),
      list: () => list,
      pageRows: listRows,
    }),
  }))

  return (
    <box
      paddingLeft={DIALOG_PADDING}
      paddingRight={DIALOG_PADDING}
      paddingBottom={1}
      onSizeChange={function () {
        setMeasuredWidth(this.width)
      }}
    >
      <DialogTitleRow palette={palette} onClose={props.onClose} />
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
        height={listRows()}
      >
        <Lines lines={layout().requests} palette={palette} />
      </scrollbox>
      <text> </text>
      <Lines lines={layout().footer} palette={palette} />
    </box>
  )
}

function createRefresher(
  deps: DialogDeps,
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
  deps: DialogDeps,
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

export function createDialogOpener(deps: DialogDeps): () => Promise<void> {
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
