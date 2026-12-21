import { money } from './format.ts'
import { isKnown } from './known.ts'
import type { SummaryResult } from '../server/rpc.ts'

type Entry = SummaryResult['entries'][number]

export interface SessionTotals {
  readonly totalUSD: number
  readonly byokUSD: number
  readonly unknownBYOK: number
  readonly unknownBYOKLowerBound?: boolean
  readonly lastModel: string | null
  readonly lastCost: number | null
  readonly lastByokCost: number | null
  readonly requests: number
  readonly requestsLowerBound?: boolean
}

type Split = Pick<SessionTotals, 'totalUSD' | 'byokUSD' | 'unknownBYOK' | 'unknownBYOKLowerBound'>
type RequestCount = Pick<SessionTotals, 'requests' | 'requestsLowerBound'>

export const atLeastMark = (lowerBound: boolean | undefined) => (lowerBound ? '≥' : '')

function lastFields(last: Entry | undefined) {
  if (!last) {
    return { lastModel: null, lastCost: null, lastByokCost: null }
  }

  return { lastModel: last.model, lastCost: last.cost, lastByokCost: last.byokCost ?? null }
}

export function shouldHydrate(stored: SessionTotals | undefined, result: SummaryResult): boolean {
  return result.entries.length > 0 && (!stored || stored.requests < result.session.requests)
}

export function totalsFromSummary(summary: SummaryResult): SessionTotals {
  const { session } = summary

  return {
    totalUSD: session.totalUSD,
    byokUSD: session.byokUSD,
    unknownBYOK: session.unknownBYOK,
    unknownBYOKLowerBound: session.unknownBYOKLowerBound ?? false,
    ...lastFields(summary.entries.at(-1)),
    requests: session.requests,
    requestsLowerBound: session.requestsLowerBound ?? false,
  }
}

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
