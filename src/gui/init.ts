import plugin from '@opencode/plugin'
import ui from '@opencode/ui'
import { clock } from '../core/format.ts'
import { hasText } from '../core/known.ts'
import { ICON, RPC_ID } from '../core/ids.ts'
import {
  budgetLines,
  entryDetail,
  entryTitle,
  pillRows,
  requestsShown,
} from '../core/desktop-lines.ts'
import { entryCost, pillLabel, sessionLine, splitLine } from '../core/session-lines.ts'
import { createBudgetStore, directoryFor, requestsView } from '../core/store.ts'
import { ACTIVITY_URL, budgetTone } from '../core/wallet-budget.ts'
import type { SummaryResult, WalletSnapshot } from '../server/rpc.ts'

type Entry = SummaryResult['entries'][number]

const OWN_SERVER = 'local'
const PANEL_ID = 'main'
const RPC_EVENT = `rpc.${RPC_ID}.`

const failureText = (error: unknown) => (error instanceof Error ? error.message : String(error))

const messageView = (message: string) =>
  ui.col({ pad: 16 }, [ui.text(message, { color: 'text-weak' })])

const weakText = (line: string) => ui.text(line, { size: 12, color: 'text-weak' })

const entryRow = (entry: Entry) =>
  ui.col({ gap: 2, py: 6 }, [
    ui.row({ gap: 8, align: 'center' }, [
      ui.text(clock(entry.ts), { color: 'text-weak', tabular: true }),
      ui.text(entryTitle(entry), {
        grow: 1,
        truncate: true,
        help: entry.generationID ?? undefined,
      }),
      ui.text(entryCost(entry), { tabular: true }),
    ]),
    ui.text(entryDetail(entry), { size: 12, color: 'text-weak', tabular: true }),
  ])

const entryKey = (entry: Entry) => `${entry.ts}:${entry.generationID ?? ''}`

const entryVersion = (entry: Entry) => JSON.stringify(entry)

function shareBar(share: number | null, tone: 'warning' | 'danger' | undefined) {
  return share === null
    ? null
    : ui.progressBar({
        value: Math.round(share * 100),
        max: 100,
        tone: tone ?? 'success',
        height: 4,
      })
}

function budgetSection(wallet: WalletSnapshot | null) {
  const lines = budgetLines(wallet)

  return ui.col({ gap: 4 }, [
    ...lines.limits.map((line) => ui.text(line)),
    shareBar(lines.share, lines.tone),
    ...lines.global.map((line) => ui.text(line)),
    ...lines.details.map(weakText),
  ])
}

