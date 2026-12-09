/** @jsxImportSource solid-js */
import {
  createLatest,
  Panel,
  Style,
  type MountedSession,
  type PanelTab,
} from '@opencode/plugin/gui'
import { createSignal, For, onCleanup, Show } from 'solid-js'
import {
  ACTIVITY_URL,
  budgetTone,
  byokCountedNote,
  effectiveBudgetLine,
  entryByok,
  entryCost,
  globalBudgetLine,
  keyBudgetLine,
  sessionLine,
  splitLine,
  tightestBudgetShare,
  walletDetailLines,
} from '../budget.ts'
import { clock, count } from '../format.ts'
import type { SummaryResult, WalletSnapshot } from '../rpc.ts'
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
  const ui = props.deps.ui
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
            <ui.Tooltip value={id()}>
              <span class="orb-truncate">{model()}</span>
            </ui.Tooltip>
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

function RequestsSection(props: { deps: ViewDeps; entries: readonly Entry[]; total: number }) {
  const ctx = props.deps.ctx
  // The server sends only the newest entries of a long session.
  const heading = () =>
    props.entries.length < props.total
      ? ctx.t('panel.requestsShown', {
          shown: count(props.entries.length),
          total: count(props.total),
        })
      : ctx.t('panel.requests')

  return (
    <section class="orb-section orb-stack" data-gap="2">
      <div class="orb-strong">{heading()}</div>
      <Show
        when={props.entries.length}
        fallback={<div class="orb-weak">{ctx.t('panel.empty')}</div>}
      >
        <For each={props.entries.toReversed()}>
          {(entry) => <EntryRow deps={props.deps} entry={entry} />}
        </For>
      </Show>
    </section>
  )
}

function Unavailable(props: { deps: ViewDeps; onRetry: () => void }) {
  const { ctx, ui } = props.deps

  return (
    <div class="orb-stack" data-align="start">
      <div>{ctx.t('panel.unavailable')}</div>
      <ui.Button variant="neutral" size="small" icon="refresh" onClick={props.onRetry}>
        {ctx.t('panel.retry')}
      </ui.Button>
    </div>
  )
}

function SessionView(props: { deps: ViewDeps; sessionID: string }) {
  const { ctx, store, ui } = props.deps
  const [version, setVersion] = createSignal(0)
  const [busy, setBusy] = createSignal(false)
  const bump = () => setVersion((value) => value + 1)

  // Events carry totals only: re-pull the entries when this session changes.
  onCleanup(
    store.onUpdated((event) => {
      if (event.sessionID !== props.sessionID) {
        return
      }

      bump()
    }),
  )

  const summary = createLatest(
    () => `${store.clientGeneration()}\n${version()}`,
    (_, signal) => store.summary(props.sessionID, signal),
  )

  const refresh = async () => {
    setBusy(true)

    try {
      await refreshWithToast(ctx, store)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Show
        when={summary.latest}
        fallback={
          summary.error !== undefined ? (
            <Unavailable deps={props.deps} onRetry={bump} />
          ) : (
            <ui.Loader size="large" />
          )
        }
      >
        {(result) => (
          <>
            <header class="orb-row" data-justify="between">
              <div>
                <div class="orb-strong orb-num">{sessionLine(result().session)}</div>
                <div class="orb-weak orb-num">{splitLine(result().session)}</div>
              </div>
              <ui.Tooltip value={ctx.t('wallet.refresh')}>
                <ui.IconButton
                  icon="refresh"
                  label={ctx.t('wallet.refresh')}
                  variant="ghost"
                  busy={busy()}
                  onClick={() => void refresh()}
                />
              </ui.Tooltip>
            </header>
            <Show when={summary.error}>
              <div class="orb-row" data-justify="between">
                <span class="orb-weak">{ctx.t('panel.stale')}</span>
                <ui.Button variant="ghost" size="small" icon="refresh" onClick={bump}>
                  {ctx.t('panel.retry')}
                </ui.Button>
              </div>
            </Show>
            <BudgetSection wallet={store.wallet() ?? result().wallet} />
            <RequestsSection
              deps={props.deps}
              entries={result().entries}
              total={result().session.requests}
            />
            <button
              type="button"
              class="orb-link"
              onClick={() => ctx.system.openExternal(ACTIVITY_URL)}
            >
              {ctx.t('panel.activity')}
            </button>
          </>
        )}
      </Show>
    </>
  )
}

// The render stays mounted across session switches: keying by id gives each
// session its own owner, so one session's data never shows under another.
function PanelView(props: { deps: ViewDeps; session: MountedSession }) {
  const ctx = props.deps.ctx

  return (
    <div class="orb-panel orb-stack" data-gap="4">
      <Show
        when={props.session.server.builtin}
        fallback={<div class="orb-weak">{ctx.t('panel.otherServer')}</div>}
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

  // Stable object: the host remounts a tab trigger when the object changes.
  const tab: PanelTab = {
    id: PANEL_ID,
    get title() {
      return ctx.t('title')
    },
    closable: 'compact',
  }

  ctx.add(Style, css)

  ctx.add(Panel, {
    id: PANEL_ID,
    region: 'side',
    width: 'narrow',
    list: (input) => (input.open.includes(PANEL_ID) ? [tab] : []),
    // props.session is a reactive getter: never destructure it here.
    render: (props) => <PanelView deps={deps} session={props.session} />,
  })
}
