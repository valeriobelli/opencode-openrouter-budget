import { keyRemaining } from '../dialog-layout.ts'
import { balance, clock, money } from '../format.ts'
import type { SummaryResult, WalletSnapshot } from '../rpc.ts'

// Pure budget and label helpers for the desktop GUI. No UI imports:
// test/gui-budget.check.ts runs them in Node. Strings that the TUI also shows
// are formatted exactly as src/tui.tsx does.

export type BudgetTone = 'warning' | 'danger'

type Entry = SummaryResult['entries'][number]

// totalUSD is what OpenRouter charged; byokUSD is what the provider charged on the user's own key.
export interface SessionTotals {
  readonly totalUSD: number
  readonly byokUSD: number
  readonly unknownBYOK: number
  readonly lastModel: string | null
  readonly lastCost: number | null
  readonly lastByokCost: number | null
  readonly requests: number
}

type Split = Pick<SessionTotals, 'totalUSD' | 'byokUSD' | 'unknownBYOK'>

function lastFields(last: Entry | undefined) {
  if (!last) {
    return { lastModel: null, lastCost: null, lastByokCost: null }
  }

  return { lastModel: last.model, lastCost: last.cost, lastByokCost: last.byokCost ?? null }
}

/** Session totals from a server summary: totals from the ledger, the rest from the last entry. */
export function totalsFromSummary(summary: SummaryResult): SessionTotals {
  const { session } = summary

  return {
    totalUSD: session.totalUSD,
    byokUSD: session.byokUSD,
    unknownBYOK: session.unknownBYOK,
    ...lastFields(summary.entries.at(-1)),
    requests: session.requests,
  }
}

const isKnown = (value: number | null | undefined): value is number => typeof value === 'number'

const WARNING_SHARE = 0.2
const DANGER_SHARE = 0.05

const clampShare = (remaining: number, limit: number) => Math.min(1, Math.max(0, remaining / limit))

// Share still available, 0..1; null without a positive limit or a known remaining amount.
function share(remaining: number | null | undefined, limit: number | null | undefined) {
  return isKnown(remaining) && isKnown(limit) && limit > 0 ? clampShare(remaining, limit) : null
}

export function keyShare(wallet: WalletSnapshot | null): number | null {
  return wallet ? share(keyRemaining(wallet), wallet.keyLimit) : null
}

export function effectiveShare(wallet: WalletSnapshot | null): number | null {
  const budget = wallet?.effectiveBudget

  return share(budget?.remainingUSD, budget?.limitUSD)
}

/** The budget that blocks first: the smaller share of the key limit and the effective budget. */
export function budgetShare(wallet: WalletSnapshot | null): number | null {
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
export const budgetTone = (wallet: WalletSnapshot | null) => toneFor(budgetShare(wallet))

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

// The TUI's key line, except that an exhausted key shows `$0.00 key left`.
export function keyBudgetLine(wallet: WalletSnapshot | null): string {
  const remaining = remainingOf(wallet)

  if (remaining === null) {
    return ''
  }

  const reset = wallet?.keyLimitReset ? ` (${wallet.keyLimitReset})` : ''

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

  const scope = budget.scope ? ` (${budget.scope})` : ''

  return `Effective budget${scope}: ${budget.amount}`
}

// Global account credits: only when the key can read them (e.g. the workspace
// admin). Member keys get no data here.
export function globalLeft(wallet: WalletSnapshot | null): string | null {
  const credits = wallet?.creditsRemaining

  return isKnown(credits) ? `${balance(credits)} left` : null
}

export function globalBudgetLine(wallet: WalletSnapshot | null): string | null {
  const global = globalLeft(wallet)

  return global ? `Global: ${global}` : null
}

function keyUsageDetail(wallet: WalletSnapshot): string {
  return [
    ...(wallet.label ? [`Key: ${wallet.label}`] : []),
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
  line ? [`${prefix}${line}`] : []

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

const sessionTotal = (totals: Pick<SessionTotals, 'totalUSD' | 'byokUSD'>) =>
  money(totals.totalUSD + totals.byokUSD)

export function pillLabel(totals: SessionTotals | undefined): string {
  return totals ? `${sessionTotal(totals)} · ${totals.requests} req` : 'waiting…'
}

export function sessionLine(totals: Pick<SessionTotals, 'totalUSD' | 'byokUSD' | 'requests'>) {
  return `Session total ${sessionTotal(totals)} · ${totals.requests} req`
}

export function splitLine(split: Split): string {
  const unknown = split.unknownBYOK > 0 ? ` (${split.unknownBYOK} unknown)` : ''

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

/** OpenRouter + BYOK, suffixed `?` when the BYOK part is unknown. */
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
