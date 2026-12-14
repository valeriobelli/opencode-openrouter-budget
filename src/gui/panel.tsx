/** @jsxImportSource solid-js */
import {
  createLatest,
  Panel,
  Style,
  type MountedSession,
  type PanelTab,
} from '@opencode/plugin/gui'
import { createEffect, createSignal, For, onCleanup, Show } from 'solid-js'
import { clock, count } from '../format.ts'
import type { SummaryResult, WalletSnapshot } from '../rpc.ts'
import { atLeastMark, entryByok, entryCost, sessionLine, splitLine } from '../session-lines.ts'
import {
  ACTIVITY_URL,
  budgetTone,
  byokCountedNote,
  effectiveBudgetLine,
  globalBudgetLine,
  keyBudgetLine,
  tightestBudgetShare,
  walletDetailLines,
} from '../wallet-budget.ts'
import { PANEL_ID } from './commands.ts'
import type { GuiContext } from './definition.ts'
import css from './panel.css?inline'
import { refreshWithToast, type BudgetStore } from './store.ts'
import type { BoundUi } from './ui.ts'

type Entry = SummaryResult['entries'][number]

interface ViewDeps {
  readonly ctx: GuiContext
  readonly store: BudgetStore
  readonly ui: BoundUi
}

const tokens = (value: number | null) => (value === null ? '—' : count(value))

function BudgetSection(props: { wallet: WalletSnapshot | null }) {
  const share = () => tightestBudgetShare(props.wallet)

  return (
    <section class="orb-section orb-stack" data-gap="2">
      <Show when={keyBudgetLine(props.wallet)}>
        {(line) => (
          <div class="orb-num">
            {line()}
            <span class="orb-weak"> · {byokCountedNote(props.wallet?.includeByokInLimit)}</span>
          </div>
        )}
      </Show>
      <Show when={effectiveBudgetLine(props.wallet)}>
        {(line) => (
          <div class="orb-num">
            {line()}
            <span class="orb-weak">
              {' '}
              · {byokCountedNote(props.wallet?.effectiveBudget?.includeByok)}
            </span>
          </div>
        )}
      </Show>
      <Show when={share() !== null}>
        <div class="orb-bar" aria-hidden="true" data-tone={budgetTone(props.wallet) ?? 'ok'}>
          <span style={{ width: `${Math.round((share() ?? 0) * 100)}%` }} />
        </div>
      </Show>
      <Show when={globalBudgetLine(props.wallet)}>
        {(line) => <div class="orb-num">{line()}</div>}
      </Show>
      <For each={walletDetailLines(props.wallet)}>
        {(line) => <div class="orb-weak">{line}</div>}
      </For>
    </section>
  )
}

function EntryRow(props: { deps: ViewDeps; entry: Entry }) {
  const model = () => `${props.entry.model ?? 'unknown'} · ${props.entry.kind}`
  const byok = () => entryByok(props.entry)

  return (
    <div class="orb-entry orb-stack" data-gap="1">
      <div class="orb-row">
        <span class="orb-weak orb-num">{clock(props.entry.ts)}</span>
        <Show
          when={props.entry.generationID}
          fallback={<span class="orb-truncate">{model()}</span>}
        >
          {(id) => (
            <props.deps.ui.Tooltip value={id()}>
              <span class="orb-truncate">{model()}</span>
            </props.deps.ui.Tooltip>
          )}
        </Show>
        <span class="orb-num">{entryCost(props.entry)}</span>
      </div>
      <div class="orb-weak orb-num">
        in {tokens(props.entry.promptTokens)} → out {tokens(props.entry.completionTokens)}
        <Show when={byok()}>{(part) => ` · ${part()}`}</Show>
      </div>
    </div>
  )
}

function RequestsSection(props: {
  deps: ViewDeps
  entries: readonly Entry[]
  total: number
  totalLowerBound: boolean | undefined
}) {
  const heading = () =>
    props.entries.length < props.total
      ? props.deps.ctx.t('panel.requestsShown', {
          shown: count(props.entries.length),
          total: `${atLeastMark(props.totalLowerBound)}${count(props.total)}`,
        })
      : props.deps.ctx.t('panel.requests')

  return (
    <section class="orb-section orb-stack" data-gap="2">
      <div class="orb-strong">{heading()}</div>
      <Show
        when={props.entries.length}
        fallback={<div class="orb-weak">{props.deps.ctx.t('panel.empty')}</div>}
      >
        <For each={props.entries.toReversed()}>
          {(entry) => <EntryRow deps={props.deps} entry={entry} />}
        </For>
      </Show>
    </section>
  )
}

function Unavailable(props: { deps: ViewDeps; onRetry: () => void }) {
  return (
    <div class="orb-stack" data-align="start">
      <div>{props.deps.ctx.t('panel.unavailable')}</div>
      <props.deps.ui.Button variant="neutral" size="small" icon="refresh" onClick={props.onRetry}>
        {props.deps.ctx.t('panel.retry')}
      </props.deps.ui.Button>
    </div>
  )
}

