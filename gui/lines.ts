import type { SummaryResult, WalletSnapshot } from '../src/rpc.ts'
import type { SessionTotals } from './store.ts'

const isKnown = (value: number | null | undefined): value is number => typeof value === 'number'

export const hasText = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.length > 0

export const money = (value: number) => `$${value.toFixed(4)}`
export const balance = (value: number) => `$${value.toFixed(2)}`
export const count = (value: number) => value.toLocaleString('en-US')

const twoDigits = (value: number) => String(value).padStart(2, '0')

export function clock(ts: number): string {
  const time = new Date(ts)

  return [time.getHours(), time.getMinutes(), time.getSeconds()].map(twoDigits).join(':')
}

type Entry = SummaryResult['entries'][number]

type Split = Pick<SessionTotals, 'totalUSD' | 'byokUSD' | 'unknownBYOK' | 'unknownBYOKLowerBound'>
type RequestCount = Pick<SessionTotals, 'requests' | 'requestsLowerBound'>

export const atLeastMark = (lowerBound: boolean | undefined) => (lowerBound ? '≥' : '')

const sessionTotal = (totals: Pick<SessionTotals, 'totalUSD' | 'byokUSD'>) =>
  money(totals.totalUSD + totals.byokUSD)

const requestCount = (totals: RequestCount) =>
  `${atLeastMark(totals.requestsLowerBound)}${totals.requests} req`

export function pillLabel(totals: SessionTotals | undefined): string {
  return totals ? `${sessionTotal(totals)} · ${requestCount(totals)}` : 'waiting…'
}

export function sessionLine(totals: Pick<SessionTotals, 'totalUSD' | 'byokUSD'> & RequestCount) {
  return `Session total ${sessionTotal(totals)} · ${requestCount(totals)}`
}

export const unknownByokCount = (split: Split) =>
  `${atLeastMark(split.unknownBYOKLowerBound)}${split.unknownBYOK} unknown`

export function splitLine(split: Split): string {
  const unknown = split.unknownBYOK > 0 ? ` (${unknownByokCount(split)})` : ''

  return `OpenRouter ${money(split.totalUSD)} + BYOK ${money(split.byokUSD)}${unknown}`
}

export function lastCostDetail(
  cost: number | null | undefined,
  byokCost: number | null | undefined,
): string | undefined {
  if (!isKnown(cost)) {
    return undefined
  }

  return isKnown(byokCost) ? `total ${money(cost + byokCost)}` : `${money(cost)} + BYOK unknown`
}

export function entryCost(entry: Entry): string {
  if (!isKnown(entry.cost)) {
    return '—'
  }

  const unknown = isKnown(entry.byokCost) ? '' : '?'

  return `${money(entry.cost + (entry.byokCost ?? 0))}${unknown}`
}

export function entryByok(entry: Entry): string | null {
  if (entry.byokCost === 0) {
    return null
  }

  return isKnown(entry.byokCost) ? `BYOK ${money(entry.byokCost)}` : 'BYOK unknown'
}

export const ACTIVITY_URL = 'https://openrouter.ai/activity'

export type BudgetTone = 'warning' | 'danger'

export function keyRemaining(wallet: WalletSnapshot): number | null {
  if (isKnown(wallet.keyLimitRemaining)) {
    return wallet.keyLimitRemaining
  }

  if (isKnown(wallet.keyLimit) && isKnown(wallet.keyUsage)) {
    return Math.max(0, wallet.keyLimit - wallet.keyUsage)
  }

  return null
}

export function byokCountedNote(value: boolean | undefined): string {
  const answer = value === undefined ? 'unknown' : value ? 'yes' : 'no'

  return `BYOK counted: ${answer}`
}

const WARNING_SHARE = 0.2
const DANGER_SHARE = 0.05

const clampShare = (remaining: number, limit: number) => Math.min(1, Math.max(0, remaining / limit))

function remainingShare(remaining: number | null | undefined, limit: number | null | undefined) {
  return isKnown(remaining) && isKnown(limit) && limit > 0 ? clampShare(remaining, limit) : null
}

export function keyShare(wallet: WalletSnapshot | null): number | null {
  return wallet ? remainingShare(keyRemaining(wallet), wallet.keyLimit) : null
}