export default plugin.defineWindow((ctx) => {
  const Server = ctx.GetService('Server')
  const Sessions = ctx.GetService('Sessions')
  const Composer = ctx.GetService('Composer')
  const Layout = ctx.GetService('Layout')
  const Toast = ctx.GetService('Toast')
  const I18n = ctx.GetService('I18n')
  const System = ctx.GetService('System')
  const changed = ctx.CreateSignal()

  const store = createBudgetStore({
    call: (method, input) =>
      Server.RpcAsync(RPC_ID, method, input, {
        server: OWN_SERVER,
        directory: directoryFor(input, {
          session: (id) => Sessions.Get(id),
          routed: () => Sessions.Routed(),
        }),
      }),
    changed: () => changed.Fire(),
    spawn: (job) => {
      task.spawn(job)
    },
  })

  const onOwnServer = (sessionId: string) => Sessions.Get(sessionId)?.serverId === OWN_SERVER
  const panelOpen = (sessionId: string) => Layout.PanelState(PANEL_ID, sessionId) !== 'closed'
  const tracksSpend = (sessionId: string) =>
    onOwnServer(sessionId) && Composer.Model()?.providerId === 'openrouter'
  const openPanel = (sessionId: string | undefined) => Layout.OpenPanel(PANEL_ID, { sessionId })

  function follow(sessionId: string | undefined): void {
    if (sessionId === undefined || !onOwnServer(sessionId)) {
      return
    }

    store.follow(sessionId, panelOpen(sessionId))
  }

  async function refreshWallet(): Promise<void> {
    const wallet = await store.refreshWallet().catch((error: unknown) => {
      Toast.Error(I18n.T('wallet.failed'), failureText(error))

      return null
    })

    if (wallet && hasText(wallet.reason)) {
      Toast.Error(I18n.T('wallet.failed'), wallet.reason)
    } else if (wallet) {
      Toast.Success(I18n.T('wallet.refreshed'))
    }
  }

  const retryButton = (sessionId: string) =>
    ui.button({
      text: I18n.T('panel.retry'),
      icon: 'refresh',
      variant: 'neutral',
      size: 'small',
      onPress: () => store.loadRequests(sessionId),
    })

  function requestsSection(summary: SummaryResult) {
    const shown = requestsShown(summary)
    const heading = shown ? I18n.T('panel.requestsShown', shown) : I18n.T('panel.requests')
    const rows = ui.each(summary.entries.toReversed(), entryKey, entryVersion, entryRow)

    return ui.col({ gap: 4 }, [
      ui.text(heading, { weight: 'semibold' }),
      ...(rows.length > 0 ? rows : [ui.text(I18n.T('panel.empty'), { color: 'text-weak' })]),
    ])
  }

  const staleNotice = (sessionId: string) =>
    ui.row({ gap: 8, align: 'center' }, [
      ui.text(I18n.T('panel.stale'), { color: 'status-warning', grow: 1 }),
      retryButton(sessionId),
    ])

  function sessionView(sessionId: string, summary: SummaryResult, stale: boolean) {
    return ui.col({ w: 'full', pad: 16, gap: 16, scrollY: true }, [
      ui.row({ gap: 8, align: 'center' }, [
        ui.col({ grow: 1, gap: 2 }, [
          ui.text(sessionLine(summary.session), { weight: 'semibold' }),
          weakText(splitLine(summary.session)),
        ]),
        ui.iconButton({
          icon: 'refresh',
          label: I18n.T('wallet.refresh'),
          variant: 'ghost',
          size: 'small',
          onPress: () => void refreshWallet(),
        }),
      ]),
      stale && staleNotice(sessionId),
      budgetSection(store.wallet() ?? summary.wallet),
      requestsSection(summary),
      ui.button({
        text: I18n.T('panel.activity'),
        icon: 'arrow-up-right',
        variant: 'ghost',
        size: 'small',
        onPress: () => System.OpenExternal(ACTIVITY_URL),
      }),
    ])
  }

  const failedView = (sessionId: string) =>
    ui.col({ pad: 16, gap: 8, align: 'start' }, [
      ui.text(I18n.T('panel.unavailable')),
      retryButton(sessionId),
    ])

  const loadingView = () =>
    ui.row({ pad: 16, gap: 8, align: 'center' }, [
      ui.loader(),
      ui.text(I18n.T('panel.loading'), { color: 'text-weak' }),
    ])

  function panelView(sessionId: string) {
    if (!onOwnServer(sessionId)) {
      return messageView(I18n.T('panel.otherServer'))
    }

    const view = requestsView(store.requests(sessionId))

    if (view.kind === 'ready') {
      return sessionView(sessionId, view.summary, view.stale)
    }

    return view.kind === 'failed' ? failedView(sessionId) : loadingView()
  }

  const actionRows = (sessionId: string): ComposerPillRow[] => [
    {
      id: 'refresh',
      label: I18n.T('wallet.refresh'),
      icon: 'refresh',
      run: () => void refreshWallet(),
    },
    {
      id: 'details',
      label: I18n.T('details.open'),
      icon: 'layout-right',
      run: () => openPanel(sessionId),
    },
  ]

  const pill = ctx.AddComposerPill({
    id: 'spend',
    show: (props) => {
      if (!tracksSpend(props.sessionId) || store.hidesPill(props.sessionId)) {
        return null
      }

      const totals = store.session(props.sessionId)
      const wallet = store.wallet()

      return {
        label: pillLabel(totals),
        icon: ICON,
        tone: budgetTone(wallet),
        title: I18n.T('title'),
        rows: [...pillRows(totals, wallet), ...actionRows(props.sessionId)],
      }
    },
  })

  ctx.AddPanel({
    id: PANEL_ID,
    title: I18n.T('title'),
    icon: ICON,
    onFocus: (props) => {
      if (!onOwnServer(props.sessionId)) {
        return
      }

      store.loadRequests(props.sessionId)
    },
    onClose: (props) => {
      store.forget(props.sessionId)
    },
    render: (view, props) =>
      view.Memo(
        'panel',
        `${props.sessionId}:${onOwnServer(props.sessionId)}:${store.panelVersion(props.sessionId)}`,
        () => panelView(props.sessionId),
      ),
  })

  ctx.AddCommand({
    id: 'show',
    title: I18n.T('command.show'),
    group: I18n.T('title'),
    keywords: 'openrouter budget cost spend credits',
    slash: { name: 'openrouter-budget' },
    requiresSession: true,
    run: () => Layout.TogglePanel(PANEL_ID),
  })

  ctx.AddMenuItem({
    menu: 'session.panel',
    id: 'open',
    title: I18n.T('command.show'),
    icon: ICON,
    keybind: `${ctx.id}.show`,
    opened: panelOpen,
    run: openPanel,
  })

  changed.Connect(() => pill.Refresh())

  Server.OnEvent(`${RPC_EVENT}updated`, { server: OWN_SERVER }).Connect((event) => {
    store.applyUpdated(event.data)
  })

  Server.OnEvent(`${RPC_EVENT}wallet.updated`, { server: OWN_SERVER }).Connect(() => {
    store.loadWallet()
  })

  Server.Connected.Connect((connected) => {
    if (!connected) {
      return
    }

    store.reconnect()
    follow(Sessions.Routed()?.id)
  })

  Sessions.RoutedChanged.Connect((session) => follow(session?.id))

  store.loadWallet()
  follow(Sessions.Routed()?.id)
})
