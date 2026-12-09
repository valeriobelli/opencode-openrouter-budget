import {
  ComposerPill,
  type ComposerPillProps,
  type ComposerPillRow,
  type ComposerPillView,
  type MountedSession,
} from '@opencode/plugin/gui'
import type { WalletSnapshot } from '../rpc.ts'
import {
  budgetTone,
  effectiveLeft,
  effectiveTone,
  globalLeft,
  hasText,
  keyLeft,
  keyTone,
  lastCostDetail,
  pillLabel,
  splitLine,
  type SessionTotals,
} from '../budget.ts'
import type { GuiContext } from './definition.ts'
import { refreshWithToast, type BudgetStore } from './store.ts'

interface PillDeps {
  readonly ctx: GuiContext
  readonly store: BudgetStore
  readonly openDetails: (session: MountedSession) => void
}

function lastRow(totals: SessionTotals | undefined): ComposerPillRow[] {
  if (!totals || !hasText(totals.lastModel)) {
    return []
  }

  return [
    {
      id: 'last',
      label: `Last ${totals.lastModel}`,
      icon: 'models',
      detail: lastCostDetail(totals.lastCost, totals.lastByokCost),
    },
  ]
}

function spendRow(totals: SessionTotals | undefined): ComposerPillRow[] {
  if (!totals) {
    return []
  }

  const unknown = totals.unknownBYOK > 0

  return [
    {
      id: 'spend',
      label: splitLine({ ...totals, unknownBYOK: 0 }),
      icon: 'split',
      tone: unknown ? 'warning' : undefined,
      detail: unknown ? `${totals.unknownBYOK} unknown` : undefined,
    },
  ]
}

function keyRow(wallet: WalletSnapshot | null): ComposerPillRow[] {
  const key = keyLeft(wallet)

  if (!key) {
    return []
  }

  return [
    {
      id: 'key',
      label: `Key ${key.amount}`,
      icon: 'lock',
      tone: keyTone(wallet),
      detail: key.reset ?? undefined,
    },
  ]
}

function effectiveRow(wallet: WalletSnapshot | null): ComposerPillRow[] {
  const budget = effectiveLeft(wallet)

  if (!budget) {
    return []
  }

  return [
    {
      id: 'budget',
      label: `Budget ${budget.amount}`,
      icon: 'shield',
      tone: effectiveTone(wallet),
      detail: budget.scope ?? undefined,
    },
  ]
}

function globalRow(wallet: WalletSnapshot | null): ComposerPillRow[] {
  const global = globalLeft(wallet)

  return global !== null ? [{ id: 'global', label: `Global ${global}`, icon: 'globe' }] : []
}

function actionRows(deps: PillDeps, session: MountedSession): ComposerPillRow[] {
  const { ctx, store } = deps

  return [
    {
      id: 'refresh',
      label: ctx.t('wallet.refresh'),
      icon: 'refresh',
      run: () => void refreshWithToast(ctx, store),
    },
    {
      id: 'details',
      label: ctx.t('details.open'),
      icon: 'layout-right',
      run: () => deps.openDetails(session),
    },
  ]
}

function pillView(deps: PillDeps, input: ComposerPillProps): ComposerPillView | undefined {
  const { ctx, store } = deps
  const totals = store.session(input.session.id)
  const wallet = store.wallet()

  // Without the server part there are no totals to show, only a pill stuck on waiting.
  if (!totals && store.unavailable()) {
    return undefined
  }

  return {
    label: pillLabel(totals),
    icon: ctx.icons.logo,
    tone: budgetTone(wallet),
    title: ctx.t('title'),
    rows: [
      ...lastRow(totals),
      ...spendRow(totals),
      ...keyRow(wallet),
      ...effectiveRow(wallet),
      ...globalRow(wallet),
      ...actionRows(deps, input.session),
    ],
  }
}

// The store reads the app's own server: a session on another server has no ledger there.
const tracksSpend = (input: ComposerPillProps) =>
  input.session.server.builtin && input.screen.composer.model()?.providerID === 'openrouter'

export function addPill(deps: PillDeps): void {
  deps.ctx.add(ComposerPill, {
    id: 'spend',
    show: (input) => (tracksSpend(input) ? pillView(deps, input) : undefined),
  })
}