export function effectiveShare(wallet: WalletSnapshot | null): number | null {
  const budget = wallet?.effectiveBudget

  return remainingShare(budget?.remainingUSD, budget?.limitUSD)
}

export function tightestBudgetShare(wallet: WalletSnapshot | null): number | null {
  const shares = [keyShare(wallet), effectiveShare(wallet)].filter(isKnown)

  return shares.length ? Math.min(...shares) : null
}

export function toneFor(value: number | null): BudgetTone | undefined {
  if (value === null || value >= WARNING_SHARE) {
    return undefined
  }

  return value < DANGER_SHARE ? 'danger' : 'warning'
}

export const keyTone = (wallet: WalletSnapshot | null) => toneFor(keyShare(wallet))
export const effectiveTone = (wallet: WalletSnapshot | null) => toneFor(effectiveShare(wallet))
export const budgetTone = (wallet: WalletSnapshot | null) => toneFor(tightestBudgetShare(wallet))

const remainingOf = (wallet: WalletSnapshot | null) => (wallet ? keyRemaining(wallet) : null)

export function keyLeft(
  wallet: WalletSnapshot | null,
): { amount: string; reset: string | null } | null {
  const remaining = remainingOf(wallet)

  if (remaining === null) {
    return null
  }

  return { amount: `${balance(remaining)} left`, reset: wallet?.keyLimitReset ?? null }
}

export function keyBudgetLine(wallet: WalletSnapshot | null): string {
  const remaining = remainingOf(wallet)

  if (remaining === null) {
    return ''
  }

  const reset = hasText(wallet?.keyLimitReset) ? ` (${wallet.keyLimitReset})` : ''

  return `${balance(remaining)} key left${reset}`
}

const scopeOf = (wallet: WalletSnapshot | null) => wallet?.effectiveBudget?.scope ?? null

export function effectiveLeft(
  wallet: WalletSnapshot | null,
): { amount: string; scope: string | null } | null {
  const remaining = wallet?.effectiveBudget?.remainingUSD

  return isKnown(remaining)
    ? { amount: `${balance(remaining)} left`, scope: scopeOf(wallet) }
    : null
}

export function effectiveBudgetLine(wallet: WalletSnapshot | null): string | null {
  const budget = effectiveLeft(wallet)

  if (!budget) {
    return null
  }

  const scope = hasText(budget.scope) ? ` (${budget.scope})` : ''

  return `Effective budget${scope}: ${budget.amount}`
}

export function globalLeft(wallet: WalletSnapshot | null): string | null {
  const credits = wallet?.creditsRemaining

  return isKnown(credits) ? `${balance(credits)} left` : null
}

export function globalBudgetLine(wallet: WalletSnapshot | null): string | null {
  const global = globalLeft(wallet)

  return global !== null ? `Global: ${global}` : null
}

function keyUsageDetail(wallet: WalletSnapshot): string {
  return [
    ...(hasText(wallet.label) ? [`Key: ${wallet.label}`] : []),
    ...(isKnown(wallet.keyUsage) ? [`lifetime usage ${balance(wallet.keyUsage)}`] : []),
  ].join(' · ')
}

function creditsDetail(wallet: WalletSnapshot): string | null {
  if (!isKnown(wallet.creditsRemaining)) {
    return null
  }

  const used = balance(wallet.creditsUsage ?? 0)
  const total = balance(wallet.creditsTotal ?? 0)

  return `Credits: ${balance(wallet.creditsRemaining)} remaining (${used} used of ${total})`
}

const detailLine = (line: string | null | undefined, prefix = ''): string[] =>
  hasText(line) ? [`${prefix}${line}`] : []

const UNREADABLE_CREDITS = 'Credits: not readable with this key (management key required)'

export function walletDetailLines(wallet: WalletSnapshot | null): string[] {
  if (!wallet) {
    return ['Wallet: no data yet']
  }

  return [
    ...detailLine(keyUsageDetail(wallet)),
    ...detailLine(creditsDetail(wallet)),
    ...detailLine(wallet.creditsUnavailable ? UNREADABLE_CREDITS : null),
    ...detailLine(wallet.reason, 'Note: '),
    `Fetched: ${clock(wallet.at)}`,
  ]
}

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
