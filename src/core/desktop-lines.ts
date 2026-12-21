import type { SummaryResult, WalletSnapshot } from '../server/rpc.ts'
import { count } from './format.ts'
import { hasText } from './known.ts'
import {
  atLeastMark,
  entryByok,
  lastCostDetail,
  splitLine,
  unknownByokCount,
  type SessionTotals,
} from './session-lines.ts'
import {
  budgetTone,
  byokCountedNote,
  effectiveBudgetLine,
  effectiveLeft,
  effectiveTone,
  globalBudgetLine,
  globalLeft,
  keyBudgetLine,
  keyLeft,
  keyTone,
  tightestBudgetShare,
  walletDetailLines,
  type BudgetTone,
} from './wallet-budget.ts'

type Entry = SummaryResult['entries'][number]

export interface PillRow {
  readonly id: string
  readonly label: string
  readonly icon: string
  readonly tone?: BudgetTone
  readonly detail?: string
}

function lastRow(totals: SessionTotals | undefined): PillRow[] {
  if (!totals || !hasText(totals.lastModel)) {
    return []
  }

  const detail = lastCostDetail(totals.lastCost, totals.lastByokCost)

  return [{ id: 'last', label: `Last ${totals.lastModel}`, icon: 'models', detail }]
}

function spendRow(totals: SessionTotals | undefined): PillRow[] {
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
      detail: unknown ? unknownByokCount(totals) : undefined,
    },
  ]
}

function keyRow(wallet: WalletSnapshot | null): PillRow[] {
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

function effectiveRow(wallet: WalletSnapshot | null): PillRow[] {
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

function globalRow(wallet: WalletSnapshot | null): PillRow[] {
  const global = globalLeft(wallet)

  return global === null ? [] : [{ id: 'global', label: `Global ${global}`, icon: 'globe' }]
}

export function pillRows(
  totals: SessionTotals | undefined,
  wallet: WalletSnapshot | null,
): PillRow[] {
  return [
    ...lastRow(totals),
    ...spendRow(totals),
    ...keyRow(wallet),
    ...effectiveRow(wallet),
    ...globalRow(wallet),
  ]
}

const withByokNote = (line: string | null, counted: boolean | undefined) =>
  hasText(line) ? [`${line} · ${byokCountedNote(counted)}`] : []

export function budgetLines(wallet: WalletSnapshot | null) {
  const global = globalBudgetLine(wallet)

  return {
    limits: [
      ...withByokNote(keyBudgetLine(wallet), wallet?.includeByokInLimit),
      ...withByokNote(effectiveBudgetLine(wallet), wallet?.effectiveBudget?.includeByok),
    ],
    share: tightestBudgetShare(wallet),
    tone: budgetTone(wallet),
    global: global === null ? [] : [global],
    details: walletDetailLines(wallet),
  }
}

const tokens = (value: number | null) => (value === null ? '—' : count(value))

export const entryTitle = (entry: Entry) => `${entry.model ?? 'unknown'} · ${entry.kind}`

export function entryDetail(entry: Entry): string {
  const byok = entryByok(entry)
  const flow = `in ${tokens(entry.promptTokens)} → out ${tokens(entry.completionTokens)}`

  return byok === null ? flow : `${flow} · ${byok}`
}

export function requestsShown(summary: SummaryResult): { shown: string; total: string } | null {
  const { entries, session } = summary

  if (entries.length >= session.requests) {
    return null
  }

  return {
    shown: count(entries.length),
    total: `${atLeastMark(session.requestsLowerBound)}${count(session.requests)}`,
  }
}