interface SessionViewProps {
  readonly deps: ViewDeps
  readonly sessionID: string
}

function createSessionSummary(view: SessionViewProps) {
  const [version, setVersion] = createSignal(0)
  const reload = () => setVersion((value) => value + 1)

  createEffect(() => {
    const watchedSessionID = view.sessionID

    onCleanup(
      view.deps.store.onUpdated((event) => {
        if (event.sessionID !== watchedSessionID) {
          return
        }

        reload()
      }),
    )
  })

  const summary = createLatest(
    () => `${view.deps.store.clientGeneration()}\n${version()}`,
    (_, signal) => view.deps.store.summary(view.sessionID, signal),
  )

  return { summary, reload }
}

function createWalletRefresh(view: SessionViewProps) {
  const [busy, setBusy] = createSignal(false)

  const refresh = async () => {
    setBusy(true)

    try {
      await refreshWithToast(view.deps.ctx, view.deps.store)
    } finally {
      setBusy(false)
    }
  }

  return { busy, refresh }
}

function SessionHeader(props: {
  deps: ViewDeps
  session: SummaryResult['session']
  busy: boolean
  onRefresh: () => void
}) {
  return (
    <header class="orb-row" data-justify="between">
      <div>
        <div class="orb-strong orb-num">{sessionLine(props.session)}</div>
        <div class="orb-weak orb-num">{splitLine(props.session)}</div>
      </div>
      <props.deps.ui.Tooltip value={props.deps.ctx.t('wallet.refresh')}>
        <props.deps.ui.IconButton
          icon="refresh"
          label={props.deps.ctx.t('wallet.refresh')}
          variant="ghost"
          busy={props.busy}
          onClick={() => props.onRefresh()}
        />
      </props.deps.ui.Tooltip>
    </header>
  )
}

function StaleNotice(props: { deps: ViewDeps; onRetry: () => void }) {
  return (
    <div class="orb-row" data-justify="between">
      <span class="orb-weak">{props.deps.ctx.t('panel.stale')}</span>
      <props.deps.ui.Button variant="ghost" size="small" icon="refresh" onClick={props.onRetry}>
        {props.deps.ctx.t('panel.retry')}
      </props.deps.ui.Button>
    </div>
  )
}

function SessionView(props: SessionViewProps) {
  const { summary, reload } = createSessionSummary(props)
  const walletRefresh = createWalletRefresh(props)

  return (
    <Show
      when={summary.latest}
      fallback={
        summary.error !== undefined ? (
          <Unavailable deps={props.deps} onRetry={reload} />
        ) : (
          <props.deps.ui.Loader size="large" />
        )
      }
    >
      {(result) => (
        <>
          <SessionHeader
            deps={props.deps}
            session={result().session}
            busy={walletRefresh.busy()}
            onRefresh={() => void walletRefresh.refresh()}
          />
          <Show when={summary.error !== undefined}>
            <StaleNotice deps={props.deps} onRetry={reload} />
          </Show>
          <BudgetSection wallet={props.deps.store.wallet() ?? result().wallet} />
          <RequestsSection
            deps={props.deps}
            entries={result().entries}
            total={result().session.requests}
            totalLowerBound={result().session.requestsLowerBound}
          />
          <button
            type="button"
            class="orb-link"
            onClick={() => props.deps.ctx.system.openExternal(ACTIVITY_URL)}
          >
            {props.deps.ctx.t('panel.activity')}
          </button>
        </>
      )}
    </Show>
  )
}

// upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/src/gui/registries.ts#L250-L251 render stays mounted across sessions; key it by id
function PanelView(props: { deps: ViewDeps; session: MountedSession }) {
  return (
    <div class="orb-panel orb-stack" data-gap="4">
      <Show
        when={props.session.server.builtin}
        fallback={<div class="orb-weak">{props.deps.ctx.t('panel.otherServer')}</div>}
      >
        <Show when={props.session.id} keyed>
          {(id) => <SessionView deps={props.deps} sessionID={id} />}
        </Show>
      </Show>
    </div>
  )
}

export function addPanel(deps: ViewDeps): void {
  const { ctx } = deps

  // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/src/gui/registries.ts#L170-L171 a new tab object renders its label again
  const tab: PanelTab = {
    id: PANEL_ID,
    get title() {
      return ctx.t('title')
    },
    closable: 'compact',
  }

  // upstream: https://github.com/anomalyco/opencode/blob/v2.4.4/packages/plugin/src/gui/registries.ts#L1081-L1090 Style adds the CSS to the host document, shared with the host's own rules
  ctx.add(Style, css)

  ctx.add(Panel, {
    id: PANEL_ID,
    region: 'side',
    width: 'narrow',
    list: (input) => (input.open.includes(PANEL_ID) ? [tab] : []),
    render: (props) => <PanelView deps={deps} session={props.session} />,
  })
}
